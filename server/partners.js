import { randomBytes } from 'node:crypto'
import { withHistory } from '../src/changes.js'
import { mergeSpecialDates } from '../src/calendar.js'

const inviteLifetime = 24 * 60 * 60 * 1000

function combine(first, second) {
  const ids = new Set(first.map(item => item.id))
  return [...first, ...second.filter(item => !ids.has(item.id))]
}

function mergeData(account, other) {
  const left = account.data
  const right = other.data
  const decisions = { ...left.decisions, ...right.decisions }
  for (const [id, value] of Object.entries(left.decisions)) {
    if (value === 'saved') decisions[id] = value
  }
  return {
    decisions,
    completedIdeas: [...new Set([...(left.completedIdeas ?? []), ...(right.completedIdeas ?? [])])],
    ideas: combine(left.ideas, right.ideas),
    places: combine(left.places, right.places),
    plans: combine(left.plans, right.plans),
    events: combine(left.events ?? [], right.events ?? []),
    savedSpots: [...new Set([...(left.savedSpots ?? []), ...(right.savedSpots ?? [])])],
    specialDates: mergeSpecialDates(account, other),
    calendarPrompt: left.calendarPrompt ?? right.calendarPrompt,
    history: combine(left.history ?? [], right.history ?? []).sort((a, b) => b.at - a.at),
  }
}

export class PartnerError extends Error {}

export function createPartners(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS partners (
      id TEXT PRIMARY KEY,
      sender TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      recipient TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      connected INTEGER NOT NULL DEFAULT 0 CHECK (connected IN (0,1)),
      CHECK (sender <> recipient)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS partner_inbox ON partners(recipient);
    CREATE UNIQUE INDEX IF NOT EXISTS connected_recipient ON partners(recipient) WHERE connected = 1;
  `)
  const relationships = db.prepare(`
    SELECT p.id, other.username, other.avatar, p.sender = ? AS outgoing, p.connected
    FROM partners p
    JOIN users other ON other.id = CASE WHEN p.sender = ? THEN p.recipient ELSE p.sender END
    WHERE (p.sender = ? OR p.recipient = ?) AND (p.connected OR p.created_at > ?)
    ORDER BY p.created_at DESC
  `)

  function status(id) {
    const rows = relationships.all(id, id, id, id, Date.now() - inviteLifetime)
    const partner = rows.find(row => row.connected)
    return {
      partner: partner ? { id: partner.id, username: partner.username, avatar: partner.avatar } : null,
      invites: rows.filter(row => !row.connected).map(row => ({
        id: row.id, username: row.username, avatar: row.avatar, outgoing: Boolean(row.outgoing),
      })),
    }
  }

  // Inside the same immediate transaction as the authenticated user's update,
  // keep both copies identical so disconnect can stop sharing without losing data.
  const saveBoth = db.prepare(`
    UPDATE users SET starter = ?, data = ?
    WHERE id = ? OR id IN (
      SELECT CASE WHEN sender = ? THEN recipient ELSE sender END FROM partners
      WHERE connected = 1 AND (sender = ? OR recipient = ?)
    )
  `)

  function save(id, starter, json) {
    saveBoth.run(Number(starter), json, id, id, id, id)
  }

  function invite(account, username) {
    const login = typeof username === 'string' ? username.trim().normalize('NFKC').toLowerCase() : ''
    const recipient = db.prepare('SELECT id FROM users WHERE login = ? AND starter IS NOT NULL').get(login)
    if (!recipient) throw new PartnerError('Check the username and make sure your partner has finished setup.')
    if (recipient.id === account.id) throw new PartnerError('Enter your partner’s username.')
    if (account.invites.some(row => row.outgoing)) throw new PartnerError('Cancel your pending invitation first.')
    if (account.invites.some(row => row.username.toLowerCase() === login)) {
      throw new PartnerError('Your partner already invited you. Accept their invitation below.')
    }
    const target = status(recipient.id)
    if (target.partner) throw new PartnerError('This account is already connected.')
    if (target.invites.length >= 20) throw new PartnerError('This account has too many pending invitations.')
    db.prepare('INSERT INTO partners (id, sender, recipient, created_at) VALUES (?, ?, ?, ?)')
      .run(randomBytes(16).toString('hex'), account.id, recipient.id, Date.now())
  }

  function update(account, body, encodeData) {
    const { action, id, username } = body
    db.prepare('DELETE FROM partners WHERE connected = 0 AND created_at <= ?').run(Date.now() - inviteLifetime)
    if (action === 'disconnect' && account.partner?.id === id && id) {
      db.prepare('DELETE FROM partners WHERE id = ?').run(id)
      return
    }
    if (account.partner) throw new PartnerError('Check your current connection and try again.')
    if (action === 'invite') return invite(account, username)
    const request = account.invites.find(row => row.id === id)
    if (!request) throw new PartnerError('This invitation is no longer available.')
    if (action === 'dismiss') {
      db.prepare('DELETE FROM partners WHERE id = ? AND connected = 0').run(id)
      return
    }
    if (action !== 'accept' || request.outgoing) throw new PartnerError('Only the recipient can accept this invitation.')

    const other = db.prepare(`
      SELECT u.id, u.data, u.starter FROM users u JOIN partners p ON u.id = p.sender
      WHERE p.id = ? AND p.recipient = ? AND p.connected = 0
    `).get(id, account.id)
    if (!other || status(other.id).partner) throw new PartnerError('This invitation is no longer available.')
    const merged = mergeData(account, {
      username: request.username, data: withHistory(JSON.parse(other.data), request.username),
    })
    db.prepare('UPDATE partners SET connected = 1 WHERE id = ?').run(id)
    db.prepare(`
      DELETE FROM partners WHERE connected = 0 AND (sender IN (?, ?) OR recipient IN (?, ?))
    `).run(account.id, other.id, account.id, other.id)
    save(account.id, account.starter || other.starter, encodeData(merged))
  }

  return { status, save, update }
}
