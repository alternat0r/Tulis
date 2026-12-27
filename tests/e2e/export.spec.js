import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DwnwGImRgYGBgYGAAjBgMBQXXXXwAAAABJRU5ErkJggg=='

const SAMPLE = {
  format: 'tulis', version: 1, title: 'Everything',
  settings: { pageSize: 'Letter', header: 'Head', footer: 'Foot', margins: { top: 20, right: 20, bottom: 20, left: 20 } },
  comments: { c1: { text: 'Check this', at: 0, replies: [{ text: 'Done', at: 0 }] } },
  content: { type: 'doc', content: [
    { type: 'toc' },
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Chapter' }] },
    { type: 'paragraph', attrs: { textAlign: 'center' }, content: [
      { type: 'text', text: 'Bold ', marks: [{ type: 'bold' }] },
      { type: 'text', text: 'linked', marks: [{ type: 'link', attrs: { href: 'https://example.com' } }] },
      { type: 'text', text: ' commented', marks: [{ type: 'comment', attrs: { id: 'c1' } }] },
      { type: 'footnote', attrs: { text: 'A source' } },
    ] },
    { type: 'orderedList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'First' }] }] }] },
    { type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Inside' }] }] }] }] },
    { type: 'image', attrs: { src: `data:image/png;base64,${PNG}`, alt: 'dot' } },
    { type: 'pageBreak' },
    { type: 'codeBlock', content: [{ type: 'text', text: 'x = 1\ny = 2' }] },
  ] },
}

async function exportAs(page, label) {
  const pending = page.waitForEvent('download')
  await menu(page, 'File', label)
  const download = await pending
  return { name: download.suggestedFilename(), data: await readFile(await download.path()) }
}

const open = async (page, name, buffer) => {
  const chooser = page.waitForEvent('filechooser')
  await menu(page, 'File', 'Open a file…')
  await (await chooser).setFiles({ name, mimeType: 'application/octet-stream', buffer })
}

test('exports to Markdown, HTML, text and Tulis files', async ({ page }) => {
  const errors = await start(page)
  await open(page, 'sample.tulis', Buffer.from(JSON.stringify(SAMPLE)))
  const doc = page.locator('.ProseMirror')
  await expect(page.getByLabel('Document title')).toHaveValue('Everything')
  await expect(doc.locator('.toc a')).toHaveText('Chapter')
  await expect(doc.locator('.footnote-list li')).toHaveText('A source')

  const md = await exportAs(page, 'Download as Markdown (.md)')
  expect(md.data.toString()).toContain('# Chapter')
  const html = await exportAs(page, 'Download as web page (.html)')
  expect(html.data.toString()).toContain('<ol class="footnotes"><li>A source</li></ol>')
  expect((await exportAs(page, 'Download as plain text (.txt)')).data.toString()).toContain('Inside')
  const tulis = await exportAs(page, 'Download as Tulis (.tulis)')
  expect(JSON.parse(tulis.data).settings.pageSize).toBe('Letter')

  expect(errors).toEqual([])
})
