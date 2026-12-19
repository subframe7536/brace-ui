import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Portal } from '@solidjs/web'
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

  it('preserves focus, roving tabstop, and highlight index when the same mounted Item swaps DOM node via render', () => {
    const [useListItem, setUseListItem] = createSignal(false)
    const highlights: Array<{ value: unknown; index: number; reason: string }> = []

    render(() => (
      <div>
        <input data-testid="outside" />
        <ListboxPreview.Root
          defaultValue="a"
          onItemHighlighted={(value, details) => {
            highlights.push({ value, index: details.index, reason: details.reason })
          }}
        >
          <ListboxPreview.List>
            <ListboxPreview.Item
              value="a"
              render={
                useListItem()
                  ? (props) => <li {...props} data-swapped="true" />
                  : (props) => <div {...props} data-swapped="false" />
              }
            >
              Apple
            </ListboxPreview.Item>
            <ListboxPreview.Item value="b">Banana</ListboxPreview.Item>
          </ListboxPreview.List>
        </ListboxPreview.Root>
      </div>
    ))

    const initialOptions = screen.getAllByRole('option')
    initialOptions[0]!.focus()
    flush()
    expect(document.activeElement).toBe(initialOptions[0])
    expect(initialOptions[0]!.getAttribute('tabindex')).toBe('0')

    // Swap DOM node of the same mounted Item A (div -> li)
    setUseListItem(true)
    flush()

    const swappedOptions = screen.getAllByRole('option')
    expect(swappedOptions).toHaveLength(2)
    expect(swappedOptions[0]!.tagName).toBe('LI')
    expect(swappedOptions[0]!.getAttribute('tabindex')).toBe('0')
    expect(swappedOptions[1]!.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(swappedOptions[0])

    fireEvent.keyDown(swappedOptions[0]!, { key: 'ArrowDown' })
    flush()
    expect(document.activeElement).toBe(swappedOptions[1])
    expect(highlights.at(-1)).toEqual({ value: 'b', index: 1, reason: 'keyboard' })

    // When focus has genuinely left the list, swapping render must not steal focus
    const outside = screen.getByTestId('outside')
    outside.focus()
    fireEvent.blur(swappedOptions[1]!, { relatedTarget: outside })
    flush()
    setUseListItem(false)
    flush()
    expect(document.activeElement).toBe(outside)
  })

  it('cycles repeated typeahead letter even when another unrelated item starts with a doubled letter', () => {
    vi.useFakeTimers()

    render(() => (
      <ListboxPreview.Root>
        <ListboxPreview.List>
          <ListboxPreview.Item value="apple">Apple</ListboxPreview.Item>
          <ListboxPreview.Item value="apricot">Apricot</ListboxPreview.Item>
          <ListboxPreview.Item value="eel">Eel</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const options = screen.getAllByRole('option')
    options[0]!.focus()

    // Fast a, a should cycle Apple -> Apricot even though "Eel" has doubled "ee"
    fireEvent.keyDown(options[0]!, { key: 'a' })
    expect(document.activeElement).toBe(options[1])
    fireEvent.keyDown(options[1]!, { key: 'a' })
    expect(document.activeElement).toBe(options[0])

    vi.advanceTimersByTime(600)
    // Genuine doubled-letter prefix "ee" still matches "Eel"
    fireEvent.keyDown(options[0]!, { key: 'e' })
    fireEvent.keyDown(options[2]!, { key: 'e' })
    expect(document.activeElement).toBe(options[2])
  })

  it('supports slotted items inside a closed ShadowRoot and isolates portaled inputs and nested listboxes', () => {
    const host = document.createElement('div')
    document.body.append(host)
    const shadowRoot = host.attachShadow({ mode: 'closed' })
    const container = document.createElement('div')
    shadowRoot.append(container)
    const [names, setNames] = createSignal(['a', 'b', 'c', 'd'])

    try {
      render(
        () => (
          <ListboxPreview.Root>
            <ListboxPreview.List>
              <slot />
              <Portal mount={host}>
                <For each={names()}>
                  {(name) => <ListboxPreview.Item value={name}>{name}</ListboxPreview.Item>}
                </For>
              </Portal>
            </ListboxPreview.List>
          </ListboxPreview.Root>
        ),
        { container },
      )
      flush()

      const options = Array.from(host.querySelectorAll<HTMLElement>('[role="option"]'))
      expect(options).toHaveLength(4)
      options[1]!.focus()
      flush()
      expect(document.activeElement).toBe(options[1])
      expect(options[1]!.getAttribute('data-highlighted')).toBe('')

      setNames(['b', 'c', 'd'])
      flush()

      const remaining = Array.from(host.querySelectorAll<HTMLElement>('[role="option"]'))
      expect(document.activeElement).toBe(remaining[0])
      expect(remaining[0]!.getAttribute('tabindex')).toBe('0')

      fireEvent.keyDown(remaining[0]!, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(remaining[1])
    } finally {
      host.remove()
    }
  })

  it('supports ordinary items directly inside a closed ShadowRoot (control case)', () => {
    const host = document.createElement('div')
    document.body.append(host)
    const shadowRoot = host.attachShadow({ mode: 'closed' })
    const container = document.createElement('div')
    shadowRoot.append(container)

    try {
      render(
        () => (
          <ListboxPreview.Root>
            <ListboxPreview.List>
              <ListboxPreview.Item value="a">a</ListboxPreview.Item>
              <ListboxPreview.Item value="b">b</ListboxPreview.Item>
              <ListboxPreview.Item value="c">c</ListboxPreview.Item>
            </ListboxPreview.List>
          </ListboxPreview.Root>
        ),
        { container },
      )
      flush()

      const options = Array.from(shadowRoot.querySelectorAll<HTMLElement>('[role="option"]'))
      expect(options).toHaveLength(3)
      options[0]!.focus()
      flush()
      expect(shadowRoot.activeElement).toBe(options[0])

      fireEvent.keyDown(options[0]!, { key: 'ArrowDown' })
      flush()
      expect(shadowRoot.activeElement).toBe(options[1])
    } finally {
      host.remove()
    }
  })

  it('isolates portaled inputs outside the list and nested Listbox instances', () => {
    const portalHost = document.createElement('div')
    document.body.append(portalHost)
    try {
      render(() => (
        <ListboxPreview.Root>
          <ListboxPreview.List data-testid="outer-list">
            <ListboxPreview.Item value="outer-a">Outer A</ListboxPreview.Item>
            <ListboxPreview.Item value="outer-b">Outer B</ListboxPreview.Item>
            <Portal mount={portalHost}>
              <input data-testid="portaled-input" />
            </Portal>
            <ListboxPreview.Root>
              <ListboxPreview.List data-testid="inner-list">
                <ListboxPreview.Item value="inner-a">Inner A</ListboxPreview.Item>
                <ListboxPreview.Item value="inner-b">Inner B</ListboxPreview.Item>
              </ListboxPreview.List>
            </ListboxPreview.Root>
          </ListboxPreview.List>
        </ListboxPreview.Root>
      ))
      flush()

      const innerOptions = Array.from(
        screen.getByTestId('inner-list').querySelectorAll<HTMLElement>('[role="option"]'),
      )
      innerOptions[0]!.focus()
      fireEvent.keyDown(innerOptions[0]!, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(innerOptions[1])

      const portaledInput = screen.getByTestId('portaled-input')
      portaledInput.focus()
      fireEvent.keyDown(portaledInput, { key: 'o' })
      flush()
      expect(document.activeElement).toBe(portaledInput)
    } finally {
      portalHost.remove()
    }
  })
})
