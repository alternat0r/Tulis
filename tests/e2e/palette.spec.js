import { expect, test } from '@playwright/test'
import { start } from './helpers.js'

test('the command palette runs a command', async ({ page }) => {
  const errors = await start(page)
  await page.keyboard.type('Hello')
  await page.keyboard.press('Control+Shift+P')
  await page.getByLabel('Command', { exact: true }).fill('align center')
  await page.keyboard.press('Enter')
  await expect(page.locator('.ProseMirror p')).toHaveCSS('text-align', 'center')
  await page.keyboard.press('Control+/')
  await expect(page.getByRole('dialog')).toContainText('Keyboard shortcuts')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.keyboard.press('Control+Shift+P')
  await page.getByLabel('Command', { exact: true }).fill('about')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toContainText(/Version \d+\.\d+\.\d+/)
  expect(errors).toEqual([])
})
