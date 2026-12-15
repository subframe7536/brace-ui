import { render, screen } from '@solidjs/testing-library'
import { For, Show, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Select } from '../index'

describe('select selection projection regressions & lifecycle', () => {
  it('preserves Object.is semantics for -0/0, NaN, symbols, bigints, objects, functions, and duplicate values', () => {
    const symA = Symbol('opt-a')
    const symB = Symbol('opt-a')
    const objA = { id: 1 }
    const objB = { id: 1 }
    const fnA = () => 'a'
    const fnB = () => 'a'
    const [val, setVal] = createSignal<any>(-0)

    render(() => (
      <Select.Root open value={val()}>
        <Select.Positioner>
          <Select.Popup>
            <Select.Item value={-0}>Neg Zero</Select.Item>
            <Select.Item value={0}>Pos Zero</Select.Item>
            <Select.Item value={Number.NaN}>NaN Item</Select.Item>
            <Select.Item value={symA}>Sym A</Select.Item>
            <Select.Item value={symB}>Sym B</Select.Item>
            <Select.Item value={7n}>BigInt 7</Select.Item>
            <Select.Item value={objA}>Obj A</Select.Item>
            <Select.Item value={objB}>Obj B</Select.Item>
            <Select.Item value={fnA}>Fn A</Select.Item>
            <Select.Item value={fnB}>Fn B</Select.Item>
            <Select.Item value="dup">Dup 1</Select.Item>
            <Select.Item value="dup">Dup 2</Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))

    flush()
    expect(screen.getByRole('option', { name: 'Neg Zero' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByRole('option', { name: 'Pos Zero' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setVal(Number.NaN)
    flush()
    expect(screen.getByRole('option', { name: 'NaN Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setVal(symA)
    flush()
    expect(screen.getByRole('option', { name: 'Sym A' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'Sym B' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setVal(7n)
    flush()
    expect(screen.getByRole('option', { name: 'BigInt 7' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setVal(objA)
    flush()
    expect(screen.getByRole('option', { name: 'Obj A' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'Obj B' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setVal(() => fnA)
    flush()
    expect(screen.getByRole('option', { name: 'Fn A' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'Fn B' }).getAttribute('aria-selected')).toBe('false')

    setVal('dup')
    flush()
    expect(screen.getByRole('option', { name: 'Dup 1' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'Dup 2' }).getAttribute('aria-selected')).toBe('true')
  })

  it('preserves sparse-array semantics, legitimate undefined values, and multiple selection replacement', () => {
    const sparse: Array<unknown> = []
    sparse[1] = 'b'
    const [val, setVal] = createSignal<Array<unknown>>(sparse)

    render(() => (
      <Select.Root open multiple value={val()}>
        <Select.Positioner>
          <Select.Popup>
            <Select.Item value={undefined}>Undefined Item</Select.Item>
            <Select.Item value="a">Option A</Select.Item>
            <Select.Item value="b">Option B</Select.Item>
            <Select.Item value="c">Option C</Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))

    flush()
    expect(
      screen.getByRole('option', { name: 'Undefined Item' }).getAttribute('aria-selected'),
    ).toBe('false')
    expect(screen.getByRole('option', { name: 'Option B' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    // Explicit undefined element in array must still match an item whose value is undefined
    setVal([undefined, 'a'])
    flush()
    expect(
      screen.getByRole('option', { name: 'Undefined Item' }).getAttribute('aria-selected'),
    ).toBe('true')
    expect(screen.getByRole('option', { name: 'Option A' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByRole('option', { name: 'Option B' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setVal(['a', 'c'])
    flush()
    expect(
      screen.getByRole('option', { name: 'Undefined Item' }).getAttribute('aria-selected'),
    ).toBe('false')
    expect(screen.getByRole('option', { name: 'Option A' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByRole('option', { name: 'Option C' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setVal([])
    flush()
    expect(screen.getByRole('option', { name: 'Option A' }).getAttribute('aria-selected')).toBe(
      'false',
    )
    expect(screen.getByRole('option', { name: 'Option C' }).getAttribute('aria-selected')).toBe(
      'false',
    )
  })

  it('handles same-batch root+item updates, comparator switching, dynamic items, and repeated mount/unmount', () => {
    const itemA = { id: 1, label: 'A' }
    const itemAClone = { id: 1, label: 'A-clone' }
    const [val, setVal] = createSignal<any>(itemA)
    const [itemVal, setItemVal] = createSignal<any>(itemAClone)
    const [useCustomEq, setUseCustomEq] = createSignal(false)
    const [showExtra, setShowExtra] = createSignal(false)
    const [open, setOpen] = createSignal(true)

    render(() => (
      <Select.Root
        open={open()}
        value={val()}
        isItemEqualToValue={
          useCustomEq() ? (a: { id?: number }, b: { id?: number }) => a?.id === b?.id : undefined
        }
      >
        <Select.Positioner>
          <Show when={open()}>
            <Select.Popup>
              <Select.Item value={itemVal()}>Dynamic Item</Select.Item>
              <Select.Item value="static">Static Item</Select.Item>
              <Show when={showExtra()}>
                <Select.Item value="extra">Extra Item</Select.Item>
              </Show>
            </Select.Popup>
          </Show>
        </Select.Positioner>
      </Select.Root>
    ))

    flush()
    expect(screen.getByRole('option', { name: 'Dynamic Item' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setUseCustomEq(true)
    flush()
    expect(screen.getByRole('option', { name: 'Dynamic Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setUseCustomEq(false)
    flush()
    expect(screen.getByRole('option', { name: 'Dynamic Item' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    // Root value and item value change together in the same reactive batch
    setVal('batched')
    setItemVal('batched')
    flush()
    expect(screen.getByRole('option', { name: 'Dynamic Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    // Dynamically mount an item while selecting its value in the same batch
    setVal('extra')
    setShowExtra(true)
    flush()
    expect(screen.getByRole('option', { name: 'Extra Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByRole('option', { name: 'Dynamic Item' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setShowExtra(false)
    flush()

    for (let i = 0; i < 500; i += 1) {
      setVal(`transient-${i}`)
      flush()
    }
    setVal('static')
    flush()
    expect(screen.getByRole('option', { name: 'Static Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setOpen(false)
    flush()
    setOpen(true)
    flush()
    expect(screen.getByRole('option', { name: 'Static Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )
  })

  it('notifies only affected items during single and multiple selection updates', () => {
    const itemCount = 50
    const switches = 10
    const options = Array.from({ length: itemCount }, (_, i) => `opt-${i}`)

    let singleCallbacks = 0
    const [singleVal, setSingleVal] = createSignal('opt-0')
    const singleRender = render(() => (
      <Select.Root open value={singleVal()}>
        <Select.Positioner>
          <Select.Popup>
            <For each={options}>
              {(opt) => (
                <Select.Item
                  value={opt}
                  class={(state) => {
                    singleCallbacks += 1
                    return state.selected ? 'sel' : ''
                  }}
                >
                  {opt}
                </Select.Item>
              )}
            </For>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))
    flush()

    singleCallbacks = 0
    for (let i = 1; i <= switches; i += 1) {
      setSingleVal(`opt-${i}`)
      flush()
    }
    expect(singleCallbacks).toBe(switches * 2)
    singleRender.unmount()

    let multiCallbacks = 0
    const [multiVal, setMultiVal] = createSignal(options.slice(0, 10))
    const multiRender = render(() => (
      <Select.Root open multiple value={multiVal()}>
        <Select.Positioner>
          <Select.Popup>
            <For each={options}>
              {(opt) => (
                <Select.Item
                  value={opt}
                  class={(state) => {
                    multiCallbacks += 1
                    return state.selected ? 'sel' : ''
                  }}
                >
                  {opt}
                </Select.Item>
              )}
            </For>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))
    flush()

    multiCallbacks = 0
    for (let i = 0; i < switches; i += 1) {
      const next = options.slice(0, 9)
      next.push(`opt-${10 + i}`)
      setMultiVal(next)
      flush()
    }
    expect(multiCallbacks).toBe(switches * 2)
    multiRender.unmount()
  })
})
