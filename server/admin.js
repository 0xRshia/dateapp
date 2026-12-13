import { DatabaseSync } from 'node:sqlite'
import { homedir } from 'node:os'
import { join } from 'node:path'

const [, , action, username] = process.argv
if (!['grant', 'revoke'].includes(action) || !username) {
  throw new Error('Use node server/admin.js grant|revoke USERNAME')
}
const db = new DatabaseSync(process.env.DATEPOP_DB || join(homedir(), '.datepop', 'development.sqlite'))
try {
  const account = db.prepare('SELECT id, username FROM users WHERE login = ?').get(username.trim().normalize('NFKC').toLowerCase())
  if (!account) throw new Error('Account not found. Register the account before granting access.')
  if (action === 'grant') db.prepare('INSERT OR IGNORE INTO admins VALUES (?)').run(account.id)
  else db.prepare('DELETE FROM admins WHERE user_id = ?').run(account.id)
  console.log('Admin access ' + (action === 'grant' ? 'granted to ' : 'revoked for ') + account.username)
} finally {
  db.close()
}
