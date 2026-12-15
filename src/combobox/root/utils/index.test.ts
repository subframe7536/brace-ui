import { describe, expect, it } from 'vitest'

import { getFilter } from '../../../internals/filter'

import {
  createCollatorItemFilter,
  createSingleSelectionCollatorFilter,
  getComboboxPopupId,
} from './index'

describe('combobox root utils', () => {
  const filter = getFilter({ locale: 'en' })

  describe('getComboboxPopupId', () => {
    it('derives popup id only when the root has an id', () => {
      expect(getComboboxPopupId('cb-1')).toBe('cb-1-popup')
      expect(getComboboxPopupId(null)).toBeUndefined()
      expect(getComboboxPopupId(undefined)).toBeUndefined()
    })
  })

  describe('createCollatorItemFilter', () => {
    it('rejects nullish items and filters primitives and projected objects', () => {
      const primitiveFilter = createCollatorItemFilter(filter)
      const objectFilter = createCollatorItemFilter(filter, (item: { name: string }) => item.name)

      expect(primitiveFilter(null, 'app')).toBe(false)
      expect(primitiveFilter(undefined, 'app')).toBe(false)
      expect(primitiveFilter('Apple', 'app')).toBe(true)
      expect(primitiveFilter('Apple', 'xyz')).toBe(false)
      expect(objectFilter({ name: 'Banana' }, 'nan')).toBe(true)
    })
  })

  describe('createSingleSelectionCollatorFilter', () => {
    it('shows all items for a selected label with surrounding spaces', () => {
      expect(
        createSingleSelectionCollatorFilter(filter, undefined, ' Apple ')('Banana', 'apple'),
      ).toBe(true)
    })
    it('shows all items for an empty query and rejects nullish items', () => {
      const itemFilter = createSingleSelectionCollatorFilter(filter)

      expect(itemFilter(null, 'app')).toBe(false)
      expect(itemFilter(undefined, 'app')).toBe(false)
      expect(itemFilter('Apple', '')).toBe(true)
    })

    it('keeps all items visible when query matches selected value in single mode', () => {
      const itemFilter = createSingleSelectionCollatorFilter(filter, undefined, 'Apple')

      expect(itemFilter('Banana', 'apple')).toBe(true)
    })

    it('otherwise filters the current item', () => {
      const itemFilter = createSingleSelectionCollatorFilter(filter, undefined, 'Apple')

      expect(itemFilter('Banana', 'app')).toBe(false)
      expect(itemFilter('Banana', 'nan')).toBe(true)
      expect(itemFilter('Apple', 'app')).toBe(true)
    })
  })
})
