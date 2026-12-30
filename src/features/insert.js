import {
  Asterisk, CalendarDays, Crop, Image as ImageIcon, Link2, Minus, Omega, SeparatorHorizontal, Smile, TableOfContents,
} from 'lucide'
import { closeHistory } from '@tiptap/pm/history'
import { commands, register } from '../core/registry.js'
import { cropImage } from './crop.js'
import { confirmLargeFile, contextMenu, dialog, el, pickFile, toast } from '../core/ui.js'
import { MIN_IMAGE_WIDTH } from '../editor/image-view.js'

const SYMBOLS = [...'©®™§¶†‡•…–—‘’“”«»‹›°±×÷≈≠≤≥∞√∑∏∫∂∆µπΩαβγδθλσφω←↑→↓↔⇒⇔€£¥¢₩₹½⅓¼¾²³№✓✗★☆♥']
const EMOJI = [...'😀😂😉😊😍🤔😎😢😡👍👎👏🙏💪🔥✨🎉✅❌⚠️💡📌📎📅🚀❤️⭐'.match(/\p{Extended_Pictographic}\uFE0F?/gu)]

export function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

const PX_PER_MM = 96 / 25.4

/** The room a page leaves for content, in unzoomed pixels. */
function pageRoom(editor) {
  const dom = editor.view.dom
  const style = getComputedStyle(dom)
  const mm = (name) => Number.parseFloat(style.getPropertyValue(name)) || 0
  const height = (mm('--ph') - mm('--m-top') - mm('--m-bottom')) * PX_PER_MM
  return {
    width: dom.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight),
    height: height > 0 ? height : Infinity,
  }
}

/** A starting width for a picture too big for the page, otherwise null to leave it as it is. */
async function fittingWidth(editor, src) {
  const image = el('img', { src })
  try {
    await image.decode()
  } catch {
    return null
  }
  const { naturalWidth: w, naturalHeight: h } = image
  const room = pageRoom(editor)
  if (w <= room.width && h <= room.height) return null
  return Math.floor(Math.min(room.width, (room.height * w) / h))
}

export async function insertImageFiles(editor, files, position) {
  // Offering to crop each of a batch would get in the way.
  const offerCrop = files.length === 1
  for (const file of files) {
    if (!/^image\/(png|jpe?g|gif|webp|bmp)$/.test(file.type)) {
      toast(`${file.name}: only PNG, JPEG, GIF, WebP and BMP images are supported.`, 'error')
    } else if (await confirmLargeFile(file)) {
      let src = await readImage(file)
      if (offerCrop) {
        const cropped = await cropImage(src, { title: 'Insert image', submit: 'Insert' })
        if (!cropped) continue
        src = cropped.src
      }
      const node = { type: 'image', attrs: { src, alt: file.name, width: await fittingWidth(editor, src) } }
      const chain = editor.chain().focus()
      if (position === undefined) chain.insertContent(node).run()
      else chain.insertContentAt(position, node).run()
    }
  }
}

async function pickCharacter(editor, title, list) {
  let chosen = null
  const grid = el(
    'div.char-grid',
    {},
    list.map((char) =>
      el('button', { type: 'button', onclick: (e) => {
        chosen = char
        e.target.closest('dialog').close()
      } }, char),
    ),
  )
  await dialog({ title, body: grid, submit: null, cancel: 'Close' })
  if (chosen) editor.chain().focus().insertContent({ type: 'text', text: chosen }).run()
}

/** Right-click (or the menu key) on an image offers what can be done with it. */
function imageMenu(app, event) {
  const editor = app.editor
  if (!editor.view.dom.contains(event.target)) return
  let target = event.target.closest('.image-node')
  // The menu key aims at the editor itself, with the image already selected.
  if (!target && event.target === editor.view.dom && editor.isActive('image')) {
    target = editor.view.nodeDOM(editor.state.selection.from)
  }
  if (!target) return
  let pos = null
  editor.state.doc.descendants((node, at) => {
    if (node.type.name === 'image' && editor.view.nodeDOM(at) === target) pos = at
    return pos === null
  })
  if (pos === null) return
  event.preventDefault()
  editor.chain().focus().setNodeSelection(pos).run()

  const box = target.getBoundingClientRect()
  const at = event.clientX || event.clientY ? [event.clientX, event.clientY] : [box.left, box.top]
  const run = (id, label) => ({ label, run: () => commands.get(id).run() })
  contextMenu(...at, [
    run('image-crop', 'Crop…'),
    run('image-size', 'Size…'),
    run('image-left', 'Align left'),
    run('image-center', 'Align center'),
    run('image-right', 'Align right'),
    run('image-alt', 'Alternative text…'),
    { label: 'Delete image', run: () => editor.chain().focus().deleteSelection().run() },
  ])
}

export function registerInsertCommands(app) {
  app.stage.addEventListener('contextmenu', (event) => imageMenu(app, event))
  const chain = () => app.editor.chain().focus()
  register(
    { id: 'link', label: 'Link…', icon: Link2, shortcut: 'Mod+K', menu: 'Insert',
      active: () => app.editor.isActive('link'),
      run: async () => {
        const editor = app.editor
        const { empty } = editor.state.selection
        const current = editor.getAttributes('link').href ?? ''
        const values = await dialog({
          title: 'Link',
          fields: [
            ...(empty && !current ? [{ name: 'text', label: 'Text' }] : []),
            { name: 'url', label: 'Address (leave empty to remove)', value: current, placeholder: 'https://' },
          ],
        })
        if (!values) return
        let url = values.url.trim()
        if (!url) return chain().extendMarkRange('link').unsetLink().run()
        if (!/^[a-z][a-z0-9+.-]*:|^#/i.test(url)) url = `https://${url}`
        if (/^(javascript|data|vbscript):/i.test(url)) return toast('That kind of link is not allowed.', 'error')
        if (empty && !current) {
          chain().insertContent({ type: 'text', text: values.text || url,
            marks: [{ type: 'link', attrs: { href: url } }] }).run()
        } else chain().extendMarkRange('link').setLink({ href: url }).run()
      } },
    { id: 'image', label: 'Image…', icon: ImageIcon, menu: 'Insert',
      run: async () => {
        const file = await pickFile('image/png,image/jpeg,image/gif,image/webp,image/bmp')
        if (file) await insertImageFiles(app.editor, [file])
      } },
    { id: 'image-crop', label: 'Crop image…', short: 'Crop…', icon: Crop, menu: 'Format', submenu: 'Image', contextual: true,
      enabled: () => app.editor.isActive('image'),
      run: async () => {
        const { src, width } = app.editor.getAttributes('image')
        const { from } = app.editor.state.selection
        if (!src.startsWith('data:')) return toast('Only images stored in the document can be cropped.', 'error')
        const cropped = await cropImage(src)
        if (!cropped || cropped.src === src) return
        // Its own undo step, so undoing a crop never takes the image with it.
        app.editor.chain().focus().command(({ tr }) => !!closeHistory(tr)).setNodeSelection(from).updateAttributes('image', {
          src: cropped.src,
          // Keep the scale the user chose; the height follows from the new shape.
          width: width ? Math.round(width * cropped.fraction) : null,
          height: null,
        }).run()
      } },
    { id: 'image-size', label: 'Image: size…', short: 'Size…', menu: 'Format', submenu: 'Image',
      enabled: () => app.editor.isActive('image'),
      run: async () => {
        const editor = app.editor
        const { from } = editor.state.selection
        const box = editor.view.nodeDOM(from)
        const now = box.querySelector('img').offsetWidth
        const most = box.clientWidth
        const values = await dialog({ title: 'Image size', submit: 'Apply', fields: [
          { name: 'preset', label: 'Size', type: 'select', options: [['', 'Width below'], ['0.25', '25% of the page width'],
            ['0.5', '50% of the page width'], ['0.75', '75% of the page width'], ['1', 'Full page width'],
            ['original', 'Original size']] },
          { name: 'width', label: 'Width (px)', type: 'number', min: MIN_IMAGE_WIDTH, max: most, value: now },
        ] })
        if (!values) return
        const wanted = values.preset ? most * values.preset : Number(values.width)
        const width = values.preset === 'original' ? null
          : Math.round(Math.max(MIN_IMAGE_WIDTH, Math.min(most, wanted || now)))
        editor.chain().focus().command(({ tr }) => !!closeHistory(tr)).setNodeSelection(from)
          .updateAttributes('image', { width, height: null }).run()
      } },
    ...['left', 'center', 'right'].map((value) => ({
      id: `image-${value}`, label: `Image: align ${value}`, short: `Align ${value}`, menu: 'Format', submenu: 'Image',
      enabled: () => app.editor.isActive('image'),
      run: () => chain().updateAttributes('image', { align: value }).run(),
    })),
    { id: 'image-alt', label: 'Image: alternative text…', short: 'Alternative text…', menu: 'Format', submenu: 'Image',
      enabled: () => app.editor.isActive('image'),
      run: async () => {
        const values = await dialog({ title: 'Alternative text',
          fields: [{ name: 'alt', label: 'Describe the image', value: app.editor.getAttributes('image').alt ?? '' }] })
        if (values) chain().updateAttributes('image', { alt: values.alt }).run()
      } },
    { id: 'page-break', label: 'Page break', icon: SeparatorHorizontal, shortcut: 'Mod+Enter', menu: 'Insert',
      native: true, run: () => chain().insertPageBreak().run() },
    { id: 'footnote', label: 'Footnote…', icon: Asterisk, shortcut: 'Mod+Alt+F', menu: 'Insert',
      run: async () => {
        const editor = app.editor
        const editing = editor.isActive('footnote')
        const values = await dialog({ title: editing ? 'Edit footnote' : 'Footnote', fields: [
          { name: 'text', label: 'Footnote text', type: 'textarea',
            value: editing ? editor.getAttributes('footnote').text : '' },
        ] })
        const text = values?.text.trim()
        if (!text) return
        if (editing) chain().updateAttributes('footnote', { text }).run()
        else chain().insertContent({ type: 'footnote', attrs: { text } }).run()
      } },
    { id: 'toc', label: 'Table of contents', icon: TableOfContents, menu: 'Insert',
      run: () => chain().insertContent({ type: 'toc' }).run() },
    { id: 'rule', label: 'Horizontal line', icon: Minus, menu: 'Insert',
      run: () => chain().setHorizontalRule().run() },
    { id: 'date', label: 'Date', icon: CalendarDays, menu: 'Insert',
      run: () => chain().insertContent(new Date().toLocaleDateString(undefined, { dateStyle: 'long' })).run() },
    { id: 'symbol', label: 'Special character…', icon: Omega, menu: 'Insert',
      run: () => pickCharacter(app.editor, 'Special character', SYMBOLS) },
    { id: 'emoji', label: 'Emoji…', icon: Smile, menu: 'Insert',
      run: () => pickCharacter(app.editor, 'Emoji', EMOJI) },
  )

  const tableCommand = (id, label, method, submenu, short) => ({
    id, label, menu: 'Table', submenu, short,
    enabled: () => app.editor.can()[method](),
    run: () => chain()[method]().run(),
  })
  register(
    tableCommand('row-before', 'Insert row above', 'addRowBefore', 'Insert', 'Row above'),
    tableCommand('row-after', 'Insert row below', 'addRowAfter', 'Insert', 'Row below'),
    tableCommand('col-before', 'Insert column left', 'addColumnBefore', 'Insert', 'Column left'),
    tableCommand('col-after', 'Insert column right', 'addColumnAfter', 'Insert', 'Column right'),
    tableCommand('row-delete', 'Delete row', 'deleteRow', 'Delete', 'Row'),
    tableCommand('col-delete', 'Delete column', 'deleteColumn', 'Delete', 'Column'),
    tableCommand('merge', 'Merge cells', 'mergeCells'),
    tableCommand('split', 'Split cell', 'splitCell'),
    tableCommand('header-row', 'Toggle header row', 'toggleHeaderRow'),
    tableCommand('header-col', 'Toggle header column', 'toggleHeaderColumn'),
    tableCommand('table-delete', 'Delete table', 'deleteTable', 'Delete', 'Table'),
    { id: 'cell-color', label: 'Cell shading…', menu: 'Table', enabled: () => app.editor.isActive('table'),
      run: async () => {
        const values = await dialog({ title: 'Cell shading', fields: [
          { name: 'color', label: 'Color', type: 'color', value: '#eceafb' },
          { name: 'none', label: 'No shading', type: 'checkbox' },
        ] })
        if (values) chain().setCellAttribute('backgroundColor', values.none ? null : values.color).run()
      } },
  )
}
