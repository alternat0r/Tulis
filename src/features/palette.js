import { Command, Info, Keyboard } from 'lucide'
import { commands, register, shortcutLabel } from '../core/registry.js'
import { dialog, el } from '../core/ui.js'

const EXTRA_SHORTCUTS = [['Heading 1–6', 'Mod+Alt+1…6'], ['Normal text', 'Mod+Alt+0'],
  ['Line break', 'Shift+Enter'], ['Indent / outdent', 'Tab / Shift+Tab']]

function openPalette() {
  let chosen = null
  const list = el('div.palette-list')
  const input = el('input', { type: 'search', placeholder: 'Type a command', 'aria-label': 'Command', oninput: () => draw() })
  const available = () => [...commands.values()].filter((c) => c.id !== 'palette' && (!c.enabled || c.enabled()))
  const choose = (command) => {
    chosen = command
    list.closest('dialog').close()
  }
  const draw = () => {
    const words = input.value.toLowerCase().split(/\s+/)
    const matches = available().filter((c) => words.every((w) => c.label.toLowerCase().includes(w)))
    list.replaceChildren(...matches.map((c) => el('button', { type: 'button', onclick: () => choose(c) },
      el('span', {}, c.label), el('kbd', {}, shortcutLabel(c.shortcut)))))
  }
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    list.querySelector('button')?.click()
  })
  draw()
  const done = dialog({ title: 'Command palette', body: el('div', {}, input, list), submit: null, cancel: 'Close' })
  input.focus()
  done.then(() => chosen?.run())
}

export function registerPaletteCommands() {
  register(
    { id: 'palette', label: 'Command palette…', icon: Command, shortcut: 'Mod+Shift+P', menu: 'Help', run: openPalette },
    { id: 'shortcuts', label: 'Keyboard shortcuts…', icon: Keyboard, shortcut: 'Mod+/', menu: 'Help',
      run: () => {
        const rows = [...[...commands.values()].filter((c) => c.shortcut).map((c) => [c.label, c.shortcut]), ...EXTRA_SHORTCUTS]
        dialog({ title: 'Keyboard shortcuts', submit: null, cancel: 'Close', wide: true,
          body: el('table.stats', {}, rows.map(([label, keys]) =>
            el('tr', {}, el('th', {}, label.replace('…', '')), el('td', {}, shortcutLabel(keys))))) })
      } },
    { id: 'about', label: 'About Tulis', icon: Info, menu: 'Help',
      run: () => dialog({ title: 'Tulis', submit: null, cancel: 'Close', body: el('div', {},
        el('p', {}, `Version ${__APP_VERSION__}`),
        el('p', {}, 'A word processor that runs in your browser. “Tulis” is Malay for “write”.'),
        el('p', {}, 'Your documents are stored on this device and are never uploaded.'),
        el('p', {}, el('a', { href: 'https://github.com/alternat0r/Tulis', target: '_blank', rel: 'noopener' }, 'Source code'),
          ' · Apache License 2.0')) }) },
  )
}
