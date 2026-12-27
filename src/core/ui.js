import { createElement as lucide } from 'lucide'

/** Tiny hyperscript helper: el('button.primary', { onclick }, 'Save'). */
export function el(spec, props = {}, ...children) {
  const [tag, ...classes] = spec.split('.')
  const node = document.createElement(tag || 'div')
  if (classes.length) node.className = classes.join(' ')
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
    else if (key === 'dataset') Object.assign(node.dataset, value)
    else if (key in node && key !== 'list') node[key] = value
    else node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false))
  return node
}

export const icon = (data) => lucide(data, { width: 17, height: 17, 'aria-hidden': 'true' })

export function toast(message, kind = 'info') {
  const node = el('div.toast', { role: 'status', dataset: { kind } }, message)
  document.body.append(node)
  setTimeout(() => node.remove(), 4000)
}

/**
 * Modal dialog built from field descriptors. Resolves with the field values when
 * submitted, or null when cancelled.
 */
export function dialog({ title, label, className, fields = [], body, submit = 'OK', cancel = 'Cancel', wide = false }) {
  return new Promise((resolve) => {
    const inputs = new Map()
    const rows = fields.map((f) => {
      let input
      if (f.type === 'select') {
        input = el(
          'select',
          { name: f.name },
          f.options.map(([value, label]) => el('option', { value }, label)),
        )
        input.value = f.value ?? f.options[0][0]
      } else if (f.type === 'textarea') {
        input = el('textarea', { name: f.name, rows: 4, value: f.value ?? '' })
      } else {
        input = el('input', {
          name: f.name,
          type: f.type ?? 'text',
          min: f.min,
          max: f.max,
          step: f.step,
          placeholder: f.placeholder,
          required: f.required,
        })
        if (f.type === 'checkbox') input.checked = !!f.value
        else input.value = f.value ?? ''
      }
      inputs.set(f.name, input)
      return f.type === 'checkbox'
        ? el('label.check', {}, input, f.label)
        : el('label.field', {}, el('span', {}, f.label), input)
    })

    let result = null
    const form = el(
      'form',
      {
        onsubmit: (event) => {
          event.preventDefault()
          result = {}
          for (const [name, input] of inputs) {
            result[name] = input.type === 'checkbox' ? input.checked : input.value
          }
          node.close()
        },
      },
      title && el('h2', {}, title),
      body,
      rows,
      el(
        'footer',
        {},
        cancel && el('button', { type: 'button', onclick: () => node.close() }, cancel),
        submit && el('button.primary', { type: 'submit' }, submit),
      ),
    )
    const node = el(wide ? 'dialog.wide' : 'dialog', {}, form)
    node.addEventListener('close', () => {
      node.remove()
      resolve(result)
    })
    if (className) node.classList.add(className)
    if (label) node.setAttribute('aria-label', label)
    document.body.append(node)
    node.showModal()
  })
}

export const confirmDialog = async (title, message, submit = 'OK') =>
  (await dialog({ title, body: el('p', {}, message), submit })) !== null

export function download(blob, filename) {
  const url = URL.createObjectURL(blob)
  el('a', { href: url, download: filename }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function pickFiles(accept, { multiple = false } = {}) {
  return new Promise((resolve) => {
    const input = el('input', { type: 'file', accept, multiple })
    input.addEventListener('change', () => resolve([...input.files]))
    input.addEventListener('cancel', () => resolve([]))
    input.click()
  })
}

export const pickFile = async (accept) => (await pickFiles(accept))[0] ?? null

export const LARGE_FILE_BYTES = 50 * 1024 * 1024

/** Resolves true for ordinary files, or when the user chooses to carry on with a very large one. */
export async function confirmLargeFile(file) {
  if (file.size <= LARGE_FILE_BYTES) return true
  const size = (file.size / 1024 / 1024).toFixed(1)
  return confirmDialog('Large file', `“${file.name}” is ${size} MB, which is more than 50 MB. Tulis may become slow or `
    + 'stop responding, and the browser may run out of storage space.', 'Open anyway')
}

let closeContextMenu = null

/** A menu at the pointer. `items` are `{ label, hint, disabled, run }`. */
export function contextMenu(x, y, items) {
  closeContextMenu?.()
  const opener = document.activeElement
  const listeners = new AbortController()
  const list = el('div.menu.context', { role: 'menu' }, items.map((item) =>
    el('button', { type: 'button', role: 'menuitem', disabled: !!item.disabled,
      onclick: () => { close(); item.run() } },
    el('span', {}, item.label), el('kbd', {}, item.hint ?? ''))))
  function close() {
    listeners.abort()
    list.remove()
    closeContextMenu = null
  }
  document.body.append(list)
  list.style.left = `${Math.max(8, Math.min(x, innerWidth - list.offsetWidth - 8))}px`
  list.style.top = `${Math.max(8, Math.min(y, innerHeight - list.offsetHeight - 8))}px`

  const { signal } = listeners
  document.addEventListener('pointerdown', (e) => list.contains(e.target) || close(), { signal, capture: true })
  addEventListener('resize', close, { signal })
  addEventListener('blur', close, { signal })
  list.addEventListener('contextmenu', (e) => e.preventDefault())
  list.addEventListener('keydown', (e) => {
    const enabled = [...list.querySelectorAll('button:not(:disabled)')]
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (step) {
      e.preventDefault()
      enabled[(enabled.indexOf(document.activeElement) + step + enabled.length) % enabled.length].focus()
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault()
      close()
      opener?.focus()
    }
  })
  list.querySelector('button:not(:disabled)')?.focus()
  closeContextMenu = close
}
