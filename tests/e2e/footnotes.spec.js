import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

test('footnotes are numbered and listed after the text', async ({ page }) => {
  const errors = await start(page)
  for (const note of ['First source', 'Second source']) {
    await page.keyboard.type('Claim')
    await menu(page, 'Insert', 'Footnote…')
    await page.getByLabel('Footnote text').fill(note)
    await page.getByRole('button', { name: 'OK' }).click()
  }
  await expect(page.locator('.ProseMirror sup.footnote')).toHaveCount(2)
  await expect(page.locator('.ProseMirror .footnote-list li')).toHaveText(['First source', 'Second source'])
  expect(errors).toEqual([])
})
