import { openAccounts, RequestError, sessionSeconds } from './database.js'
import { InvalidData } from '../src/changes.js'
import { PartnerError } from './partners.js'

async function readJson(req, limit) {
  const chunks = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    if (length > limit) throw new RequestError(413, 'Request too large.')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString())
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch {
    // All endpoints expect a JSON object.
  }
  throw new RequestError(400, 'Invalid request.')
}

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(JSON.stringify(body))
}

function loginLimit() {
  const buckets = new Map()
  return key => {
    const now = Date.now()
    const bucket = buckets.get(key)
    if (!bucket || bucket.until <= now) {
      if (buckets.size >= 10000) {
        for (const [id, entry] of buckets) if (entry.until <= now) buckets.delete(id)
        if (buckets.size >= 10000) throw new RequestError(429, 'Please try again later.')
      }
      buckets.set(key, { count: 1, until: now + 60000 })
    } else if (++bucket.count > 15) {
      throw new RequestError(429, 'Too many attempts. Try again in a minute.')
    }
  }
}

export function createApi({ filename, origin }) {
  const accounts = openAccounts(filename, origin)
  const deliver = () => accounts.deliver().catch(error => console.error('Push queue error', error.name))
  function tick() {
    try {
      accounts.schedule()
      deliver()
    } catch (error) {
      console.error('Reminder scheduler error', error.name)
    }
  }
  tick()
  const timer = setInterval(tick, 30_000)
  timer.unref()
  const limit = loginLimit()
  let hashing = 0
  const cookieName = origin ? '__Host-datepop' : 'datepop-dev'
  const cookie = (value, age) =>
    `${cookieName}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${origin ? '; Secure' : ''}`

  async function handle(req, res) {
    const pair = req.headers.cookie?.split(/;\s*/).find(entry => entry.startsWith(cookieName + '='))
    const token = pair?.slice(cookieName.length + 1)
    if (req.method === 'GET' && req.url === '/api/session') {
      const account = accounts.session(token)
      if (account) {
        const tag = '"' + account.version + '"'
        res.setHeader('ETag', tag)
        if (req.headers['if-none-match'] === tag) return send(res, 304, null)
      }
      return send(res, 200, account)
    }
    if (req.method === 'GET') {
      const resource = req.url.match(/^\/api\/(catalog|photos)(?:\/([a-f0-9]{32})(?:\?before=(\d{1,15}))?)?$/)
      if (resource) {
        const [, name, id, before] = resource
        const result = accounts.readCatalog(token, name, id, before && Number(before))
        if (name === 'catalog') return send(res, 200, result)
        res.writeHead(200, {
          'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; sandbox",
        })
        return res.end(result)
      }
    }
    const match = req.url.match(/^\/api\/(register|login|logout|setup|avatar|changes|partner|catalog|calendar|notifications)$/)
    if (req.method !== 'POST' || !match) throw new RequestError(404, 'Unknown endpoint.')
    const expected = origin || 'http://' + req.headers.host
    if (req.headers.origin !== expected || req.headers['content-type']?.split(';')[0] !== 'application/json') {
      throw new RequestError(403, 'Use Datepop to submit changes.')
    }
    const action = match[1]
    if (action === 'register' || action === 'login') {
      const body = await readJson(req, 4096)
      // Production Nginx overwrites X-Real-IP. The API listens only on loopback.
      limit('ip:' + ((origin && req.headers['x-real-ip']) || req.socket.remoteAddress))
      limit('user:' + String(body.username).trim().normalize('NFKC').toLowerCase().slice(0, 64))
      if (hashing >= 4) throw new RequestError(429, 'Please try again in a moment.')
      hashing++
      try {
        const result = await accounts.authenticate(body, action === 'register', token)
        res.setHeader('Set-Cookie', cookie(result.token, sessionSeconds))
        return send(res, 200, result.account)
      } finally {
        hashing--
      }
    }

    if (!token) throw new RequestError(401, 'Please log in again.')
    const body = await readJson(req, ['changes', 'setup', 'catalog'].includes(action) ? 5 * 1024 * 1024 : 8192)
    if (action === 'partner' && body.action === 'invite') limit('invite:' + token)
    if (action === 'notifications' && body.action === 'miss') limit('miss:' + token)
    if (action === 'catalog' && body.action === 'comment') limit('comment:' + token)
    const account = accounts.changeAccount(token, action, body)
    if (action === 'logout') res.setHeader('Set-Cookie', cookie('', 0))
    send(res, 200, account)
    deliver()
  }

  return {
    close() {
      clearInterval(timer)
      accounts.close()
    },
    handler(req, res) {
      handle(req, res).catch(error => {
        if (error instanceof PartnerError) return send(res, 409, { error: error.message })
        if (error instanceof RequestError || error instanceof InvalidData) {
          return send(res, error.status ?? 400, { error: error.message })
        }
        console.error('Datepop API error', error.code ?? error.name)
        send(res, 500, { error: 'Couldn’t complete that request. Please try again.' })
      })
    },
  }
}
