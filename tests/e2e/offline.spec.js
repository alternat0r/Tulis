import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

test('the app loads and exports to Word with no network', async ({ page, context }) => {
  await start(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.ProseMirror')).toBeVisible()
  await menu(page, 'Help', 'Documentation')
  const picture = page.getByRole('dialog').locator('img').first()
  await expect.poll(() => picture.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  const download = page.waitForEvent('download')
  await menu(page, 'File', 'Download as', 'Word (.docx)')
  expect((await download).suggestedFilename()).toMatch(/\.docx$/)
})
