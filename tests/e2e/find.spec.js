import { expect, test } from '@playwright/test'
import { start } from './helpers.js'

test('find and replace across formatted text', async ({ page }) => {
  const errors = await start(page)
  await page.keyboard.type('cat concat ')
  await page.keyboard.press('Control+b')
  await page.keyboard.type('Cat')
  await page.keyboard.press('Control+f')
  const bar = page.getByRole('search')
  await bar.getByLabel('Find', { exact: true }).fill('cat')
  await expect(bar.locator('.count')).toHaveText('1 of 3')
  await bar.getByLabel('Whole word').check()
  await expect(bar.locator('.count')).toHaveText('1 of 2')
  await bar.getByLabel('Replace with').fill('dog')
  await bar.getByRole('button', { name: 'Replace all' }).click()
  await expect(page.locator('.ProseMirror p')).toHaveText('dog concat dog')
  await expect(page.locator('.ProseMirror strong')).toHaveText('dog')
  expect(errors).toEqual([])
})
