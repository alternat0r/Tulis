import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

const key = new PluginKey('pagination')
const LISTS = ['bulletList', 'orderedList', 'taskList']
export const PAGE_GAP = 24

/** Blocks that can start a new page: top-level nodes, and the items of a list. */
function breakableBlocks(doc) {
  const blocks = []
  doc.forEach((node, offset) => {
    if (LISTS.includes(node.type.name)) node.forEach((item, at) => blocks.push({ node: item, pos: offset + 1 + at }))
    else blocks.push({ node, pos: offset })
  })
  return blocks
}

/**
 * Lays blocks out on pages and returns the spacers needed to push each page's
 * first block down to that page. A block taller than a page is left to overflow.
 */
export function paginate(blocks, { pageHeight, marginTop, marginBottom, gap }) {
  const stride = pageHeight + gap
  const usable = pageHeight - marginTop - marginBottom
  const spacers = []
  let shift = 0
  let page = 0
  let forced = false
  blocks.forEach((block, i) => {
    let y = block.top + shift
    // Keep a heading on the same page as the start of what follows it.
    const next = block.keepWithNext ? blocks[i + 1] : null
    const needed = next ? next.top - block.top + Math.min(next.height, 48) : block.height
    const overflows = y + needed > page * stride + pageHeight - marginBottom + 1
    if (forced || (overflows && y > page * stride + marginTop + 1)) {
      page += 1
      const target = page * stride + marginTop
      if (target > y) {
        spacers.push({ pos: block.pos, height: Math.round(target - y) })
        shift += target - y
        y = target
      }
    }
    forced = !!block.breakAfter
    if (block.height > usable) {
      while (y + block.height > page * stride + pageHeight - marginBottom) page += 1
    }
  })
  return { spacers, pages: page + 1 }
}

function measure(view) {
  const spacerNodes = [...view.dom.querySelectorAll('.page-spacer')].map((n) => ({ top: n.offsetTop, height: n.offsetHeight }))
  const notes = view.dom.querySelector(':scope > .footnote-list')
  const blocks = breakableBlocks(view.state.doc)
  if (notes) blocks.push({ node: null, pos: view.state.doc.content.size })
  return blocks.flatMap(({ node, pos }) => {
    const dom = node ? view.nodeDOM(pos) : notes
    if (!(dom instanceof HTMLElement)) return []
    const above = spacerNodes.reduce((sum, s) => (s.top < dom.offsetTop ? sum + s.height : sum), 0)
    return [{
      pos,
      top: dom.offsetTop - above,
      height: dom.offsetHeight,
      keepWithNext: node?.type.name === 'heading',
      breakAfter: node?.type.name === 'pageBreak',
    }]
  })
}

function spacer(height) {
  const node = document.createElement('div')
  node.className = 'page-spacer'
  node.contentEditable = 'false'
  node.style.height = `${height}px`
  return node
}

/** `geometry()` returns page dimensions in px, or null for the unpaged web layout. */
export const Pagination = Extension.create({
  name: 'pagination',
  addOptions: () => ({ geometry: () => null, onLayout: () => {} }),
  addProseMirrorPlugins() {
    const options = this.options
    return [
      new Plugin({
        key,
        state: {
          init: () => ({ set: DecorationSet.empty, signature: '' }),
          apply(tr, value) {
            const meta = tr.getMeta(key)
            if (meta) {
              const widgets = meta.spacers.map((s) => Decoration.widget(s.pos, () => spacer(s.height),
                { side: -1, key: `page-${s.pos}-${s.height}`, ignoreSelection: true }))
              return { set: DecorationSet.create(tr.doc, widgets), signature: meta.signature }
            }
            return tr.docChanged ? { set: value.set.map(tr.mapping, tr.doc), signature: '?' } : value
          },
        },
        props: { decorations: (state) => key.getState(state).set },
        view(view) {
          let frame = 0
          const run = () => {
            frame = 0
            // Print styles collapse the page layout; re-measuring then would move the breaks.
            if (view.isDestroyed || !view.dom.isConnected || view.composing || matchMedia('print').matches) return
            const geometry = options.geometry()
            const { spacers, pages } = geometry ? paginate(measure(view), geometry) : { spacers: [], pages: 1 }
            const signature = spacers.map((s) => `${s.pos}:${s.height}`).join()
            if (signature !== key.getState(view.state).signature) {
              view.dispatch(view.state.tr.setMeta(key, { spacers, signature }).setMeta('addToHistory', false))
            }
            options.onLayout(pages, geometry)
          }
          const schedule = () => { frame ||= requestAnimationFrame(run) }
          // Catches images and fonts loading, and page setup changes.
          const observer = new ResizeObserver(schedule)
          observer.observe(view.dom)
          view.dom.addEventListener('tulis:layout', schedule)
          schedule()
          return {
            update: (_, previous) => previous.doc !== view.state.doc && schedule(),
            destroy() {
              observer.disconnect()
              cancelAnimationFrame(frame)
              view.dom.removeEventListener('tulis:layout', schedule)
            },
          }
        },
      }),
    ]
  },
})
