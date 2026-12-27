import DOMPurify from 'dompurify'
import { marked } from 'marked'

export const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const parse = (html) => new DOMParser().parseFromString(html, 'text/html')

export const sanitize = (html) =>
  DOMPurify.sanitize(html, { FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select'] })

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
