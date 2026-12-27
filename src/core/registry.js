/**
 * Every user action is a command registered once here. Menus, the toolbar, the
 * command palette and keyboard shortcuts are all views over this list.
 */
export const commands = new Map()

export function register(...list) {
  for (const command of list) commands.set(command.id, command)
}

export const MENUS = ['File', 'Edit', 'View', 'Insert', 'Format', 'Table', 'Tools', 'Help']

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export function shortcutLabel(shortcut) {
  if (!shortcut) return ''
  return shortcut.replace('Mod', isMac ? '⌘' : 'Ctrl')
}

export function matchesShortcut(event, shortcut) {
  const parts = shortcut.split('+')
  const key = parts.pop()
  const mod = isMac ? event.metaKey : event.ctrlKey
  const pressed = event.code.startsWith('Key')
    ? event.code.slice(3)
    : event.code.startsWith('Digit')
      ? event.code.slice(5)
      : event.key
  return (
    mod === parts.includes('Mod') &&
    event.shiftKey === parts.includes('Shift') &&
    event.altKey === parts.includes('Alt') &&
    pressed.toLowerCase() === key.toLowerCase()
  )
}
