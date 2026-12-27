import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Code, IndentDecrease, IndentIncrease,
  Italic, List, ListChecks, ListOrdered, Paintbrush, Quote, Redo2, RemoveFormatting, SquareCode,
  Strikethrough, Subscript, Superscript, Underline, Undo2,
} from 'lucide'
import { register } from '../core/registry.js'
import { dialog, toast } from '../core/ui.js'

export function registerFormatCommands(app) {
  const editor = () => app.editor
  const chain = () => editor().chain().focus()
  const mark = (id, label, icon, name, toggle, shortcut) => ({
    id, label, icon, shortcut, menu: 'Format', submenu: 'Text', native: true,
    run: () => chain()[toggle]().run(),
    active: () => editor().isActive(name),
  })
  const align = (value, label, icon, shortcut) => ({
    id: `align-${value}`, label, icon, shortcut, menu: 'Format', submenu: 'Align', native: true,
    run: () => chain().setTextAlign(value).run(),
    active: () => editor().isActive({ textAlign: value }),
  })

  let painter = null
  const stopPainting = () => {
    painter = null
    document.body.classList.remove('painting')
    app.refresh()
  }
  document.addEventListener('mouseup', () => {
    if (!painter || editor().state.selection.empty) return
    const marks = painter
    let c = chain().unsetAllMarks()
    for (const m of marks) c = c.setMark(m.type.name, m.attrs)
    c.run()
    stopPainting()
  })

  register(
    { id: 'undo', label: 'Undo', icon: Undo2, shortcut: 'Mod+Z', menu: 'Edit', native: true,
      run: () => chain().undo().run(), enabled: () => editor().can().undo() },
    { id: 'redo', label: 'Redo', icon: Redo2, shortcut: 'Mod+Y', menu: 'Edit', native: true,
      run: () => chain().redo().run(), enabled: () => editor().can().redo() },
    { id: 'select-all', label: 'Select all', shortcut: 'Mod+A', menu: 'Edit', native: true,
      run: () => chain().selectAll().run() },
    { id: 'format-painter', label: 'Format painter', icon: Paintbrush, menu: 'Format',
      active: () => !!painter,
      run: () => {
        if (painter) return stopPainting()
        const { $from, empty } = editor().state.selection
        painter = empty ? editor().state.storedMarks ?? $from.marks() : $from.nodeAfter?.marks ?? []
        painter = painter.filter((m) => !['link', 'comment'].includes(m.type.name))
        document.body.classList.add('painting')
        toast('Select text to apply the copied formatting.')
        app.refresh()
      } },
    mark('bold', 'Bold', Bold, 'bold', 'toggleBold', 'Mod+B'),
    mark('italic', 'Italic', Italic, 'italic', 'toggleItalic', 'Mod+I'),
    mark('underline', 'Underline', Underline, 'underline', 'toggleUnderline', 'Mod+U'),
    mark('strike', 'Strikethrough', Strikethrough, 'strike', 'toggleStrike', 'Mod+Shift+S'),
    mark('subscript', 'Subscript', Subscript, 'subscript', 'toggleSubscript', 'Mod+,'),
    mark('superscript', 'Superscript', Superscript, 'superscript', 'toggleSuperscript', 'Mod+.'),
    mark('code', 'Inline code', Code, 'code', 'toggleCode', 'Mod+E'),
    { id: 'clear-format', label: 'Clear formatting', icon: RemoveFormatting, menu: 'Format',
      run: () => chain().unsetAllMarks().clearNodes().unsetTextAlign().run() },
    align('left', 'Align left', AlignLeft, 'Mod+Shift+L'),
    align('center', 'Align center', AlignCenter, 'Mod+Shift+E'),
    align('right', 'Align right', AlignRight, 'Mod+Shift+R'),
    align('justify', 'Justify', AlignJustify, 'Mod+Shift+J'),
    { id: 'bullet-list', label: 'Bulleted list', icon: List, menu: 'Format', submenu: 'Lists', shortcut: 'Mod+Shift+8',
      native: true, run: () => chain().toggleBulletList().run(), active: () => editor().isActive('bulletList') },
    { id: 'ordered-list', label: 'Numbered list', icon: ListOrdered, menu: 'Format', submenu: 'Lists', shortcut: 'Mod+Shift+7',
      native: true, run: () => chain().toggleOrderedList().run(), active: () => editor().isActive('orderedList') },
    { id: 'task-list', label: 'Checklist', icon: ListChecks, menu: 'Format', submenu: 'Lists', shortcut: 'Mod+Shift+9',
      native: true, run: () => chain().toggleTaskList().run(), active: () => editor().isActive('taskList') },
    { id: 'outdent', label: 'Decrease indent', icon: IndentDecrease, menu: 'Format', submenu: 'Indent and spacing',
      run: () => {
        const list = ['listItem', 'taskItem'].find((t) => editor().isActive(t))
        return list ? chain().liftListItem(list).run() : chain().outdent().run()
      } },
    { id: 'indent', label: 'Increase indent', icon: IndentIncrease, menu: 'Format', submenu: 'Indent and spacing',
      run: () => {
        const list = ['listItem', 'taskItem'].find((t) => editor().isActive(t))
        return list ? chain().sinkListItem(list).run() : chain().indent().run()
      } },
    { id: 'first-line', label: 'First-line indent', menu: 'Format', submenu: 'Indent and spacing',
      active: () => editor().isActive({ firstLine: true }),
      run: () => chain().setBlockAttribute('firstLine', !editor().isActive({ firstLine: true })).run() },
    { id: 'paragraph-spacing', label: 'Paragraph spacing…', menu: 'Format', submenu: 'Indent and spacing',
      run: async () => {
        const current = editor().getAttributes(editor().isActive('heading') ? 'heading' : 'paragraph')
        const values = await dialog({
          title: 'Paragraph spacing',
          fields: [{ name: 'after', label: 'Space after (pt)', type: 'number', min: 0, max: 96,
            value: current.spaceAfter ?? 6 }],
        })
        if (values) chain().setBlockAttribute('spaceAfter', values.after === '' ? null : values.after).run()
      } },
    { id: 'quote', label: 'Block quote', icon: Quote, menu: 'Format', shortcut: 'Mod+Shift+B', native: true,
      run: () => chain().toggleBlockquote().run(), active: () => editor().isActive('blockquote') },
    { id: 'code-block', label: 'Code block', icon: SquareCode, menu: 'Format', shortcut: 'Mod+Alt+C',
      native: true, run: () => chain().toggleCodeBlock().run(), active: () => editor().isActive('codeBlock') },
  )
}
