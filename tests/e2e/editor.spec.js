import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

test('typing, formatting, tables and autosave survive a reload', async ({ page }) => {
  const errors = await start(page)
  await page.getByLabel('Paragraph style').selectOption('h1')
  await page.keyboard.type('Quarterly report')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Control+b')
  await page.keyboard.type('Bold start')
  await page.keyboard.press('Control+b')
  await page.keyboard.type(' and plain.')
  await page.keyboard.press('Enter')
  await menu(page, 'Insert', 'Table…')
  await page.getByRole('dialog').getByRole('button', { name: 'Insert' }).click()
  await page.keyboard.type('Cell')
  await expect(page.locator('.ProseMirror table tr')).toHaveCount(3)
  await page.getByLabel('Document title').fill('My report')
  await expect(page.locator('.save-state')).toHaveText('Saved on this device')
  await page.reload()
  await expect(page.locator('.ProseMirror h1')).toHaveText('Quarterly report')
  await expect(page.locator('.ProseMirror strong').first()).toHaveText('Bold start')
  await expect(page.getByLabel('Document title')).toHaveValue('My report')
  await page.screenshot({ path: 'test-results/editor.png' })
  expect(errors).toEqual([])
})

test('text flows onto new pages and page setup changes the layout', async ({ page }) => {
  const errors = await start(page)
  for (let i = 0; i < 45; i++) {
    await page.keyboard.insertText(`Paragraph ${i}`)
    await page.keyboard.press('Enter')
  }
  await expect(page.locator('.sheet')).toHaveCount(2)
  // No paragraph may sit in a bottom or top margin, or in the gap between pages.
  const clashes = await page.evaluate(() => {
    const sheets = [...document.querySelectorAll('.sheet')].map((s) => s.getBoundingClientRect())
    const margin = ((25 * 96) / 25.4) * Number(document.querySelector('.pages').style.zoom)
    return [...document.querySelectorAll('.ProseMirror p')].map((p) => p.getBoundingClientRect())
      .filter((r) => !sheets.some((s) => r.top >= s.top + margin - 2 && r.bottom <= s.bottom - margin + 2)).length
  })
  expect(clashes).toBe(0)
  await page.screenshot({ path: 'test-results/pages.png' })
  await menu(page, 'File', 'Page setup…')
  await page.getByLabel('Paper size').selectOption('A5')
  await page.getByLabel('Header text').fill('Draft')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.locator('.sheet')).toHaveCount(3)
  await expect(page.locator('.running.head').first()).toHaveText('Draft')
  await page.emulateMedia({ media: 'print' })
  await page.waitForTimeout(300) // give a stray re-layout the chance to happen
  const pdf = await page.pdf({ preferCSSPageSize: true })
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g).length).toBe(3)
  expect(errors).toEqual([])
})
