import { render } from '@solidjs/testing-library'
import { Show, createEffect, createMemo, createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import {
  createHighlightProjection,
  createSelectionProjection,
  createValueKeyMapper,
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

describe('createSelectionProjection & createValueKeyMapper', () => {
  it('maps primitives, signed zero, NaN, symbols, bigints, and objects with Object.is semantics', () => {
    const getKey = createValueKeyMapper()
    const symA = Symbol('a')
    const symB = Symbol('a')
    const objA = { id: 1 }
    const objB = { id: 1 }

    expect(getKey(-0)).not.toBe(getKey(0))
    expect(getKey(Number.NaN)).toBe(getKey(Number.NaN))
    expect(getKey(symA)).toBe(getKey(symA))
    expect(getKey(symA)).not.toBe(getKey(symB))
    expect(getKey(10n)).toBe(getKey(10n))
    expect(getKey(10n)).not.toBe(getKey(10))
    expect(getKey('10')).not.toBe(getKey(10))
    expect(getKey(objA)).toBe(getKey(objA))
    expect(getKey(objA)).not.toBe(getKey(objB))
  })

  it('notifies only changed keys, ref-counts duplicate subscribers, and keeps registry bounded', () => {
    const [selected, setSelected] = createSignal<Array<PropertyKey>>(['a'])
    const a1Updates = vi.fn<(val: boolean) => void>()
    const a2Updates = vi.fn<(val: boolean) => void>()
    const bUpdates = vi.fn<(val: boolean) => void>()
    const cUpdates = vi.fn<(val: boolean) => void>()

    let projection!: ReturnType<typeof createSelectionProjection<PropertyKey>>

    const dispose = createRoot((d) => {
      const selectedSet = createMemo<ReadonlySet<PropertyKey>>(() => new Set(selected()))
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
