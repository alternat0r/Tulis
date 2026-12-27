import { describe, expect, it } from 'vitest'
import { TABLE_STYLES, tableCss, tableStyle } from '../src/editor/table-styles.js'

describe('table styles', () => {
  it('falls back to the grid for unknown names', () => {
    expect(tableStyle('"><script>').id).toBe('grid')
  })
  it('writes CSS for every preset', () => {
    for (const { id } of TABLE_STYLES) expect(tableCss('.x')).toContain(`.x [data-table-style="${id}"] td`)
  })
})
