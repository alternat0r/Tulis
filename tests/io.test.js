// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { fromDocxHtml, fromMarkdown, fromText, sanitize } from '../src/io/html.js'

describe('importers', () => {
  it('reads Markdown task lists', () => {
    const html = fromMarkdown('- [x] a\n- [ ] b')
    expect(html).toContain('data-type="taskList"')
    expect(html).toContain('data-checked="true"')
    expect(html).not.toContain('<input')
  })
  it('strips scripts and handlers from imported markup', () => {
    const html = sanitize('<p onclick="x()">a</p><script>x()</script><img src="x" onerror="x()">')
    expect(html).not.toMatch(/script|onclick|onerror/)
  })
  it('escapes text files', () => {
    expect(fromText('<b>\nx')).toBe('<p>&lt;b&gt;</p><p>x</p>')
  })
  it('turns Mammoth footnotes into footnote nodes', () => {
    const html = fromDocxHtml('<p>a<sup><a href="#footnote-1" id="footnote-ref-1">[1]</a></sup></p><ol><li id="footnote-1"><p>Note <a href="#footnote-ref-1">↑</a></p></li></ol>')
    expect(html).toBe('<p>a<sup data-footnote="Note"></sup></p>')
  })
})

