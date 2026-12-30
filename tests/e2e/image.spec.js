import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

async function insert(page, width, height) {
  const data = await page.evaluate(([w, h]) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
    canvas.getContext('2d').fillRect(0, 0, w / 2, h)
    return canvas.toDataURL('image/png').split(',')[1]
  }, [width, height])
  const chooser = page.waitForEvent('filechooser')
  await menu(page, 'Insert', 'Image…')
  await (await chooser).setFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
  await page.getByRole('dialog').getByRole('button', { name: 'Insert' }).click()
  await expect(page.locator('.ProseMirror img')).toBeVisible()
}

const shown = (page) => page.locator('.ProseMirror img').evaluate((img) => [img.offsetWidth, img.offsetHeight])
const contentWidth = (page) => page.locator('.ProseMirror .image-node').evaluate((node) => node.clientWidth)

async function drag(page, corner, dx, dy) {
  const box = await page.locator(`.image-handle[data-corner="${corner}"]`).boundingBox()
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 })
  await page.mouse.up()
}

test('dragging a corner resizes without distorting, at any zoom', async ({ page }) => {
  const errors = await start(page)
  await insert(page, 400, 200)
  const handle = page.locator('.image-handle[data-corner="se"]')
  await page.locator('.ProseMirror img').click()
  await expect(handle).toBeVisible()

  for (const zoom of ['75', '150']) {
    await page.getByLabel('Zoom').selectOption(zoom)
    await page.locator('.ProseMirror img').scrollIntoViewIfNeeded()
    const [before] = await shown(page)
    await drag(page, 'se', -60, -30)
    // 60 screen pixels are 60 / zoom pixels of the page.
    const [width, height] = await shown(page)
    expect(Math.abs(width - (before - 6000 / Number(zoom)))).toBeLessThanOrEqual(2)
    expect(Math.abs(height - width / 2)).toBeLessThanOrEqual(1)
  }

  // It cannot be dragged wider than the page.
  await drag(page, 'se', 2000, 1000)
  expect((await shown(page))[0]).toBe(await contentWidth(page))
  await page.keyboard.press('Control+z')
  expect((await shown(page))[0]).toBeLessThan(await contentWidth(page))
  await page.locator('.ProseMirror p').last().click()
  await expect(handle).toBeHidden()
  expect(errors).toEqual([])
})

test('a picture larger than the page is inserted to fit it', async ({ page }) => {
  const errors = await start(page)
  await insert(page, 3000, 1500)
  const [width, height] = await shown(page)
  expect(width).toBe(Math.floor(await contentWidth(page)))
  expect(Math.abs(height - width / 2)).toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})

test('right-clicking an image offers cropping, sizing and more', async ({ page }) => {
  const errors = await start(page)
  await insert(page, 400, 200)
  const image = page.locator('.ProseMirror img')
  const choose = async (name) => {
    await image.click({ button: 'right' })
    await page.getByRole('menuitem', { name, exact: true }).click()
  }

  await choose('Align center')
  await expect(image).toHaveAttribute('data-align', 'center')

  await choose('Size…')
  await page.getByRole('dialog').getByLabel('Width (px)').fill('100')
  await page.getByRole('dialog').getByRole('button', { name: 'Apply' }).click()
  await expect.poll(() => shown(page)).toEqual([100, 50])

  await choose('Crop…')
  await page.getByLabel(/Crop area/).focus()
  for (let i = 0; i < 50; i++) await page.keyboard.press('Shift+ArrowLeft')
  await page.getByRole('dialog').getByRole('button', { name: 'Apply' }).click()
  await expect.poll(() => image.evaluate((n) => [n.naturalWidth, n.naturalHeight])).toEqual([200, 200])
  await expect.poll(() => shown(page)).toEqual([50, 50])

  await choose('Delete image')
  await expect(image).toHaveCount(0)
  expect(errors).toEqual([])
})
