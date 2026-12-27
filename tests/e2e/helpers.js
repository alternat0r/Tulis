import { expect } from '@playwright/test'

/** Opens the app on a blank document and records page errors. */
export async function start(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto('/')
  await page.getByRole('button', { name: 'Blank' }).click()
  await expect(page.locator('.ProseMirror')).toBeVisible()
  await page.locator('.ProseMirror').click()
  return errors
}

/** Picks from a menu; further names walk into submenus. */
export async function menu(page, name, ...items) {
  await page.locator('.menubar').getByRole('button', { name, exact: true }).click()
  for (const item of items) await page.getByRole('menuitem', { name: item }).click()
}
