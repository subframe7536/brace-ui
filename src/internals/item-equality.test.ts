import { describe, expect, it } from 'vitest'

import {
  compareItemEquality,
  defaultItemEquality,
  findItemIndex,
  isSelectedValueDirty,
  itemHasValue,
  removeItem,
  selectedValueIncludes,
  serializeValue,
  stringifyAsLabel,
  stringifyAsValue,
} from './item-equality'

describe('compareItemEquality and collection helpers', () => {
  const byId = (a: { id: number }, b: { id: number }) => a.id === b.id

  it('short-circuits nullish values with Object.is before calling custom comparer', () => {
    expect(compareItemEquality(null, null, () => false)).toBe(true)
    expect(compareItemEquality(null, undefined, () => true)).toBe(false)
    expect(compareItemEquality({ id: 1 }, { id: 1 }, byId)).toBe(true)
    expect(compareItemEquality({ id: 1 }, { id: 2 }, byId)).toBe(false)
  })

  it('detects dirty state for both single and multiple selections', () => {
    expect(isSelectedValueDirty('a', 'a', defaultItemEquality)).toBe(false)
    expect(isSelectedValueDirty('a', 'b', defaultItemEquality)).toBe(true)
    expect(isSelectedValueDirty([{ id: 1 }, { id: 2 }], [{ id: 1 }, { id: 2 }], byId, true)).toBe(
      false,
    )
    expect(isSelectedValueDirty([{ id: 1 }], [{ id: 1 }, { id: 2 }], byId, true)).toBe(true)

    // Single-select array/tuple values must compare whole values rather than elements
    const tupleA: [string, number] = ['alpha', 1]
    const tupleAClone: [string, number] = ['alpha', 1]
    const tupleB: [string, number] = ['beta', 2]
    expect(isSelectedValueDirty(tupleA, tupleA, defaultItemEquality, false)).toBe(false)
    expect(isSelectedValueDirty(tupleAClone, tupleA, defaultItemEquality, false)).toBe(true)

    const seenPairs: Array<[unknown, unknown]> = []
    const byTuple = (a: [string, number], b: [string, number]) => {
      seenPairs.push([a, b])
      return a[0] === b[0] && a[1] === b[1]
    }
    expect(isSelectedValueDirty(tupleAClone, tupleA, byTuple, false)).toBe(false)
    expect(isSelectedValueDirty(tupleB, tupleA, byTuple, false)).toBe(true)
    expect(seenPairs).toEqual([
      [tupleAClone, tupleA],
      [tupleB, tupleA],
    ])
  })

  it('finds item index, checks inclusion, and removes matching items', () => {
    const list = [{ id: 1 }, { id: 2 }, { id: 3 }]

    expect(findItemIndex(undefined, { id: 1 }, byId)).toBe(-1)
    expect(findItemIndex(list, { id: 2 }, byId)).toBe(1)
    expect(selectedValueIncludes(null, { id: 1 }, byId)).toBe(false)
    expect(selectedValueIncludes(list, { id: 3 }, byId)).toBe(true)
    expect(removeItem(list, { id: 2 }, byId)).toEqual([{ id: 1 }, { id: 3 }])
  })
})

describe('itemHasValue and stringification helpers', () => {
  it('evaluates single and multiple value presence aligned with Select', () => {
    expect(itemHasValue(null)).toBe(false)
    expect(itemHasValue(undefined)).toBe(false)
    expect(itemHasValue({ value: null, label: 'None' })).toBe(false)
    expect(itemHasValue('apple')).toBe(true)
    expect(itemHasValue({ id: '' }, false, (item) => item.id)).toBe(false)
    expect(itemHasValue({ id: 'a' }, false, (item) => item.id)).toBe(true)
    expect(itemHasValue([], true)).toBe(false)
    expect(itemHasValue(['a'], true)).toBe(true)
  })

  it('stringifies items as labels and form values', () => {
    expect(serializeValue(null)).toBe('')
    expect(serializeValue(undefined)).toBe('')
    expect(serializeValue('hello')).toBe('hello')
    expect(serializeValue(42)).toBe('42')

    expect(stringifyAsLabel({ label: 'Apple', value: 'apple' })).toBe('Apple')
    expect(stringifyAsLabel({ value: 'apple' })).toBe('apple')
    expect(stringifyAsLabel({ name: 'Apple' }, (item) => item.name)).toBe('Apple')
    expect(stringifyAsLabel(null, () => 'ignored')).toBe('')

    expect(stringifyAsValue({ label: 'Apple', value: 'apple' })).toBe('apple')
    expect(stringifyAsValue({ id: 7, name: 'Apple' }, (item) => String(item.id))).toBe('7')
    expect(stringifyAsValue(null, () => 'ignored')).toBe('')
  })
})
