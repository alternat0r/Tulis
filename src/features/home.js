import { Copy, FilePlus2, FileUp, FolderOpen, Trash2, X } from 'lucide'
import { byRecent, listDocuments, newDocument, RECENT_LIMIT, saveDocument } from '../core/store.js'
import { el, icon } from '../core/ui.js'
import { commands } from '../core/registry.js'
import { removeDocument } from './documents.js'
import { TEMPLATES } from './templates.js'

export function createHome(app) {
  const list = el('ul.rows')
  const more = el('p.note')
  const search = el('input', { type: 'search', placeholder: 'Search documents', 'aria-label': 'Search documents',
    oninput: () => render() })
  let documents = []

  function render() {
    const query = search.value.trim().toLowerCase()
    // Searching looks through everything; otherwise only the recent ones are listed.
    const shown = query ? documents.filter((d) => d.title.toLowerCase().includes(query)) : documents.slice(0, RECENT_LIMIT)
    const older = documents.length - RECENT_LIMIT
    more.hidden = !!query || older <= 0
    more.textContent = `${older} older ${older === 1 ? 'document is' : 'documents are'} kept. Search to find ${older === 1 ? 'it' : 'them'}.`
    list.replaceChildren(...(shown.length ? shown.map((d) => el('li', {},
      el('button.open', { type: 'button', onclick: () => app.open(d) },
        el('b', {}, d.title), el('small', {}, `Edited ${new Date(d.updatedAt).toLocaleString()}`)),
      el('button', { type: 'button', title: 'Make a copy', 'aria-label': `Copy ${d.title}`, onclick: async () => {
        await saveDocument({ ...newDocument(`${d.title} (copy)`, d.content),
          settings: structuredClone(d.settings), comments: structuredClone(d.comments) })
        app.events.dispatchEvent(new Event('documents'))
        show()
      } }, icon(Copy)),
      el('button', { type: 'button', title: 'Delete', 'aria-label': `Delete ${d.title}`,
        onclick: async () => (await removeDocument(app, d)) && show() }, icon(Trash2)),
    )) : [el('li', {}, el('small', {}, query ? 'No matching documents.' : 'No documents yet.'))]))
  }

  async function show() {
    documents = byRecent(await listDocuments())
    render()
    // There is nowhere to go back to when no document is open.
    back.hidden = !app.tabs.length
    document.activeElement?.blur()
    node.hidden = false
  }

  const openButton = el('button.primary', { type: 'button', onclick: () => commands.get('import')?.run() },
    icon(FolderOpen), 'Open a file')

  const back = el('button.close', { type: 'button', title: 'Back to editor', 'aria-label': 'Back to editor',
    onclick: () => { node.hidden = true } }, icon(X))

  const batik = el('div.batik', { 'aria-hidden': 'true' },
    el('i.flora.left'), el('i.flora.right'), el('i.border'))

  const node = el('section.home', { hidden: true, 'aria-label': 'Documents' },
    batik,
    el('div.card', {},
      back,
      el('h1', {}, el('span', {}, 'Write, '), el('span', {}, 'Offline, '), el('span', {}, 'Private')),
      el('p.lead', {}, 'A word processor in your browser. Your documents never leave your device.'),
      el('div.templates', {}, TEMPLATES.map((t) => el('button', { type: 'button',
        onclick: () => app.create(t.title, t.html()) }, icon(FilePlus2), t.name))),
      el('div.section-head', {}, el('h2', {}, 'Recent documents'), openButton),
      el('button.drop-zone', { type: 'button', onclick: () => commands.get('import')?.run() },
        icon(FileUp), el('b', {}, 'Drop documents here'), el('small', {}, 'or click to choose. Each one opens in its own tab.')),
      search,
      list,
      more,
      el('p.note', {}, 'Documents are stored in this browser. Clearing site data removes them, so export the ones you want to keep.'),
    ))

  return { node, show, hide: () => { node.hidden = true } }
}
