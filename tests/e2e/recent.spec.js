import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

test('the main page lists the 20 most recent documents and keeps the rest', async ({ page }) => {
  const errors = await start(page)
  const chooser = page.waitForEvent('filechooser')
  await menu(page, 'File', 'Open a file…')
  await (await chooser).setFiles(Array.from({ length: 22 }, (_, i) =>
    ({ name: `file ${i + 1}.txt`, mimeType: 'text/plain', buffer: Buffer.from(`text ${i + 1}`) })))
  await expect(page.getByRole('tab')).toHaveCount(22)

  await page.getByRole('button', { name: 'Documents' }).click()
  const home = page.getByRole('region', { name: 'Documents' })
  const names = home.locator('li b')
  await expect(names).toHaveCount(20)
  await expect(names.first()).toHaveText('file 22')
  await expect(home).toContainText('2 older documents are kept')
  await expect(home.getByRole('button', { name: /^file 1 Edited/ })).toHaveCount(0)

  // An older one is still there, and opening it makes it recent again.
  await home.getByLabel('Search documents').fill('file 1')
  await home.getByRole('button', { name: /^file 1 Edited/ }).click()
  await expect(page.locator('.ProseMirror')).toHaveText('text 1')
  await page.getByRole('button', { name: 'Documents' }).click()
  await home.getByLabel('Search documents').fill('')
  await expect(names.first()).toHaveText('file 1')
  await expect(names).toHaveCount(20)
  expect(errors).toEqual([])
})
