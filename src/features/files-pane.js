import { DOMSerializer } from '@tiptap/pm/model'
import { FilePlus2, FileUp, PanelLeft } from 'lucide'
import { commands, register } from '../core/registry.js'
import { getDocument, listDocuments } from '../core/store.js'
import { el, icon } from '../core/ui.js'
import { sanitize } from '../io/html.js'
import { pageDimensions } from './layout.js'
import { pageThumbnails } from './page-thumbs.js'

const THUMB_WIDTH = 132
const PX_PER_MM = 96 / 25.4
// Only the first page is visible, so there is no point rendering more.
const MAX_BLOCKS = 40

/** A scaled-down picture of the first page. */
function thumbnail(record, schema) {
  const [w, h] = pageDimensions(record.settings)
  const { top, right, bottom, left } = record.settings.margins
  const scale = THUMB_WIDTH / (w * PX_PER_MM)
  const page = el('div.thumb-page', {
    style: `width: ${w}mm; height: ${h}mm; padding: ${top}mm ${right}mm ${bottom}mm ${left}mm; transform: scale(${scale})`,
  })
  try {
    if (typeof record.content === 'string') page.innerHTML = sanitize(record.content)
    else {
      const content = schema.nodeFromJSON(record.content).content
      page.append(DOMSerializer.fromSchema(schema).serializeFragment(content.cut(0, offsetOf(content, MAX_BLOCKS))))
    }
  } catch {
    page.textContent = record.title
  }
  return el('span.thumb', { 'aria-hidden': 'true', style: `width: ${THUMB_WIDTH}px; height: ${h * PX_PER_MM * scale}px` }, page)
}

function offsetOf(fragment, blocks) {
  let offset = 0
  for (let i = 0; i < Math.min(blocks, fragment.childCount); i++) offset += fragment.child(i).nodeSize
  return offset
}

export function registerFilesPane(app) {
  const wide = matchMedia('(min-width: 1100px)')
  const stored = localStorage.getItem('tulis.pane')
  let visible = stored ? stored === 'open' : wide.matches
  const list = el('ul')
  const button = (label, glyph, command) => el('button', { type: 'button', title: label, 'aria-label': label,
    onclick: () => commands.get(command).run() }, icon(glyph))
  const pane = el('aside.files', { hidden: !visible, 'aria-label': 'Files' },
    el('header', {}, el('h2', {}, 'Files'), button('New file', FilePlus2, 'new'), button('Open from device', FileUp, 'import')),
    list)
  app.workspaceStart.prepend(pane)

  const open = async (record) => {
    if (record.id === app.doc.id) return
    // Read it again: the copy behind the thumbnail may be out of date.
    const fresh = await getDocument(record.id)
    if (fresh) await app.open(fresh)
    if (!wide.matches) show(false)
  }

  const item = (record) => {
    const current = record.id === app.doc.id
    return el('li', { dataset: { id: record.id } },
      el('button.file', { type: 'button', title: record.title, 'aria-current': current ? 'true' : undefined,
        onclick: () => open(record) }, thumbnail(record, app.editor.schema), el('span.name', {}, record.title)),
      // Filled with every page of the open document once it has been laid out.
      current && el('ol.page-thumbs'))
  }

  const goToPage = (index) => {
    app.pages.querySelectorAll('.sheets > .sheet')[index]?.scrollIntoView({ block: 'start' })
    if (!wide.matches) show(false)
  }

  /** Marks the page that takes up the top of the view. */
  function markPage() {
    const sheets = [...app.pages.querySelectorAll('.sheets > .sheet')]
    const line = app.stage.getBoundingClientRect().top + app.stage.clientHeight / 3
    const at = Math.max(0, sheets.findLastIndex((sheet) => sheet.getBoundingClientRect().top <= line))
    list.querySelectorAll('.page-thumbs button').forEach((button, i) => {
      if (i === at) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    })
  }

  function drawPages() {
    const holder = list.querySelector('.page-thumbs')
    if (!visible || !holder) return
    const thumbs = pageThumbnails(app, THUMB_WIDTH)
    // Without pages (web layout) the file keeps its single thumbnail.
    holder.closest('li').classList.toggle('paged', !!thumbs)
    const scroll = list.scrollTop
    holder.replaceChildren(...(thumbs ?? []).map((thumb, i) => el('li', {},
      el('button', { type: 'button', 'aria-label': `Page ${i + 1}`, onclick: () => goToPage(i) },
        thumb, el('span.name', {}, String(i + 1))))))
    list.scrollTop = scroll
    markPage()
  }

  let pagesTimer = 0
  app.events.addEventListener('layout', () => {
    clearTimeout(pagesTimer)
    pagesTimer = setTimeout(drawPages, 250)
  })
  app.stage.addEventListener('scroll', markPage, { passive: true })

  let drawing = 0
  async function draw() {
    if (!visible || !app.doc) return
    const turn = ++drawing
    const documents = await listDocuments()
    if (turn !== drawing) return
    // Only what is open, in tab order. The rest is reached from the documents screen.
    const opened = app.tabs.map((tab) => documents.find((d) => d.id === tab.doc.id)).filter(Boolean)
    const scroll = list.scrollTop
    list.replaceChildren(...opened.map(item))
    drawPages()
    list.scrollTop = scroll
  }

  function show(value) {
    visible = value
    pane.hidden = !value
    localStorage.setItem('tulis.pane', value ? 'open' : 'closed')
    draw()
    app.refresh()
  }

  for (const type of ['open', 'saved', 'documents', 'tabs']) app.events.addEventListener(type, draw)

  register({ id: 'files-pane', label: 'Files panel', icon: PanelLeft, menu: 'View', shortcut: 'Mod+Alt+P',
    active: () => visible, run: () => show(!visible) })
}
