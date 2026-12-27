import {
  AlignmentType, BorderStyle, CommentRangeEnd, CommentRangeStart, CommentReference, Document,
  ExternalHyperlink, Footer, FootnoteReferenceRun, Header, HeadingLevel, ImageRun, LevelFormat,
  Packer, PageBreak, PageNumber, PageOrientation, Paragraph, ShadingType, Table, TableCell,
  TableRow, TextRun, WidthType,
} from 'docx'
import { tableStyle } from '../editor/table-styles.js'

const TWIPS_PER_MM = 1440 / 25.4
const INDENT = 550 // 2.5em at 11pt
const ALIGN = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED }
const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6]
const HEADING_SIZES = [44, 34, 28, 24, 22, 22]

export function hexColor(value) {
  if (!value) return undefined
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1]
  if (hex) return (hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex).toUpperCase()
  const rgb = value.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i)
  return rgb ? rgb.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase() : undefined
}

/** Font size in half points, from "14pt" or "18px". */
export function halfPoints(size) {
  const [, number, unit] = String(size ?? '').match(/^([\d.]+)(pt|px)?$/) ?? []
  return number ? Math.round(Number(number) * (unit === 'px' ? 1.5 : 2)) : undefined
}

const shading = (color) => (color ? { type: ShadingType.CLEAR, color: 'auto', fill: color } : undefined)

function runOptions(marks = []) {
  const options = {}
  for (const { type, attrs = {} } of marks) {
    if (type === 'bold') options.bold = true
    else if (type === 'italic') options.italics = true
    else if (type === 'underline') options.underline = {}
    else if (type === 'strike') options.strike = true
    else if (type === 'subscript') options.subScript = true
    else if (type === 'superscript') options.superScript = true
    else if (type === 'code') options.font = 'Consolas'
    else if (type === 'highlight') options.shading = shading(hexColor(attrs.color) ?? 'FFF176')
    else if (type === 'textStyle') {
      if (attrs.color) options.color = hexColor(attrs.color)
      if (attrs.fontFamily) options.font = attrs.fontFamily.split(',')[0].replace(/["']/g, '').trim()
      if (attrs.fontSize) options.size = halfPoints(attrs.fontSize)
      if (attrs.backgroundColor) options.shading = shading(hexColor(attrs.backgroundColor))
    }
  }
  return options
}

/** First and last inline node carrying each comment, so ranges can span paragraphs. */
function commentRanges(content, comments) {
  const ranges = new Map()
  const walk = (node) => {
    for (const mark of node.marks ?? []) {
      const thread = mark.type === 'comment' && comments[mark.attrs.id]
      if (!thread || thread.resolved) continue
      const range = ranges.get(mark.attrs.id)
      if (range) range.last = node
      else ranges.set(mark.attrs.id, { id: ranges.size, first: node, last: node, thread })
    }
    node.content?.forEach(walk)
  }
  walk(content)
  return [...ranges.values()]
}

/**
 * Builds a .docx Document from editor JSON. `loadImage(src)` resolves to
 * { type, data, width, height } or null when the image cannot be embedded.
 */
export async function buildDocx({ content, settings, comments = {}, title }, { pageSize, loadImage }) {
  const [widthMm, heightMm] = pageSize
  const { margins } = settings
  const contentPx = ((widthMm - margins.left - margins.right) / 25.4) * 96
  const footnotes = {}
  const ranges = commentRanges(content, comments)
  const headings = []
  const collect = (node) => {
    if (node.type === 'heading') headings.push(node)
    node.content?.forEach(collect)
  }
  collect(content)
  const orderedStarts = new Set([1])
  let listInstance = 0

  const textOf = (node) => (node.content ?? []).map((c) => c.text ?? (c.type === 'hardBreak' ? '\n' : textOf(c))).join('')

  async function inline(nodes = []) {
    const out = []
    let link = null
    const flushLink = () => {
      if (link) out.push(new ExternalHyperlink({ link: link.href, children: link.children }))
      link = null
    }
    for (const node of nodes) {
      const starting = ranges.filter((r) => r.first === node)
      const ending = ranges.filter((r) => r.last === node)
      const href = node.marks?.find((m) => m.type === 'link')?.attrs.href
      const external = /^(https?:|mailto:|tel:)/i.test(href ?? '') ? href : null
      if (link && (link.href !== external || starting.length)) flushLink()
      for (const r of starting) out.push(new CommentRangeStart(r.id))

      let run = null
      if (node.type === 'text') {
        run = new TextRun({ ...runOptions(node.marks), text: node.text, style: external ? 'Hyperlink' : undefined })
      } else if (node.type === 'hardBreak') run = new TextRun({ break: 1 })
      else if (node.type === 'footnote') {
        const id = Object.keys(footnotes).length + 1
        footnotes[id] = { children: [new Paragraph(node.attrs.text)] }
        run = new FootnoteReferenceRun(id)
      } else if (node.type === 'image') run = await image(node)
      if (run) {
        if (external) {
          link ??= { href: external, children: [] }
          link.children.push(run)
        } else out.push(run)
      }
      if (ending.length) flushLink()
      for (const r of ending) out.push(new CommentRangeEnd(r.id), new TextRun({ children: [new CommentReference(r.id)] }))
    }
    flushLink()
    return out
  }

  async function image({ attrs }) {
    const loaded = await loadImage(attrs.src)
    if (!loaded) return new TextRun({ text: `[image: ${attrs.alt || 'not embedded'}]`, italics: true })
    let width = Number(attrs.width) || loaded.width
    let height = Number(attrs.height) || (width * loaded.height) / loaded.width
    if (width > contentPx) {
      height *= contentPx / width
      width = contentPx
    }
    const alt = attrs.alt || 'Image'
    return new ImageRun({
      type: loaded.type,
      data: loaded.data,
      transformation: { width: Math.round(width), height: Math.round(height) },
      altText: { name: alt, title: alt, description: alt },
    })
  }

  function paragraphOptions({ attrs = {} }, context) {
    const options = {}
    if (attrs.textAlign) options.alignment = ALIGN[attrs.textAlign]
    const left = (context.indent ?? 0) + (attrs.indent ?? 0) * INDENT
    if (left || attrs.firstLine) options.indent = { left, firstLine: attrs.firstLine ? INDENT : undefined }
    const lineHeight = Number(attrs.lineHeight)
    const spacing = {}
    if (lineHeight) spacing.line = Math.round(lineHeight * 240)
    if (attrs.spaceAfter !== null && attrs.spaceAfter !== undefined) spacing.after = Number(attrs.spaceAfter) * 20
    if (Object.keys(spacing).length) options.spacing = spacing
    if (context.quote) options.border = { left: { style: BorderStyle.SINGLE, size: 18, color: 'B9B4DD', space: 10 } }
    return options
  }

  async function blocks(nodes = [], context = {}) {
    const out = []
    for (const node of nodes) out.push(...(await block(node, context)))
    return out
  }

  async function list(node, context) {
    const level = context.level ?? 0
    const ordered = node.type === 'orderedList'
    const start = node.attrs?.start ?? 1
    if (ordered) orderedStarts.add(start)
    const instance = ++listInstance
    const indent = (context.indent ?? 0) + 720
    const out = []
    for (const item of node.content ?? []) {
      let first = true
      for (const child of item.content ?? []) {
        if (['bulletList', 'orderedList', 'taskList'].includes(child.type)) {
          out.push(...(await list(child, { ...context, level: level + 1, indent })))
        } else if (first && child.type === 'paragraph') {
          const options = paragraphOptions(child, {})
          const children = await inline(child.content)
          if (node.type === 'taskList') {
            options.indent = { left: indent }
            children.unshift(new TextRun(item.attrs?.checked ? '☒ ' : '☐ '))
          } else {
            options.numbering = { reference: ordered ? `ordered-${start}` : 'bullet', level: Math.min(level, 8), instance }
          }
          out.push(new Paragraph({ ...options, children }))
        } else out.push(...(await block(child, { ...context, indent })))
        first = false
      }
    }
    return out
  }

  async function table(node) {
    const style = tableStyle(node.attrs?.tableStyle)
    const line = style.borders === 'none' ? null : { style: BorderStyle.SINGLE, size: 4, color: hexColor(style.line) }
    const none = { style: BorderStyle.NONE, size: 0, color: 'auto' }
    const across = line ?? none
    const down = style.borders === 'all' ? line : none
    const rows = []
    for (const [index, row] of (node.content ?? []).entries()) {
      const cells = []
      for (const cell of row.content ?? []) {
        const header = cell.type === 'tableHeader'
        const children = await blocks(cell.content, { bold: header, color: header ? hexColor(style.headText) : undefined })
        const banded = !header && index % 2 === 0 ? style.band : null
        cells.push(new TableCell({
          children: children.length ? children : [new Paragraph({})],
          columnSpan: cell.attrs?.colspan ?? 1,
          rowSpan: cell.attrs?.rowspan ?? 1,
          shading: shading(hexColor(cell.attrs?.backgroundColor) ?? hexColor(header ? style.headFill : banded)),
          margins: { top: 60, bottom: 60, left: 100, right: 100 },
        }))
      }
      const isHeader = index === 0 && row.content?.every((c) => c.type === 'tableHeader')
      rows.push(new TableRow({ children: cells, tableHeader: isHeader || undefined }))
    }
    return new Table({
      rows,
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: { top: across, bottom: across, insideHorizontal: across, left: down, right: down, insideVertical: down },
    })
  }

  async function block(node, context) {
    switch (node.type) {
      case 'paragraph':
      case 'heading': {
        const extra = [{ type: 'bold' }]
        if (context.color) extra.push({ type: 'textStyle', attrs: { color: `#${context.color}` } })
        // The preset colour goes first so that a colour chosen by the user wins.
        const source = context.bold
          ? { ...node, content: node.content?.map((c) => (c.type === 'text' ? { ...c, marks: [...extra, ...(c.marks ?? [])] } : c)) }
          : node
        // Comment ranges are matched by node identity, so keep it for unchanged nodes.
        return [new Paragraph({
          ...paragraphOptions(node, context),
          heading: node.type === 'heading' ? HEADINGS[node.attrs.level - 1] : undefined,
          children: await inline(source.content),
        })]
      }
      case 'bulletList':
      case 'orderedList':
      case 'taskList':
        return list(node, context)
      case 'blockquote':
        return blocks(node.content, { ...context, quote: true, indent: (context.indent ?? 0) + INDENT })
      case 'codeBlock':
        return [new Paragraph({
          ...paragraphOptions({ attrs: {} }, context),
          shading: shading('F2F1F7'),
          children: textOf(node).split('\n').map((line, i) => new TextRun({ text: line, font: 'Consolas', size: 20, break: i ? 1 : 0 })),
        })]
      case 'horizontalRule':
        return [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '999999' } } })]
      case 'pageBreak':
        return [new Paragraph({ children: [new PageBreak()] })]
      case 'table':
        return [await table(node)]
      case 'image':
        return [new Paragraph({ alignment: ALIGN[node.attrs.align] ?? ALIGN.left, children: [await image(node)] })]
      case 'toc':
        return [
          new Paragraph({ children: [new TextRun({ text: 'Contents', bold: true })] }),
          ...headings.map((h) => new Paragraph({ indent: { left: (h.attrs.level - 1) * 330 }, children: [new TextRun(textOf(h))] })),
        ]
      default:
        return blocks(node.content, context)
    }
  }

  const children = await blocks(content.content)
  const levels = (format, start = 1) => Array.from({ length: 9 }, (_, level) => ({
    level,
    format: format === LevelFormat.BULLET ? format : [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN][level % 3],
    text: format === LevelFormat.BULLET ? ['•', '◦', '▪'][level % 3] : `%${level + 1}.`,
    start: level === 0 ? start : 1,
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
  }))

  const footerRuns = []
  if (settings.footer) footerRuns.push(new TextRun(settings.footer))
  if (settings.pageNumbers) {
    footerRuns.push(new TextRun({ children: [settings.footer ? '    ' : '', PageNumber.CURRENT] }))
  }
  const twips = (mm) => Math.round(mm * TWIPS_PER_MM)
  const landscape = settings.orientation === 'landscape'

  return new Document({
    title,
    creator: 'Tulis',
    styles: {
      default: {
        document: { run: { font: 'Calibri', size: 22 }, paragraph: { spacing: { after: 120, line: 276 } } },
        ...Object.fromEntries(HEADING_SIZES.map((size, i) => [`heading${i + 1}`, {
          run: { size, bold: true, color: '000000', italics: i === 5 },
          paragraph: { spacing: { before: 160, after: 120 }, keepNext: true },
        }])),
      },
    },
    numbering: {
      config: [
        { reference: 'bullet', levels: levels(LevelFormat.BULLET) },
        ...[...orderedStarts].map((start) => ({ reference: `ordered-${start}`, levels: levels(LevelFormat.DECIMAL, start) })),
      ],
    },
    footnotes,
    comments: {
      children: ranges.map(({ id, thread }) => ({
        id,
        author: 'Tulis',
        date: new Date(thread.at),
        children: [thread.text, ...(thread.replies ?? []).map((r) => `Reply: ${r.text}`)].map((t) => new Paragraph(t)),
      })),
    },
    sections: [{
      properties: {
        page: {
          // docx swaps width and height itself for landscape.
          size: {
            width: twips(landscape ? heightMm : widthMm),
            height: twips(landscape ? widthMm : heightMm),
            orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
          },
          margin: { top: twips(margins.top), right: twips(margins.right), bottom: twips(margins.bottom), left: twips(margins.left) },
        },
      },
      headers: settings.header
        ? { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.CENTER, text: settings.header })] }) }
        : undefined,
      footers: footerRuns.length
        ? { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: footerRuns })] }) }
        : undefined,
      children: children.length ? children : [new Paragraph({})],
    }],
  })
}

export const docxBlob = async (record, options) => Packer.toBlob(await buildDocx(record, options))
