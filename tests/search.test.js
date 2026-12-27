import { describe, expect, it } from 'vitest'
import { buildPattern } from '../src/editor/search.js'

const found = (text, query, options) => [...text.matchAll(buildPattern(query, options))].map((m) => m[0])

describe('buildPattern', () => {
  it('treats plain queries literally and ignores case by default', () => {
    expect(found('a.b A.B axb', 'a.b')).toEqual(['a.b', 'A.B'])
  })
  it('matches whole words, including non-ASCII ones', () => {
    expect(found('été étés', 'été', { wholeWord: true })).toEqual(['été'])
  })
  it('returns null for an invalid regular expression', () => {
    expect(buildPattern('(', { regex: true })).toBeNull()
  })
})
