import { dialog, el } from '../core/ui.js'

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
const MIN = 0.02

/** Applies a drag to a selection held as fractions (0–1) of the image. */
export function dragSelection(box, handle, dx, dy) {
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v))
  if (handle === 'move') {
    return { ...box, x: clamp(box.x + dx, 0, 1 - box.w), y: clamp(box.y + dy, 0, 1 - box.h) }
  }
  let { x, y } = box
  let right = x + box.w
  let bottom = y + box.h
  if (handle.includes('w')) x = clamp(x + dx, 0, right - MIN)
  if (handle.includes('e')) right = clamp(right + dx, x + MIN, 1)
  if (handle.includes('n')) y = clamp(y + dy, 0, bottom - MIN)
  if (handle.includes('s')) bottom = clamp(bottom + dy, y + MIN, 1)
  return { x, y, w: right - x, h: bottom - y }
}

function render(image, box) {
  const sx = Math.round(box.x * image.naturalWidth)
  const sy = Math.round(box.y * image.naturalHeight)
  const width = Math.max(1, Math.round(box.w * image.naturalWidth))
  const height = Math.max(1, Math.round(box.h * image.naturalHeight))
  const canvas = el('canvas', { width, height })
  canvas.getContext('2d').drawImage(image, sx, sy, width, height, 0, 0, width, height)
  // Keep photographs as JPEG; anything else may rely on transparency.
  const type = image.src.match(/^data:(image\/(?:jpeg|webp))/)?.[1] ?? 'image/png'
  return canvas.toDataURL(type, 0.92)
}

/**
 * Lets the user choose part of an image. Resolves with null if cancelled,
 * otherwise { src, fraction } where fraction is the share of the width kept.
 */
export async function cropImage(src, { title = 'Crop image', submit = 'Apply' } = {}) {
  const image = el('img', { src, alt: 'Image being cropped', draggable: false })
  try {
    await image.decode()
  } catch {
    return null
  }
  const full = { x: 0, y: 0, w: 1, h: 1 }
  let box = full
  const size = el('p.crop-size', { role: 'status' })
  const frame = el('div.crop-box', { tabIndex: 0, 'aria-label': 'Crop area. Arrow keys move it, Shift and arrows resize it.' },
    HANDLES.map((h) => el('span', { dataset: { handle: h } })))
  const stage = el('div.crop-stage', {}, image, frame)

  const draw = () => {
    Object.assign(frame.style, { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` })
    size.textContent = `${Math.round(box.w * image.naturalWidth)} × ${Math.round(box.h * image.naturalHeight)} px`
  }

  frame.addEventListener('pointerdown', (start) => {
    start.preventDefault()
    frame.focus()
    const handle = start.target.dataset.handle ?? 'move'
    const origin = box
    const bounds = stage.getBoundingClientRect()
    const move = (e) => {
      box = dragSelection(origin, handle, (e.clientX - start.clientX) / bounds.width, (e.clientY - start.clientY) / bounds.height)
      draw()
    }
    const stop = () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', stop)
      removeEventListener('pointercancel', stop)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', stop)
    addEventListener('pointercancel', stop)
  })
  frame.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key]
    if (!step) return
    e.preventDefault()
    box = dragSelection(box, e.shiftKey ? 'se' : 'move', ...step)
    draw()
  })
  draw()

  const reset = el('button', { type: 'button', onclick: () => { box = full; draw() } }, 'Whole image')
  const result = await dialog({ title, submit, wide: true, body: el('div', {}, stage, el('div.crop-tools', {}, size, reset)) })
  if (!result) return null
  // An untouched selection keeps the original bytes, and with them GIF animation.
  const untouched = box.x === 0 && box.y === 0 && box.w === 1 && box.h === 1
  return { src: untouched ? src : render(image, box), fraction: box.w }
}
