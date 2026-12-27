import { FileUp } from 'lucide'
import { el, icon, toast } from '../core/ui.js'

/**
 * Opens documents dropped anywhere on the window. Images dropped onto a page are
 * inserted by the editor, which handles them before the event gets here.
 */
export function registerDrop(app) {
  const hint = el('div.drop-hint', { hidden: true, role: 'status' },
    el('div', {}, icon(FileUp), el('b', {}, 'Drop to open'), el('small', {}, '.docx, .md, .html, .txt or .tulis')))
  document.body.append(hint)

  let timer = 0
  const hide = () => {
    clearTimeout(timer)
    hint.hidden = true
  }
  const carriesFiles = (event) => !!event.dataTransfer?.types.includes('Files')

  addEventListener('dragover', (event) => {
    if (!carriesFiles(event)) return
    event.preventDefault()
    const images = [...event.dataTransfer.items].every((item) => item.type.startsWith('image/'))
    hint.hidden = images || !!document.querySelector('dialog[open]')
    // dragover repeats while the pointer is over the window, so silence means it left.
    clearTimeout(timer)
    timer = setTimeout(hide, 200)
  })
  // Capture phase, so the hint also goes when the editor takes the drop.
  addEventListener('drop', hide, true)

  addEventListener('drop', async (event) => {
    if (!carriesFiles(event)) return
    // Always claim it: otherwise the browser leaves the app to display the file.
    event.preventDefault()
    if (document.querySelector('dialog[open]')) return
    const files = [...event.dataTransfer.files]
    const documents = files.filter((file) => !file.type.startsWith('image/'))
    if (!documents.length && files.length) return toast('Drop images onto a page to insert them.')
    // One at a time: each may need to ask a question first.
    for (const file of documents) await app.importFile(file)
  })
}
