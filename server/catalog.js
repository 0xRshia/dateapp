import { randomBytes } from 'node:crypto'
import { InvalidData } from '../src/changes.js'
import { instagramUrl } from '../src/ideas.js'
import { maxPhotos, placeTypes, webLink } from '../src/catalog.js'

const newId = () => randomBytes(16).toString('hex')

function checkedText(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new InvalidData('Check the text and try again.')
  }
  return value.trim()
}

function checkedLink(value) {
  const link = webLink(checkedText(value, 2048))
  if (!link) throw new InvalidData('Use a valid HTTPS link.')
  return link
}

function details(item) {
  if (!placeTypes.includes(item?.type)) throw new InvalidData('Choose a type of place.')
  const instagram = instagramUrl(item.instagram ? checkedText(item.instagram, 2048) : '')
  if (instagram === null || instagram.length > 2048) throw new InvalidData('Use an instagram.com link.')
  const needsMenu = ['Restaurant', 'Café'].includes(item.type)
  const menus = needsMenu ? item.menus : []
  if (!Array.isArray(menus) || menus.length > 5 || (needsMenu && !menus.length)) {
    throw new InvalidData('Add 1–5 menu links for a restaurant or café.')
  }
  return {
    name: checkedText(item.name, 120), description: checkedText(item.description, 2000),
    type: item.type, menus: menus.map(checkedLink), instagram,
    location: item.location ? checkedLink(item.location) : '',
  }
}

export function createCatalog(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE
    ) STRICT;
    CREATE TABLE IF NOT EXISTS catalog (
      id TEXT PRIMARY KEY, details TEXT NOT NULL, created INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS photos (
      id TEXT PRIMARY KEY, place_id TEXT NOT NULL REFERENCES catalog(id) ON DELETE CASCADE,
      jpeg BLOB NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS photos_place ON photos(place_id);
    CREATE TABLE IF NOT EXISTS votes (
      place_id TEXT NOT NULL REFERENCES catalog(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      vote INTEGER NOT NULL CHECK(vote IN (-1, 1)), PRIMARY KEY(place_id, user_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY, place_id TEXT NOT NULL REFERENCES catalog(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL, created INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS by_place ON comments(place_id, id);
    CREATE TABLE IF NOT EXISTS catalog_version (revision INTEGER NOT NULL) STRICT;
    INSERT INTO catalog_version SELECT 0 WHERE NOT EXISTS (SELECT 1 FROM catalog_version);
  `)

  function status(id) {
    return {
      admin: !!db.prepare('SELECT 1 FROM admins WHERE user_id = ?').get(id),
      catalogVersion: db.prepare('SELECT revision FROM catalog_version').get().revision,
    }
  }

  function list(userId) {
    return db.prepare(`
      SELECT c.id, c.details, count(v.vote) FILTER (WHERE v.vote = 1) likes,
        count(v.vote) FILTER (WHERE v.vote = -1) dislikes,
        coalesce(max(v.vote) FILTER (WHERE v.user_id = ?), 0) vote,
        (SELECT count(*) FROM comments WHERE place_id = c.id) comments
      FROM catalog c LEFT JOIN votes v ON v.place_id = c.id
      GROUP BY c.id ORDER BY c.created DESC, c.id
    `).all(userId).map(({ details, ...row }) => ({ ...row, ...JSON.parse(details) }))
  }

  function comments(id, before) {
    return db.prepare(`
      SELECT c.id, u.username, u.avatar, c.body, c.created FROM comments c JOIN users u ON u.id = c.user_id
      WHERE c.place_id = ? AND c.id < ? ORDER BY c.id DESC LIMIT 50
    `).all(id, before ?? Number.MAX_SAFE_INTEGER)
  }

  function photo(id) {
    return db.prepare('SELECT jpeg FROM photos WHERE id = ?').get(id)?.jpeg
  }

  function publish(id, item) {
    const record = details(item)
    if (!Array.isArray(item.photos) || item.photos.length > maxPhotos) {
      throw new InvalidData('Choose up to eight photos.')
    }
    const existing = db.prepare('SELECT id FROM photos WHERE place_id = ?').all(id)
    const images = []
    record.photos = item.photos.map(value => {
      if (typeof value !== 'string') throw new InvalidData('Invalid photo.')
      if (existing.some(row => value === '/api/photos/' + row.id)) return value
      const prefix = 'data:image/jpeg;base64,'
      if (!value.startsWith(prefix)) return checkedLink(value)
      const bytes = Buffer.from(value.slice(prefix.length), 'base64')
      if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) {
        throw new InvalidData('Upload a JPEG photo.')
      }
      const photoId = newId()
      images.push({ photoId, bytes })
      return '/api/photos/' + photoId
    })
    db.prepare(`
      INSERT INTO catalog VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET details = excluded.details
    `).run(id, JSON.stringify(record), Date.now())
    for (const row of existing) {
      if (!record.photos.includes('/api/photos/' + row.id)) db.prepare('DELETE FROM photos WHERE id = ?').run(row.id)
    }
    for (const { photoId, bytes } of images) db.prepare('INSERT INTO photos VALUES (?, ?, ?)').run(photoId, id, bytes)
  }

  function requirePlace(id) {
    if (typeof id !== 'string' || !db.prepare('SELECT 1 FROM catalog WHERE id = ?').get(id)) {
      throw new InvalidData('Place not found.')
    }
  }

  function update(account, { action, id, item, vote, comment }) {
    if (id !== undefined) requirePlace(id)
    if (action === 'publish' && account.admin) {
      publish(id ?? newId(), item)
    } else if (action === 'comment' && id) {
      db.prepare('INSERT INTO comments (place_id, user_id, body, created) VALUES (?, ?, ?, ?)')
        .run(id, account.id, checkedText(comment, 1000), Date.now())
    } else if (action === 'vote' && id && [1, -1, 0].includes(vote)) {
      if (!vote) db.prepare('DELETE FROM votes WHERE place_id = ? AND user_id = ?').run(id, account.id)
      else db.prepare(`
        INSERT INTO votes VALUES (?, ?, ?) ON CONFLICT(place_id, user_id) DO UPDATE SET vote = excluded.vote
      `).run(id, account.id, vote)
    } else throw new InvalidData('This action is unavailable.')
    db.exec('UPDATE catalog_version SET revision = revision + 1')
  }

  return { status, list, comments, photo, update, requirePlace }
}
