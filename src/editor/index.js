import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { TextStyleKit } from '@tiptap/extension-text-style'
import Highlight from '@tiptap/extension-highlight'
import TextAlign from '@tiptap/extension-text-align'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { TableKit } from '@tiptap/extension-table'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import Image from '@tiptap/extension-image'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import { BlockFormat, CellShading, Comment, Footnote, FootnoteList, PageBreak, Toc } from './extensions.js'
import { TableStyle } from './table-styles.js'

const AlignedImage = Image.extend({
  addNodeView() {
    const create = this.parent?.()
    return (props) => {
      const view = create(props)
      const update = view.update.bind(view)
      const { src } = props.node.attrs
      view.update = (node, ...rest) => node.attrs.src === src && update(node, ...rest)
      return view
    }
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: 'left',
        parseHTML: (e) => e.dataset.align ?? 'left',
        renderHTML: ({ align }) => ({ 'data-align': align }),
      },
    }
  },
})

export function baseExtensions() {
  return [
    StarterKit.configure({
      link: { openOnClick: false, defaultProtocol: 'https' },
      heading: { levels: [1, 2, 3, 4, 5, 6] },
    }),
    TextStyleKit.configure({ lineHeight: false }),
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Subscript,
    Superscript,
    TableKit.configure({ table: { resizable: true } }),
    TaskList,
    TaskItem.configure({ nested: true }),
    AlignedImage.configure({
      allowBase64: true,
      resize: { enabled: true, minWidth: 40, minHeight: 40, alwaysPreserveAspectRatio: true },
    }),
    CharacterCount,
    Placeholder.configure({ placeholder: 'Start writing…' }),
    BlockFormat,
    CellShading,
    PageBreak,
    TableStyle,
    Comment,
    Footnote,
    FootnoteList,
    Toc,
  ]
}

export function createEditor(element, extra = []) {
  return new Editor({
    element,
    extensions: [...baseExtensions(), ...extra],
    editorProps: { attributes: { spellcheck: 'true', 'aria-label': 'Document' } },
  })
}
