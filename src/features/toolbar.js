import {
  AlignLeft, Baseline, ChevronDown, ChevronRight, FileDown, Highlighter, Image, IndentIncrease, List, Plus, Trash2,
  Type,
} from 'lucide'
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
  ['table-style', 'image-crop'],
  ['find'],
]

// Menus listed here are shown in groups. `@Name` is the submenu holding the commands
// whose `submenu` is that name. Other menus list their commands as registered.
const MENU_GROUPS = {
  File: [
    ['new', 'import', 'documents', 'duplicate'],
    ['save-version', 'history'],
    ['@Download as', 'page-setup', 'print'],
    ['close-tab', 'delete-document'],
  ],
  Insert: [
    ['image', 'table', 'link'],
    ['comment', 'footnote', 'toc'],
    ['page-break', 'rule'],
    ['date', 'symbol', 'emoji'],
  ],
  Table: [
    ['table-style', 'cell-color'],
    ['@Insert', '@Delete'],
    ['merge', 'split'],
    ['header-row', 'header-col'],
  ],
  Format: [
    ['format-painter', 'clear-format'],
    ['@Text', '@Align', '@Lists', '@Indent and spacing'],
    ['quote', 'code-block'],
    ['@Image'],
  ],
}
const SUBMENU_ICONS = {
  'Download as': FileDown, Text: Type, Align: AlignLeft, Lists: List, 'Indent and spacing': IndentIncrease, Image,
  Insert: Plus, Delete: Trash2,
}
// Time to cross other items on the way from a submenu's name to its contents.
const SUBMENU_LINGER = 250

function run(command) {
  if (command.enabled && !command.enabled()) return
  command.run()
}

export function buildMenubar() {
  const bar = el('nav.menubar', { 'aria-label': 'Menus' })
  let open = null
  // The `toggle` of the submenu on show, so that opening another can shut it.
  let openSubmenu = null
  const close = () => {
    openSubmenu?.(false)
    open?.list.remove()
    open?.button.setAttribute('aria-expanded', 'false')
    open = null
  }
  const item = (c, label = c.label) => el('button', {
    role: 'menuitem', type: 'button', disabled: c.enabled ? !c.enabled() : false,
    'aria-pressed': c.active ? String(c.active()) : undefined,
    onclick: () => { close(); run(c) },
  }, el('span.menu-icon', {}, c.icon ? icon(c.icon) : ''), el('span', {}, label),
  el('kbd', {}, shortcutLabel(c.shortcut)))

  function submenu(label, members) {
    const panel = el('div.menu', { role: 'menu', 'aria-label': label, hidden: true },
      members.map((c) => item(c, c.short)))
    let timer = 0
    const later = (value) => {
      clearTimeout(timer)
      timer = setTimeout(() => toggle(value), SUBMENU_LINGER)
    }
    const toggle = (value) => {
      clearTimeout(timer)
      if (value) {
        if (trigger.disabled) return
        if (openSubmenu && openSubmenu !== toggle) openSubmenu(false)
        openSubmenu = toggle
      } else if (openSubmenu === toggle) openSubmenu = null
      panel.hidden = !value
      trigger.setAttribute('aria-expanded', String(value))
      if (!value) return
      // Beside its name where there is room, otherwise below or above it: covering
      // the name would let the same tap pick something in the submenu.
      const box = trigger.getBoundingClientRect()
      const { offsetWidth: width, offsetHeight: height } = panel
      let left = box.right + 6
      if (left + width > innerWidth - 8) left = box.left - width - 6
      let top = Math.max(8, Math.min(box.top - 7, innerHeight - height - 8))
      if (left < 8) {
        left = Math.max(8, innerWidth - width - 8)
        top = box.bottom + 2 + height <= innerHeight - 8 ? box.bottom + 2 : Math.max(8, box.top - height - 2)
      }
      panel.style.left = `${left}px`
      panel.style.top = `${top}px`
    }
    const trigger = el('button', {
      type: 'button', role: 'menuitem', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
      disabled: members.every((c) => c.enabled && !c.enabled()),
      onclick: () => toggle(true),
      onkeydown: (e) => {
        if (e.key !== 'ArrowRight') return
        toggle(true)
        panel.querySelector('button').focus()
      },
    }, el('span.menu-icon', {}, icon(SUBMENU_ICONS[label])), el('span', {}, label),
    el('span.menu-more', {}, icon(ChevronRight)))
    panel.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft') return
      toggle(false)
      trigger.focus()
    })
    return el('div.menu-sub', {
      // With another submenu open, wait: the pointer may only be passing through.
      onmouseenter: () => (openSubmenu && openSubmenu !== toggle ? later(true) : toggle(true)),
      onmouseleave: () => later(false),
    }, trigger, panel)
  }

  function items(name) {
    const all = [...commands.values()].filter((c) => c.menu === name)
    const groups = MENU_GROUPS[name]
    if (!groups) return all.map((c) => item(c))
    const listed = new Set(groups.flat())
    // A command missing from the groups still has to be reachable.
    const rest = all.filter((c) => !c.submenu && !listed.has(c.id)).map((c) => c.id)
    return [...groups, rest].filter((group) => group.length).flatMap((group, i) => [
      i > 0 && el('hr'),
      ...group.map((id) => {
        if (id.startsWith('@')) return submenu(id.slice(1), all.filter((c) => c.submenu === id.slice(1)))
        return commands.has(id) && item(commands.get(id))
      }),
    ]).filter(Boolean)
  }

  const show = (name, button) => {
    close()
    const list = el('div.menu', { role: 'menu' }, items(name))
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
      () => app.editor.getAttributes(app.editor.isActive('heading') ? 'heading' : 'paragraph').lineHeight ?? '',
      (v) => chain().setBlockAttribute('lineHeight', v || null).run()),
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
          if (c.contextual) {
            button.hidden = button.disabled
            box.hidden = [...box.children].every((child) => child.hidden)
          }
          if (c.active) button.setAttribute('aria-pressed', String(!!c.active()))
        })
        box.append(button)
      }
    }
    if (box.childElementCount) bar.append(box)
  }
  return { bar, update: () => updaters.forEach((u) => u()) }
}
