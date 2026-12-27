import { describe, expect, it } from 'vitest'
import { halfPoints, hexColor } from '../src/io/docx.js'

describe('docx helpers', () => {
  it('normalises colours and sizes', () => {
    expect(hexColor('rgb(255, 0, 16)')).toBe('FF0010')
    expect(hexColor('#abc')).toBe('AABBCC')
    expect(hexColor('red')).toBeUndefined()
    expect(halfPoints('12pt')).toBe(24)
    expect(halfPoints('16px')).toBe(24)
  })
})
