import { expect, test } from '@playwright/test'
import { start } from './helpers.js'

test('the left pane shows only the pages of the document on screen', async ({ page }) => {
  const errors = await start(page)
  const pane = page.getByRole('complementary', { name: 'Pages' })
  const thumbs = pane.locator('.thumb-page')
  await page.keyboard.type('alpha text')
  await expect(thumbs).toHaveText(['alpha text'])

  await page.getByRole('button', { name: 'New tab' }).click()
  await expect(page.getByRole('tab')).toHaveCount(2)
  await expect(page.locator('.ProseMirror')).toHaveText('')
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('beta text')
  await expect(thumbs).toHaveText(['beta text'])
  // Nothing about other files: no names and no buttons besides the pages.
  await expect(pane.getByRole('button')).toHaveCount(1)
  await expect(pane).not.toContainText('Untitled')

  await page.getByRole('tab').first().click()
  await expect(thumbs).toHaveText(['alpha text'])
  expect(errors).toEqual([])
})
