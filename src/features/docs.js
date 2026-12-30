// The user guide, shown inside the app. docs/guide.md is the only copy: it reads
// the same on GitHub and here, and is cached with the app for offline use.
import { marked } from 'marked'
import guide from '../../docs/guide.md?raw'
import { dialog, el } from '../core/ui.js'

const images = import.meta.glob('../../docs/images/*', { eager: true, query: '?url', import: 'default' })

/** The anchor GitHub gives a heading, so the guide's own links work in both places. */
export const anchor = (heading) => heading.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, '').replaceAll(' ', '-')

export function showDocs() {
  const body = el('article.docs', { tabIndex: -1 })
  // Our own file, shipped with the app, so it needs no sanitizing.
  body.innerHTML = marked.parse(guide)
  body.querySelectorAll('h2').forEach((h) => { h.id = `guide-${anchor(h.textContent)}` })
  body.querySelectorAll('img').forEach((img) => {
    img.src = images[`../../docs/${img.getAttribute('src')}`]
    img.loading = 'lazy'
  })
  body.querySelectorAll('a').forEach((link) => {
    const href = link.getAttribute('href')
    if (!href.startsWith('#')) Object.assign(link, { target: '_blank', rel: 'noopener' })
    else link.addEventListener('click', (event) => {
      event.preventDefault()
      body.querySelector(`#guide-${CSS.escape(href.slice(1))}`)?.scrollIntoView()
    })
  })
  dialog({ label: 'Documentation', className: 'docs-dialog', body, submit: null, cancel: 'Close' })
  body.focus()
}
