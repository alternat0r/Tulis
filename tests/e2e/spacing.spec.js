import { expect, test } from '@playwright/test'
import { start } from './helpers.js'

test('single line spacing really is tighter than the default', async ({ page }) => {
  const errors = await start(page)
  await page.keyboard.type('one')
  await page.keyboard.press('Shift+Enter')
  await page.keyboard.type('two')
  const paragraph = page.locator('.ProseMirror p')
  const height = async () => (await paragraph.boundingBox()).height
  const normal = await height()
  await page.getByLabel('Line spacing').selectOption('1')
  await expect.poll(height).toBeLessThan(normal - 8)
  await page.getByLabel('Line spacing').selectOption('2')
  await expect.poll(height).toBeGreaterThan(normal + 8)
  expect(errors).toEqual([])
})
