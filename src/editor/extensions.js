import { Extension, Mark, Node, mergeAttributes } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export const MAX_INDENT = 8

/** Paragraph-level formatting: indent level, first-line indent, spacing after. */
export const BlockFormat = Extension.create({
  name: 'blockFormat',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (e) => Number(e.dataset.indent) || 0,
            renderHTML: ({ indent }) =>
              indent ? { 'data-indent': indent, style: `margin-left: ${indent * 2.5}em` } : {},
          },
          firstLine: {
            default: false,
            parseHTML: (e) => e.hasAttribute('data-first-line'),
            renderHTML: ({ firstLine }) =>
              firstLine ? { 'data-first-line': '', style: 'text-indent: 2.5em' } : {},
          },
          lineHeight: {
            default: null,
            parseHTML: (e) => e.style.lineHeight || null,
            renderHTML: ({ lineHeight }) => (lineHeight ? { style: `line-height: ${lineHeight}` } : {}),
          },
          spaceAfter: {
            default: null,
            parseHTML: (e) => e.dataset.spaceAfter ?? null,
            renderHTML: ({ spaceAfter }) =>
              spaceAfter === null
                ? {}
                : { 'data-space-after': spaceAfter, style: `margin-bottom: ${spaceAfter}pt` },
          },
        },
      },
    ]
  },
  addCommands() {
    const shift =
      (delta) =>
      () =>
      ({ state, tr, dispatch }) => {
        const { from, to } = state.selection
        state.doc.nodesBetween(from, to, (node, pos) => {
          if (!['paragraph', 'heading'].includes(node.type.name)) return
          const indent = Math.min(MAX_INDENT, Math.max(0, node.attrs.indent + delta))
          if (dispatch) tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent })
          return false
        })
        return true
      }
    return {
      indent: shift(1),
      outdent: shift(-1),
      setBlockAttribute:
        (name, value) =>
        ({ commands }) =>
          ['paragraph', 'heading']
            .map((type) => commands.updateAttributes(type, { [name]: value }))
            .some(Boolean),
    }
  },
  addKeyboardShortcuts() {
    // Lists and tables keep their own Tab behaviour.
    const plain = () =>
      !this.editor.isActive('listItem') &&
      !this.editor.isActive('taskItem') &&
      !this.editor.isActive('table') &&
      !this.editor.isActive('codeBlock')
    return {
      Tab: () => plain() && this.editor.commands.indent(),
      'Shift-Tab': () => plain() && this.editor.commands.outdent(),
    }
  },
})

export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML: () => [{ tag: 'div[data-page-break]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'div',
    mergeAttributes(HTMLAttributes, { 'data-page-break': '', class: 'page-break' }),
  ],
  addCommands() {
    return {
      insertPageBreak:
        () =>
        ({ commands }) =>
          commands.insertContent([{ type: this.name }, { type: 'paragraph' }]),
    }
  },
  addKeyboardShortcuts() {
    return { 'Mod-Enter': () => this.editor.commands.insertPageBreak() }
  },
})

const cellBackground = {
  backgroundColor: {
    default: null,
    parseHTML: (e) => e.style.backgroundColor || null,
    renderHTML: ({ backgroundColor }) =>
      backgroundColor ? { style: `background-color: ${backgroundColor}` } : {},
  },
}

export const CellShading = Extension.create({
  name: 'cellShading',
  addGlobalAttributes: () => [{ types: ['tableCell', 'tableHeader'], attributes: cellBackground }],
})

/** Anchors a comment thread to a range of text. The thread lives on the document record. */
export const Comment = Mark.create({
  name: 'comment',
  inclusive: false,
  excludes: '',
  addAttributes: () => ({
    id: {
      default: null,
      parseHTML: (e) => e.dataset.comment,
      renderHTML: ({ id }) => ({ 'data-comment': id }),
    },
  }),
  parseHTML: () => [{ tag: 'span[data-comment]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { class: 'comment' }), 0],
})

export const Footnote = Node.create({
  name: 'footnote',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({
    text: {
      default: '',
      parseHTML: (e) => e.dataset.footnote,
      renderHTML: ({ text }) => ({ 'data-footnote': text, title: text }),
    },
  }),
  parseHTML: () => [{ tag: 'sup[data-footnote]', priority: 100 }],
  renderHTML: ({ HTMLAttributes }) => ['sup', mergeAttributes(HTMLAttributes, { class: 'footnote' })],
})

export function headingsOf(doc) {
  const list = []
  doc.descendants((node, pos) => {
    if (node.type.name === 'heading' && node.textContent.trim()) {
      list.push({ level: node.attrs.level, text: node.textContent, pos })
    }
  })
  return list
}

export const Toc = Node.create({
  name: 'toc',
  group: 'block',
  atom: true,
  parseHTML: () => [{ tag: 'div[data-toc]' }],
  renderHTML: () => ['div', { 'data-toc': '' }],
  addNodeView() {
    return ({ editor }) => {
      const dom = document.createElement('div')
      dom.className = 'toc'
      let signature
      const draw = () => {
        const headings = headingsOf(editor.state.doc)
        const next = JSON.stringify(headings.map((h) => [h.level, h.text]))
        if (next === signature) return
        signature = next
        const title = document.createElement('p')
        title.className = 'toc-title'
        title.textContent = 'Contents'
        dom.replaceChildren(title, ...headings.map((heading, index) => {
          const line = document.createElement('a')
          line.textContent = heading.text
          line.style.paddingLeft = `${(heading.level - 1) * 1.5}em`
          line.addEventListener('click', () => {
            // Positions move as the text changes, so look the heading up again.
            const current = headingsOf(editor.state.doc)[index]
            if (current) editor.view.nodeDOM(current.pos)?.scrollIntoView({ block: 'start' })
          })
          return line
        }))
        if (!headings.length) dom.append('Add headings to fill the table of contents.')
      }
      draw()
      editor.on('update', draw)
      return { dom, ignoreMutation: () => true, destroy: () => editor.off('update', draw) }
    }
  },
})

/** Lists footnote texts, in order, after the last block of the document. */
export const FootnoteList = Extension.create({
  name: 'footnoteList',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations(state) {
            const notes = []
            state.doc.descendants((node) => {
              if (node.type.name === 'footnote') notes.push(node.attrs.text)
            })
            if (!notes.length) return null
            return DecorationSet.create(state.doc, [
              Decoration.widget(state.doc.content.size, () => {
                const list = document.createElement('ol')
                list.className = 'footnote-list'
                list.contentEditable = 'false'
                for (const note of notes) list.appendChild(document.createElement('li')).textContent = note
                return list
              }, { side: 1, key: `notes-${JSON.stringify(notes)}` }),
            ])
          },
        },
      }),
    ]
  },
})
