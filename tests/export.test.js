// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { toHtmlFile, toMarkdown } from '../src/io/html.js'

describe('exporters', () => {
  it('writes task lists, tables and footnotes to Markdown', () => {
    const out = toMarkdown(
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox"></label><div><p>done</p></div></li></ul>' +
      '<table><tbody><tr><th><p>A</p></th></tr><tr><td><p>1</p></td></tr></tbody></table>' +
      '<p>See<sup data-footnote="Source"></sup></p>')
    expect(out).toContain('[x] done')
    expect(out).toContain('| A |')
    expect(out).toContain('See[^1]')
    expect(out).toContain('[^1]: Source')
  })
  it('escapes the title of an exported page', () => {
    expect(toHtmlFile('<p>a</p>', '</title><script>')).not.toContain('<script>')
  })
})
