import { expect, test } from '@playwright/test'
import { start } from './helpers.js'

/** Fires a real DragEvent carrying files at the element matching `selector`. */
const drag = (page, selector, type, files) => page.evaluate(([selector, type, files]) => {
  const data = new DataTransfer()
  for (const [name, mime, text] of files) data.items.add(new File([text], name, { type: mime }))
  const target = document.querySelector(selector)
  const box = target.getBoundingClientRect()
  const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data,
    clientX: box.x + box.width / 2, clientY: box.y + Math.min(box.height / 2, 200) })
  target.dispatchEvent(event)
  return event.defaultPrevented
}, [selector, type, files])

const TEXT = ['dropped.txt', 'text/plain', 'from a drop']
const IMAGE = ['picture.png', 'image/png', 'not really a picture']

test('documents dropped on the editor or the main page open', async ({ page }) => {
  const errors = await start(page)
  await drag(page, '.ProseMirror', 'dragover', [TEXT])
  await expect(page.locator('.drop-hint')).toBeVisible()
  await drag(page, '.ProseMirror', 'drop', [TEXT])
  await expect(page.locator('.drop-hint')).toBeHidden()
  await expect(page.getByRole('tab', { selected: true })).toHaveText('dropped')
  await expect(page.locator('.ProseMirror')).toHaveText('from a drop')

  await page.getByRole('button', { name: 'Documents' }).click()
  await expect(page.locator('.drop-zone')).toContainText('Drop documents here')
  await drag(page, '.drop-zone', 'drop', [['second.md', 'text/markdown', '# Heading'], ['third.txt', 'text/plain', 'three']])
  await expect(page.getByRole('tab')).toHaveText(['dropped', 'second', 'third'])
  await expect(page.getByRole('region', { name: 'Documents' })).toBeHidden()
  expect(errors).toEqual([])
})

test('a stray image drop does not navigate away from the app', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Documents' }).click()
  // Letting the browser handle it would open the image in place of Tulis.
  expect(await drag(page, '.drop-zone', 'drop', [IMAGE])).toBe(true)
  await expect(page.locator('.toast')).toContainText('onto a page')
})

test('the main page drop area also works as a button', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Documents' }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.locator('.drop-zone').click()
  await (await chooser).setFiles({ name: 'picked.txt', mimeType: 'text/plain', buffer: Buffer.from('chosen') })
  await expect(page.locator('.ProseMirror')).toHaveText('chosen')
})
