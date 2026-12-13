import { DatabaseSync } from 'node:sqlite'
import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { applyChange, initialData, InvalidData, withHistory } from '../src/changes.js'
import { createPartners } from './partners.js'

export const sessionSeconds = 30 * 24 * 60 * 60
const derive = promisify(scrypt)
const digest = value => createHash('sha256').update(value).digest('hex')

export class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function encodeData(data) {
  const json = JSON.stringify(data)
  if (Buffer.byteLength(json) > 4 * 1024 * 1024) {
    throw new RequestError(413, 'Your saved data exceeds 4 MB. Remove some plans or places and try again.')
  }
  return json
}

export function openAccounts(filename) {
  const db = new DatabaseSync(filename)
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      login TEXT NOT NULL UNIQUE,
      salt BLOB NOT NULL,
      password_hash BLOB NOT NULL,
      starter INTEGER CHECK (starter IN (0, 1)),
      data TEXT CHECK (json_valid(data)),
      created_at INTEGER NOT NULL,
      CHECK ((starter IS NULL) = (data IS NULL))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
    CREATE TABLE IF NOT EXISTS applied_changes (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      change_id TEXT NOT NULL,
      applied_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, change_id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS changes_age ON applied_changes(applied_at);
  `)

  const partners = createPartners(db)
  const sessionQuery = db.prepare(`
    SELECT id, username, starter, data, expires_at FROM sessions
    JOIN users ON sessions.user_id = users.id
    WHERE token_hash = ? AND expires_at > ?
  `)
  const revoke = db.prepare('DELETE FROM sessions WHERE token_hash = ?')
  const insertChange = db.prepare(`
    INSERT INTO applied_changes (user_id, change_id, applied_at)
    VALUES (?, ?, ?) ON CONFLICT DO NOTHING
  `)

  function session(token) {
    if (!token) return null
    const row = sessionQuery.get(digest(token), Date.now())
    if (!row) return null
    const relationships = partners.status(row.id)
    return {
      id: row.id, username: row.username, expiresAt: row.expires_at,
      starter: row.starter === null ? null : Boolean(row.starter),
      data: withHistory(JSON.parse(row.data), row.username),
      ...relationships,
      version: digest(JSON.stringify([row.id, row.expires_at, row.starter, row.data, relationships])),
    }
  }

  async function authenticate(body, register, oldToken) {
    const username = typeof body.username === 'string' ? body.username.trim().normalize('NFKC') : ''
    const { password } = body
    if (!/^[\p{L}\p{M}\p{N}_.-]{3,32}$/u.test(username)) {
      throw new RequestError(400, 'Use 3–32 letters, numbers, periods, underscores or hyphens for your username.')
    }
    if (typeof password !== 'string' || password.length < 12 || password.length > 256 || !password.trim()) {
      throw new RequestError(400, 'Use a password with 12–256 characters.')
    }
    const login = username.toLowerCase()
    const user = !register && db.prepare('SELECT id, salt, password_hash FROM users WHERE login = ?').get(login)
    const salt = user?.salt ?? randomBytes(16)
    const hash = await derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
    if (!register && (!user || !timingSafeEqual(hash, user.password_hash))) {
      throw new RequestError(401, 'Incorrect username or password.')
    }

    return transaction(db, () => {
      const now = Date.now()
      const id = user?.id ?? randomBytes(16).toString('hex')
      if (register) {
        const created = db.prepare(`
          INSERT INTO users (id, username, login, salt, password_hash, created_at)
          VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(login) DO NOTHING
        `).run(id, username, login, salt, hash, now)
        if (!created.changes) throw new RequestError(409, 'That username is taken. Choose another or log in.')
      }
      if (oldToken) revoke.run(digest(oldToken))
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
      db.prepare('DELETE FROM applied_changes WHERE applied_at < ?').run(now - sessionSeconds * 1000)
      const token = randomBytes(32).toString('hex')
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), id, now + sessionSeconds * 1000)
      return { token, account: session(token) }
    })
  }

  function changeAccount(token, action, body) {
    return transaction(db, () => {
      const account = session(token)
      if (!account || account.id !== body.accountId) throw new RequestError(401, 'Please log in again.')
      if (action === 'logout') {
        revoke.run(digest(token))
        return null
      }
      if (action === 'setup') {
        if (account.starter !== null) throw new RequestError(409, 'Setup is complete. Reload to continue.')
        const data = initialData(body.starter, body.legacy)
        db.prepare('UPDATE users SET starter = ?, data = ? WHERE id = ?')
          .run(Number(body.starter), encodeData(data), account.id)
      } else if (action === 'partner') {
        if (account.starter === null) throw new RequestError(409, 'Choose your starting ideas first.')
        partners.update(account, body, encodeData)
      } else {
        if (account.starter === null) throw new RequestError(409, 'Choose your starting ideas first.')
        const { changes } = body
        if (!Array.isArray(changes) || !changes.length || changes.length > 100) {
          throw new InvalidData('Send 1–100 edits at a time.')
        }
        let data = account.data
        for (const change of changes) {
          if (typeof change?.changeId !== 'string' || !/^[a-f0-9]{32}$/.test(change.changeId)) {
            throw new InvalidData('Missing edit ID.')
          }
          // A lost response may cause the same queued edits to arrive again.
          if (insertChange.run(account.id, change.changeId, Date.now()).changes) {
            data = applyChange(data, change, account.starter, account.username)
          }
        }
        partners.save(account.id, account.starter, encodeData(data))
      }
      return session(token)
    })
  }

  return { session, authenticate, changeAccount, close: () => db.close() }
}
