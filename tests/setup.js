import { expect } from '@playwright/test'

export async function chooseDate(page, label, date) {
  await page.getByRole('button', { name: label, exact: true }).click()
  const picker = page.getByRole('dialog', { name: 'Choose date' })
  await picker.getByLabel('Year', { exact: true }).fill(date.slice(0, 4))
  await picker.getByLabel('Month', { exact: true }).selectOption(date.slice(5, 7))
  const name = new Date(date + 'T12:00').toLocaleDateString('en-US', { dateStyle: 'long' })
  await picker.getByRole('button', { name, exact: true }).click()
  await expect(picker).toBeHidden()
}

export async function skipIntro(page) {
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await skipPush(page)
}

export async function skipPush(page) {
  await page.getByRole('dialog', { name: 'Date reminders' }).getByRole('button', { name: /^(Maybe later|Continue)$/ }).click()
  await expect(page.getByRole('dialog', { name: 'Date reminders' })).toBeHidden()
}
