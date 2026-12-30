import { PanelLeft } from 'lucide'
import { register } from '../core/registry.js'
import { el } from '../core/ui.js'
import { pageThumbnails } from './page-thumbs.js'

const THUMB_WIDTH = 132

/** The left pane: a thumbnail of every page of the document on screen. */
export function registerPagesPane(app) {
  const wide = matchMedia('(min-width: 1100px)')
  const stored = localStorage.getItem('tulis.pane')
  let visible = stored ? stored === 'open' : wide.matches
  const list = el('ol.page-thumbs')
  const note = el('p.pages-note', { hidden: true }, 'Page thumbnails are shown in page layout.')
  const pane = el('aside.pages-pane', { hidden: !visible, 'aria-label': 'Pages' },
    el('header', {}, el('h2', {}, 'Pages')), note, list)
  app.workspaceStart.prepend(pane)

  const goToPage = (index) => {
    app.pages.querySelectorAll('.sheets > .sheet')[index]?.scrollIntoView({ block: 'start' })
    if (!wide.matches) show(false)
  }

  /** Marks the page that takes up the top of the view. */
  function markPage() {
    const sheets = [...app.pages.querySelectorAll('.sheets > .sheet')]
    const line = app.stage.getBoundingClientRect().top + app.stage.clientHeight / 3
    const at = Math.max(0, sheets.findLastIndex((sheet) => sheet.getBoundingClientRect().top <= line))
    list.querySelectorAll('button').forEach((button, i) => {
      if (i === at) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    })
  }

  function draw() {
    if (!visible || !app.doc) return
    // Null in web layout, which has no pages.
    const thumbs = pageThumbnails(app, THUMB_WIDTH)
    note.hidden = !!thumbs
    const scroll = list.scrollTop
    list.replaceChildren(...(thumbs ?? []).map((thumb, i) => el('li', {},
      el('button', { type: 'button', 'aria-label': `Page ${i + 1}`, onclick: () => goToPage(i) },
        thumb, el('span.name', {}, String(i + 1))))))
    list.scrollTop = scroll
    markPage()
  }

  // Waits for the pages to be laid out, and for a burst of changes to end.
  let timer = 0
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(draw, 250)
  }
  for (const type of ['layout', 'open', 'saved']) app.events.addEventListener(type, schedule)
  app.stage.addEventListener('scroll', markPage, { passive: true })

  function show(value) {
    visible = value
    pane.hidden = !value
    localStorage.setItem('tulis.pane', value ? 'open' : 'closed')
    draw()
    app.refresh()
  }

  register({ id: 'pages-pane', label: 'Pages panel', icon: PanelLeft, menu: 'View', shortcut: 'Mod+Alt+P',
    active: () => visible, run: () => show(!visible) })
}
