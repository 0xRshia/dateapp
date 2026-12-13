import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { openAccounts } from '../server/database.js'
import { PartnerError } from '../server/partners.js'
import { InvalidData } from '../src/changes.js'

const id = () => crypto.randomUUID().replaceAll('-', '')
const credentials = () => ({ username: 'date-' + id().slice(0, 10), password: crypto.randomUUID() })

test('SQLite persists profiles, isolates accounts and sessions, and commits each edit once', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'datepop-test-'))
  const filename = join(directory, 'accounts.sqlite')
  let db = openAccounts(filename)
  t.after(() => {
    db.close()
    rmSync(directory, { recursive: true })
  })
  const user = credentials()
  const a = await db.authenticate(user, true)
  const b = await db.authenticate(credentials(), true)
  const accountId = a.account.id
  assert.equal(a.account.starter, null)
  assert.throws(() => db.changeAccount(b.token, 'setup', { accountId, starter: true }), { status: 401 })
  assert.throws(() => db.changeAccount(a.token, 'changes', { accountId, changes: [] }), { status: 409 })
  db.changeAccount(a.token, 'setup', { accountId, starter: true })
  db.changeAccount(b.token, 'setup', { accountId: b.account.id, starter: false })
  assert.throws(() => db.changeAccount(a.token, 'setup', { accountId, starter: false }), { status: 409 })

  const choice = { type: 'decision', id: 'seed-3', value: 'saved', changeId: id() }
  const plan = {
    type: 'plan', changeId: id(),
    item: { id: id(), name: 'Walk to the park', date: '2027-01-03', start: 600, end: 660, description: '', done: false },
  }
  const place = {
    type: 'place', changeId: id(),
    item: { id: id(), name: 'Book café', type: 'Café', description: '', instagram: '' },
  }
  const changes = [choice, plan, place]
  assert.throws(() => db.changeAccount(b.token, 'changes', { accountId, changes }), { status: 401 })
  assert.throws(() => db.changeAccount(a.token, 'changes', {
    accountId, changes: [...changes, { ...plan, changeId: id(), item: { ...plan.item, end: 0 } }],
  }), InvalidData)
  assert.equal(db.session(a.token).data.plans.length, 0)
  db.changeAccount(a.token, 'changes', { accountId, changes })
  const otherSession = await db.authenticate(user, false)
  db.changeAccount(otherSession.token, 'changes', {
    accountId, changes: [{ type: 'complete', changeId: id(), id: plan.item.id, done: true }],
  })
  db.changeAccount(a.token, 'changes', { accountId, changes })
  db.close()
  db = openAccounts(filename)
  assert.equal(db.session(a.token).starter, true)
  assert.equal(db.session(a.token).data.plans[0].done, true)
  assert.deepEqual(db.session(a.token).data.places, [place.item])
  assert.deepEqual(db.session(a.token).data.decisions, { 'seed-3': 'saved' })
  assert.equal(db.session(b.token).starter, false)
  assert.deepEqual(db.session(b.token).data, { ideas: [], decisions: {}, plans: [], places: [], history: [] })
  db.changeAccount(a.token, 'logout', { accountId })
  assert.equal(db.session(a.token), null)
  assert.equal(db.session(otherSession.token).id, accountId)
  await assert.rejects(db.authenticate({ ...user, username: user.username.toUpperCase() }, true), { status: 409 })
  await assert.rejects(db.authenticate({ ...user, password: crypto.randomUUID() }, false), { status: 401 })
})

test('only an invited partner can merge, share and disconnect two accounts', async t => {
  const db = openAccounts(':memory:')
  t.after(() => db.close())
  async function create() {
    const { token, account } = await db.authenticate(credentials(), true)
    const post = (action, body) => db.changeAccount(token, action, { accountId: account.id, ...body })
    post('setup', { starter: true })
    return {
      username: account.username,
      read: () => db.session(token),
      edit: (...changes) => post('changes', { changes }),
      invite: username => post('partner', { action: 'invite', username }),
      respond: (action, id) => post('partner', { action, id }),
    }
  }
  const a = await create()
  const b = await create()
  const c = await create()
  const plan = { id: id(), name: 'Film', date: '2027-01-03', start: 1080, end: 1215, description: '', done: false }
  const place = { id: id(), name: 'Brunch', type: 'Restaurant', instagram: '', description: '' }
  const choice = { id: 'seed-3', type: 'decision' }
  a.edit({ ...choice, value: 'saved', changeId: id() }, { type: 'plan', item: plan, changeId: id() })
  b.edit({ ...choice, value: 'deleted', changeId: id() }, { type: 'place', item: place, changeId: id() })
  assert.throws(() => a.invite(a.username), PartnerError)
  const canceled = a.invite(b.username).invites[0].id
  a.respond('dismiss', canceled)
  assert.throws(() => b.respond('accept', canceled), PartnerError)
  const declined = a.invite(b.username).invites[0].id
  b.respond('dismiss', declined)
  assert.equal(a.read().invites.length, 0)
  const before = b.read().version
  const request = a.invite(b.username.toUpperCase()).invites[0]
  assert.notEqual(b.read().version, before)
  assert.deepEqual(b.read().invites, [{ id: request.id, username: a.username, outgoing: false }])
  assert.throws(() => a.respond('accept', request.id), PartnerError)
  assert.throws(() => b.invite(a.username), PartnerError)
  assert.throws(() => c.respond('accept', request.id), PartnerError)
  const another = c.invite(b.username).invites[0]
  assert.equal(b.read().data.plans.length, 0)
  assert.equal(a.read().data.places.length, 0)
  b.respond('accept', request.id)
  assert.throws(() => b.respond('accept', another.id), PartnerError)
  assert.throws(() => c.invite(a.username), PartnerError)
  assert.throws(() => c.respond('disconnect', request.id), PartnerError)
  assert.equal(c.read().invites.length, 0)
  const shared = a.read()
  assert.equal(shared.partner.username, b.username)
  assert.equal(b.read().partner.username, a.username)
  assert.deepEqual(shared.data, b.read().data)
  assert.deepEqual(shared.data.places, [place])
  assert.deepEqual(shared.data.plans, [plan])
  assert.deepEqual(shared.data.decisions, { 'seed-3': 'saved' })
  assert.equal(shared.data.history.length, 2)

  const spin = { type: 'spin', id: 'seed-1', changeId: id(), by: b.username }
  const skip = { type: 'decision', id: spin.id, spinId: spin.changeId, value: 'skipped', changeId: id() }
  a.edit(spin)
  assert.throws(() => b.edit(skip), InvalidData)
  b.edit({ type: 'complete', id: plan.id, done: true, changeId: id() })
  a.edit(skip)
  a.edit(spin, skip)
  assert.equal(b.read().data.history[0].by, a.username)
  assert.equal(b.read().data.history[0].result, 'skipped')
  assert.equal(b.read().data.history.length, 3)
  assert.equal(a.read().data.plans[0].done, true)
  assert.deepEqual(a.read().data, b.read().data)
  assert.equal(c.read().data.history.length, 0)
  a.respond('disconnect', request.id)
  assert.equal(b.read().partner, null)
  assert.deepEqual(a.read().data, b.read().data)
  b.edit({ type: 'deletePlace', id: place.id, changeId: id() })
  assert.equal(b.read().data.places.length, 0)
  assert.deepEqual(a.read().data.places, [place])
  b.respond('accept', a.invite(b.username).invites[0].id)
  assert.equal(b.read().data.plans.length, 1)
  assert.equal(b.read().data.history.length, 3)
  assert.throws(() => a.respond('disconnect', request.id), PartnerError)
})
