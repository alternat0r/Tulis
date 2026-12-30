import { describe, expect, it } from 'vitest'
import { resizedWidth } from '../src/editor/image-view.js'

const base = { width: 200, ratio: 2, corner: 'se', dx: 0, dy: 0, centred: false, max: 600 }

describe('resizedWidth', () => {
  it('follows the pointer, mirrored for handles on the left', () => {
    expect(resizedWidth({ ...base, dx: 100 })).toBe(300)
    expect(resizedWidth({ ...base, corner: 'sw', dx: 100 })).toBe(100)
    expect(resizedWidth({ ...base, dy: 40 })).toBe(280)
    expect(resizedWidth({ ...base, corner: 'ne', dy: 40 })).toBe(120)
  })

  it('doubles the change for a centred image and stays within bounds', () => {
    expect(resizedWidth({ ...base, dx: 50, centred: true })).toBe(300)
    expect(resizedWidth({ ...base, dx: 5000 })).toBe(600)
    expect(resizedWidth({ ...base, dx: -5000 })).toBe(24)
  })
})
