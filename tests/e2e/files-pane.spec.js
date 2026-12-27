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
