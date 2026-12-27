import { LayoutTemplate, Table } from 'lucide'
import { register } from '../core/registry.js'
import { dialog, el } from '../core/ui.js'
import { TABLE_STYLES, tableCss } from '../editor/table-styles.js'

/** A gallery of radio buttons, each showing a miniature of the preset. */
function stylePicker(selected) {
  const options = TABLE_STYLES.map((style) => {
    const input = el('input', { type: 'radio', name: 'table-style', value: style.id, checked: style.id === selected })
    const rows = [0, 1, 2, 3].map((r) => el('tr', {}, [0, 1, 2].map(() => el(r ? 'td' : 'th', {}, '–'))))
    return el('label', {}, input,
      el('table', { 'data-table-style': style.id, 'aria-hidden': 'true' }, el('tbody', {}, rows)),
      el('span', {}, style.label))
  })
  const node = el('fieldset.style-gallery', {}, el('legend', {}, 'Table style'), options)
  return { node, value: () => node.querySelector('input:checked')?.value ?? 'grid' }
}

export function registerTableCommands(app) {
  document.head.append(el('style', {}, `${tableCss('.ProseMirror')}\n${tableCss('.style-gallery')}\n${tableCss('.thumb-page')}`))
  const chain = () => app.editor.chain().focus()
  let last = 'grid'

  register(
    { id: 'table', label: 'Table…', icon: Table, menu: 'Insert',
      run: async () => {
        const picker = stylePicker(last)
        const values = await dialog({ title: 'Insert table', submit: 'Insert', wide: true, body: picker.node, fields: [
          { name: 'rows', label: 'Rows', type: 'number', min: 1, max: 100, value: 3, required: true },
          { name: 'cols', label: 'Columns', type: 'number', min: 1, max: 20, value: 3, required: true },
          { name: 'header', label: 'Header row', type: 'checkbox', value: true },
        ] })
        if (!values) return
        last = picker.value()
        chain().insertTable({ rows: +values.rows, cols: +values.cols, withHeaderRow: values.header })
          .updateAttributes('table', { tableStyle: last }).run()
      } },
    { id: 'table-style', label: 'Table style…', icon: LayoutTemplate, menu: 'Table', contextual: true,
      enabled: () => app.editor.isActive('table'),
      run: async () => {
        const picker = stylePicker(app.editor.getAttributes('table').tableStyle)
        if (!(await dialog({ title: 'Table style', submit: 'Apply', wide: true, body: picker.node }))) return
        last = picker.value()
        chain().updateAttributes('table', { tableStyle: last }).run()
      } },
  )
}
