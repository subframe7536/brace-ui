import { render } from '@solidjs/testing-library'
import { Show, createEffect, createMemo, createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import {
  ABSENT_SELECTION_KEY,
  createHighlightProjection,
  createSelectionProjection,
} from './highlight-projection'

describe('createHighlightProjection', () => {
  it('notifies only the previous and newly highlighted keys in O(1)', () => {
    const aUpdates = vi.fn<(val: boolean) => void>()
    const bUpdates = vi.fn<(val: boolean) => void>()
    const cUpdates = vi.fn<(val: boolean) => void>()

    let a!: () => boolean
    let b!: () => boolean
    let c!: () => boolean
    let projection!: ReturnType<typeof createHighlightProjection<string>>

    const dispose = createRoot((d) => {
      projection = createHighlightProjection<string>()

      a = projection.useHighlighted(() => 'a')
      b = projection.useHighlighted(() => 'b')
      c = projection.useHighlighted(() => 'c')

      createEffect(a, (v) => aUpdates(v))
      createEffect(b, (v) => bUpdates(v))
      createEffect(c, (v) => cUpdates(v))
      return d
    })

    flush()
    aUpdates.mockClear()
    bUpdates.mockClear()
    cUpdates.mockClear()

    projection.setActive('a')
    flush()
    expect(a()).toBe(true)
    expect(b()).toBe(false)
    expect(c()).toBe(false)
    expect(aUpdates).toHaveBeenCalledTimes(1)
    expect(aUpdates).toHaveBeenCalledWith(true)
    expect(bUpdates).not.toHaveBeenCalled()
    expect(cUpdates).not.toHaveBeenCalled()

    aUpdates.mockClear()
    projection.setActive('b')
    flush()
    expect(a()).toBe(false)
    expect(b()).toBe(true)
    expect(c()).toBe(false)
    expect(aUpdates).toHaveBeenCalledTimes(1)
    expect(aUpdates).toHaveBeenCalledWith(false)
    expect(bUpdates).toHaveBeenCalledTimes(1)
    expect(bUpdates).toHaveBeenCalledWith(true)
    expect(cUpdates).not.toHaveBeenCalled()

    dispose()
  })

  it('cleans up stale key entries when unmounted or when key changes', () => {
    const projection = createHighlightProjection<string>('a')
    const [key, setKey] = createSignal<string>('a')
    const [mounted, setMounted] = createSignal(true)

    function Item() {
      const highlighted = projection.useHighlighted(key)
      return <span data-highlighted={highlighted() ? '' : undefined}>{key()}</span>
    }

    const { container } = render(() => (
      <Show when={mounted()}>
        <Item />
      </Show>
    ))

    flush()
    expect(projection.entryCount()).toBe(1)
    expect(container.querySelector('span')?.hasAttribute('data-highlighted')).toBe(true)

    setKey('b')
    flush()
    expect(projection.entryCount()).toBe(1)
    expect(container.querySelector('span')?.hasAttribute('data-highlighted')).toBe(false)

    projection.setActive('b')
    flush()
    expect(projection.activeKey()).toBe('b')
    expect(container.querySelector('span')?.hasAttribute('data-highlighted')).toBe(true)

    setMounted(false)
    flush()
    expect(projection.entryCount()).toBe(0)

    projection.setActive(null)
    flush()
    expect(projection.activeKey()).toBeUndefined()
  })
})

describe('createSelectionProjection', () => {
  it('supports native JS keys, distinguishes ABSENT_SELECTION_KEY from undefined, and preserves reference identity', () => {
    const objA = { id: 1 }
    const objB = { id: 1 }
    const fnA = () => 1
    const fnB = () => 1
    const symA = Symbol('a')
    const [selected, setSelected] = createSignal<Array<unknown>>([undefined])

    let projection!: ReturnType<typeof createSelectionProjection<unknown>>
    let undefSelected!: () => boolean
    let absentSelected!: () => boolean
    let objASelected!: () => boolean
    let objBSelected!: () => boolean
    let fnASelected!: () => boolean
    let fnBSelected!: () => boolean
    let symASelected!: () => boolean

    const dispose = createRoot((d) => {
      const selectedSet = createMemo<ReadonlySet<unknown>>(() => new Set(selected()))
      projection = createSelectionProjection(selectedSet)

      undefSelected = projection.useSelected(() => undefined)
      absentSelected = projection.useSelected(() => ABSENT_SELECTION_KEY)
      objASelected = projection.useSelected(() => objA)
      objBSelected = projection.useSelected(() => objB)
      fnASelected = projection.useSelected(() => fnA)
      fnBSelected = projection.useSelected(() => fnB)
      symASelected = projection.useSelected(() => symA)
      return d
    })

    flush()
    // ABSENT_SELECTION_KEY does not allocate a cell, whereas undefined is a legitimate key
    expect(projection.entryCount()).toBe(6)
    expect(undefSelected()).toBe(true)
    expect(absentSelected()).toBe(false)
    expect(projection.isSelected(undefined)).toBe(true)
    expect(projection.isSelected(ABSENT_SELECTION_KEY)).toBe(false)

    setSelected([objA, fnA, symA])
    flush()
    expect(undefSelected()).toBe(false)
    expect(objASelected()).toBe(true)
    expect(objBSelected()).toBe(false)
    expect(fnASelected()).toBe(true)
    expect(fnBSelected()).toBe(false)
    expect(symASelected()).toBe(true)

    dispose()
    expect(projection.entryCount()).toBe(0)
  })

  it('handles simultaneous root selection and subscriber key updates in the same reactive batch', () => {
    const [selected, setSelected] = createSignal<Array<unknown>>(['a'])
    const [itemKey, setItemKey] = createSignal<unknown>('a')

    let isItemSelected!: () => boolean
    let projection!: ReturnType<typeof createSelectionProjection<unknown>>

    const dispose = createRoot((d) => {
      const selectedSet = createMemo<ReadonlySet<unknown>>(() => new Set(selected()))
      projection = createSelectionProjection(selectedSet)
      isItemSelected = projection.useSelected(itemKey)
      return d
    })

    flush()
    expect(isItemSelected()).toBe(true)
    expect(projection.entryCount()).toBe(1)

    // Both root selection and item key move to 'b' in the same batch
    setSelected(['b'])
    setItemKey('b')
    flush()
    expect(isItemSelected()).toBe(true)
    expect(projection.entryCount()).toBe(1)

    // Root moves to 'c' while item moves to 'd' in the same batch
    setSelected(['c'])
    setItemKey('d')
    flush()
    expect(isItemSelected()).toBe(false)
    expect(projection.entryCount()).toBe(1)

    // Root moves to 'e' while item becomes absent in the same batch
    setSelected(['e'])
    setItemKey(ABSENT_SELECTION_KEY)
    flush()
    expect(isItemSelected()).toBe(false)
    expect(projection.entryCount()).toBe(0)

    dispose()
  })

  it('notifies only changed keys, ref-counts duplicate subscribers, and keeps registry bounded', () => {
    const [selected, setSelected] = createSignal<Array<unknown>>(['a'])
    const a1Updates = vi.fn<(val: boolean) => void>()
    const a2Updates = vi.fn<(val: boolean) => void>()
    const bUpdates = vi.fn<(val: boolean) => void>()
    const cUpdates = vi.fn<(val: boolean) => void>()

    let projection!: ReturnType<typeof createSelectionProjection<unknown>>

    const dispose = createRoot((d) => {
      const selectedSet = createMemo<ReadonlySet<unknown>>(() => new Set(selected()))
      projection = createSelectionProjection(selectedSet)

      const a1 = projection.useSelected(() => 'a')
      const b = projection.useSelected(() => 'b')
      const c = projection.useSelected(() => 'c')

      createEffect(a1, (v) => a1Updates(v))
      createEffect(b, (v) => bUpdates(v))
      createEffect(c, (v) => cUpdates(v))

      return d
    })

    const disposeA2 = createRoot((d) => {
      const a2 = projection.useSelected(() => 'a')
      createEffect(a2, (v) => a2Updates(v))
      return d
    })

    flush()
    expect(projection.entryCount()).toBe(3)
    a1Updates.mockClear()
    a2Updates.mockClear()
    bUpdates.mockClear()
    cUpdates.mockClear()

    // Switch selection from ['a'] to ['b']: only a1, a2, b update; c never re-runs
    setSelected(['b'])
    flush()
    expect(a1Updates).toHaveBeenCalledTimes(1)
    expect(a1Updates).toHaveBeenCalledWith(false)
    expect(a2Updates).toHaveBeenCalledTimes(1)
    expect(a2Updates).toHaveBeenCalledWith(false)
    expect(bUpdates).toHaveBeenCalledTimes(1)
    expect(bUpdates).toHaveBeenCalledWith(true)
    expect(cUpdates).not.toHaveBeenCalled()

    // Unmount duplicate subscriber a2; 'a' remains tracked for a1
    disposeA2()
    flush()
    expect(projection.entryCount()).toBe(3)

    // High-cardinality value changes (2,000 unique keys) must not grow the registry
    for (let i = 0; i < 2000; i += 1) {
      setSelected([`transient-${i}`])
      flush()
    }
    expect(projection.entryCount()).toBe(3)

    // Disposing the root cleans up all cells
    dispose()
    expect(projection.entryCount()).toBe(0)
  })
})
