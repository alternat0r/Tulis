import { describe, expect, it } from 'vitest'
import { paginate } from '../src/editor/pagination.js'

const page = { pageHeight: 1000, marginTop: 100, marginBottom: 100, gap: 20 }
const blocks = (heights, extra = {}) => {
  let top = page.marginTop
  return heights.map((height, i) => {
    const block = { pos: i, top, height, ...extra[i] }
    top += height
    return block
  })
}

describe('paginate', () => {
  it('keeps content that fits on one page', () => {
    expect(paginate(blocks([300, 500]), page)).toEqual({ spacers: [], pages: 1 })
  })
  it('pushes an overflowing block to the top of the next page', () => {
    // Block 1 would start at 600; the next page's content starts at 1020 + 100.
    expect(paginate(blocks([500, 400]), page)).toEqual({ spacers: [{ pos: 1, height: 520 }], pages: 2 })
  })
  it('honours a manual page break', () => {
    const out = paginate(blocks([100, 0, 100], { 1: { breakAfter: true } }), page)
    expect(out.pages).toBe(2)
    expect(out.spacers).toEqual([{ pos: 2, height: 920 }])
  })
  it('moves a heading along with the block after it', () => {
    const out = paginate(blocks([700, 80, 200], { 1: { keepWithNext: true } }), page)
    expect(out.spacers[0].pos).toBe(1)
  })
  it('counts the pages covered by a block taller than a page', () => {
    expect(paginate(blocks([2500]), page)).toEqual({ spacers: [], pages: 3 })
  })
})
