import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export const searchKey = new PluginKey('search')

export function buildPattern(query, { matchCase = false, wholeWord = false, regex = false } = {}) {
  if (!query) return null
  let source = regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (wholeWord) source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`
  try {
    return new RegExp(source, matchCase ? 'gu' : 'giu')
  } catch {
    return null
  }
}

/** Matches within each text block. Inline nodes count as one character, as they do in positions. */
export function findMatches(doc, pattern) {
  const matches = []
  if (!pattern) return matches
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return
    let text = ''
    node.forEach((child) => { text += child.isText ? child.text : '\ufffc' })
    for (const m of text.matchAll(pattern)) {
      if (m[0].length) matches.push({ from: pos + 1 + m.index, to: pos + 1 + m.index + m[0].length })
    }
    return false
  })
  return matches
}

export const Search = Extension.create({
  name: 'search',
  addProseMirrorPlugins() {
    const compute = (doc, query) => {
      const matches = findMatches(doc, buildPattern(query.text, query))
      return { ...query, matches, index: matches.length ? Math.min(query.index, matches.length - 1) : 0 }
    }
    return [
      new Plugin({
        key: searchKey,
        state: {
          init: () => ({ text: '', index: 0, matches: [] }),
          apply(tr, value) {
            const next = tr.getMeta(searchKey)
            if (next) return compute(tr.doc, { ...value, ...next })
            return tr.docChanged && value.text ? compute(tr.doc, value) : value
          },
        },
        props: {
          decorations(state) {
            const { matches, index } = searchKey.getState(state)
            return DecorationSet.create(state.doc, matches.map((m, i) =>
              Decoration.inline(m.from, m.to, { class: i === index ? 'match current' : 'match' })))
          },
        },
      }),
    ]
  },
})
