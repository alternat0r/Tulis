import { House, Moon, Sun } from 'lucide'
import './style.css'
import { createEditor } from './editor/index.js'
import { commands, matchesShortcut } from './core/registry.js'
import { getDocument, listDocuments, newDocument, saveDocument } from './core/store.js'
import { el, icon, toast } from './core/ui.js'
import { registerFilesPane } from './features/files-pane.js'
import { registerFileCommands } from './features/files.js'
import { registerFindCommands } from './features/find.js'
import { registerFormatCommands } from './features/format.js'
import { insertImageFiles, registerInsertCommands } from './features/insert.js'
import { registerCommentCommands } from './features/comments.js'
import { registerTableCommands } from './features/tables.js'
import { registerDocumentCommands } from './features/documents.js'
import { registerLayoutCommands } from './features/layout.js'
import { registerPaletteCommands } from './features/palette.js'
import { buildMenubar, buildToolbar } from './features/toolbar.js'
import { createHome } from './features/home.js'

const SAVE_DELAY = 600

const app = {
  doc: null,
  editor: null,
  /** Features subscribe to 'open' (document switched) and 'update' (content or selection). */
  events: new EventTarget(),
  dirty: false,
  /** Editor extensions contributed by features. */
  extensions: [],
}

let saveTimer = 0
let saving = Promise.resolve()
const status = el('span.save-state', { role: 'status' })

/** Writes pending changes. Saves are chained so they never run concurrently. */
app.flush = () => {
  clearTimeout(saveTimer)
  saving = saving.then(async () => {
    if (!app.dirty || !app.doc) return
    app.dirty = false
    app.doc.content = app.editor.getJSON()
    try {
      const { conflicted } = await saveDocument(app.doc)
      if (conflicted) {
        toast('This document changed in another tab, so your edits were saved as a copy.', 'error')
        titleInput.value = app.doc.title
      }
      localStorage.setItem('tulis.last', app.doc.id)
      app.events.dispatchEvent(new Event('saved'))
      if (!app.dirty) status.textContent = 'Saved on this device'
    } catch (error) {
      app.dirty = true
      status.textContent = 'Not saved'
      toast(`Could not save: ${error.message}`, 'error')
    }
  })
  return saving
}

app.touch = () => {
  app.dirty = true
  status.textContent = 'Saving…'
  clearTimeout(saveTimer)
  saveTimer = setTimeout(app.flush, SAVE_DELAY)
}

app.open = async (doc) => {
  await app.flush()
  app.doc = doc
  app.dirty = false
  // Replacing content must not be undoable into the previous document.
  app.editor.destroy()
  mountEditor(doc.content)
  titleInput.value = doc.title
  document.title = `${doc.title} - Tulis`
  status.textContent = 'Saved on this device'
  localStorage.setItem('tulis.last', doc.id)
  home.hide()
  app.events.dispatchEvent(new Event('open'))
  app.refresh()
}

app.create = async (title, content) => {
  const doc = newDocument(title, content)
  await saveDocument(doc)
  await app.open(doc)
}

const titleInput = el('input.title', {
  'aria-label': 'Document title',
  maxLength: 120,
  oninput: () => {
    app.doc.title = titleInput.value.trim() || 'Untitled document'
    document.title = `${app.doc.title} - Tulis`
    app.touch()
  },
})

const themeButton = el('button', {
  type: 'button',
  onclick: () => commands.get('theme').run(),
})

function paintTheme() {
  const dark = document.documentElement.dataset.theme === 'dark'
  themeButton.replaceChildren(icon(dark ? Sun : Moon), el('span', {}, dark ? 'Light mode' : 'Dark mode'))
}

app.toggleTheme = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = next
  localStorage.setItem('tulis.theme', next)
  paintTheme()
}

const holder = el('div.editor-holder')
app.pages = el('div.pages', {}, holder)
app.stage = el('main.stage', {}, app.pages)
app.workspaceStart = el('div.side')
app.side = el('div.side')
app.statusbar = el('footer.statusbar', {}, status)
app.workspace = el('div.workspace', {}, app.workspaceStart, app.stage, app.side)

registerDocumentCommands(app)
registerFileCommands(app)
registerFormatCommands(app)
registerInsertCommands(app)
registerTableCommands(app)
registerCommentCommands(app)
registerLayoutCommands(app)
registerFindCommands(app)
registerFilesPane(app)
registerPaletteCommands()

function mountEditor(content) {
  app.editor = createEditor(holder, app.extensions.map((make) => make()))
  if (content) app.editor.commands.setContent(content, { emitUpdate: false })
  app.editor.on('update', () => {
    app.touch()
    app.events.dispatchEvent(new Event('update'))
  })
  app.editor.on('transaction', () => app.refresh())
}

mountEditor()

const toolbar = buildToolbar(app)
let queued = false
app.refresh = () => {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    if (!app.editor.isDestroyed) toolbar.update()
  })
}

const home = createHome(app)
app.showHome = async () => {
  await app.flush()
  home.show()
}

document.querySelector('#app').append(
  el('header.appbar', {},
    el('button.brand', { type: 'button', title: 'All documents', onclick: () => app.showHome() },
      el('img', { src: './icon.svg', alt: '', width: 30, height: 30 }), el('strong', {}, 'Tulis')),
    buildMenubar(),
    titleInput,
    el('button', { type: 'button', onclick: () => app.showHome() }, icon(House), el('span', {}, 'Documents')),
    themeButton,
  ),
  toolbar.bar,
  app.workspace,
  app.statusbar,
  home.node,
)
paintTheme()

// Capture phase, so this runs before the editor's own drop handling.
app.stage.addEventListener('drop', (event) => {
  const files = [...(event.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith('image/'))
  if (!files.length) return
  event.preventDefault()
  event.stopPropagation()
  const at = app.editor.view.posAtCoords({ left: event.clientX, top: event.clientY })
  insertImageFiles(app.editor, files, at?.pos)
}, true)
app.stage.addEventListener('paste', (event) => {
  const data = event.clipboardData
  // Rich pastes carry HTML; only take over for bare image data such as screenshots.
  if (!data || data.types.includes('text/html')) return
  const files = [...data.files].filter((f) => f.type.startsWith('image/'))
  if (!files.length) return
  event.preventDefault()
  event.stopPropagation()
  insertImageFiles(app.editor, files)
}, true)

document.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]')) return
  for (const command of commands.values()) {
    // `native` shortcuts are already handled by the editor itself.
    if (!command.shortcut || command.native || !matchesShortcut(event, command.shortcut)) continue
    event.preventDefault()
    if (!command.enabled || command.enabled()) command.run()
    return
  }
})

// Writes are asynchronous, so warn if the tab closes before one finishes.
addEventListener('beforeunload', (event) => {
  if (!app.dirty) return
  app.flush()
  event.preventDefault()
})
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && app.flush())

// Offline support. The development server is left uncached.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Offline support unavailable', error))
}
// Ask the browser not to evict documents when disk space runs low.
navigator.storage?.persist?.()

async function start() {
  const last = localStorage.getItem('tulis.last')
  const doc = (last && (await getDocument(last))) || (await listDocuments())[0]
  if (doc) await app.open(doc)
  else {
    app.doc = newDocument()
    await saveDocument(app.doc)
    await app.open(app.doc)
    home.show()
  }
}

start().catch((error) => toast(`Could not open local storage: ${error.message}`, 'error'))

export { app }
