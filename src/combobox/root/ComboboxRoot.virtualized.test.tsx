import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createMemo, createSignal, For, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Autocomplete } from '../../autocomplete'
import { Combobox } from '../index'

interface LargeItem {
  id: string
  label: string
}

const LARGE_ITEMS: Array<LargeItem> = Array.from({ length: 1000 }, (_, i) => ({
  id: `item-${i}`,
  label: `Item ${String(i + 1).padStart(4, '0')}`,
}))

describe('<Combobox.Root virtualized />', () => {
  it('navigates across the full logical filtered list even when only a small window is mounted', () => {
    const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    const [windowStart, setWindowStart] = createSignal(0)

    function VirtualWindow() {
      const filtered = createMemo(() => Combobox.useFilteredItems<LargeItem>())
      const slice = createMemo(() => {
        const start = windowStart()
        return filtered()
          .slice(start, start + 5)
          .map((item, offset) => ({ item, index: start + offset }))
      })
      return (
        <For each={slice()}>
          {(entry) => (
            <Combobox.Item index={entry.index} value={entry.item}>
              {entry.item.label}
            </Combobox.Item>
          )}
        </For>
      )
    }

    render(() => (
      <Combobox.Root
        virtualized
        items={LARGE_ITEMS}
        defaultOpen
        itemToStringLabel={(item) => item.label}
        onItemHighlighted={onItemHighlighted}
        onValueChange={onValueChange}
      >
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <VirtualWindow />
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox')
    expect(screen.getAllByRole('option')).toHaveLength(5)

    // Jump to end of 1,000 logical items via ArrowUp wrap even though only indices 0..4 are mounted
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    flush()

    expect(onItemHighlighted).toHaveBeenLastCalledWith(
      LARGE_ITEMS[999],
      expect.objectContaining({ index: 999, reason: 'keyboard' }),
    )

    // Selecting with Enter works even before the virtualizer scrolls item 999 into DOM
    fireEvent.keyDown(input, { key: 'Enter' })
    flush()

    expect(onValueChange).toHaveBeenCalledWith(
      LARGE_ITEMS[999],
      expect.objectContaining({ reason: 'item-press' }),
    )

    // Reopen and scroll window to indices 995..999; ArrowUp wraps to index 999 and highlights mounted item
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    flush()
    setWindowStart(995)
    flush()

    const lastOption = screen.getByRole('option', { name: 'Item 1000' })
    expect(lastOption.hasAttribute('data-highlighted')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBe(lastOption.id)
  })

  it('resolves logical index from flatFilteredItems when Combobox.Item omits the index prop', () => {
    const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()

    function UnindexedWindow() {
      const filtered = createMemo(() => Combobox.useFilteredItems<LargeItem>())
      const slice = createMemo(() => filtered().slice(10, 13))
      return (
        <For each={slice()}>
          {(item) => <Combobox.Item value={item}>{item.label}</Combobox.Item>}
        </For>
      )
    }

    render(() => (
      <Combobox.Root
        virtualized
        items={LARGE_ITEMS}
        defaultOpen
        itemToStringLabel={(item) => item.label}
        onItemHighlighted={onItemHighlighted}
      >
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <UnindexedWindow />
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const item11 = screen.getByRole('option', { name: 'Item 0011' })
    fireEvent.mouseMove(item11)
    flush()

    expect(onItemHighlighted).toHaveBeenLastCalledWith(
      LARGE_ITEMS[10],
      expect.objectContaining({ index: 10, reason: 'pointer' }),
    )
    expect(item11.hasAttribute('data-highlighted')).toBe(true)
  })

  it('supports virtualized logical navigation and selection in Autocomplete', () => {
    const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
    const onValueChange = vi.fn<(...args: Array<any>) => any>()

    function AutoWindow() {
      const filtered = createMemo(() => Autocomplete.useFilteredItems<LargeItem>())
      return (
        <For each={filtered().slice(0, 5)}>
          {(item, idx) => (
            <Autocomplete.Item index={idx()} value={item}>
              {item.label}
            </Autocomplete.Item>
          )}
        </For>
      )
    }

    render(() => (
      <Autocomplete.Root
        virtualized
        items={LARGE_ITEMS}
        defaultOpen
        itemToStringValue={(item) => item.label}
        onItemHighlighted={onItemHighlighted}
        onValueChange={onValueChange}
      >
        <Autocomplete.Input />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                <AutoWindow />
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ))
    flush()

    const input = screen.getByRole('combobox')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    flush()

    expect(onItemHighlighted).toHaveBeenLastCalledWith(
      LARGE_ITEMS[999],
      expect.objectContaining({ index: 999, reason: 'keyboard' }),
    )

    fireEvent.keyDown(input, { key: 'Enter' })
    flush()

    expect(onValueChange).toHaveBeenCalledWith(
      'Item 1000',
      expect.objectContaining({ reason: 'item-press' }),
    )
  })

  it('emits projected primitive values for unmounted virtualized createItems(), avoids redundant highlight callbacks on mount, and selects via Enter without double projection', () => {
    interface StrictVirtualRecord {
      id: string
      label: string
      disabled?: boolean
    }

    const records: Array<StrictVirtualRecord> = Array.from({ length: 20 }, (_, i) => ({
      id: `ITEM-${String(i).padStart(2, '0')}`,
      label: `Item ${i + 1}`,
      disabled: i === 18,
    }))
    const collection = Combobox.createItems(records, {
      getValue: (item) => item.id.toLowerCase(),
      getLabel: (item) => item.label,
    })
    const strictEqual = vi.fn<(a: string, b: string) => boolean>(
      (a, b) => a.toLowerCase() === b.toLowerCase(),
    )
    const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    const [windowStart, setWindowStart] = createSignal(0)

    function ProjectedVirtualWindow() {
      const filtered = createMemo(() => Combobox.useFilteredItems<StrictVirtualRecord>())
      const slice = createMemo(() => {
        const start = windowStart()
        return filtered()
          .slice(start, start + 4)
          .map((item, offset) => ({ item, index: start + offset }))
      })
      return (
        <For each={slice()}>
          {(entry) => (
            <Combobox.Item index={entry.index} value={entry.item.id.toLowerCase()}>
              {entry.item.label}
            </Combobox.Item>
          )}
        </For>
      )
    }

    render(() => (
      <Combobox.Root<string, false, StrictVirtualRecord>
        virtualized
        items={collection}
        defaultOpen
        isItemEqualToValue={strictEqual}
        onItemHighlighted={onItemHighlighted}
        onValueChange={onValueChange}
      >
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <ProjectedVirtualWindow />
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox')
    expect(screen.getAllByRole('option')).toHaveLength(4)

    // Navigate to unmounted index 19 via ArrowUp wrap; callback must emit projected primitive ID.
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    flush()

    expect(onItemHighlighted).toHaveBeenCalledTimes(1)
    expect(onItemHighlighted).toHaveBeenLastCalledWith(
      'item-19',
      expect.objectContaining({ index: 19, reason: 'keyboard' }),
    )

    // Mounting the window containing index 19 updates DOM highlight without redundant notification.
    onItemHighlighted.mockClear()
    setWindowStart(16)
    flush()

    const item20 = screen.getByRole('option', { name: 'Item 20' })
    expect(item20.hasAttribute('data-highlighted')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBe(item20.id)
    expect(onItemHighlighted).not.toHaveBeenCalled()

    // Scroll back so indices 17..19 are unmounted, navigate past disabled index 18 to index 17, and select via Enter.
    setWindowStart(0)
    flush()
    expect(screen.queryByRole('option', { name: 'Item 18' })).toBeNull()

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    flush()
    expect(onItemHighlighted).toHaveBeenCalledTimes(1)
    expect(onItemHighlighted).toHaveBeenLastCalledWith(
      'item-17',
      expect.objectContaining({ index: 17, reason: 'keyboard' }),
    )

    fireEvent.keyDown(input, { key: 'Enter' })
    flush()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenLastCalledWith(
      'item-17',
      expect.objectContaining({ reason: 'item-press' }),
    )

    for (const [a, b] of strictEqual.mock.calls) {
      expect(typeof a).toBe('string')
      expect(typeof b).toBe('string')
    }
  })
})
