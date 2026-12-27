import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

const open = async (page, name, buffer) => {
  const chooser = page.waitForEvent('filechooser')
  await menu(page, 'File', 'Open a file…')
  await (await chooser).setFiles({ name, mimeType: 'application/octet-stream', buffer })
}

test('a hostile import cannot run script', async ({ page }) => {
  const errors = await start(page)
  await open(page, 'bad.html', Buffer.from('<img src="x:" onerror="window.pwned=1"><a href="javascript:window.pwned=2">go</a><script>window.pwned=3</script><p>ok</p>'))
  await expect(page.locator('.ProseMirror')).toContainText('ok')
  await expect(page.locator('.ProseMirror a[href^="javascript"]')).toHaveCount(0)
  expect(await page.evaluate(() => window.pwned)).toBeUndefined()
  expect(errors.filter((e) => !e.includes('x:'))).toEqual([])
})

test('malformed comment data in a file is dropped', async ({ page }) => {
  const errors = await start(page)
  const text = (value, id) => ({ type: 'text', text: value, marks: [{ type: 'comment', attrs: { id } }] })
  await open(page, 'odd.tulis', Buffer.from(JSON.stringify({ format: 'tulis', title: 'odd',
    comments: { a: null, b: { text: 'kept', replies: 'nope' } },
    content: { type: 'doc', content: [{ type: 'paragraph', content: [text('one ', 'a'), text('two', 'b')] }] } })))
  await expect(page.getByLabel('Document title')).toHaveValue('odd')
  await page.keyboard.press('Control+Shift+P')
  await page.getByLabel('Command', { exact: true }).fill('comments panel')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('complementary', { name: 'Comments' }).locator('article')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('a Markdown file opens as a formatted document', async ({ page }) => {
  await start(page)
  await open(page, 'notes.md', Buffer.from('# Title\n\n- [x] done\n\n| A |\n|---|\n| 1 |\n'))
  await expect(page.getByLabel('Document title')).toHaveValue('notes')
  await expect(page.locator('.ProseMirror h1')).toHaveText('Title')
  await expect(page.locator('.ProseMirror ul[data-type="taskList"] li')).toHaveAttribute('data-checked', 'true')
  await expect(page.locator('.ProseMirror td')).toHaveText('1')
})
