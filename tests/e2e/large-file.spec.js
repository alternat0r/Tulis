import { open, writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

async function choose(page, path) {
  const chooser = page.waitForEvent('filechooser')
  await menu(page, 'File', 'Open a file…')
  await (await chooser).setFiles(path)
}

test('a file over 50 MB asks before opening', async ({ page }, info) => {
  const errors = await start(page)
  const big = info.outputPath('big.txt')
  await writeFile(big, 'x')
  const handle = await open(big, 'r+')
  await handle.truncate(51 * 1024 * 1024)
  await handle.close()
  await choose(page, big)
  const warning = page.getByRole('dialog')
  await expect(warning).toContainText('51.0 MB')
  await warning.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByLabel('Document title')).toHaveValue('Untitled document')

  const small = info.outputPath('small.txt')
  await writeFile(small, 'hello')
  await choose(page, small)
  await expect(page.locator('.ProseMirror')).toHaveText('hello')
  expect(errors).toEqual([])
})
