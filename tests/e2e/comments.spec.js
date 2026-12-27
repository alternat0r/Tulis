import { expect, test } from '@playwright/test'
import { start } from './helpers.js'

test('a comment can be added, answered, resolved and deleted', async ({ page }) => {
  const errors = await start(page)
  await page.keyboard.type('Check this figure')
  await page.keyboard.press('Control+a')
  await page.getByRole('button', { name: 'Comment', exact: true }).click()
  await page.getByRole('dialog').getByLabel('Comment').fill('Is it right?')
  await page.getByRole('button', { name: 'OK' }).click()
  const panel = page.getByRole('complementary', { name: 'Comments' })
  await expect(panel.locator('article')).toContainText('Is it right?')
  await panel.getByRole('button', { name: 'Reply' }).click()
  await page.getByRole('dialog').getByLabel('Comment').fill('Yes, verified.')
  await page.getByRole('button', { name: 'OK' }).click()
  await expect(panel.locator('article')).toContainText('Yes, verified.')
  await panel.getByRole('button', { name: 'Resolve' }).click()
  await expect(panel.locator('article')).toHaveAttribute('data-resolved', 'true')
  await panel.getByRole('button', { name: 'Delete comment' }).click()
  await expect(panel.locator('article')).toHaveCount(0)
  await expect(page.locator('.ProseMirror .comment')).toHaveCount(0)
  expect(errors).toEqual([])
})
