import { Copy, FilePlus2, FolderOpen, History, Moon, Save, Trash2 } from 'lucide'
import { register } from '../core/registry.js'
import {
  addVersion, deleteDocument, deleteVersion, latestNumber, listVersions, newDocument, saveDocument,
} from '../core/store.js'
import { confirmDialog, dialog, el, toast } from '../core/ui.js'

const AUTO_SNAPSHOT_MS = 10 * 60 * 1000

export async function removeDocument(app, doc) {
  const sure = await confirmDialog('Delete document?',
    `“${doc.title}” and its version history will be removed from this device. This cannot be undone.`, 'Delete')
  if (!sure) return false
  if (app.doc?.id === doc.id) {
    await app.flush()
    app.dirty = false
    await deleteDocument(app.doc.id)
    await app.create()
    await app.showHome()
  } else {
    await deleteDocument(doc.id)
    app.events.dispatchEvent(new Event('documents'))
  }
  return true
}

const wordsIn = (node) => node.text ?? (node.content ?? []).map(wordsIn).join(node.type === 'doc' ? ' ' : '')
const countWords = (content) => (typeof content === 'string'
  ? content.replace(/<[^>]*>/g, ' ') : wordsIn(content)).match(/\S+/g)?.length ?? 0

const snapshot = (app, label) => addVersion({ ...app.doc, content: app.editor.getJSON() }, label)

async function saveVersion(app) {
  await app.flush()
  const next = latestNumber(await listVersions(app.doc.id)) + 1
  const values = await dialog({ title: `Save version ${next}`, submit: 'Save', fields: [
    { name: 'label', label: 'Name or note', value: `Version ${next}`, required: true },
  ] })
  if (!values) return
  const number = await snapshot(app, values.label)
  toast(number ? `Saved as version ${number}.` : 'Nothing has changed since the last version.')
  app.events.dispatchEvent(new Event('versions'))
}

async function showHistory(app) {
  await app.flush()
  const list = await listVersions(app.doc.id)
  const latest = latestNumber(list)
  let action = null
  const button = (label, run) => el('button', { type: 'button', onclick: (e) => {
    action = run
    e.target.closest('dialog').close()
  } }, label)
  const row = (v, index) => {
    const number = v.number ?? latest - index
    return el('li', {},
      el('b.badge', {}, `v${number}`),
      el('span', {}, el('b', {}, v.label || 'Automatic snapshot'),
        el('small', {}, `${new Date(v.at).toLocaleString()} · ${countWords(v.content)} words`)),
      button('Restore', async () => {
        await snapshot(app, `Before restoring version ${number}`)
        app.editor.commands.setContent(v.content, { emitUpdate: true })
        toast(`Version ${number} restored. The previous text was saved to history.`)
      }),
      button('Open copy', async () => {
        const copy = { ...newDocument(`${app.doc.title} (version ${number})`, v.content),
          settings: structuredClone(app.doc.settings), comments: structuredClone(app.doc.comments) }
        await saveDocument(copy)
        await app.open(copy)
      }),
      button('Remove', async () => {
        if (await confirmDialog(`Remove version ${number}?`, 'This cannot be undone.', 'Remove')) {
          await deleteVersion(app.doc.id, v.at)
        }
        await showHistory(app)
      }))
  }
  const body = el('div', {},
    button('Save current text as a new version', () => saveVersion(app)),
    list.length ? el('ul.rows', {}, list.map(row))
      : el('p', {}, 'No versions yet. Tulis also takes one every 10 minutes while you edit.'))
  await dialog({ title: 'Version history', body, submit: null, cancel: 'Close', wide: true })
  await action?.()
  app.events.dispatchEvent(new Event('versions'))
}

export function registerDocumentCommands(app) {
  setInterval(() => {
    if (app.doc && app.editor && !app.editor.isDestroyed && app.editor.getText().trim()) {
      snapshot(app, '').then(() => app.events.dispatchEvent(new Event('versions')))
    }
  }, AUTO_SNAPSHOT_MS)

  const badge = el('button', { type: 'button', title: 'Version history', onclick: () => showHistory(app) })
  app.statusbar.append(badge)
  const showLatest = async () => {
    const number = app.doc ? latestNumber(await listVersions(app.doc.id)) : 0
    badge.textContent = number ? `Version ${number}` : 'No versions'
  }
  app.events.addEventListener('open', showLatest)
  app.events.addEventListener('versions', showLatest)

  register(
    { id: 'new', label: 'New document', icon: FilePlus2, shortcut: 'Mod+Alt+N', menu: 'File',
      run: () => app.create() },
    { id: 'documents', label: 'All documents…', icon: FolderOpen, menu: 'File', run: () => app.showHome() },
    { id: 'duplicate', label: 'Make a copy', icon: Copy, menu: 'File',
      run: async () => {
        await app.flush()
        const copy = { ...newDocument(`${app.doc.title} (copy)`, app.editor.getJSON()),
          settings: structuredClone(app.doc.settings), comments: structuredClone(app.doc.comments) }
        await saveDocument(copy)
        await app.open(copy)
        toast('You are now editing the copy.')
      } },
    { id: 'save-version', label: 'Save version…', icon: Save, shortcut: 'Mod+S', menu: 'File',
      run: () => saveVersion(app) },
    { id: 'history', label: 'Version history…', icon: History, menu: 'File', run: () => showHistory(app) },
    { id: 'delete-document', label: 'Delete document…', icon: Trash2, menu: 'File',
      run: () => removeDocument(app, app.doc) },
    { id: 'theme', label: 'Toggle dark mode', icon: Moon, menu: 'View', run: () => app.toggleTheme() },
  )
}
