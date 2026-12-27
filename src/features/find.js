import { ChevronDown, ChevronUp, Search as SearchIcon, X } from 'lucide'
import { register } from '../core/registry.js'
import { el, icon, toast } from '../core/ui.js'
import { Search, searchKey } from '../editor/search.js'

export function registerFindCommands(app) {
  app.extensions.push(() => Search)
  const state = () => searchKey.getState(app.editor.state)
  const update = (meta) => {
    app.editor.view.dispatch(app.editor.state.tr.setMeta(searchKey, meta))
    const { matches, index, text } = state()
    count.textContent = text ? `${matches.length ? index + 1 : 0} of ${matches.length}` : ''
  }
  const reveal = () => app.editor.view.dom.querySelector('.match.current')?.scrollIntoView({ block: 'center' })

  const query = () => ({ text: find.value, matchCase: matchCase.checked, wholeWord: wholeWord.checked, regex: regex.checked })
  const search = () => {
    update({ ...query(), index: 0 })
    reveal()
  }
  const step = (delta) => {
    const { matches, index } = state()
    if (!matches.length) return
    update({ index: (index + delta + matches.length) % matches.length })
    reveal()
  }
  const replaceOne = () => {
    const { matches, index } = state()
    const match = matches[index]
    if (!match) return
    app.editor.view.dispatch(app.editor.state.tr.insertText(replace.value, match.from, match.to))
    update({})
    reveal()
  }
  const replaceAll = () => {
    const { matches } = state()
    if (!matches.length) return
    const tr = app.editor.state.tr
    // From the end, so earlier positions stay valid.
    for (const match of [...matches].reverse()) tr.insertText(replace.value, match.from, match.to)
    app.editor.view.dispatch(tr)
    update({})
    toast(`Replaced ${matches.length} ${matches.length === 1 ? 'match' : 'matches'}.`)
  }
  const close = () => {
    bar.hidden = true
    update({ text: '' })
    app.editor.commands.focus()
  }

  const find = el('input', { type: 'search', placeholder: 'Find', 'aria-label': 'Find', oninput: search,
    onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); step(e.shiftKey ? -1 : 1) } } })
  const replace = el('input', { placeholder: 'Replace with', 'aria-label': 'Replace with' })
  const [matchCase, wholeWord, regex] = [0, 1, 2].map(() => el('input', { type: 'checkbox', onchange: search }))
  const count = el('span.count', { role: 'status' })
  const button = (label, glyph, onclick) => el('button', { type: 'button', title: label, 'aria-label': label, onclick }, icon(glyph))
  const bar = el('div.findbar', { hidden: true, role: 'search', onkeydown: (e) => e.key === 'Escape' && close() },
    el('div', {}, find, count, button('Previous match', ChevronUp, () => step(-1)),
      button('Next match', ChevronDown, () => step(1)), button('Close', X, close)),
    el('div', {}, replace, el('button', { type: 'button', onclick: replaceOne }, 'Replace'),
      el('button', { type: 'button', onclick: replaceAll }, 'Replace all')),
    el('div', {}, el('label.check', {}, matchCase, 'Match case'), el('label.check', {}, wholeWord, 'Whole word'),
      el('label.check', {}, regex, 'Regular expression')))
  app.workspace.append(bar)
  app.events.addEventListener('open', () => {
    bar.hidden = true
    // A tab keeps its editor, so drop highlights left from an earlier search.
    if (state().text) update({ text: '' })
  })
  app.events.addEventListener('update', () => !bar.hidden && update({}))

  register({ id: 'find', label: 'Find and replace', icon: SearchIcon, shortcut: 'Mod+F', menu: 'Edit',
    run: () => {
      const { from, to } = app.editor.state.selection
      const selected = app.editor.state.doc.textBetween(from, to)
      bar.hidden = false
      if (selected && !selected.includes('\n')) find.value = selected
      search()
      find.select()
    } })
}
