import { DOMSerializer } from '@tiptap/pm/model'
import { FilePlus2, FileUp, PanelLeft } from 'lucide'
import { commands, register } from '../core/registry.js'
import { getDocument, listDocuments } from '../core/store.js'
import { el, icon } from '../core/ui.js'
import { sanitize } from '../io/html.js'
import { pageDimensions } from './layout.js'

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

  const item = (record) => {
    const current = record.id === app.doc.id
    return el('li', { dataset: { id: record.id } },
      el('button', { type: 'button', title: record.title, 'aria-current': current ? 'true' : undefined,
        onclick: async () => {
          if (record.id === app.doc.id) return
          // Read it again: the copy behind the thumbnail may be out of date.
          const fresh = await getDocument(record.id)
          if (fresh) await app.open(fresh)
          if (!wide.matches) show(false)
        } }, thumbnail(record, app.editor.schema), el('span.name', {}, record.title)))
  }

  let drawing = 0
  async function draw() {
    if (!visible || !app.doc) return
    const turn = ++drawing
    const documents = await listDocuments()
    if (turn !== drawing) return
    // Order by creation, so files do not jump around while being edited.
    documents.sort((a, b) => b.createdAt - a.createdAt)
    const scroll = list.scrollTop
    list.replaceChildren(...documents.map(item))
    list.scrollTop = scroll
  }

  function show(value) {
    visible = value
    pane.hidden = !value
    localStorage.setItem('tulis.pane', value ? 'open' : 'closed')
    draw()
    app.refresh()
  }

  for (const type of ['open', 'saved', 'documents']) app.events.addEventListener(type, draw)

  register({ id: 'files-pane', label: 'Files panel', icon: PanelLeft, menu: 'View', shortcut: 'Mod+Alt+P',
    active: () => visible, run: () => show(!visible) })
}
