import { expect, test } from '@playwright/test'
import { start } from './helpers.js'

const pane = (page) => page.getByRole('complementary', { name: 'Pages' })

/** The text shown by each page thumbnail, without spaces between blocks. */
const thumbTexts = (page) => pane(page).locator('.page-thumbs .thumb-page').allTextContents()

test('a seven page document shows seven thumbnails that jump to their page', async ({ page }) => {
  const errors = await start(page)
  for (let i = 1; i <= 7; i++) {
    await page.keyboard.insertText(`Chapter ${i}`)
    if (i < 7) await page.keyboard.press('Control+Enter')
  }
  await expect(page.locator('.sheet').filter({ visible: true }).first()).toBeVisible()
  await expect(pane(page).getByRole('button', { name: /^Page \d/ })).toHaveCount(7)
  await expect.poll(() => thumbTexts(page)).toEqual([1, 2, 3, 4, 5, 6, 7].map((i) => `Chapter ${i}`))

  await pane(page).getByRole('button', { name: 'Page 2' }).click()
  await expect(pane(page).locator('[aria-current="page"]')).toHaveAttribute('aria-label', 'Page 2')
  await expect(page.locator('.ProseMirror p', { hasText: 'Chapter 2' })).toBeInViewport()

  // Opening the saved document again must show every page too.
  await expect(page.locator('.save-state')).toHaveText('Saved on this device')
  await page.reload()
  await expect(pane(page).getByRole('button', { name: /^Page \d/ })).toHaveCount(7)
  expect(errors).toEqual([])
})

test('thumbnails break text, lists and numbering where the pages do', async ({ page }) => {
  const errors = await start(page)
  await page.keyboard.type('1. item 1')
  for (let i = 2; i <= 60; i++) {
    await page.keyboard.press('Enter')
    await page.keyboard.insertText(`item ${i}`)
  }
  await expect(pane(page).getByRole('button', { name: /^Page \d/ })).toHaveCount(2)
  // Every item appears once, on the page where the editor put it.
  const onSecond = await page.evaluate(() => {
    const second = document.querySelectorAll('.sheets > .sheet')[1].getBoundingClientRect().top
    return [...document.querySelectorAll('.ProseMirror li')].findIndex((li) => li.getBoundingClientRect().top >= second)
  })
  const items = (n) => pane(page).locator('.page-thumbs > li').nth(n).locator('.thumb-page li')
  await expect(items(0)).toHaveCount(onSecond)
  await expect(items(1)).toHaveCount(60 - onSecond)
  await expect(items(1).first()).toHaveText(`item ${onSecond + 1}`)
  await expect(pane(page).locator('.page-thumbs > li').nth(1).locator('.thumb-page ol')).toHaveAttribute('start', String(onSecond + 1))
  expect(errors).toEqual([])
})
