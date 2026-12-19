import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { ListboxPreview } from '../index'
import type {
  ListboxPreviewRootChangeEventDetails,
  ListboxPreviewRootHighlightEventDetails,
} from '../index'

describe('<ListboxPreview.Root />', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('supports single selection with focus and selection separated by default', () => {
    const onValueChange = vi.fn<(value: unknown, eventDetails: { reason: string }) => void>()

    render(() => (
      <ListboxPreview.Root defaultValue="b" onValueChange={onValueChange}>
        <ListboxPreview.Label>Fruit</ListboxPreview.Label>
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
          <ListboxPreview.Item value="b">Banana</ListboxPreview.Item>
          <ListboxPreview.Item value="c">Cherry</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const options = screen.getAllByRole('option')
    expect(options[0]!.getAttribute('aria-selected')).toBe('false')
    expect(options[1]!.getAttribute('aria-selected')).toBe('true')
    expect(options[1]!.getAttribute('tabindex')).toBe('0')
    expect(options[0]!.getAttribute('tabindex')).toBe('-1')

    // Moving focus does not change selection when activateOnFocus is false
    options[1]!.focus()
    flush()
    expect(options[1]!.getAttribute('data-highlighted')).toBe('')

    fireEvent.keyDown(options[1]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(options[2])
    expect(options[2]!.getAttribute('data-highlighted')).toBe('')
    expect(options[1]!.getAttribute('aria-selected')).toBe('true')
    expect(options[2]!.getAttribute('aria-selected')).toBe('false')
    expect(onValueChange).not.toHaveBeenCalled()

    // Pressing Enter selects the focused item
    fireEvent.keyDown(options[2]!, { key: 'Enter' })
    expect(options[2]!.getAttribute('aria-selected')).toBe('true')
    expect(options[1]!.getAttribute('aria-selected')).toBe('false')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]![0]).toBe('c')
    expect(onValueChange.mock.calls[0]![1].reason).toBe('item-press')
  })

  it('supports activateOnFocus and clears selection when landing on a disabled item', () => {
    const onValueChange = vi.fn<(value: unknown, eventDetails: { reason: string }) => void>()

    render(() => (
      <ListboxPreview.Root defaultValue="a" activateOnFocus onValueChange={onValueChange}>
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
          <ListboxPreview.Item value="b" disabled>
            Banana
          </ListboxPreview.Item>
          <ListboxPreview.Item value="c">Cherry</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const options = screen.getAllByRole('option')
    options[0]!.focus()

    fireEvent.keyDown(options[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(options[1])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]![0]).toBeNull()
    expect(onValueChange.mock.calls[0]![1].reason).toBe('list-navigation')

    fireEvent.keyDown(options[1]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(options[2])
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(onValueChange.mock.calls[1]![0]).toBe('c')
    expect(onValueChange.mock.calls[1]![1].reason).toBe('list-navigation')
  })

  it('supports canceling value changes via eventDetails.cancel()', () => {
    render(() => (
      <ListboxPreview.Root
        defaultValue="a"
        onValueChange={(_value, details: ListboxPreviewRootChangeEventDetails) => {
          details.cancel()
        }}
      >
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
          <ListboxPreview.Item value="b">Banana</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const options = screen.getAllByRole('option')
    fireEvent.click(options[1]!)
    expect(options[0]!.getAttribute('aria-selected')).toBe('true')
    expect(options[1]!.getAttribute('aria-selected')).toBe('false')
  })

  it('supports controlled value updates', () => {
    const [val, setVal] = createSignal<string | null>('a')

    render(() => (
      <ListboxPreview.Root value={val()} onValueChange={(next) => setVal(next)}>
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
          <ListboxPreview.Item value="b">Banana</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const options = screen.getAllByRole('option')
    expect(options[0]!.getAttribute('aria-selected')).toBe('true')

    fireEvent.click(options[1]!)
    expect(val()).toBe('b')
    expect(options[1]!.getAttribute('aria-selected')).toBe('true')
    expect(options[0]!.getAttribute('aria-selected')).toBe('false')
  })

  it('supports multiple={true} toggling, Shift+Arrow range, and Ctrl+A preserving disabled items', () => {
    const onValueChange = vi.fn<(value: unknown, eventDetails: { reason: string }) => void>()

    render(() => (
      <ListboxPreview.Root multiple defaultValue={['b']} onValueChange={onValueChange}>
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
          <ListboxPreview.Item value="b" disabled>
            Banana
          </ListboxPreview.Item>
          <ListboxPreview.Item value="c">Cherry</ListboxPreview.Item>
          <ListboxPreview.Item value="d" disabled>
            Date
          </ListboxPreview.Item>
          <ListboxPreview.Item value="e">Elderberry</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const list = screen.getByRole('listbox')
    expect(list.getAttribute('aria-multiselectable')).toBe('true')

    const options = screen.getAllByRole('option')
    // Toggle Apple on
    fireEvent.click(options[0]!)
    expect(options[0]!.getAttribute('aria-selected')).toBe('true')
    expect(options[1]!.getAttribute('aria-selected')).toBe('true')

    // Toggle Apple off
    fireEvent.click(options[0]!)
    expect(options[0]!.getAttribute('aria-selected')).toBe('false')

    // Shift+ArrowDown from Apple across disabled Banana to Cherry
    options[0]!.focus()
    fireEvent.keyDown(options[0]!, { key: 'ArrowDown', shiftKey: true })
    fireEvent.keyDown(options[1]!, { key: 'ArrowDown', shiftKey: true })
    expect(options[0]!.getAttribute('aria-selected')).toBe('true')
    expect(options[1]!.getAttribute('aria-selected')).toBe('true')
    expect(options[2]!.getAttribute('aria-selected')).toBe('true')

    // Ctrl+A selects all enabled items while preserving disabled selection state
    fireEvent.keyDown(options[2]!, { key: 'a', ctrlKey: true })
    expect(options[0]!.getAttribute('aria-selected')).toBe('true')
    expect(options[1]!.getAttribute('aria-selected')).toBe('true')
    expect(options[2]!.getAttribute('aria-selected')).toBe('true')
    expect(options[3]!.getAttribute('aria-selected')).toBe('false')
    expect(options[4]!.getAttribute('aria-selected')).toBe('true')
  })

  it('supports multiple="opt-in" replace on plain click, toggle on Ctrl+Click, and range on Shift+Click', () => {
    render(() => (
      <ListboxPreview.Root multiple="opt-in" defaultValue={['a']}>
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
          <ListboxPreview.Item value="b">Banana</ListboxPreview.Item>
          <ListboxPreview.Item value="c">Cherry</ListboxPreview.Item>
          <ListboxPreview.Item value="d">Date</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const options = screen.getAllByRole('option')
    // Plain click replaces selection
    fireEvent.click(options[1]!)
    expect(options[0]!.getAttribute('aria-selected')).toBe('false')
    expect(options[1]!.getAttribute('aria-selected')).toBe('true')

    // Ctrl+Click toggles an extra item
    fireEvent.click(options[3]!, { ctrlKey: true })
    expect(options[1]!.getAttribute('aria-selected')).toBe('true')
    expect(options[3]!.getAttribute('aria-selected')).toBe('true')

    // Shift+Click extends from anchor (3) to 1
    fireEvent.click(options[1]!, { shiftKey: true })
    expect(options[1]!.getAttribute('aria-selected')).toBe('true')
    expect(options[2]!.getAttribute('aria-selected')).toBe('true')
    expect(options[3]!.getAttribute('aria-selected')).toBe('true')
  })

  it('fires onItemHighlighted with reason and index', () => {
    const events: Array<{ value: unknown; reason: string; index: number }> = []

    render(() => (
      <ListboxPreview.Root
        onItemHighlighted={(value, details: ListboxPreviewRootHighlightEventDetails) => {
          events.push({ value, reason: details.reason, index: details.index })
        }}
      >
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
          <ListboxPreview.Item value="b">Banana</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const options = screen.getAllByRole('option')
    options[0]!.focus()
    expect(events.at(-1)).toEqual({ value: 'a', reason: 'none', index: 0 })

    fireEvent.keyDown(options[0]!, { key: 'ArrowDown' })
    expect(events.at(-1)).toEqual({ value: 'b', reason: 'keyboard', index: 1 })

    fireEvent.blur(options[1]!)
    expect(events.at(-1)).toEqual({ value: undefined, reason: 'none', index: -1 })
  })

  it('supports typeahead including Space continuation while typing and excludes aria-hidden text', () => {
    vi.useFakeTimers()

    render(() => (
      <ListboxPreview.Root>
        <ListboxPreview.List>
          <ListboxPreview.Item value="ny">
            <ListboxPreview.ItemIndicator>★</ListboxPreview.ItemIndicator>
            New York
          </ListboxPreview.Item>
          <ListboxPreview.Item value="nj">New Jersey</ListboxPreview.Item>
          <ListboxPreview.Item value="ca">California</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const options = screen.getAllByRole('option')
    options[0]!.focus()

    // Type "new j" including Space mid-search without triggering selection on New York
    fireEvent.keyDown(options[0]!, { key: 'n' })
    fireEvent.keyDown(options[0]!, { key: 'e' })
    fireEvent.keyDown(options[0]!, { key: 'w' })
    fireEvent.keyDown(options[0]!, { key: ' ' })
    fireEvent.keyDown(options[0]!, { key: 'j' })

    expect(document.activeElement).toBe(options[1])
    expect(options[0]!.getAttribute('aria-selected')).toBe('false')

    vi.advanceTimersByTime(600)
    // After timeout, Space selects the focused item
    fireEvent.keyDown(options[1]!, { key: ' ' })
    expect(options[1]!.getAttribute('aria-selected')).toBe('true')
  })

  it('supports horizontal orientation and RTL direction', () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <ListboxPreview.Root orientation="horizontal">
          <ListboxPreview.List>
            <ListboxPreview.Item value="a">First</ListboxPreview.Item>
            <ListboxPreview.Item value="b">Second</ListboxPreview.Item>
          </ListboxPreview.List>
        </ListboxPreview.Root>
      </DirectionProvider>
    ))

    const list = screen.getByRole('listbox')
    expect(list.getAttribute('aria-orientation')).toBe('horizontal')
    expect(list.getAttribute('data-orientation')).toBe('horizontal')

    const options = screen.getAllByRole('option')
    options[0]!.focus()

    // In RTL horizontal mode, ArrowLeft moves forward
    fireEvent.keyDown(options[0]!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(options[1])

    fireEvent.keyDown(options[1]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(options[0])
  })

  it('preserves focus in the list when the focused item is removed', () => {
    const [items, setItems] = createSignal(['a', 'b', 'c'])

    render(() => (
      <ListboxPreview.Root>
        <ListboxPreview.List>
          <For each={items()}>
            {(item) => <ListboxPreview.Item value={item}>{item}</ListboxPreview.Item>}
          </For>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const options = screen.getAllByRole('option')
    options[1]!.focus()
    expect(document.activeElement).toBe(options[1])

    // Remove focused item "b" -> focus should move to neighbor "c"
    setItems(['a', 'c'])
    flush()
    const remaining = screen.getAllByRole('option')
    expect(remaining).toHaveLength(2)
    expect(document.activeElement).toBe(remaining[1])
  })

  it('respects preventBaseUIHandler() on keyDown', () => {
    render(() => (
      <ListboxPreview.Root>
        <ListboxPreview.List>
          <ListboxPreview.Item
            value="a"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventBaseUIHandler()
              }
            }}
          >
            Apple
          </ListboxPreview.Item>
          <ListboxPreview.Item value="b">Banana</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const options = screen.getAllByRole('option')
    options[0]!.focus()
    fireEvent.keyDown(options[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(options[0])
  })
})
