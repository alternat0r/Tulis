import { expect, test } from '@playwright/test'
import { start } from './helpers.js'

const openFile = (page) => page.locator('.menubar').getByRole('button', { name: 'File', exact: true }).click()

test('the File menu is grouped, with downloads in a submenu', async ({ page }) => {
  const errors = await start(page)
  await openFile(page)
  const menu = page.getByRole('menu').first()
  await expect(menu.locator(':scope > hr')).toHaveCount(3)
  const downloads = page.getByRole('menu', { name: 'Download as' })
  await expect(downloads).toBeHidden()

  await page.getByRole('menuitem', { name: 'Download as' }).hover()
  await expect(downloads.getByRole('menuitem')).toHaveCount(5)
  // It goes away again once the pointer settles on another item.
  await page.getByRole('menuitem', { name: 'Make a copy' }).hover()
  await expect(downloads).toBeHidden()

  await page.getByRole('menuitem', { name: 'Download as' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(downloads.getByRole('menuitem').first()).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(downloads).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('the submenu stays on screen on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await start(page)
  await openFile(page)
  await page.getByRole('menuitem', { name: 'Download as' }).click()
  const box = await page.getByRole('menu', { name: 'Download as' }).boundingBox()
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(390)
  expect(box.y + box.height).toBeLessThanOrEqual(700)
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'Word (.docx)' }).click()
  expect((await download).suggestedFilename()).toMatch(/\.docx$/)
})
