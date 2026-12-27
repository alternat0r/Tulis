import { Copy, FilePlus2, FolderOpen, History, Moon, Save, Trash2 } from 'lucide'
import { register } from '../core/registry.js'
import { addVersion, deleteDocument, listVersions, newDocument, saveDocument } from '../core/store.js'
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

async function showHistory(app) {
  await app.flush()
  const list = await listVersions(app.doc.id)
  let chosen = null
  const body = list.length
    ? el('ul.rows', {}, list.map((v) => el('li', {},
        el('span', {}, el('b', {}, v.label || 'Automatic snapshot'), el('small', {}, new Date(v.at).toLocaleString())),
        el('button', { type: 'button', onclick: (e) => { chosen = v; e.target.closest('dialog').close() } }, 'Restore'))))
    : el('p', {}, 'No snapshots yet. Tulis takes one every 10 minutes while you edit, or use File › Save version.')
  await dialog({ title: 'Version history', body, submit: null, cancel: 'Close', wide: true })
  if (!chosen) return
  await addVersion({ ...app.doc, content: app.editor.getJSON() }, 'Before restore')
  app.editor.commands.setContent(chosen.content, { emitUpdate: true })
  toast('Version restored. The previous text was saved to history.')
}

export function registerDocumentCommands(app) {
  setInterval(() => {
    if (app.doc && app.editor && !app.editor.isDestroyed && app.editor.getText().trim()) {
      addVersion({ ...app.doc, content: app.editor.getJSON() }, '')
    }
  }, AUTO_SNAPSHOT_MS)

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
      run: async () => {
        await app.flush()
        const values = await dialog({ title: 'Save version', submit: 'Save', fields: [
          { name: 'label', label: 'Name', value: `Version ${new Date().toLocaleDateString()}`, required: true },
        ] })
        if (!values) return
        const added = await addVersion({ ...app.doc, content: app.editor.getJSON() }, values.label)
        toast(added ? 'Version saved.' : 'Nothing has changed since the last version.')
      } },
    { id: 'history', label: 'Version history…', icon: History, menu: 'File', run: () => showHistory(app) },
    { id: 'delete-document', label: 'Delete document…', icon: Trash2, menu: 'File',
      run: () => removeDocument(app, app.doc) },
    { id: 'theme', label: 'Toggle dark mode', icon: Moon, menu: 'View', run: () => app.toggleTheme() },
  )
}
