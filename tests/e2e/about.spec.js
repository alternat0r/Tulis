import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

test('About shows the version, the artwork and the links', async ({ page }) => {
  const errors = await start(page)
  const { version } = JSON.parse(await readFile('package.json', 'utf8'))
  await menu(page, 'Help', 'About Tulis')
  const about = page.getByRole('dialog', { name: 'About Tulis' })
  await expect(about).toContainText(`Version ${version}`)
  await expect(about.getByRole('link')).toHaveCount(3)
  await expect(about.locator('.flora.left')).toHaveCSS('background-image', /batik-flora/)
  expect(await about.locator('img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)

  await page.setViewportSize({ width: 360, height: 640 })
  expect(await about.evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0)
  // Close stays in view even when the window has to scroll.
  await expect(about.getByRole('button', { name: 'Close' })).toBeInViewport()
  await about.getByRole('button', { name: 'Close' }).click()
  await expect(about).toHaveCount(0)
  expect(errors).toEqual([])
})
