import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

const picture = (page) => page.evaluate(() => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 200 })
  canvas.getContext('2d').fillRect(0, 0, 200, 200)
  return canvas.toDataURL('image/png').split(',')[1]
})

const size = (img) => img.evaluate((node) => [node.naturalWidth, node.naturalHeight])

test('an image can be cropped when added and again afterwards', async ({ page }) => {
  const errors = await start(page)
  const buffer = Buffer.from(await picture(page), 'base64')
  const chooser = page.waitForEvent('filechooser')
  await menu(page, 'Insert', 'Image…')
  await (await chooser).setFiles({ name: 'photo.png', mimeType: 'image/png', buffer })

  // Drag the bottom-right handle to the middle of the picture.
  const stage = await page.locator('.crop-stage').boundingBox()
  const handle = await page.locator('[data-handle="se"]').boundingBox()
  const from = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x - stage.width / 2, from.y - stage.height / 2, { steps: 5 })
  await page.mouse.up()
  await page.getByRole('dialog').getByRole('button', { name: 'Insert' }).click()
  const image = page.locator('.ProseMirror img')
  await expect.poll(() => size(image)).toEqual([200, 100])

  await image.click()
  await page.getByRole('toolbar').getByRole('button', { name: 'Crop image…' }).click()
  await page.getByLabel(/Crop area/).focus()
  for (let i = 0; i < 50; i++) await page.keyboard.press('Shift+ArrowLeft')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect.poll(() => size(image)).toEqual([100, 100])
  await expect(page.locator('.ProseMirror')).toBeFocused()
  await page.keyboard.press('Control+z')
  await expect.poll(() => size(image)).toEqual([200, 100])
  expect(errors).toEqual([])
})
