import { DatabaseSync } from 'node:sqlite'
import { randomBytes, randomInt, createHash, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { avatars } from '../src/avatars.js'
import { applyChange, initialData, InvalidData, withHistory } from '../src/changes.js'
import { createPartners } from './partners.js'
import { createCatalog } from './catalog.js'
import { createNotifications } from './notifications.js'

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

function validateAvatar(avatar) {
  if (!avatars.includes(avatar)) throw new RequestError(400, 'Choose an avatar from the list.')
}

function migrateAvatars(db) {
  transaction(db, () => {
    if (db.prepare('PRAGMA table_info(users)').all().some(column => column.name === 'avatar')) return
    db.exec('ALTER TABLE users ADD COLUMN avatar TEXT')
    const assign = db.prepare('UPDATE users SET avatar = ? WHERE id = ?')
    for (const { id } of db.prepare('SELECT id FROM users').all()) {
      assign.run(avatars[randomInt(avatars.length)], id)
    }
  })
}

export function openAccounts(filename, origin) {
  const db = new DatabaseSync(filename)
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      avatar TEXT NOT NULL,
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

  migrateAvatars(db)
  const partners = createPartners(db)
  const catalog = createCatalog(db)
  const notifications = createNotifications(db, process.env.DATEPOP_PUSH_SUBJECT || origin || 'https://localhost')
  const sessionQuery = db.prepare(`
    SELECT id, username, avatar, starter, data, expires_at FROM sessions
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
    const metadata = {
      avatar: row.avatar,
      ...partners.status(row.id), ...catalog.status(row.id),
      ...notifications.status(row.id, digest(token)),
    }
    return {
      id: row.id, username: row.username, expiresAt: row.expires_at,
      starter: row.starter === null ? null : Boolean(row.starter),
      data: withHistory(JSON.parse(row.data), row.username),
      ...metadata,
      version: digest(JSON.stringify([row.id, row.expires_at, row.starter, row.data, metadata])),
    }
  }

  async function authenticate(body, register, oldToken) {
    const username = typeof body.username === 'string' ? body.username.trim().normalize('NFKC') : ''
    const { password, avatar } = body
    if (!/^[\p{L}\p{M}\p{N}_.-]{3,32}$/u.test(username)) {
      throw new RequestError(400, 'Use 3–32 letters, numbers, periods, underscores or hyphens for your username.')
    }
    if (typeof password !== 'string' || password.length < 12 || password.length > 256 || !password.trim()) {
      throw new RequestError(400, 'Use a password with 12–256 characters.')
    }
    if (register) validateAvatar(avatar)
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
          INSERT INTO users (id, username, avatar, login, salt, password_hash, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(login) DO NOTHING
        `).run(id, username, avatar, login, salt, hash, now)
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
      } else if (account.starter === null) {
        throw new RequestError(409, 'Choose your starting ideas first.')
      } else if (action === 'avatar') {
        validateAvatar(body.avatar)
        db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(body.avatar, account.id)
      } else if (action === 'catalog') {
        if (body.action === 'publish' && !account.admin) throw new RequestError(403, 'Admin access required.')
        catalog.update(account, body)
      } else if (action === 'notifications') {
        notifications.update(account, digest(token), body)
        if (['zone', 'introduce'].includes(body.action)) notifications.schedule(Date.now(), account.id)
      } else if (action === 'calendar') {
        // The immediate transaction gives the first opener the only prompt for both partners.
        if (!account.data.calendarPrompt) {
          if (typeof body.nonce !== 'string' || !/^[a-f0-9]{32}$/.test(body.nonce)) throw new InvalidData('Invalid prompt.')
          partners.save(account.id, account.starter, encodeData({ ...account.data, calendarPrompt: body.nonce }))
        }
      } else if (action === 'partner') {
        partners.update(account, body, encodeData)
        if (body.action === 'accept') notifications.schedule(Date.now(), account.id)
      } else if (action === 'changes') {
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
            if (change.type === 'saveSpot' && change.saved) catalog.requirePlace(change.id)
            data = applyChange(data, change, account.starter, account.username, account.partner)
          }
        }
        partners.save(account.id, account.starter, encodeData(data))
        if (changes.some(change => ['plan', 'complete', 'deletePlan', 'event', 'deleteEvent', 'specialDates'].includes(change.type))) {
          notifications.schedule(Date.now(), account.id)
        }
      } else throw new RequestError(404, 'Unknown action.')
      return session(token)
    })
  }

  function readCatalog(token, resource, id, before) {
    const user = token && sessionQuery.get(digest(token), Date.now())
    if (!user || user.starter === null) throw new RequestError(401, 'Please log in again.')
    if (resource === 'photos') {
      const photo = id && catalog.photo(id)
      if (!photo) throw new RequestError(404, 'Photo not found.')
      return photo
    }
    return id ? catalog.comments(id, before) : catalog.list(user.id)
  }

  return {
    session, authenticate, changeAccount, readCatalog, deliver: notifications.deliver,
    schedule: (now = Date.now()) => transaction(db, () => notifications.schedule(now)),
    close() {
      notifications.close()
      db.close()
    },
  }
}
