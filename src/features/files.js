import { FileUp } from 'lucide'
import { register } from '../core/registry.js'
import { DEFAULT_SETTINGS, newDocument, saveDocument } from '../core/store.js'
import { pickFile, toast } from '../core/ui.js'
import { fromDocxHtml, fromMarkdown, fromText, sanitize } from '../io/html.js'
import { PAGE_SIZES } from './layout.js'

const ACCEPT = '.tulis,.docx,.md,.markdown,.html,.htm,.txt'
const MAX_IMPORT_BYTES = 40 * 1024 * 1024

/** Accepts only known settings with sane values from an imported file. */
function cleanSettings(input = {}) {
  const out = structuredClone(DEFAULT_SETTINGS)
  if (input.pageSize in PAGE_SIZES) out.pageSize = input.pageSize
  if (input.orientation === 'landscape') out.orientation = 'landscape'
  for (const side of Object.keys(out.margins)) {
    const value = Number(input.margins?.[side])
    if (value >= 5 && value <= 60) out.margins[side] = value
  }
  for (const key of ['header', 'footer', 'language']) if (typeof input[key] === 'string') out[key] = input[key].slice(0, 200)
  if (typeof input.pageNumbers === 'boolean') out.pageNumbers = input.pageNumbers
  return out
}

/** Reads a file into { title, content (HTML or JSON), settings?, comments? }. */
async function readFile(file, schema) {
  const [, title, ext = ''] = file.name.match(/^(.*?)(?:\.([^.]*))?$/)
  switch (ext.toLowerCase()) {
    case 'tulis': {
      const data = JSON.parse(await file.text())
      if (data.format !== 'tulis') throw new Error('not a Tulis document')
      schema.nodeFromJSON(data.content).check()
      return { title: String(data.title || title), content: data.content,
        settings: cleanSettings(data.settings), comments: data.comments ?? {} }
    }
    case 'docx': {
      const { default: mammoth } = await import('mammoth')
      const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() },
        { styleMap: ['u => u', 'strike => s', "br[type='page'] => hr.page-break"] })
      return { title, content: fromDocxHtml(value) }
    }
    case 'md':
    case 'markdown':
      return { title, content: fromMarkdown(await file.text()) }
    case 'html':
    case 'htm':
      return { title, content: sanitize(await file.text()) }
    case 'txt':
      return { title, content: fromText(await file.text()) }
    default:
      throw new Error('unsupported file type')
  }
}

export function registerFileCommands(app) {
  app.importFile = async (file) => {
    if (file.size > MAX_IMPORT_BYTES) return toast('That file is larger than 40 MB.', 'error')
    try {
      const data = await readFile(file, app.editor.schema)
      await app.flush()
      const doc = newDocument(data.title.slice(0, 120), data.content)
      if (data.settings) doc.settings = data.settings
      if (data.comments) doc.comments = data.comments
      await saveDocument(doc)
      await app.open(doc)
      // Store the editor's own JSON rather than the imported HTML.
      app.touch()
    } catch (error) {
      toast(`Could not open ${file.name}: ${error.message}`, 'error')
    }
  }

  register(
    { id: 'import', label: 'Open a file…', icon: FileUp, shortcut: 'Mod+O', menu: 'File',
      run: async () => {
        const file = await pickFile(ACCEPT)
        if (file) await app.importFile(file)
      } },
  )

  // Dropping a document anywhere opens it; image drops are handled by the editor.
  addEventListener('dragover', (e) => e.dataTransfer?.types.includes('Files') && e.preventDefault())
  addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files[0]
    if (!file || file.type.startsWith('image/')) return
    e.preventDefault()
    app.importFile(file)
  })
}
