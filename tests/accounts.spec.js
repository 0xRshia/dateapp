import { test, expect } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const credentials = () => ({ username: 'date-' + crypto.randomUUID().slice(-12), password: crypto.randomUUID() })

async function signIn(page, user, register = false) {
  await page.goto('/')
  if (register) await button(page, 'Create account').click()
  await page.getByLabel('Username').fill(user.username)
  await page.getByLabel('Password').fill(user.password)
  await button(page, register ? 'Create account' : 'Log in').click()
}

async function signOut(page) {
  await button(page, 'Your account').click()
  await button(page, 'Log out').click()
  await expect(button(page, 'Log in')).toBeVisible()
}

test('empty pool is permanent, private and shared across an account’s devices', async ({ page, browser }) => {
  const first = credentials()
  const second = credentials()
  await signIn(page, first, true)
  await button(page, 'Log out').click()
  await expect(button(page, 'Log in')).toBeVisible()
  await signIn(page, first)
  await button(page, 'Start empty').click()
  await expect(button(page, 'Spin the wheel')).toBeDisabled()
  await button(page, 'Add idea').click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Name').fill('Rooftop stargazing')
  await form.getByRole('textbox', { name: 'New category' }).fill('Night sky')
  await button(form, 'Add idea').click()
  await expect(button(page, 'Idea pool 1')).toBeVisible()
  await signOut(page)

  await signIn(page, second, true)
  await button(page, 'Use 300 ideas').click()
  await expect(button(page, 'Idea pool 300')).toBeVisible()
  await signOut(page)
  const elsewhere = await browser.newPage()
  try {
    await signIn(elsewhere, first)
    await button(elsewhere, 'Idea pool 1').click()
    await expect(elsewhere.getByRole('dialog')).toContainText('Rooftop stargazing')
  } finally {
    await elsewhere.close()
  }
})

test('old browser data moves only with consent', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('datepop.v1', JSON.stringify({
      ideas: [],
      decisions: { 'seed-3': 'saved' },
      plans: [],
      places: [{ id: crypto.randomUUID().replaceAll('-', ''), type: 'Café', name: 'Book café', description: '', instagram: '' }],
    }))
  })
  await signIn(page, credentials(), true)
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  await button(page, 'Start empty').click()
  await expect(button(page, 'Will do 0')).toBeVisible()
  await signOut(page)
  await signIn(page, credentials(), true)
  await page.getByRole('checkbox').check()
  await button(page, 'Use 300 ideas').click()
  await expect(button(page, 'Will do 1')).toBeVisible()
  await expect(button(page, 'Idea pool 299')).toBeVisible()
  await page.getByRole('link', { name: 'Restaurants & cafés' }).click()
  await expect(page.getByText('Book café')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('datepop.v1'))).toBeNull()
})

test('two partners can link on a phone, share history and sync edits in both directions', async ({ page, browser }) => {
  test.setTimeout(75_000)
  const phone = await browser.newPage({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  const a = credentials()
  const b = credentials()
  const sync = { timeout: 12_000 }
  const go = (target, name) => target.getByRole('link', { name }).click()
  try {
    await signIn(page, a, true)
    await button(page, 'Start empty').click()
    await button(page, 'Add idea').click()
    const form = page.getByRole('dialog')
    await form.getByLabel('Name').fill('An evening on the pier')
    await form.getByRole('textbox', { name: 'New category' }).fill('Promenade')
    await button(form, 'Add idea').click()
    await button(page, 'Spin the wheel').click()
    await button(page, 'Skip').click()
    await signIn(phone, b, true)
    await button(phone, 'Use 300 ideas').click()
    await expect(button(phone, 'Idea pool 300')).toBeVisible()

    await button(page, 'Your account').click()
    await page.getByLabel('Partner’s username').fill(b.username)
    await button(page, 'Send invitation').click()
    await expect(form).toContainText('Waiting for ' + b.username)
    await expect(phone.locator('.partner-badge')).toHaveText('1', sync)
    await button(phone, 'Your account').tap()
    await expect(phone.getByRole('dialog')).toContainText(a.username + ' invited you')
    await button(phone, 'Accept & share').tap()
    await expect(phone.getByRole('dialog')).toContainText('Connected with ' + a.username)
    await expect(form).toContainText('Connected with ' + b.username, sync)
    await button(page, 'Close').click()
    await button(phone, 'Close').tap()
    await expect(button(page, 'Idea pool 301')).toBeVisible()
    await button(phone, 'History').tap()
    await expect(phone.getByRole('dialog')).toContainText('An evening on the pier')
    await expect(phone.getByRole('dialog')).toContainText(a.username)
    await expect(phone.getByRole('dialog')).toContainText('Skipped')
    await button(phone, 'Close').tap()

    await button(page, 'History').click()
    await phone.getByLabel('Category').selectOption({ label: 'Promenade' })
    await button(phone, 'Spin the wheel').tap()
    await button(phone, 'Will do').tap()
    await expect(form.getByRole('listitem')).toHaveCount(2, sync)
    await expect(form).toContainText('Will do', sync)
    await expect(form).toContainText(b.username)
    await button(page, 'Close').click()
    await expect(button(page, 'Will do 1')).toBeVisible()
    await go(page, 'Date planner')
    await go(phone, 'Date planner')
    await button(page, 'Add plan').click()
    await page.getByLabel('Plan name').fill('Evening walk')
    await button(page, 'Save plan').click()
    await expect(phone.locator('.block')).toContainText('Evening walk', sync)

    await phone.context().setOffline(true)
    await go(phone, 'Places')
    await button(phone, 'Add place').tap()
    await phone.getByLabel('Name').fill('Café by the pier')
    await phone.getByLabel('Description').fill('Outdoor tables')
    await phone.getByRole('dialog').getByLabel('Type').selectOption('Café')
    await button(phone.getByRole('dialog'), 'Add place').tap()
    await page.getByLabel('Complete Evening walk').check()
    await go(page, 'Restaurants & cafés')
    await phone.context().setOffline(false)
    await expect(page.locator('.place-list')).toContainText('Outdoor tables', sync)
    await go(phone, 'Date planner')
    await expect(phone.locator('.block.done')).toContainText('Evening walk', sync)
    await button(phone, 'Your account').tap()
    await button(phone, 'Disconnect partner').tap()
    await button(phone, 'Disconnect').tap()
    await expect(button(phone, 'Send invitation')).toBeVisible()
    await button(page, 'Your account').click()
    await expect(button(page, 'Send invitation')).toBeVisible(sync)
    await button(page, 'Close').click()
    await expect(page.locator('.place-list')).toContainText('Outdoor tables')
  } finally {
    await phone.close()
  }
})
