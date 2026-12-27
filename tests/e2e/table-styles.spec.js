import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

test('a preset can be chosen on insert and changed later', async ({ page }) => {
  const errors = await start(page)
  const button = page.getByRole('toolbar').getByRole('button', { name: 'Table style…' })
  await expect(button).toBeHidden()
  await menu(page, 'Insert', 'Table…')
  await page.getByRole('dialog').getByText('Indigo header').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Insert' }).click()
  const header = page.locator('.ProseMirror th').first()
  await expect(header).toHaveCSS('background-color', 'rgb(74, 58, 167)')
  await button.click()
  await page.getByRole('dialog').getByText('Warm').click()
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(header).toHaveCSS('background-color', 'rgb(248, 227, 189)')
  await expect(page.locator('.save-state')).toHaveText('Saved on this device')
  await page.reload()
  await expect(header).toHaveCSS('background-color', 'rgb(248, 227, 189)')
  expect(errors).toEqual([])
})
