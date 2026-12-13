import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { openAccounts } from '../server/database.js'
import { day, messages, reminders } from '../server/reminders.js'
import { occurrence } from '../src/calendar.js'
import { InvalidData } from '../src/changes.js'

const id = () => crypto.randomUUID().replaceAll('-', '')
async function member(db) {
  const username = 'dates-' + id().slice(-10)
  const { token, account } = await db.authenticate({ username, password: crypto.randomUUID(), avatar: 'koala' }, true)
  const post = (action, body) => db.changeAccount(token, action, { accountId: account.id, ...body })
  post('setup', { starter: false })
  return {
    username, token, post,
    read: () => db.session(token),
    edit: (...edits) => post('changes', { changes: edits.map(edit => ({ changeId: id(), ...edit })) }),
  }
}

test('reminders cover the next 24 hours, local midnight and annual dates across years', () => {
  const now = Date.parse('2027-02-13T08:30:00Z')
  const plan = { name: 'Walk', date: '2027-02-14', start: 720 }
  const data = {
    plans: [
      { ...plan, id: 'due' }, { ...plan, id: 'late', start: 721 }, { ...plan, id: 'done', done: true },
      { ...plan, id: 'now', date: '2027-02-13' },
    ],
    events: [{ name: 'Baking class', date: plan.date, id: 'class' }],
    specialDates: { anniversary: '2020-02-14', birthdays: [{ username: 'River', date: '2000-02-14' }] },
  }
  const due = reminders(data, 'Asia/Tehran', now)
  assert.equal(due.length, 5)
  assert.ok(due.some(alert => alert.body.includes('Valentine’s Day')))
  assert.ok(due.some(alert => alert.body.includes('River’s birthday')))
  assert.ok(due.some(alert => alert.body.includes('Our anniversary')))
  assert.ok(due.some(alert => alert.body.includes('Baking class')))
  assert.equal(due.find(alert => alert.key.startsWith('plan/due/')).expires, now + day)
  const leap = { date: '2024-02-29', yearly: true }
  assert.equal(occurrence(leap, '2023'), null)
  assert.equal(occurrence(leap, '2027'), '2027-02-28')
  assert.equal(occurrence(leap, '2028'), '2028-02-29')
  const stop = Date.parse('2027-03-14T04:30:00Z')
  const next = reminders({ plans: [{ ...plan, date: '2027-03-15', start: 0 }] }, 'America/New_York', stop)
  assert.equal(next[0].expires, Date.parse('2027-03-15T04:00:00Z'))
})

test('one shared setup, separate inboxes, deduplicated and updated reminders, and partner-only notes', async t => {
  const db = openAccounts(':memory:')
  t.after(() => db.close())
  const a = await member(db)
  const b = await member(db)
  const intro = { action: 'introduce', timeZone: 'UTC' }
  assert.equal(a.post('notifications', intro).introduced, true)
  assert.equal(b.read().introduced, false)
  b.post('notifications', intro)
  assert.throws(() => a.post('notifications', { ...intro, timeZone: 'Unknown' }), InvalidData)
  assert.throws(() => a.post('notifications', { action: 'subscribe', subscription: { endpoint: 'https://localhost/' } }), InvalidData)

  const invitation = a.post('partner', { action: 'invite', username: b.username }).invites[0]
  const note = { action: 'miss', partnerId: invitation.id }
  assert.throws(() => a.post('notifications', note), InvalidData)
  b.post('partner', { action: 'accept', id: invitation.id })
  const nonce = id()
  assert.equal(a.post('calendar', { nonce }).data.calendarPrompt, nonce)
  assert.equal(b.post('calendar', { nonce: id() }).data.calendarPrompt, nonce)
  a.edit({ type: 'specialDates', anniversary: '2010-03-04', birthday: '2000-02-29', partnerBirthday: '1997-01-03' })
  assert.equal(b.read().data.specialDates.birthdays[1].username, b.username)
  assert.throws(() => a.edit({ type: 'event', item: { id: id(), name: 'Invalid', date: '2027-02-29', yearly: true, description: '' } }), InvalidData)

  const now = Date.now()
  const date = new Date(now + 3600000)
  const start = date.getUTCHours() * 60 + date.getUTCMinutes()
  const plan = { id: id(), date: date.toISOString().slice(0, 10), start, end: start + 1, name: 'Picnic', done: false, description: '' }
  a.edit({ type: 'plan', item: plan })
  const findPlan = account => account.read().alerts.filter(alert => alert.title === 'Upcoming plan')
  const original = findPlan(b)[0]
  assert.equal(findPlan(a).length, 1)
  b.post('notifications', { action: 'read', through: original.id })
  a.edit({ type: 'plan', item: { ...plan, name: 'Picnic in the park' } })
  db.schedule(now)
  assert.equal(findPlan(b).length, 1)
  assert.equal(findPlan(b)[0].id, original.id)
  assert.match(findPlan(b)[0].body, /Picnic in the park/)
  assert.equal(findPlan(b)[0].seen, 1)
  assert.equal(findPlan(a)[0].seen, 0)
  b.edit({ type: 'complete', id: plan.id, done: true })
  assert.deepEqual(findPlan(a), [])
  assert.deepEqual(findPlan(b), [])

  assert.equal(new Set(messages).size, 20)
  a.post('notifications', note)
  assert.ok(messages.includes(b.read().alerts[0].body))
  assert.equal(b.read().alerts[0].title, a.username + ' misses you')
  assert.ok(!a.read().alerts.some(alert => messages.includes(alert.body)))
  a.post('partner', { action: 'disconnect', id: invitation.id })
  assert.throws(() => a.post('notifications', note), InvalidData)
})

test('only admins publish and edit places, votes are per account, and saves are private to the couple', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'datepop-catalog-'))
  const filename = join(dir, 'test.sqlite')
  const db = openAccounts(filename)
  t.after(() => { db.close(); rmSync(dir, { recursive: true }) })
  const a = await member(db)
  const b = await member(db)
  const c = await member(db)
  const item = { name: 'Book café', type: 'Café', description: 'Books and coffee', menus: ['https://datepop.example/menu'], photos: [] }
  const publish = { action: 'publish', item }
  assert.throws(() => db.readCatalog(null, 'catalog'), { status: 401 })
  assert.throws(() => b.edit({ type: 'saveSpot', id: id(), saved: true }), InvalidData)
  assert.throws(() => b.post('catalog', publish), { status: 403 })
  execFileSync(process.execPath, ['server/admin.js', 'grant', a.username], { env: { ...process.env, DATEPOP_DB: filename } })
  for (const fields of [{ menus: [] }, { menus: ['javascript:alert()'] }, { location: 'http://datepop.example' },
    { photos: ['data:image/jpeg;base64,abc'] }, { instagram: 'datepop.example/instagram' }]) {
    assert.throws(() => a.post('catalog', { ...publish, item: { ...item, ...fields } }), InvalidData)
  }
  a.post('catalog', publish)
  const list = member => db.readCatalog(member.token, 'catalog')
  const spot = list(b)[0].id
  assert.throws(() => b.post('catalog', { ...publish, id: spot }), { status: 403 })
  b.post('catalog', { action: 'vote', id: spot, vote: 1 })
  b.post('catalog', { action: 'vote', id: spot, vote: -1 })
  assert.equal(list(b)[0].likes, 0)
  assert.equal(list(b)[0].dislikes, 1)
  assert.equal(list(c)[0].vote, 0)
  b.post('catalog', { action: 'comment', id: spot, comment: 'Try the tea.' })
  assert.equal(db.readCatalog(c.token, 'catalog', spot)[0].username, b.username)
  b.post('avatar', { avatar: 'owl' })
  assert.equal(db.readCatalog(c.token, 'catalog', spot)[0].avatar, 'owl')
  b.edit({ type: 'saveSpot', id: spot, saved: true })
  const invite = a.post('partner', { action: 'invite', username: b.username }).invites[0]
  b.post('partner', { action: 'accept', id: invite.id })
  assert.deepEqual(a.read().data.savedSpots, [spot])
  assert.equal(c.read().data.savedSpots, undefined)
  assert.equal(b.read().admin, false)
  a.edit({ type: 'saveSpot', id: spot, saved: false })
  assert.deepEqual(b.read().data.savedSpots, [])
})
