import { FileDown, FileUp } from 'lucide'
import { register } from '../core/registry.js'
import { DEFAULT_SETTINGS, newDocument, saveDocument } from '../core/store.js'
import { confirmLargeFile, download, pickFiles, toast } from '../core/ui.js'
import { fromDocxHtml, fromMarkdown, fromText, sanitize, toHtmlFile, toMarkdown } from '../io/html.js'
import { PAGE_SIZES, pageDimensions } from './layout.js'

const ACCEPT = '.tulis,.docx,.md,.markdown,.html,.htm,.txt'

const fileName = (title, ext) => `${title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').slice(0, 100) || 'document'}.${ext}`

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

/** Drops malformed comment threads from an imported file. */
function cleanComments(input) {
  const entry = (item) => ({ text: String(item?.text ?? ''), at: Number(item?.at) || 0 })
  return Object.fromEntries(Object.entries(input ?? {}).filter(([, t]) => typeof t?.text === 'string').map(([id, t]) =>
    [id, { ...entry(t), resolved: !!t.resolved, replies: Array.isArray(t.replies) ? t.replies.map(entry) : [] }]))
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
        settings: cleanSettings(data.settings), comments: cleanComments(data.comments) }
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

async function loadImage(src) {
  if (!src.startsWith('data:image/')) return null
  const image = new Image()
  image.src = src
  try {
    await image.decode()
  } catch {
    return null
  }
  let type = src.slice(11, src.indexOf(';')).replace('jpeg', 'jpg')
  let url = src
  if (!['png', 'jpg', 'gif', 'bmp'].includes(type)) {
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    canvas.getContext('2d').drawImage(image, 0, 0)
    url = canvas.toDataURL('image/png')
    type = 'png'
  }
  const data = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0))
  return { type, data, width: image.naturalWidth, height: image.naturalHeight }
}

export function registerFileCommands(app) {
  app.importFile = async (file) => {
    if (!(await confirmLargeFile(file))) return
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

  // One at a time: each may need to ask a question first.
  const importFiles = async (files) => {
    for (const file of files) await app.importFile(file)
  }

  const exporter = (id, label, ext, make) => ({
    id, label, icon: FileDown, menu: 'File',
    run: async () => {
      try {
        const blob = await make()
        download(blob, fileName(app.doc.title, ext))
      } catch (error) {
        toast(`Export failed: ${error.message}`, 'error')
      }
    },
  })
  const text = (value, type) => new Blob([value], { type: `${type};charset=utf-8` })

  register(
    { id: 'import', label: 'Open a file…', icon: FileUp, shortcut: 'Mod+O', menu: 'File',
      run: async () => {
        await importFiles(await pickFiles(ACCEPT, { multiple: true }))
      } },
    exporter('export-docx', 'Download as Word (.docx)', 'docx', async () => {
      const { docxBlob } = await import('../io/docx.js')
      return docxBlob({ ...app.doc, content: app.editor.getJSON() },
        { pageSize: pageDimensions(app.doc.settings), loadImage })
    }),
    exporter('export-tulis', 'Download as Tulis (.tulis)', 'tulis', () => {
      const { title, settings, comments } = app.doc
      return text(JSON.stringify({ format: 'tulis', version: 1, title, settings, comments, content: app.editor.getJSON() }), 'application/json')
    }),
    exporter('export-html', 'Download as web page (.html)', 'html', () =>
      text(toHtmlFile(app.editor.getHTML(), app.doc.title, app.doc.settings.language), 'text/html')),
    exporter('export-md', 'Download as Markdown (.md)', 'md', () => text(toMarkdown(app.editor.getHTML()), 'text/markdown')),
    exporter('export-txt', 'Download as plain text (.txt)', 'txt', () =>
      text(app.editor.getText({ blockSeparator: '\n' }), 'text/plain')),
  )

  // Dropping a document anywhere opens it; image drops are handled by the editor.
  addEventListener('dragover', (e) => e.dataTransfer?.types.includes('Files') && e.preventDefault())
  addEventListener('drop', (e) => {
    const files = [...(e.dataTransfer?.files ?? [])].filter((f) => !f.type.startsWith('image/'))
    if (!files.length) return
    e.preventDefault()
    importFiles(files)
  })
}
