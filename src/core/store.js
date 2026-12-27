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
  const entry = { at: Date.now(), label, title: doc.title, content: doc.content }
  if (list[0] && JSON.stringify(list[0].content) === JSON.stringify(entry.content)) return false
  list.unshift(entry)
  // Named snapshots are kept; the oldest automatic ones are dropped first.
  while (list.length > MAX_VERSIONS) {
    const index = list.findLastIndex((v) => !v.label)
    list.splice(index === -1 ? list.length - 1 : index, 1)
  }
  await set(doc.id, list, versions)
  return true
}
