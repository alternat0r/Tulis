import { describe, expect, it } from 'vitest'
import { dragSelection } from '../src/features/crop.js'

const full = { x: 0, y: 0, w: 1, h: 1 }

describe('dragSelection', () => {
  it('resizes from a corner and stays inside the image', () => {
    expect(dragSelection(full, 'se', -0.5, -0.25)).toEqual({ x: 0, y: 0, w: 0.5, h: 0.75 })
    expect(dragSelection(full, 'nw', -1, -1)).toEqual(full)
  })
  it('never collapses to nothing', () => {
    expect(dragSelection(full, 'w', 5, 0).w).toBeCloseTo(0.02)
  })
  it('moves without changing size', () => {
    expect(dragSelection({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, 'move', 1, -1)).toEqual({ x: 0.5, y: 0, w: 0.5, h: 0.5 })
  })
})
