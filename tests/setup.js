import { expect } from '@playwright/test'

export async function skipIntro(page) {
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await skipPush(page)
}

export async function skipPush(page) {
  await page.getByRole('dialog', { name: 'Date reminders' }).getByRole('button', { name: /^(Maybe later|Continue)$/ }).click()
  await expect(page.getByRole('dialog', { name: 'Date reminders' })).toBeHidden()
}
