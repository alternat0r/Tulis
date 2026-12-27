import { FileCog, ListTree, Maximize, Printer } from 'lucide'
import { Pagination, PAGE_GAP } from '../editor/pagination.js'
import { register } from '../core/registry.js'
import { DEFAULT_SETTINGS } from '../core/store.js'
import { dialog, el } from '../core/ui.js'

export const PAGE_SIZES = { A4: [210, 297], A5: [148, 210], Letter: [215.9, 279.4], Legal: [215.9, 355.6] }
const PX_PER_MM = 96 / 25.4
const ZOOMS = [50, 75, 90, 100, 110, 125, 150, 200]
const LANGUAGES = [['en', 'English'], ['ms', 'Malay'], ['id', 'Indonesian'], ['zh', 'Chinese'], ['ar', 'Arabic'],
  ['fr', 'French'], ['de', 'German'], ['es', 'Spanish'], ['ja', 'Japanese'], ['ta', 'Tamil']]

export function pageDimensions(settings) {
  const [w, h] = PAGE_SIZES[settings.pageSize] ?? PAGE_SIZES.A4
  return settings.orientation === 'landscape' ? [h, w] : [w, h]
}

export const cssString = (text) => `"${text.replace(/[\\"]/g, '\\$&').replace(/[\n\r\f]/g, ' ').replace(/</g, '\\3C ')}"`

function printCss(settings) {
  const [w, h] = pageDimensions(settings)
  const { top, right, bottom, left } = settings.margins
  const box = 'font: 9pt system-ui, sans-serif; color: #555;'
  return `@page { size: ${w}mm ${h}mm; margin: ${top}mm ${right}mm ${bottom}mm ${left}mm;
    ${settings.header ? `@top-center { content: ${cssString(settings.header)}; ${box} }` : ''}
    ${settings.footer ? `@bottom-left { content: ${cssString(settings.footer)}; ${box} }` : ''}
    ${settings.pageNumbers ? `@bottom-right { content: counter(page); ${box} }` : ''} }`
}

export function registerLayoutCommands(app) {
  const narrow = matchMedia('(max-width: 820px)')
  // 'fit' scales the page to the width available; a number is a fixed percentage.
  const view = { zoom: Number(localStorage.getItem('tulis.zoom.v2')) || 'fit', web: false, outline: false, spell: true }
  const printStyle = el('style')
  const sheets = el('div.sheets', { 'aria-hidden': 'true' })
  const pageCount = el('span')
  const words = el('button', { type: 'button', title: 'Word count', onclick: () => showCount() })
  const outline = el('nav.outline', { hidden: true, 'aria-label': 'Outline' })
  const zoom = el('select', { 'aria-label': 'Zoom', onchange: () => setZoom(zoom.value === 'fit' ? 'fit' : Number(zoom.value)) },
    el('option', { value: 'fit' }, 'Fit width'), ZOOMS.map((z) => el('option', { value: z }, `${z}%`)))
  let pages = 1

  const paged = () => !view.web && !narrow.matches
  const geometry = () => {
    if (!paged() || !app.doc) return null
    const [, h] = pageDimensions(app.doc.settings)
    const { top, bottom } = app.doc.settings.margins
    return { pageHeight: h * PX_PER_MM, marginTop: top * PX_PER_MM, marginBottom: bottom * PX_PER_MM, gap: PAGE_GAP }
  }

  function drawSheets(count, g) {
    pages = count
    pageCount.textContent = g ? `${count} ${count === 1 ? 'page' : 'pages'}` : 'Web layout'
    app.pages.style.setProperty('--total', g ? `${count * (g.pageHeight + g.gap) - g.gap}px` : '0px')
    app.layout.info = { pages: count, geometry: g }
    if (!g) {
      sheets.replaceChildren()
      return app.events.dispatchEvent(new Event('layout'))
    }
    const { header, footer, pageNumbers, margins } = app.doc.settings
    sheets.replaceChildren(...Array.from({ length: count }, (_, i) => el('div.sheet', {
      style: `top: ${i * (g.pageHeight + g.gap)}px; height: ${g.pageHeight}px`,
    },
    el('div.running.head', { style: `height: ${margins.top}mm` }, header),
    el('div.running.foot', { style: `height: ${margins.bottom}mm` },
      el('span', {}, footer), el('span', {}, pageNumbers ? String(i + 1) : '')))))
    app.events.dispatchEvent(new Event('layout'))
  }

  let scale = 100
  function applyZoom() {
    if (!app.doc) return
    const [w] = pageDimensions(app.doc.settings)
    let next = view.zoom
    if (next === 'fit') {
      const style = getComputedStyle(app.stage)
      const room = app.stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      next = paged() && room > 0 ? Math.min(200, Math.max(30, (room / (w * PX_PER_MM)) * 100)) : 100
    }
    scale = next
    app.pages.style.zoom = next / 100
    zoom.value = String(view.zoom)
  }
  new ResizeObserver(() => requestAnimationFrame(applyZoom)).observe(app.stage)

  function apply() {
    const { settings } = app.doc
    const [w, h] = pageDimensions(settings)
    const style = app.pages.style
    style.width = paged() ? `${w}mm` : ''
    style.setProperty('--ph', `${h}mm`)
    for (const side of ['top', 'right', 'bottom', 'left']) style.setProperty(`--m-${side}`, `${settings.margins[side]}mm`)
    document.body.classList.toggle('web-layout', !paged())
    applyZoom()
    printStyle.textContent = printCss(settings)
    const dom = app.editor.view.dom
    dom.lang = settings.language
    dom.spellcheck = view.spell
    dom.dispatchEvent(new Event('tulis:layout'))
  }

  function setZoom(value) {
    view.zoom = value === 'fit' ? value : Math.round(Math.min(200, Math.max(50, value)))
    localStorage.setItem('tulis.zoom.v2', view.zoom)
    apply()
  }

  const counts = () => {
    const storage = app.editor.storage.characterCount
    return { words: storage.words(), characters: storage.characters() }
  }

  function showCount() {
    const { from, to } = app.editor.state.selection
    const all = counts()
    const text = app.editor.state.doc.textBetween(from, to, ' ', ' ')
    const rows = [['Pages', paged() ? pages : '–'], ['Words', all.words], ['Characters', all.characters],
      ['Characters without spaces', app.editor.getText().replace(/\s/g, '').length],
      ['Paragraphs', app.editor.view.dom.querySelectorAll('p, h1, h2, h3, h4, h5, h6').length],
      ['Reading time', `${Math.max(1, Math.round(all.words / 230))} min`]]
    if (text) rows.push(['Selected words', (text.match(/\S+/g) ?? []).length], ['Selected characters', text.length])
    dialog({ title: 'Word count', submit: null, cancel: 'Close',
      body: el('table.stats', {}, rows.map(([k, v]) => el('tr', {}, el('th', {}, k), el('td', {}, String(v))))) })
  }

  function drawOutline() {
    if (outline.hidden) return
    const items = []
    app.editor.state.doc.descendants((node, pos) => {
      if (node.type.name !== 'heading' || !node.textContent.trim()) return
      items.push(el('button', { type: 'button', style: `padding-left: ${8 + (node.attrs.level - 1) * 12}px`,
        onclick: () => {
          app.editor.chain().focus().setTextSelection(pos + 1).run()
          app.editor.view.nodeDOM(pos)?.scrollIntoView({ block: 'start' })
        } }, node.textContent))
    })
    outline.replaceChildren(el('h2', {}, 'Outline'),
      ...(items.length ? items : [el('p', {}, 'Headings you add appear here.')]))
  }

  app.extensions.push(() => Pagination.configure({ geometry, onLayout: drawSheets }))
  app.layout = { apply }

  let countTimer = 0
  const recount = () => {
    clearTimeout(countTimer)
    countTimer = setTimeout(() => {
      words.textContent = `${counts().words} words`
      drawOutline()
    }, 250)
  }
  app.events.addEventListener('update', recount)
  app.events.addEventListener('open', () => {
    app.pages.prepend(sheets)
    apply()
    recount()
  })
  narrow.addEventListener('change', () => app.doc && apply())

  app.statusbar.append(pageCount, words, zoom)
  app.workspaceStart.append(outline)
  document.head.append(printStyle)

  const toggle = (name, after) => () => {
    view[name] = !view[name]
    after()
    app.refresh()
  }

  register(
    { id: 'print', label: 'Print or save as PDF…', icon: Printer, shortcut: 'Mod+P', menu: 'File',
      run: () => window.print() },
    { id: 'page-setup', label: 'Page setup…', icon: FileCog, menu: 'File',
      run: async () => {
        const s = { ...DEFAULT_SETTINGS, ...app.doc.settings }
        const margin = (side) => ({ name: side, label: `${side[0].toUpperCase()}${side.slice(1)} margin (mm)`,
          type: 'number', min: 5, max: 60, value: s.margins[side], required: true })
        const v = await dialog({ title: 'Page setup', submit: 'Apply', fields: [
          { name: 'pageSize', label: 'Paper size', type: 'select', value: s.pageSize,
            options: Object.keys(PAGE_SIZES).map((k) => [k, k]) },
          { name: 'orientation', label: 'Orientation', type: 'select', value: s.orientation,
            options: [['portrait', 'Portrait'], ['landscape', 'Landscape']] },
          margin('top'), margin('bottom'), margin('left'), margin('right'),
          { name: 'header', label: 'Header text', value: s.header },
          { name: 'footer', label: 'Footer text', value: s.footer },
          { name: 'pageNumbers', label: 'Page numbers', type: 'checkbox', value: s.pageNumbers },
          { name: 'language', label: 'Spelling language', type: 'select', value: s.language, options: LANGUAGES },
        ] })
        if (!v) return
        app.doc.settings = { pageSize: v.pageSize, orientation: v.orientation, header: v.header.trim(),
          footer: v.footer.trim(), pageNumbers: v.pageNumbers, language: v.language,
          margins: { top: +v.top, right: +v.right, bottom: +v.bottom, left: +v.left } }
        app.touch()
        apply()
      } },
    { id: 'zoom-in', label: 'Zoom in', menu: 'View', shortcut: 'Mod+Alt+=', run: () => setZoom(scale + 10) },
    { id: 'zoom-out', label: 'Zoom out', menu: 'View', shortcut: 'Mod+Alt+-', run: () => setZoom(scale - 10) },
    { id: 'zoom-reset', label: 'Actual size', menu: 'View', run: () => setZoom(100) },
    { id: 'zoom-fit', label: 'Fit page to width', menu: 'View', active: () => view.zoom === 'fit',
      run: () => setZoom('fit') },
    { id: 'web-layout', label: 'Web layout (no pages)', menu: 'View', active: () => view.web,
      run: toggle('web', apply) },
    { id: 'outline', label: 'Outline', icon: ListTree, menu: 'View', shortcut: 'Mod+Alt+O',
      active: () => view.outline, run: toggle('outline', () => { outline.hidden = !view.outline; drawOutline() }) },
    { id: 'focus-mode', label: 'Focus mode (Esc to leave)', menu: 'View',
      run: () => document.body.classList.add('focus-mode') },
    { id: 'fullscreen', label: 'Full screen', icon: Maximize, menu: 'View',
      run: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()) },
    { id: 'spelling', label: 'Check spelling', menu: 'Tools', active: () => view.spell, run: toggle('spell', apply) },
    { id: 'word-count', label: 'Word count…', menu: 'Tools', shortcut: 'Mod+Shift+C', run: showCount },
  )
  addEventListener('keydown', (e) => e.key === 'Escape' && document.body.classList.remove('focus-mode'))
}
