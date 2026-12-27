import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

test('a new A4 page fills the screen width and follows resizing', async ({ page }) => {
  const errors = await start(page)
  const fill = () => page.evaluate(() =>
    document.querySelector('.sheet').getBoundingClientRect().width / document.querySelector('.stage').clientWidth)
  await expect(page.getByLabel('Zoom')).toHaveValue('fit')
  await expect.poll(fill).toBeGreaterThan(0.95)
  await page.setViewportSize({ width: 1000, height: 800 })
  await expect.poll(fill).toBeGreaterThan(0.95)
  await expect.poll(fill).toBeLessThanOrEqual(1)
  await page.getByLabel('Zoom').selectOption('100')
  await expect.poll(fill).toBeLessThan(0.85)
  await menu(page, 'File', 'Page setup…')
  await expect(page.getByLabel('Paper size')).toHaveValue('A4')
  expect(errors).toEqual([])
})
