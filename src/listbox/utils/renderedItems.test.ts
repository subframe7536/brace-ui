import { describe, expect, it } from 'vitest'

import { RenderedItems } from './renderedItems'

describe('renderedItems', () => {
  it('tracks item values, disabled state, labels, and lookup by Object.is', () => {
    const items = new RenderedItems()
    items.replaceAll([
      { index: 0, value: 'a', disabled: false, label: 'Alpha' },
      { index: 1, value: 'b', disabled: true, label: undefined },
      { index: 2, value: null, disabled: false, label: 'None' },
    ])

    expect(items.size).toBe(3)
    expect(items.has(0)).toBe(true)
    expect(items.has(5)).toBe(false)
    expect(items.valueAt(1)).toBe('b')
    expect(items.isDisabled(1)).toBe(true)
    expect(items.getLabel(0)).toBe('Alpha')
    expect(items.getLabel(1)).toBeUndefined()
    expect(items.indexOf(null)).toBe(2)
    expect(items.indexOf('missing')).toBe(-1)
  })
})
