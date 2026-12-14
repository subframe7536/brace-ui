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
})
