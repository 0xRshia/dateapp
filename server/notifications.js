import { generateVAPIDKeys, sendNotification } from 'web-push'
import { InvalidData } from '../src/changes.js'
import { pick } from '../src/ideas.js'
import { day, messages, reminders } from './reminders.js'

function subscriptionDetails(subscription) {
  const { endpoint, keys } = subscription ?? {}
  const url = typeof endpoint === 'string' && endpoint.length <= 2048 && URL.canParse(endpoint) && new URL(endpoint)
  // Never send a server-side request to an arbitrary URL supplied by a client.
  const providers = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com']
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.port ||
      !providers.includes(url.hostname) || url.pathname === '/' ||
      typeof keys?.p256dh !== 'string' || !/^[\w-]{87}$/.test(keys.p256dh) ||
      typeof keys?.auth !== 'string' || !/^[\w-]{22}$/.test(keys.auth)) {
    throw new InvalidData('Unsupported push subscription. Try a different browser.')
  }
  return { endpoint: url.href, keys: { p256dh: keys.p256dh, auth: keys.auth } }
}

export function createNotifications(db, subject) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS notification_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      zone TEXT NOT NULL, introduced INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reminder TEXT, title TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL,
      expires INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0, UNIQUE(user_id, reminder)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS inbox ON alerts(user_id, id);
    CREATE TABLE IF NOT EXISTS vapid (
      id INTEGER PRIMARY KEY, publicKey TEXT NOT NULL, privateKey TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS subscriptions (
      session TEXT PRIMARY KEY REFERENCES sessions(token_hash) ON DELETE CASCADE,
      endpoint TEXT NOT NULL UNIQUE, subscription TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS deliveries (
      alert INTEGER NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
      session TEXT NOT NULL REFERENCES subscriptions(session) ON DELETE CASCADE,
      retry INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(alert, session)
    ) STRICT;
  `)
  if (!db.prepare('SELECT 1 FROM vapid WHERE id = 1').get()) {
    const keys = generateVAPIDKeys()
    db.prepare('INSERT OR IGNORE INTO vapid VALUES (1, ?, ?)').run(keys.publicKey, keys.privateKey)
  }
  const vapidDetails = { subject, ...db.prepare('SELECT publicKey, privateKey FROM vapid WHERE id = 1').get() }

  function status(id, session) {
    const settings = db.prepare('SELECT zone, introduced FROM notification_settings WHERE user_id = ?').get(id)
    return {
      introduced: !!settings?.introduced, timeZone: settings?.zone,
      pushKey: vapidDetails.publicKey,
      subscribed: !!db.prepare('SELECT 1 FROM subscriptions WHERE session = ?').get(session),
      alerts: db.prepare(`
        SELECT id, title, body, created, seen FROM alerts WHERE user_id = ? AND expires > ?
        ORDER BY id DESC LIMIT 50
      `).all(id, Date.now()),
    }
  }

  function add(id, { key = null, title, body, expires }, now) {
    const result = db.prepare(`
      INSERT INTO alerts (user_id, reminder, title, body, expires, created)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, reminder) DO NOTHING
    `).run(id, key, title, body, expires, now)
    if (result.changes) db.prepare(`
      INSERT INTO deliveries (alert, session) SELECT ?, s.token_hash FROM sessions s
      JOIN subscriptions p ON p.session = s.token_hash WHERE s.user_id = ? AND s.expires_at > ?
    `).run(result.lastInsertRowid, id, now)
  }

  function update(account, session, { action, timeZone, subscription, partnerId, through }) {
    const { id } = account
    if (action === 'miss') {
      if (!partnerId || account.partner?.id !== partnerId) throw new InvalidData('Connect with your partner first.')
      const { recipient } = db.prepare(`
        SELECT CASE WHEN sender = ? THEN recipient ELSE sender END AS recipient
        FROM partners WHERE id = ? AND connected = 1
      `).get(id, partnerId)
      const now = Date.now()
      add(recipient, {
        title: account.username + ' misses you', body: pick(messages), expires: now + 30 * day,
      }, now)
    } else if (action === 'read' && Number.isSafeInteger(through)) {
      db.prepare('UPDATE alerts SET seen = 1 WHERE user_id = ? AND id <= ?').run(id, through)
    } else if (action === 'zone' || action === 'introduce') {
      if (typeof timeZone !== 'string' || timeZone.length > 100) throw new InvalidData('Invalid time zone.')
      try {
        timeZone = new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions().timeZone
      } catch {
        throw new InvalidData('Invalid time zone.')
      }
      db.prepare(`
        INSERT INTO notification_settings (user_id, zone, introduced) VALUES (?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET zone = excluded.zone, introduced = max(introduced, excluded.introduced)
      `).run(id, timeZone, Number(action === 'introduce'))
    } else if (action === 'subscribe') {
      const details = subscriptionDetails(subscription)
      db.prepare('DELETE FROM subscriptions WHERE endpoint = ? OR session = ?').run(details.endpoint, session)
      db.prepare('INSERT INTO subscriptions VALUES (?, ?, ?)').run(session, details.endpoint, JSON.stringify(details))
    } else if (action === 'unsubscribe') {
      db.prepare('DELETE FROM subscriptions WHERE session = ?').run(session)
    } else throw new InvalidData('Check notification settings.')
  }

  function schedule(now, userId = null) {
    db.prepare('DELETE FROM alerts WHERE expires <= ?').run(now)
    const users = db.prepare(`
      SELECT u.id, n.zone, json_extract(u.data, '$.plans') plans, json_extract(u.data, '$.events') events,
        json_extract(u.data, '$.specialDates') specialDates
      FROM notification_settings n JOIN users u ON n.user_id = u.id
      WHERE ? IS NULL OR u.id = ? OR u.id IN (
        SELECT CASE WHEN sender = ? THEN recipient ELSE sender END FROM partners
        WHERE connected AND (sender = ? OR recipient = ?)
      )
    `)
    for (const user of users.iterate(userId, userId, userId, userId, userId)) {
      const data = { plans: JSON.parse(user.plans), events: JSON.parse(user.events), specialDates: JSON.parse(user.specialDates) }
      const due = new Map(reminders(data, user.zone, now).map(entry => [entry.key, entry]))
      const previous = db.prepare(`
        SELECT id, reminder, body, expires FROM alerts WHERE user_id = ? AND reminder IS NOT NULL
      `).all(user.id)
      for (const alert of previous) {
        const entry = due.get(alert.reminder)
        if (!entry) {
          db.prepare('DELETE FROM alerts WHERE id = ?').run(alert.id)
        } else if (entry.body !== alert.body || entry.expires !== alert.expires) {
          // A rename should update the inbox without sending a second push.
          db.prepare('UPDATE alerts SET body = ?, expires = ? WHERE id = ?').run(entry.body, entry.expires, alert.id)
        }
        due.delete(alert.reminder)
      }
      for (const entry of due.values()) add(user.id, entry, now)
    }
  }

  let closed = false
  let sending = false
  async function deliver() {
    if (sending || closed) return
    sending = true
    try {
      while (!closed) {
        const now = Date.now()
        const row = db.prepare(`
          SELECT a.id, a.expires, a.user_id, d.session, d.attempts, p.subscription
          FROM deliveries d JOIN alerts a ON a.id = d.alert JOIN subscriptions p ON p.session = d.session
          JOIN sessions s ON s.token_hash = d.session
          WHERE a.expires > ? AND s.expires_at > ? AND d.retry <= ? LIMIT 1
        `).get(now, now, now)
        if (!row) break
        const payload = JSON.stringify({ id: row.id, userId: row.user_id })
        try {
          await sendNotification(JSON.parse(row.subscription), payload, {
            vapidDetails, timeout: 10000, TTL: Math.min(3600, Math.ceil((row.expires - now) / 1000)),
          })
        } catch (error) {
          if (closed) break
          if (error.statusCode === 404 || error.statusCode === 410) {
            db.prepare('DELETE FROM subscriptions WHERE session = ? AND subscription = ?').run(row.session, row.subscription)
          } else if (row.attempts < 4) {
            db.prepare('UPDATE deliveries SET retry = ?, attempts = attempts + 1 WHERE alert = ? AND session = ?')
              .run(now + 60000 * 2 ** row.attempts, row.id, row.session)
            continue
          } else console.error('Push delivery failed', error.statusCode ?? error.name)
        }
        if (!closed) db.prepare('DELETE FROM deliveries WHERE alert = ? AND session = ?').run(row.id, row.session)
      }
    } finally {
      sending = false
    }
  }

  return { status, update, schedule, deliver, close: () => { closed = true } }
}
