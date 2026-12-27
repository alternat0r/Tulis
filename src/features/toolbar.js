import { Baseline, ChevronDown, Highlighter } from 'lucide'
import { commands, MENUS, shortcutLabel } from '../core/registry.js'
import { el, icon } from '../core/ui.js'

const FONTS = [
  'Arial', 'Calibri', 'Cambria', 'Comic Sans MS', 'Courier New', 'Garamond', 'Georgia', 'Helvetica',
  'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana',
]
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72]
const STYLES = [['p', 'Normal text'], ...[1, 2, 3, 4, 5, 6].map((n) => [`h${n}`, `Heading ${n}`])]
const SPACING = ['1', '1.15', '1.5', '2', '2.5', '3']

const LAYOUT = [
  ['undo', 'redo', 'format-painter'],
  ['@style', '@font', '@size'],
  ['bold', 'italic', 'underline', 'strike', '@color', '@highlight', 'clear-format'],
  ['align-left', 'align-center', 'align-right', 'align-justify', '@spacing'],
  ['bullet-list', 'ordered-list', 'task-list', 'outdent', 'indent'],
  ['link', 'image', 'table', 'page-break', 'comment'],
  ['find'],
]

function run(command) {
  if (command.enabled && !command.enabled()) return
  command.run()
}

export function buildMenubar() {
  const bar = el('nav.menubar', { 'aria-label': 'Menus' })
  let open = null
  const close = () => {
    open?.list.remove()
    open?.button.setAttribute('aria-expanded', 'false')
    open = null
  }
  const show = (name, button) => {
    close()
    const list = el('div.menu', { role: 'menu' },
      [...commands.values()].filter((c) => c.menu === name).map((c) =>
        el('button', {
          role: 'menuitem', type: 'button', disabled: c.enabled ? !c.enabled() : false,
          'aria-pressed': c.active ? String(c.active()) : undefined,
          onclick: () => { close(); run(c) },
        }, el('span.menu-icon', {}, c.icon ? icon(c.icon) : ''), el('span', {}, c.label),
          el('kbd', {}, shortcutLabel(c.shortcut))),
      ),
    )
    document.body.append(list)
    const box = button.getBoundingClientRect()
    list.style.top = `${box.bottom + 4}px`
    list.style.left = `${Math.max(8, Math.min(box.left, innerWidth - list.offsetWidth - 8))}px`
    button.setAttribute('aria-expanded', 'true')
    open = { list, button, name }
  }
  for (const name of MENUS) {
    const button = el('button', {
      type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
      onmousedown: (e) => e.preventDefault(),
      onclick: () => (open?.name === name ? close() : show(name, button)),
      onmouseenter: () => open && open.name !== name && show(name, button),
    }, name)
    bar.append(button)
  }
  document.addEventListener('pointerdown', (e) => {
    if (open && !open.list.contains(e.target) && !bar.contains(e.target)) close()
  })
  document.addEventListener('keydown', (e) => e.key === 'Escape' && close())
  return bar
}

export function buildToolbar(app) {
  const chain = () => app.editor.chain().focus()
  const updaters = []
  const select = (label, options, read, write) => {
    const node = el('select', { 'aria-label': label, title: label, onchange: () => write(node.value) },
      options.map(([value, text]) => el('option', { value }, text)))
    updaters.push(() => {
      const value = read()
      // Show imported values that are not in the preset list.
      if (value && ![...node.options].some((o) => o.value === value)) node.add(new Option(value, value))
      node.value = value
    })
    return node
  }
  const swatch = (label, glyph, fallback, read, write, clear) => {
    const input = el('input', { type: 'color', value: fallback, 'aria-label': label,
      oninput: () => write(input.value) })
    updaters.push(() => {
      const value = read()
      input.parentElement.style.setProperty('--swatch', value || 'transparent')
      if (/^#[0-9a-f]{6}$/i.test(value)) input.value = value
    })
    return el('span.swatch-group', {},
      el('label.swatch', { title: label }, icon(glyph), input),
      el('button.drop', { type: 'button', title: `Remove ${label.toLowerCase()}`,
        'aria-label': `Remove ${label.toLowerCase()}`, onclick: clear }, icon(ChevronDown)))
  }

  const widgets = {
    '@style': () => select('Paragraph style', STYLES,
      () => {
        for (let n = 1; n <= 6; n++) if (app.editor.isActive('heading', { level: n })) return `h${n}`
        return 'p'
      },
      (v) => (v === 'p' ? chain().setParagraph().run() : chain().setHeading({ level: +v[1] }).run())),
    '@font': () => select('Font', [['', 'Default font'], ...FONTS.map((f) => [f, f])],
      () => (app.editor.getAttributes('textStyle').fontFamily ?? '').replace(/["']/g, ''),
      (v) => (v ? chain().setFontFamily(v).run() : chain().unsetFontFamily().run())),
    '@size': () => select('Font size', [['', 'Size'], ...SIZES.map((s) => [`${s}pt`, String(s)])],
      () => app.editor.getAttributes('textStyle').fontSize ?? '',
      (v) => (v ? chain().setFontSize(v).run() : chain().unsetFontSize().run())),
    '@color': () => swatch('Text color', Baseline, '#c0262d',
      () => app.editor.getAttributes('textStyle').color,
      (v) => chain().setColor(v).run(), () => chain().unsetColor().run()),
    '@highlight': () => swatch('Highlight', Highlighter, '#fff176',
      () => app.editor.getAttributes('highlight').color,
      (v) => chain().setHighlight({ color: v }).run(), () => chain().unsetHighlight().run()),
    '@spacing': () => select('Line spacing', [['', 'Spacing'], ...SPACING.map((s) => [s, s])],
      () => app.editor.getAttributes('textStyle').lineHeight ?? '',
      (v) => {
        const { from, to, $from, $to } = app.editor.state.selection
        chain().setTextSelection({ from: $from.start(), to: $to.end() })
        const c = chain().setTextSelection({ from: $from.start(), to: $to.end() })
        ;(v ? c.setLineHeight(v) : c.unsetLineHeight()).setTextSelection({ from, to }).run()
      }),
  }

  const bar = el('div.toolbar', { role: 'toolbar', 'aria-label': 'Formatting' })
  for (const group of LAYOUT) {
    const box = el('div.group')
    for (const id of group) {
      if (widgets[id]) box.append(widgets[id]())
      else if (commands.has(id)) {
        const c = commands.get(id)
        const tip = c.shortcut ? `${c.label} (${shortcutLabel(c.shortcut)})` : c.label
        const button = el('button.tool', { type: 'button', title: tip, 'aria-label': c.label,
          onmousedown: (e) => e.preventDefault(), onclick: () => run(c) }, icon(c.icon))
        updaters.push(() => {
          button.disabled = c.enabled ? !c.enabled() : false
          if (c.active) button.setAttribute('aria-pressed', String(!!c.active()))
        })
        box.append(button)
      }
    }
    if (box.childElementCount) bar.append(box)
  }
  return { bar, update: () => updaters.forEach((u) => u()) }
}
