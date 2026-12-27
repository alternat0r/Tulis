import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

/**
 * The presets, described once. The editor, previews, HTML export and Word export
 * all derive their appearance from this list.
 * borders: 'all' | 'rows' | 'none'
 */
export const TABLE_STYLES = [
  { id: 'grid', label: 'Grid', borders: 'all', line: '#8f8ca8', headFill: '#f2f1f7' },
  { id: 'minimal', label: 'Minimal', borders: 'rows', line: '#b9b6cc' },
  { id: 'accent', label: 'Indigo header', borders: 'all', line: '#b9b4dd', headFill: '#4a3aa7', headText: '#ffffff' },
  { id: 'banded', label: 'Banded rows', borders: 'none', line: '#d9d6ea', headFill: '#d9d4f5', band: '#f3f2fb' },
  { id: 'dark', label: 'Dark header', borders: 'rows', line: '#9a98a8', headFill: '#24222f', headText: '#ffffff', band: '#f4f4f6' },
  { id: 'warm', label: 'Warm', borders: 'all', line: '#e2c08d', headFill: '#f8e3bd', band: '#fdf6ea' },
  { id: 'borderless', label: 'No borders', borders: 'none' },
]

export const tableStyle = (id) => TABLE_STYLES.find((s) => s.id === id) ?? TABLE_STYLES[0]

/** CSS for every preset, limited to elements under `scope`. */
export function tableCss(scope = '') {
  return TABLE_STYLES.map((s) => {
    const sel = `${scope} [data-table-style="${s.id}"]`.trim()
    const border = s.borders === 'all' ? `border: 1px solid ${s.line};`
      : s.borders === 'rows' ? `border: 0; border-bottom: 1px solid ${s.line};` : 'border: 0;'
    return [
      `${sel} td, ${sel} th { ${border} background-color: transparent; color: inherit; }`,
      s.band ? `${sel} tr:nth-child(odd) td { background-color: ${s.band}; }` : '',
      `${sel} th { ${s.headFill ? `background-color: ${s.headFill};` : ''} ${s.headText ? `color: ${s.headText};` : ''} }`,
    ].join('\n')
  }).join('\n')
}

export const TableStyle = Extension.create({
  name: 'tableStyle',
  addGlobalAttributes: () => [{
    types: ['table'],
    attributes: {
      tableStyle: {
        default: 'grid',
        parseHTML: (e) => tableStyle(e.getAttribute('data-table-style')).id,
        renderHTML: (attrs) => ({ 'data-table-style': attrs.tableStyle }),
      },
    },
  }],
  // Resizable tables are drawn by a node view that ignores attributes, so mark the wrapper too.
  addProseMirrorPlugins: () => [new Plugin({
    props: {
      decorations(state) {
        const list = []
        state.doc.descendants((node, pos) => {
          if (node.type.name === 'table') {
            list.push(Decoration.node(pos, pos + node.nodeSize, { 'data-table-style': node.attrs.tableStyle }))
          }
        })
        return DecorationSet.create(state.doc, list)
      },
    },
  })],
})
