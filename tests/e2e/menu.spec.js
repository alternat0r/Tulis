import { expect, test } from '@playwright/test'
import { menu as pick, start } from './helpers.js'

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

test('the Format menu keeps related choices together', async ({ page }) => {
  const errors = await start(page)
  await page.keyboard.type('hello')
  await page.keyboard.press('Control+a')
  const openFormat = () => page.locator('.menubar').getByRole('button', { name: 'Format', exact: true }).click()
  await openFormat()
  const top = page.getByRole('menu').first()
  await expect(top.locator(':scope > hr')).toHaveCount(3)
  // With no image selected there is nothing for the image choices to act on.
  await expect(page.getByRole('menuitem', { name: 'Image' })).toBeDisabled()

  // Only one submenu at a time.
  await page.getByRole('menuitem', { name: 'Text' }).hover()
  await expect(page.getByRole('menu', { name: 'Text' }).getByRole('menuitem')).toHaveCount(7)
  await page.getByRole('menuitem', { name: 'Align' }).hover()
  await expect(page.getByRole('menu', { name: 'Align' })).toBeVisible()
  await expect(page.getByRole('menu', { name: 'Text' })).toBeHidden()
  await page.getByRole('menuitem', { name: 'Center' }).click()
  await expect(page.locator('.ProseMirror p')).toHaveCSS('text-align', 'center')

  await openFormat()
  await page.getByRole('menuitem', { name: 'Lists' }).click()
  await page.getByRole('menuitem', { name: 'Bulleted list' }).click()
  await expect(page.locator('.ProseMirror ul li')).toHaveText('hello')
  expect(errors).toEqual([])
})

test('the Insert menu is grouped', async ({ page }) => {
  const errors = await start(page)
  await page.locator('.menubar').getByRole('button', { name: 'Insert', exact: true }).click()
  const menu = page.getByRole('menu')
  await expect(menu.locator(':scope > hr')).toHaveCount(3)
  // Every command is in a group, so nothing is left over at the end.
  await expect(menu.getByRole('menuitem')).toHaveCount(11)
  await expect(menu.getByRole('menuitem').first()).toContainText('Image')
  expect(errors).toEqual([])
})

test('the Table menu keeps inserting and deleting in submenus', async ({ page }) => {
  const errors = await start(page)
  const openTable = () => page.locator('.menubar').getByRole('button', { name: 'Table', exact: true }).click()
  await openTable()
  await expect(page.getByRole('menu').first().locator(':scope > hr')).toHaveCount(3)
  // Outside a table there is nothing to insert into or delete.
  await expect(page.getByRole('menuitem', { name: 'Insert' })).toBeDisabled()
  await expect(page.getByRole('menuitem', { name: 'Delete' })).toBeDisabled()
  await page.keyboard.press('Escape')

  await pick(page, 'Insert', 'Table…')
  await page.getByRole('dialog').getByRole('button', { name: 'Insert' }).click()
  const rows = page.locator('.ProseMirror tr')
  await expect(rows.first()).toBeVisible()
  const before = await rows.count()
  await pick(page, 'Table', 'Insert', 'Row below')
  await expect(rows).toHaveCount(before + 1)
  await pick(page, 'Table', 'Delete')
  await page.getByRole('menuitem', { name: 'Table', exact: true }).click()
  await expect(rows).toHaveCount(0)
  expect(errors).toEqual([])
})
