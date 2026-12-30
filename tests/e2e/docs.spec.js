import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

test('the guide opens from Help and from About, with working pictures and links', async ({ page }) => {
  const errors = await start(page)
  await menu(page, 'Help', 'Documentation')
  const guide = page.getByRole('dialog', { name: 'Documentation' })
  await expect(guide.getByRole('heading', { level: 1 })).toHaveText('Tulis user guide')

  // Every picture is there.
  const pictures = guide.locator('img')
  expect(await pictures.count()).toBeGreaterThan(5)
  for (const picture of await pictures.all()) {
    await picture.scrollIntoViewIfNeeded()
    await expect.poll(() => picture.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)
  }
  // Every entry of the contents leads somewhere.
  const missing = await guide.locator('.docs a[href^="#"]').evaluateAll((links) =>
    links.filter((a) => !document.getElementById(`guide-${a.getAttribute('href').slice(1)}`)).map((a) => a.textContent))
  expect(missing).toEqual([])
  await guide.getByRole('link', { name: 'Versions', exact: true }).click()
  await expect(guide.getByRole('heading', { name: 'Versions' })).toBeInViewport()
  await guide.getByRole('button', { name: 'Close' }).click()

  await menu(page, 'Help', 'About Tulis')
  await page.getByRole('dialog').getByRole('button', { name: 'Documentation' }).click()
  await expect(guide).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  expect(errors).toEqual([])
})
