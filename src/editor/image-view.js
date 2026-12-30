import { closeHistory } from '@tiptap/pm/history'

// An image with resize handles. Only the width is stored, so a picture can never
// be stretched out of shape.

export const MIN_IMAGE_WIDTH = 24
const CORNERS = ['nw', 'ne', 'sw', 'se']

/** The width after dragging `corner` by (dx, dy), keeping the shape and staying within bounds. */
export function resizedWidth({ width, ratio, corner, dx, dy, centred, max }) {
  const across = corner.includes('w') ? -dx : dx
  const down = (corner.includes('n') ? -dy : dy) * ratio
  // Follow whichever direction the pointer has moved further in.
  let change = Math.abs(across) > Math.abs(down) ? across : down
  // A centred image grows on both sides, so the edge moves half as far as the width changes.
  if (centred) change *= 2
  return Math.round(Math.max(MIN_IMAGE_WIDTH, Math.min(max, width + change)))
}

/** How much the page around `node` is zoomed; pointer distances need dividing by it. */
function zoomOf(node) {
  let zoom = 1
  for (let at = node; at; at = at.parentElement) zoom *= Number.parseFloat(at.style.zoom) || 1
  return zoom
}

export function imageView({ node, getPos, editor }) {
  const dom = document.createElement('div')
  dom.className = 'image-node'
  const frame = dom.appendChild(document.createElement('span'))
  frame.className = 'image-frame'
  const img = frame.appendChild(document.createElement('img'))
  img.draggable = false
  const badge = frame.appendChild(document.createElement('span'))
  badge.className = 'image-size'
  badge.hidden = true

  let current = node
  const draw = () => {
    const { src, alt, title, align, width } = current.attrs
    if (img.getAttribute('src') !== src) img.src = src
    img.alt = alt ?? ''
    if (title) img.title = title
    else img.removeAttribute('title')
    img.dataset.align = dom.dataset.align = align
    frame.style.width = width ? `${width}px` : ''
    img.style.width = width ? '100%' : ''
  }
  draw()

  for (const corner of CORNERS) {
    const handle = frame.appendChild(document.createElement('span'))
    handle.className = 'image-handle'
    handle.dataset.corner = corner
    handle.addEventListener('pointerdown', (start) => {
      if (!editor.isEditable || start.button) return
      start.preventDefault()
      start.stopPropagation()
      handle.setPointerCapture(start.pointerId)
      const zoom = zoomOf(dom)
      const from = { width: img.offsetWidth, ratio: img.offsetWidth / img.offsetHeight }
      let width = from.width

      const move = (event) => {
        width = resizedWidth({
          ...from, corner, centred: current.attrs.align === 'center', max: dom.clientWidth,
          dx: (event.clientX - start.clientX) / zoom, dy: (event.clientY - start.clientY) / zoom,
        })
        frame.style.width = `${width}px`
        img.style.width = '100%'
        badge.textContent = `${width} × ${Math.round(width / from.ratio)} px`
        badge.hidden = false
      }
      const stop = (event) => {
        handle.removeEventListener('pointermove', move)
        handle.removeEventListener('pointerup', stop)
        handle.removeEventListener('pointercancel', stop)
        badge.hidden = true
        const pos = getPos()
        if (event.type === 'pointercancel' || width === from.width || pos === undefined) return draw()
        // Its own undo step, so undoing a resize never takes the image with it.
        editor.chain().focus().command(({ tr }) => !!closeHistory(tr)).setNodeSelection(pos)
          .updateAttributes('image', { width, height: null }).run()
      }
      handle.addEventListener('pointermove', move)
      handle.addEventListener('pointerup', stop)
      handle.addEventListener('pointercancel', stop)
    })
  }

  return {
    dom,
    update(next) {
      // A different picture gets a fresh view, so its size is never taken from the old one.
      if (next.type !== current.type || next.attrs.src !== current.attrs.src) return false
      current = next
      draw()
      return true
    },
    // The handles are ours: the editor must not start a drag or move the selection from them.
    stopEvent: (event) => !!event.target.classList?.contains('image-handle'),
    ignoreMutation: () => true,
  }
}
