import { createServer } from 'node:http'
import { createApi } from './api.js'

const { DATEPOP_DB: filename, DATEPOP_ORIGIN: origin, PORT = '3187' } = process.env
if (!filename || !origin || new URL(origin).protocol !== 'https:' || new URL(origin).origin !== origin) {
  throw new Error('Set DATEPOP_DB and DATEPOP_ORIGIN (an HTTPS origin without a trailing slash).')
}

process.umask(0o077)
const api = createApi({ filename, origin })
const server = createServer(api.handler)
server.listen(Number(PORT), '127.0.0.1')
server.on('close', api.close)
process.on('SIGTERM', () => server.close())
process.on('SIGINT', () => server.close())
