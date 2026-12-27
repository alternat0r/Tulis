import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { tableCss } from '../editor/table-styles.js'
import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'

export const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const parse = (html) => new DOMParser().parseFromString(html, 'text/html')

export const sanitize = (html) =>
  DOMPurify.sanitize(html, { FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select'] })

/** Turns editor HTML into standalone markup: fills the TOC, lists footnotes, drops comment anchors. */
export function publishable(html) {
  const doc = parse(html)
  for (const span of doc.querySelectorAll('span[data-comment]')) span.replaceWith(...span.childNodes)
  const headings = [...doc.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => h.textContent.trim())
  headings.forEach((h, i) => { h.id = `section-${i + 1}` })
  for (const toc of doc.querySelectorAll('div[data-toc]')) {
    toc.innerHTML = '<p><strong>Contents</strong></p>' + headings.map((h) =>
      `<p style="margin-left: ${(Number(h.tagName[1]) - 1) * 1.5}em"><a href="#${h.id}">${escapeHtml(h.textContent)}</a></p>`).join('')
  }
  const notes = [...doc.querySelectorAll('sup[data-footnote]')]
  notes.forEach((sup, i) => { sup.textContent = String(i + 1) })
  if (notes.length) {
    const list = doc.body.appendChild(doc.createElement('ol'))
    list.className = 'footnotes'
    for (const sup of notes) list.appendChild(doc.createElement('li')).textContent = sup.dataset.footnote
  }
  return doc.body.innerHTML
}

export function toHtmlFile(html, title, lang = 'en') {
  return `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
body { max-width: 46rem; margin: 2rem auto; padding: 0 1rem; font: 11pt/1.5 Calibri, 'Segoe UI', system-ui, sans-serif; }
p { margin: 0 0 6pt; }
table { border-collapse: collapse; width: 100%; }
td, th { border: 1px solid #888; padding: 4px 7px; vertical-align: top; }
img { max-width: 100%; height: auto; }
img[data-align=center] { display: block; margin: auto; }
img[data-align=right] { display: block; margin-left: auto; }
blockquote { border-left: 3px solid #bbb; margin-left: 0; padding-left: 12px; }
pre { background: #f2f2f2; padding: 10px; white-space: pre-wrap; }
ul[data-type=taskList] { list-style: none; padding-left: 0; }
ul[data-type=taskList] li { display: flex; gap: 8px; }
[data-page-break] { break-after: page; }
${tableCss()}
</style>
</head>
<body>
${publishable(html)}
</body>
</html>
`
}

export function toMarkdown(html) {
  const doc = parse(publishable(html))
  for (const item of doc.querySelectorAll('li[data-type="taskItem"]')) {
    const text = item.querySelector(':scope > div') ?? item
    item.innerHTML = `<span data-task="${item.dataset.checked === 'true' ? 'x' : ' '}">.</span>${text.innerHTML.replace(/^<p>(.*?)<\/p>/s, '$1')}`
  }
  // GitHub-flavoured tables hold one line per cell.
  for (const cell of doc.querySelectorAll('td, th')) {
    cell.innerHTML = [...cell.children].map((child) => child.innerHTML).join(' ')
  }
  for (const col of doc.querySelectorAll('colgroup')) col.remove()
  doc.querySelectorAll('sup[data-footnote]').forEach((sup, i) => sup.replaceWith(`FOOTNOTEREF${i + 1}END`))
  const list = doc.querySelector('ol.footnotes')
  const notes = list ? [...list.children].map((li) => li.textContent) : []
  list?.remove()

  const turndown = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' })
  turndown.use(gfm)
  turndown.addRule('task', {
    filter: (node) => node.hasAttribute?.('data-task'),
    replacement: (_, node) => `[${node.getAttribute('data-task')}] `,
  })
  turndown.addRule('underline', { filter: ['u'], replacement: (text) => `<u>${text}</u>` })
  let markdown = turndown.turndown(doc.body.innerHTML).replace(/FOOTNOTEREF(\d+)END/g, '[^$1]')
  if (notes.length) markdown += `\n\n${notes.map((n, i) => `[^${i + 1}]: ${n}`).join('\n')}`
  return `${markdown}\n`
}

export function fromMarkdown(markdown) {
  const doc = parse(marked.parse(markdown, { gfm: true, async: false }))
  for (const box of doc.querySelectorAll('li input[type="checkbox"]')) {
    const item = box.closest('li')
    item.dataset.type = 'taskItem'
    item.dataset.checked = String(box.checked)
    item.parentElement.dataset.type = 'taskList'
    box.remove()
  }
  return sanitize(doc.body.innerHTML)
}

export const fromText = (text) =>
  text.replace(/\r\n?/g, '\n').split('\n').map((line) => `<p>${escapeHtml(line)}</p>`).join('')

/** Converts Mammoth's HTML for a .docx file into markup the editor understands. */
export function fromDocxHtml(html) {
  const doc = parse(html)
  for (const rule of doc.querySelectorAll('hr.page-break')) {
    const node = doc.createElement('div')
    node.setAttribute('data-page-break', '')
    const block = rule.closest('p')
    if (block) {
      block.after(node)
      rule.remove()
      if (!block.textContent.trim() && !block.querySelector('img')) block.remove()
    } else rule.replaceWith(node)
  }
  for (const link of doc.querySelectorAll('a[href^="#footnote-"], a[href^="#endnote-"]')) {
    if (!/^#(foot|end)note-(?!ref)/.test(link.getAttribute('href'))) continue
    const note = doc.getElementById(link.getAttribute('href').slice(1))
    if (!note) continue
    for (const back of note.querySelectorAll('a[href*="note-ref-"]')) back.remove()
    const sup = doc.createElement('sup')
    sup.setAttribute('data-footnote', note.textContent.trim())
    const list = note.parentElement
    note.remove()
    if (!list.children.length) list.remove()
    ;(link.closest('sup') ?? link).replaceWith(sup)
  }
  return sanitize(doc.body.innerHTML)
}
