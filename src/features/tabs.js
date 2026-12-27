import { ChevronLeft, ChevronRight, Plus, X } from 'lucide'
import { commands, register, shortcutLabel } from '../core/registry.js'
import { deleteDocument, getDocument, isUntouched, listDocuments, markOpened, newDocument } from '../core/store.js'
import { contextMenu, el, icon } from '../core/ui.js'

const OPEN_KEY = 'tulis.tabs'
const LAST_KEY = 'tulis.last'

/**
 * Open documents. Each tab keeps its own editor, so undo history, cursor and
 * scroll position survive switching. `mountEditor(holder, content)` creates one.
 */
export function registerTabs(app, { mountEditor, onActivate, onEmpty }) {
  app.tabs = []
  const list = el('div.tab-list', { role: 'tablist', 'aria-label': 'Open documents' })
  app.tabbar = el('div.tabbar', {}, list,
    el('button.tab-new', { type: 'button', title: 'New document', 'aria-label': 'New tab',
      onclick: () => commands.get('new').run() }, icon(Plus)))

  const activeTab = () => app.tabs.find((tab) => tab.doc === app.doc)
  const owns = (editor) => app.tabs.some((tab) => tab.editor === editor)

  function render() {
    list.replaceChildren(...app.tabs.map((tab) => el('div.tab', {
      dataset: { active: String(tab.doc === app.doc) },
      oncontextmenu: (e) => showTabMenu(e, tab),
      // Middle click closes, as in a browser.
      onauxclick: (e) => e.button === 1 && app.closeTab(tab),
    },
    el('button', { type: 'button', role: 'tab', title: tab.doc.title,
      'aria-selected': String(tab.doc === app.doc), onclick: () => goTo(tab) }, tab.doc.title),
    el('button.tab-close', { type: 'button', title: 'Close', 'aria-label': `Close ${tab.doc.title}`,
      onclick: () => app.closeTab(tab) }, icon(X)))))
    list.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    localStorage.setItem(OPEN_KEY, JSON.stringify(app.tabs.map((tab) => tab.doc.id)))
  }
  app.renderTabs = render

  /** Closes several tabs, the one on screen last so that no other has to be shown on the way. */
  async function closeMany(tabs) {
    for (const tab of [...tabs].sort((a, b) => (a.doc === app.doc) - (b.doc === app.doc))) {
      await app.closeTab(tab)
    }
  }

  function showTabMenu(event, tab) {
    event.preventDefault()
    const index = app.tabs.indexOf(tab)
    const others = app.tabs.filter((other) => other !== tab)
    const right = app.tabs.slice(index + 1)
    // Keeping a tab also means showing it, if the one on screen is about to go.
    const keep = async (closing) => {
      if (closing.some((other) => other.doc === app.doc)) await app.open(tab.doc)
      await closeMany(closing)
    }
    // The keyboard's menu key gives no position, so hang the menu under the tab.
    const box = event.currentTarget.getBoundingClientRect()
    const at = event.clientX || event.clientY ? [event.clientX, event.clientY] : [box.left, box.bottom]
    contextMenu(...at, [
      { label: 'Close', hint: tab.doc === app.doc ? shortcutLabel('Mod+Alt+W') : '', run: () => app.closeTab(tab) },
      { label: 'Close others', disabled: !others.length, run: () => keep(others) },
      { label: 'Close to the right', disabled: !right.length, run: () => keep(right) },
      { label: 'Close all', run: () => closeMany(app.tabs) },
    ])
  }

  /** Switching from the tab bar or keyboard should leave you ready to type. */
  const goTo = async (tab) => {
    await app.open(tab.doc)
    app.editor.commands.focus(null, { scrollIntoView: false })
  }

  /** Puts `editor` (or a new one holding `content`) on the page in place of the current one. */
  function show(tab) {
    const previous = app.editor
    const leaving = activeTab()
    if (leaving) leaving.scroll = app.stage.scrollTop
    if (tab.editor) {
      app.holder.replaceWith(tab.holder)
      app.holder = tab.holder
      app.editor = tab.editor
    } else {
      tab.holder = el('div.editor-holder')
      app.holder.replaceWith(tab.holder)
      app.holder = tab.holder
      tab.editor = mountEditor(tab.holder, tab.doc.content)
    }
    app.doc = tab.doc
    if (previous !== app.editor && !owns(previous)) previous.destroy()
    onActivate()
    // Pages are laid out on the next frame; restore the position after that.
    const top = tab.scroll ?? 0
    requestAnimationFrame(() => requestAnimationFrame(() => { app.stage.scrollTop = top }))
  }

  /** Deletes blank documents other than `keep`, closing their tabs. */
  async function discardUntouched(keep) {
    const blanks = (await listDocuments()).filter((d) => d.id !== keep.doc.id && isUntouched(d))
    for (const blank of blanks) {
      const index = app.tabs.findIndex((t) => t.doc.id === blank.id)
      if (index !== -1) app.tabs.splice(index, 1)[0].editor?.destroy()
      await deleteDocument(blank.id)
    }
    if (!blanks.length) return
    render()
    app.events.dispatchEvent(new Event('documents'))
  }

  app.open = async (doc) => {
    await app.flush()
    const stored = (await getDocument(doc.id)) ?? doc
    let tab = app.tabs.find((t) => t.doc.id === doc.id)
    const added = !tab
    if (!tab) app.tabs.push((tab = { doc: stored }))
    else if (tab.doc.rev !== stored.rev) {
      // Changed somewhere else since this tab loaded it.
      if (tab.editor !== app.editor) tab.editor?.destroy()
      Object.assign(tab, { doc: stored, editor: null })
    } else if (tab.doc === app.doc && tab.editor === app.editor) return onActivate({ unchanged: true })
    localStorage.setItem(LAST_KEY, tab.doc.id)
    markOpened(tab.doc.id)
    show(tab)
    // Opening a real document should not leave an unused blank one beside it.
    if (added && !isUntouched(tab.doc)) await discardUntouched(tab)
  }

  app.closeTab = async (tab) => {
    await app.flush()
    // Keep the tab if its latest edits could not be written.
    if (app.dirty && tab.doc === app.doc) return
    const index = app.tabs.indexOf(tab)
    if (index === -1) return
    const wasActive = tab.doc === app.doc
    app.tabs.splice(index, 1)
    if (wasActive) {
      const next = app.tabs[Math.min(index, app.tabs.length - 1)]
      if (next) await app.open(next.doc)
      else showNothing()
    } else {
      tab.editor?.destroy()
      render()
      app.events.dispatchEvent(new Event('tabs'))
    }
    if (isUntouched(tab.doc)) {
      await deleteDocument(tab.doc.id)
      app.events.dispatchEvent(new Event('documents'))
    }
  }

  /** No tabs: an unsaved stand-in document sits behind the documents screen. */
  function showNothing() {
    const blank = { doc: newDocument() }
    show(blank)
    onEmpty()
  }

  app.restoreTabs = async () => {
    const saved = JSON.parse(localStorage.getItem(OPEN_KEY) ?? 'null')
    let documents = await listDocuments()
    // Clear out blank documents that are no longer open, such as those left by earlier versions.
    if (documents.some((d) => !isUntouched(d))) {
      const leftover = documents.filter((d) => isUntouched(d) && !saved?.includes(d.id))
      for (const blank of leftover) await deleteDocument(blank.id)
      documents = documents.filter((d) => !leftover.includes(d))
    }
    // Before tabs existed, only the last document was remembered.
    const ids = saved ?? [localStorage.getItem(LAST_KEY) ?? documents[0]?.id]
    app.tabs.push(...ids.map((id) => documents.find((d) => d.id === id)).filter(Boolean).map((doc) => ({ doc })))
    const last = app.tabs.find((tab) => tab.doc.id === localStorage.getItem(LAST_KEY)) ?? app.tabs[0]
    if (last) await app.open(last.doc)
    else showNothing()
  }

  app.events.addEventListener('saved', render)
  app.events.addEventListener('documents', render)

  const step = (delta) => {
    const next = app.tabs[(app.tabs.indexOf(activeTab()) + delta + app.tabs.length) % app.tabs.length]
    if (next) goTo(next)
  }
  register(
    { id: 'close-tab', label: 'Close document', icon: X, shortcut: 'Mod+Alt+W', menu: 'File',
      enabled: () => !!activeTab(), run: () => app.closeTab(activeTab()) },
    { id: 'next-tab', label: 'Next document', icon: ChevronRight, shortcut: 'Mod+Alt+ArrowRight', menu: 'View',
      enabled: () => app.tabs.length > 1, run: () => step(1) },
    { id: 'previous-tab', label: 'Previous document', icon: ChevronLeft, shortcut: 'Mod+Alt+ArrowLeft', menu: 'View',
      enabled: () => app.tabs.length > 1, run: () => step(-1) },
  )
}
