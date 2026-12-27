import { Check, MessageSquarePlus, MessagesSquare, RotateCcw, Trash2 } from 'lucide'
import { register } from '../core/registry.js'
import { dialog, el, icon, toast } from '../core/ui.js'

/** Commented ranges in document order, one entry per thread. */
function anchors(doc) {
  const found = new Map()
  doc.descendants((node, pos) => {
    for (const mark of node.marks) {
      if (mark.type.name !== 'comment') continue
      const entry = found.get(mark.attrs.id)
      if (entry) entry.to = pos + node.nodeSize
      else found.set(mark.attrs.id, { id: mark.attrs.id, from: pos, to: pos + node.nodeSize })
    }
  })
  return [...found.values()]
}

export function registerCommentCommands(app) {
  let visible = false
  const panel = el('aside.panel', { hidden: true, 'aria-label': 'Comments' })
  const resolvedStyle = el('style')
  document.head.append(resolvedStyle)
  app.side.append(panel)

  const ask = async (title) =>
    (await dialog({ title, fields: [{ name: 'text', label: 'Comment', type: 'textarea' }] }))?.text.trim()

  const changed = () => {
    app.touch()
    draw()
  }

  function removeAnchor(id) {
    const { state, view } = app.editor
    const type = state.schema.marks.comment
    const tr = state.tr
    state.doc.descendants((node, pos) => {
      const mark = node.marks.find((m) => m.type === type && m.attrs.id === id)
      if (mark) tr.removeMark(pos, pos + node.nodeSize, mark)
    })
    view.dispatch(tr)
  }

  function thread(anchor, data) {
    const quote = app.editor.state.doc.textBetween(anchor.from, anchor.to, ' ')
    const entry = (item) => el('p', {}, item.text, el('small', {}, new Date(item.at).toLocaleString()))
    const action = (label, glyph, run) =>
      el('button', { type: 'button', title: label, 'aria-label': label, onclick: run }, icon(glyph))
    return el('article', { dataset: { resolved: String(!!data.resolved) } },
      el('button.quote', { type: 'button', title: 'Show in document', onclick: () =>
        app.editor.chain().focus().setTextSelection({ from: anchor.from, to: anchor.to }).scrollIntoView().run() }, quote),
      entry(data),
      (data.replies ?? []).map(entry),
      el('div.actions', {},
        el('button', { type: 'button', onclick: async () => {
          const text = await ask('Reply')
          if (!text) return
          ;(data.replies ??= []).push({ text, at: Date.now() })
          changed()
        } }, 'Reply'),
        action(data.resolved ? 'Reopen' : 'Resolve', data.resolved ? RotateCcw : Check, () => {
          data.resolved = !data.resolved
          changed()
        }),
        action('Delete comment', Trash2, () => {
          removeAnchor(anchor.id)
          changed()
        })))
  }

  function draw() {
    if (!app.doc) return
    const comments = app.doc.comments
    resolvedStyle.textContent = Object.keys(comments).filter((id) => comments[id].resolved)
      .map((id) => `.ProseMirror [data-comment="${CSS.escape(id)}"] { background: none; border: 0; }`).join('\n')
    if (panel.hidden) return
    const threads = anchors(app.editor.state.doc).filter((a) => comments[a.id])
    panel.replaceChildren(el('h2', {}, 'Comments'),
      ...(threads.length ? threads.map((a) => thread(a, comments[a.id]))
        : [el('p', {}, 'Select some text and choose Insert › Comment.')]))
  }

  const show = (value) => {
    visible = value
    panel.hidden = !value
    draw()
    app.refresh()
  }

  let timer = 0
  app.events.addEventListener('update', () => {
    clearTimeout(timer)
    timer = setTimeout(draw, 200)
  })
  app.events.addEventListener('open', draw)

  register(
    { id: 'comment', label: 'Comment', icon: MessageSquarePlus, shortcut: 'Mod+Alt+M', menu: 'Insert',
      run: async () => {
        const { from, to, empty } = app.editor.state.selection
        if (empty) return toast('Select the text you want to comment on first.')
        const text = await ask('New comment')
        if (!text) return
        const id = crypto.randomUUID()
        app.doc.comments[id] = { text, at: Date.now(), replies: [], resolved: false }
        app.editor.chain().focus().setTextSelection({ from, to }).setMark('comment', { id }).run()
        show(true)
        app.touch()
      } },
    { id: 'comments-panel', label: 'Comments panel', icon: MessagesSquare, menu: 'View',
      active: () => visible, run: () => show(!visible) },
  )
}
