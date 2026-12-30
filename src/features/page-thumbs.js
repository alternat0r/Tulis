import { el } from '../core/ui.js'

const LISTS = ['UL', 'OL']

/**
 * The blocks of the laid-out editor in order. Lists are taken item by item,
 * because a page can break between two items.
 */
function blocksOf(dom) {
  return [...dom.children].flatMap((node) => {
    if (node.classList.contains('page-spacer')) return []
    if (!LISTS.includes(node.tagName)) return [{ node }]
    return [...node.children].filter((item) => !item.classList.contains('page-spacer'))
      .map((item, index) => ({ node: item, list: node, index }))
  })
}

/** Sorts blocks onto pages by where they ended up on screen. */
function contentByPage(dom, pages, { pageHeight, marginTop, gap }) {
  const stride = pageHeight + gap
  const result = Array.from({ length: pages }, () => ({ parts: [], notesBefore: 0 }))
  let notes = 0
  for (const { node, list, index } of blocksOf(dom)) {
    const top = node.offsetTop
    const first = Math.floor(top / stride)
    const last = Math.floor((top + Math.max(node.offsetHeight, 1) - 1) / stride)
    for (let page = first; page <= last && page < pages; page++) {
      const content = result[page]
      if (!content.parts.length) content.notesBefore = notes
      const copy = node.cloneNode(true)
      // A block taller than a page is shown again, shifted up, on the pages it runs onto.
      if (page > first) copy.style.marginTop = `${top - (page * stride + marginTop)}px`
      if (!list) content.parts.push(copy)
      else {
        let wrapper = content.parts.at(-1)
        if (wrapper?.source !== list) {
          wrapper = list.cloneNode(false)
          wrapper.source = list
          if (list.tagName === 'OL') wrapper.start = (list.start || 1) + index
          content.parts.push(wrapper)
        }
        wrapper.append(copy)
      }
    }
    notes += node.querySelectorAll('sup.footnote').length
  }
  return result
}

/** One scaled picture per page, or null when the editor is not showing pages. */
export function pageThumbnails(app, width) {
  const { pages, geometry } = app.layout.info ?? {}
  const sheets = app.pages.querySelectorAll('.sheets > .sheet')
  if (!geometry || sheets.length !== pages) return null
  const pageWidth = app.pages.offsetWidth
  const scale = width / pageWidth
  return contentByPage(app.editor.view.dom, pages, geometry).map(({ parts, notesBefore }, i) => {
    // The sheet carries the header, footer and page number.
    const sheet = sheets[i].cloneNode(true)
    sheet.className = 'thumb-bg'
    sheet.style.top = '0'
    const content = el('div.thumb-page', { style: `counter-reset: footnote ${notesBefore}` }, parts)
    content.querySelectorAll('[contenteditable]').forEach((node) => node.removeAttribute('contenteditable'))
    content.querySelectorAll('.image-handle, .image-size').forEach((node) => node.remove())
    content.querySelectorAll('.ProseMirror-selectednode').forEach((node) => node.classList.remove('ProseMirror-selectednode'))
    const page = el('div.thumb-sheet', {
      style: `${app.pages.style.cssText}; zoom: 1; width: ${pageWidth}px; height: ${geometry.pageHeight}px; transform: scale(${scale})`,
    }, sheet, content)
    const height = geometry.pageHeight * scale
    return el('span.thumb', { inert: true, 'aria-hidden': 'true', style: `width: ${width}px; height: ${height}px` }, page)
  })
}
