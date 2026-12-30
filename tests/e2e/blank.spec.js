import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

/** Names of every stored document, from the documents screen. */
async function files(page) {
  await page.getByRole('button', { name: 'Documents' }).click()
  return page.getByRole('region', { name: 'Documents' }).locator('li b')
}

async function openFile(page, name, text) {
  const chooser = page.waitForEvent('filechooser')
  await menu(page, 'File', 'Open a file…')
  await (await chooser).setFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) })
}

test('opening a document leaves no empty one behind', async ({ page }) => {
  const errors = await start(page)
  await openFile(page, 'letter.txt', 'Dear reader')
  await expect(page.getByRole('tab')).toHaveText(['letter'])
  await expect(await files(page)).toHaveText(['letter'])
  await page.getByRole('button', { name: 'Back to editor' }).click()

  // The same when opening a saved document while an untouched one is in front.
  await page.getByRole('button', { name: 'Close letter' }).click()
  await page.getByRole('region', { name: 'Documents' }).getByRole('button', { name: 'Blank' }).click()
  await expect(page.getByRole('tab')).toHaveText(['Untitled document'])
  await page.getByRole('button', { name: 'Documents' }).click()
  await page.getByRole('region', { name: 'Documents' }).getByRole('button', { name: /^letter/ }).click()
  await expect(page.getByRole('tab')).toHaveText(['letter'])
  await expect(await files(page)).toHaveText(['letter'])
  expect(errors).toEqual([])
})

test('closing an untouched document discards it, but a used one is kept', async ({ page }) => {
  const errors = await start(page)
  await page.keyboard.type('keep me')
  await page.getByRole('button', { name: 'New tab' }).click()
  await expect(page.getByRole('tab')).toHaveCount(2)
  await page.getByRole('button', { name: 'Close Untitled document' }).last().click()
  await expect(await files(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Back to editor' }).click()
  await expect(page.locator('.ProseMirror')).toHaveText('keep me')
  // Emptying a document you have worked on does not throw it away.
  await page.locator('.ProseMirror').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Delete')
  await page.getByRole('button', { name: 'Close Untitled document' }).click()
  await expect(page.getByRole('region', { name: 'Documents' }).locator('li b')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('empty documents left by earlier sessions are cleared at startup', async ({ page }) => {
  const errors = await start(page)
  await openFile(page, 'real.txt', 'content')
  await expect(page.getByRole('tab')).toHaveText(['real'])
  await page.getByRole('button', { name: 'New tab' }).click()
  await expect(page.getByRole('tab')).toHaveCount(2)
  // Forget that the empty one is open, as older versions left it.
  await page.getByRole('tab', { name: 'real' }).click()
  // Wait for the switch to finish, or it rewrites the tab list after the next step.
  await expect(page.locator('.ProseMirror')).toHaveText('content')
  await page.evaluate(() => {
    const [first] = JSON.parse(localStorage.getItem('tulis.tabs'))
    localStorage.setItem('tulis.tabs', JSON.stringify([first]))
  })
  await page.reload()
  await expect(await files(page)).toHaveText(['real'])
  expect(errors).toEqual([])
})
