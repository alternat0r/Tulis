import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

test('the table of contents follows the headings', async ({ page }) => {
  const errors = await start(page)
  await menu(page, 'Insert', 'Table of contents')
  await page.locator('.ProseMirror p').last().click()
  await page.getByLabel('Paragraph style').selectOption('h1')
  await page.keyboard.type('Introduction')
  await expect(page.locator('.ProseMirror .toc a')).toHaveText(['Introduction'])
  await page.keyboard.type(' and scope')
  await expect(page.locator('.ProseMirror .toc a')).toHaveText(['Introduction and scope'])
  expect(errors).toEqual([])
})
