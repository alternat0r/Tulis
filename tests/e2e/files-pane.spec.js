import { expect, test } from '@playwright/test'
import { start } from './helpers.js'

test('thumbnails list every file and switch between them', async ({ page }) => {
  const errors = await start(page)
  const pane = page.getByRole('complementary', { name: 'Files' })
  await page.getByLabel('Document title').fill('Alpha')
  await page.keyboard.press('Tab')
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('alpha text')
  await expect(pane.locator('li', { hasText: 'Alpha' }).locator('.page-thumbs .thumb-page')).toHaveText('alpha text')

  await pane.getByRole('button', { name: 'New file' }).click()
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('beta text')
  await expect(pane.locator('[aria-current="true"]')).toContainText('Untitled document')

  await pane.getByRole('button', { name: 'Alpha' }).click()
  await expect(page.locator('.ProseMirror')).toHaveText('alpha text')
  await expect(pane.locator('[aria-current="true"]')).toContainText('Alpha')
  // Nothing typed in the other file may be lost by switching away.
  await pane.getByRole('button', { name: 'Untitled document' }).first().click()
  await expect(page.locator('.ProseMirror')).toHaveText('beta text')
  expect(errors).toEqual([])
})

test('lists only the open documents', async ({ page }) => {
  const errors = await start(page)
  const names = page.getByRole('complementary', { name: 'Files' }).locator('.file .name')
  const title = async (value) => {
    await page.getByLabel('Document title').fill(value)
    await page.keyboard.press('Tab')
  }
  await title('Alpha')
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('alpha text')
  await page.getByRole('button', { name: 'New tab' }).click()
  await expect(page.getByLabel('Document title')).toHaveValue('Untitled document')
  await title('Beta')
  await expect(names).toHaveText(['Alpha', 'Beta'])

  // Closing a tab in the background takes its file out of the pane.
  await page.getByRole('button', { name: 'Close Alpha' }).click()
  await expect(names).toHaveText(['Beta'])
  await page.reload()
  await expect(names).toHaveText(['Beta'])
  expect(errors).toEqual([])
})
