import { createStore, del, get, set, values } from 'idb-keyval'

const docs = createStore('tulis-docs', 'docs')
const versions = createStore('tulis-versions', 'versions')
const MAX_VERSIONS = 30

export const DEFAULT_SETTINGS = {
  pageSize: 'A4',
  orientation: 'portrait',
  margins: { top: 25, right: 25, bottom: 25, left: 25 },
  header: '',
  footer: '',
  pageNumbers: true,
  language: 'en',
}

export function newDocument(title = 'Untitled document', content = '<p></p>') {
  const now = Date.now()
  return {
    id: crypto.randomUUID(),
    title,
    content,
    settings: structuredClone(DEFAULT_SETTINGS),
    comments: {},
    createdAt: now,
    updatedAt: now,
    rev: 0,
  }
}

/**
 * A new, blank document that was never edited, so discarding it loses nothing.
 * Anything typed, renamed or set up raises `rev` above that of the first save.
 */
export function isUntouched(doc) {
  if (doc.rev > 1 || doc.title !== 'Untitled document' || Object.keys(doc.comments ?? {}).length) return false
  if (typeof doc.content === 'string') return doc.content === '<p></p>'
  const [first, ...rest] = doc.content?.content ?? []
  return !rest.length && first?.type === 'paragraph' && !first.content
}

export const RECENT_LIMIT = 20
const OPENED_KEY = 'tulis.opened'
const openedTimes = () => JSON.parse(localStorage.getItem(OPENED_KEY) ?? '{}')

/** Kept apart from the document, so that only reading it never counts as an edit. */
export function markOpened(id) {
  // Only the newest entries can matter to a list this short.
  const newest = Object.entries({ ...openedTimes(), [id]: Date.now() })
    .sort((a, b) => b[1] - a[1]).slice(0, RECENT_LIMIT * 2)
  localStorage.setItem(OPENED_KEY, JSON.stringify(Object.fromEntries(newest)))
}

/** Documents, the most recently opened or edited first. */
export function byRecent(documents) {
  const opened = openedTimes()
  const when = (d) => Math.max(opened[d.id] ?? 0, d.updatedAt)
  return [...documents].sort((a, b) => when(b) - when(a))
}

export const getDocument = (id) => get(id, docs)

export async function listDocuments() {
  return (await values(docs)).sort((a, b) => b.updatedAt - a.updatedAt)
}

/**
 * Saves a document. If another tab saved it since we loaded it, ours is written
 * as a separate copy so neither set of edits is lost.
 */
export async function saveDocument(doc) {
  const stored = await get(doc.id, docs)
  let conflicted = false
  if (stored && stored.rev !== doc.rev) {
    doc.id = crypto.randomUUID()
    doc.title = `${doc.title} (conflicted copy)`
    conflicted = true
  }
  doc.rev += 1
  doc.updatedAt = Date.now()
  await set(doc.id, doc, docs)
  return { conflicted }
}

export async function deleteDocument(id) {
  await del(id, docs)
  await del(id, versions)
}

export const listVersions = async (id) => (await get(id, versions)) ?? []

export async function addVersion(doc, label) {
  const list = await listVersions(doc.id)
  if (list[0] && JSON.stringify(list[0].content) === JSON.stringify(doc.content)) return false
  // Numbers only ever go up, so "version 3" keeps meaning the same text after others are removed.
  const number = latestNumber(list) + 1
  list.unshift({ number, at: Date.now(), label, title: doc.title, content: doc.content })
  // Named snapshots are kept; the oldest automatic ones are dropped first.
  while (list.length > MAX_VERSIONS) {
    const index = list.findLastIndex((v) => !v.label)
    list.splice(index === -1 ? list.length - 1 : index, 1)
  }
  await set(doc.id, list, versions)
  return number
}

// Entries saved before numbering have no number of their own.
export const latestNumber = (list) => Math.max(list.length && !list[0].number ? list.length : 0, ...list.map((v) => v.number ?? 0))

export async function deleteVersion(id, at) {
  await set(id, (await listVersions(id)).filter((v) => v.at !== at), versions)
}
