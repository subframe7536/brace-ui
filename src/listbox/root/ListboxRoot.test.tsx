import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Portal } from '@solidjs/web'
import { For, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Listbox } from '../index'
import type { ListboxRootChangeEventDetails, ListboxRootHighlightEventDetails } from '../index'

describe('<Listbox.Root />', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('supports single selection with focus and selection separated by default', () => {
    const onValueChange = vi.fn<(value: unknown, eventDetails: { reason: string }) => void>()

    render(() => (
      <Listbox.Root defaultValue="b" onValueChange={onValueChange}>
        <Listbox.Label>Fruit</Listbox.Label>
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
          <Listbox.Item value="c">Cherry</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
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
      <Listbox.Root defaultValue="a" activateOnFocus onValueChange={onValueChange}>
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b" disabled>
            Banana
          </Listbox.Item>
          <Listbox.Item value="c">Cherry</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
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
      <Listbox.Root
        defaultValue="a"
        onValueChange={(_value, details: ListboxRootChangeEventDetails) => {
          details.cancel()
        }}
      >
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    const options = screen.getAllByRole('option')
    fireEvent.click(options[1]!)
    expect(options[0]!.getAttribute('aria-selected')).toBe('true')
    expect(options[1]!.getAttribute('aria-selected')).toBe('false')
  })

  it('supports controlled value updates', () => {
    const [val, setVal] = createSignal<string | null>('a')

    render(() => (
      <Listbox.Root value={val()} onValueChange={(next) => setVal(next)}>
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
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
      <Listbox.Root multiple defaultValue={['b']} onValueChange={onValueChange}>
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b" disabled>
            Banana
          </Listbox.Item>
          <Listbox.Item value="c">Cherry</Listbox.Item>
          <Listbox.Item value="d" disabled>
            Date
          </Listbox.Item>
          <Listbox.Item value="e">Elderberry</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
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
      <Listbox.Root multiple="opt-in" defaultValue={['a']}>
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
          <Listbox.Item value="c">Cherry</Listbox.Item>
          <Listbox.Item value="d">Date</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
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
      <Listbox.Root
        onItemHighlighted={(value, details: ListboxRootHighlightEventDetails) => {
          events.push({ value, reason: details.reason, index: details.index })
        }}
      >
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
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
      <Listbox.Root>
        <Listbox.List>
          <Listbox.Item value="ny">
            <Listbox.ItemIndicator>★</Listbox.ItemIndicator>
            New York
          </Listbox.Item>
          <Listbox.Item value="nj">New Jersey</Listbox.Item>
          <Listbox.Item value="ca">California</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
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
        <Listbox.Root orientation="horizontal">
          <Listbox.List>
            <Listbox.Item value="a">First</Listbox.Item>
            <Listbox.Item value="b">Second</Listbox.Item>
          </Listbox.List>
        </Listbox.Root>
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
      <Listbox.Root>
        <Listbox.List>
          <For each={items()}>{(item) => <Listbox.Item value={item}>{item}</Listbox.Item>}</For>
        </Listbox.List>
      </Listbox.Root>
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
      <Listbox.Root>
        <Listbox.List>
          <Listbox.Item
            value="a"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventBaseUIHandler()
              }
            }}
          >
            Apple
          </Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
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
        <Listbox.Root
          defaultValue="a"
          onItemHighlighted={(value, details) => {
            highlights.push({ value, index: details.index, reason: details.reason })
          }}
        >
          <Listbox.List>
            <Listbox.Item
              value="a"
              render={
                useListItem()
                  ? (props) => <li {...props} data-swapped="true" />
                  : (props) => <div {...props} data-swapped="false" />
              }
            >
              Apple
            </Listbox.Item>
            <Listbox.Item value="b">Banana</Listbox.Item>
          </Listbox.List>
        </Listbox.Root>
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
      <Listbox.Root>
        <Listbox.List>
          <Listbox.Item value="apple">Apple</Listbox.Item>
          <Listbox.Item value="apricot">Apricot</Listbox.Item>
          <Listbox.Item value="eel">Eel</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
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
          <Listbox.Root>
            <Listbox.List>
              <slot />
              <Portal mount={host}>
                <For each={names()}>
                  {(name) => <Listbox.Item value={name}>{name}</Listbox.Item>}
                </For>
              </Portal>
            </Listbox.List>
          </Listbox.Root>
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
          <Listbox.Root>
            <Listbox.List>
              <Listbox.Item value="a">a</Listbox.Item>
              <Listbox.Item value="b">b</Listbox.Item>
              <Listbox.Item value="c">c</Listbox.Item>
            </Listbox.List>
          </Listbox.Root>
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
        <Listbox.Root>
          <Listbox.List data-testid="outer-list">
            <Listbox.Item value="outer-a">Outer A</Listbox.Item>
            <Listbox.Item value="outer-b">Outer B</Listbox.Item>
            <Portal mount={portalHost}>
              <input data-testid="portaled-input" />
            </Portal>
            <Listbox.Root>
              <Listbox.List data-testid="inner-list">
                <Listbox.Item value="inner-a">Inner A</Listbox.Item>
                <Listbox.Item value="inner-b">Inner B</Listbox.Item>
              </Listbox.List>
            </Listbox.Root>
          </Listbox.List>
        </Listbox.Root>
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

describe('listbox interactions', () => {
  afterEach(() => {
    vi.useRealTimers()
  })
  function setup(
    options: {
      multiple?: boolean | 'opt-in'
      defaultValue?: string | Array<string>
      value?: string | Array<string> | null
      disabled?: boolean
      inactive?: Array<string>
      activateOnFocus?: boolean
      horizontal?: boolean
      rtl?: boolean
      items?: Array<string>
      cancel?: boolean
    } = {},
  ) {
    const [items, setItems] = createSignal(
      options.items ?? ['Apple', 'Apricot', 'Berry', 'Cherry', 'Date'],
    )
    const [inactive, setInactive] = createSignal(options.inactive ?? [])
    const [multiple, setMultiple] = createSignal(options.multiple ?? false)
    const [value, setValue] = createSignal(options.value)
    const [disabled, setDisabled] = createSignal(options.disabled ?? false)
    const [activate, setActivate] = createSignal(options.activateOnFocus ?? false)
    const change = vi.fn<(value: unknown, details: ListboxRootChangeEventDetails) => void>(
      (_, details) => {
        if (options.cancel) {
          details.cancel()
        }
      },
    )
    const highlight = vi.fn<(_: unknown, details: ListboxRootHighlightEventDetails) => void>()
    const outsideKey = vi.fn<() => void>()
    render(() => (
      <DirectionProvider direction={options.rtl ? 'rtl' : 'ltr'}>
        <div onKeyDown={outsideKey}>
          <Listbox.Root<string, boolean | 'opt-in'>
            multiple={multiple()}
            disabled={disabled()}
            activateOnFocus={activate()}
            defaultValue={options.defaultValue}
            value={value()}
            orientation={options.horizontal ? 'horizontal' : 'vertical'}
            onValueChange={change}
            onItemHighlighted={highlight}
          >
            <Listbox.List>
              <For each={items()}>
                {(item) => (
                  <Listbox.Item value={item} disabled={inactive().includes(item)}>
                    {item}
                  </Listbox.Item>
                )}
              </For>
            </Listbox.List>
          </Listbox.Root>
          <button>Outside</button>
        </div>
      </DirectionProvider>
    ))
    function replace(next: Array<string>) {
      setItems(next)
      flush()
    }
    return {
      change,
      highlight,
      outsideKey,
      replace,
      setInactive,
      setMultiple,
      setValue,
      setDisabled,
      setActivate,
    }
  }
  function option(name: string) {
    return screen.getByText(name)
  }
  function focus(name: string) {
    option(name).focus()
    flush()
  }
  function click(name: string, mods: MouseEventInit = {}) {
    fireEvent.click(option(name), { detail: 1, ...mods })
  }
  function press(key: string, mods: KeyboardEventInit = {}) {
    const target = document.activeElement!
    const allowed = fireEvent.keyDown(target, { key, ...mods })
    fireEvent.keyUp(target, { key, ...mods })
    return allowed
  }
  function selectedNames() {
    return screen.queryAllByRole('option', { selected: true }).map((el) => el.textContent)
  }
  function tabStops() {
    return screen.getAllByRole('option').filter((el) => el.tabIndex === 0)
  }
  const shift = { shiftKey: true }
  const ctrl = { ctrlKey: true }
  const extend = { ...ctrl, ...shift }

  describe('prop: defaultValue', () => {
    it('starts with no selection when omitted', () => {
      setup()
      expect(selectedNames()).toEqual([])
    })
    it('renders the selected item without notifying a change', () => {
      const { change } = setup({ defaultValue: 'Berry' })
      expect(selectedNames()).toEqual(['Berry'])
      expect(change).not.toHaveBeenCalled()
    })
    it('initializes several nonadjacent items', () => {
      setup({ multiple: true, defaultValue: ['Apple', 'Date'] })
      expect(selectedNames()).toEqual(['Apple', 'Date'])
    })
    it('waits for an initially missing option to render', () => {
      const { replace } = setup({ defaultValue: 'Pear' })
      expect(selectedNames()).toEqual([])
      replace(['Apple', 'Pear'])
      expect(selectedNames()).toEqual(['Pear'])
      expect(tabStops()).toEqual([option('Pear')])
    })
    it('does not reapply the initial value when items remount', () => {
      const { replace } = setup({ defaultValue: 'Apple' })
      click('Date')
      replace([])
      replace(['Apple', 'Date'])
      expect(selectedNames()).toEqual(['Date'])
    })
  })
  describe('prop: value', () => {
    it('takes precedence over the default', () => {
      setup({ defaultValue: 'Apple', value: 'Berry' })
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('reports a request but waits for the owner to accept it', () => {
      const { change, setValue } = setup({ value: 'Apple' })
      click('Berry')
      expect(selectedNames()).toEqual(['Apple'])
      expect(change.mock.calls[0]?.[0]).toBe('Berry')
      setValue('Berry')
      flush()
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('accepts an external reset to null', () => {
      const { setValue } = setup({ value: 'Apple' })
      setValue(null)
      flush()
      expect(selectedNames()).toEqual([])
    })
    it('does not notify on external changes', () => {
      const { change, setValue } = setup({ value: 'Apple' })
      setValue('Apricot')
      flush()
      expect(change).not.toHaveBeenCalled()
      expect(tabStops()).toEqual([option('Apricot')])
    })
    it('keeps keyboard focus when the owner changes selection', () => {
      const { setValue } = setup({ value: 'Apple' })
      focus('Berry')
      setValue('Date')
      flush()
      expect(document.activeElement).toBe(option('Berry'))
      expect(selectedNames()).toEqual(['Date'])
    })
    it('tracks external additions and removals in multiple mode', () => {
      const { setValue } = setup({ multiple: true, value: ['Date', 'Berry'] })
      setValue(['Berry', 'Cherry'])
      flush()
      expect(selectedNames()).toEqual(['Berry', 'Cherry'])
    })
    it('uses the controlled selection for each independent toggle', () => {
      const { change } = setup({ multiple: true, value: ['Apple'] })
      click('Berry')
      click('Date')
      expect(change.mock.calls.map(([v]) => v)).toEqual([
        ['Apple', 'Berry'],
        ['Apple', 'Date'],
      ])
      expect(selectedNames()).toEqual(['Apple'])
    })
    it('keeps a controlled selection when the option is filtered out and restored', () => {
      const { replace } = setup({ value: 'Date' })
      replace(['Apple'])
      expect(selectedNames()).toEqual([])
      replace(['Date', 'Apple'])
      expect(selectedNames()).toEqual(['Date'])
    })
  })
  describe('prop: multiple', () => {
    it('wraps a single selection when enabled', () => {
      const { setMultiple } = setup({ defaultValue: 'Berry' })
      setMultiple(true)
      flush()
      click('Date')
      expect(selectedNames()).toEqual(['Berry', 'Date'])
    })
    it('starts empty on switching from empty single mode', () => {
      const { setMultiple } = setup()
      setMultiple(true)
      flush()
      expect(selectedNames()).toEqual([])
      click('Date')
      expect(selectedNames()).toEqual(['Date'])
    })
    it('retains the first selected value when switching to single mode', () => {
      const { setMultiple } = setup({ multiple: true, defaultValue: ['Date', 'Apple'] })
      setMultiple(false)
      flush()
      expect(selectedNames()).toEqual(['Date'])
    })
    it('converts an empty array to an empty single selection', () => {
      const { setMultiple } = setup({ multiple: true })
      setMultiple(false)
      flush()
      expect(selectedNames()).toEqual([])
      click('Apple')
      expect(selectedNames()).toEqual(['Apple'])
    })
    it('changes the plain press policy without discarding existing values', () => {
      const { setMultiple } = setup({ multiple: true, defaultValue: ['Apple', 'Berry'] })
      setMultiple('opt-in')
      flush()
      expect(selectedNames()).toEqual(['Apple', 'Berry'])
      click('Date')
      expect(selectedNames()).toEqual(['Date'])
    })
    it('removes only the pressed option on a second click', () => {
      setup({ multiple: true })
      click('Apple')
      click('Berry')
      click('Apple')
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('toggles the focused item on consecutive Space presses', () => {
      setup({ multiple: true })
      focus('Apricot')
      press(' ')
      expect(selectedNames()).toEqual(['Apricot'])
      press(' ')
      expect(selectedNames()).toEqual([])
    })
    it('toggles with Enter without moving focus', () => {
      setup({ multiple: true, defaultValue: ['Apple'] })
      focus('Date')
      press('Enter')
      expect(selectedNames()).toEqual(['Apple', 'Date'])
      expect(document.activeElement).toBe(option('Date'))
    })
    it('replaces on a plain opt-in press', () => {
      setup({ multiple: 'opt-in', defaultValue: ['Apple', 'Date'] })
      click('Berry')
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('adds on Ctrl+click in opt-in mode', () => {
      setup({ multiple: 'opt-in', defaultValue: ['Apple'] })
      click('Berry', ctrl)
      expect(selectedNames()).toEqual(['Apple', 'Berry'])
    })
    it('removes on Cmd+click in opt-in mode', () => {
      setup({ multiple: 'opt-in', defaultValue: ['Apple', 'Berry'] })
      click('Apple', { metaKey: true })
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('keeps a disabled selected value when replacing other values', () => {
      setup({ multiple: 'opt-in', inactive: ['Apple'], defaultValue: ['Apple', 'Berry'] })
      click('Date')
      expect(selectedNames()).toEqual(['Apple', 'Date'])
    })
  })
  describe('prop: onValueChange', () => {
    it('identifies a pointer selection and provides the click event', () => {
      const { change } = setup()
      click('Apple')
      expect(change).toHaveBeenCalledWith(
        'Apple',
        expect.objectContaining({
          reason: 'item-press',
          event: expect.objectContaining({ type: 'click' }),
        }),
      )
    })
    it('does not emit when pressing the selected single item', () => {
      const { change } = setup({ defaultValue: 'Apple' })
      click('Apple')
      expect(change).not.toHaveBeenCalled()
    })
    it('reports typeahead activation as list navigation', () => {
      const { change } = setup({ activateOnFocus: true })
      focus('Apple')
      press('c')
      expect(change).toHaveBeenCalledWith(
        'Cherry',
        expect.objectContaining({ reason: 'list-navigation' }),
      )
    })
    it('reports a keyboard range as navigation', () => {
      const { change } = setup({ multiple: true })
      focus('Berry')
      press('ArrowDown', shift)
      expect(change).toHaveBeenCalledWith(
        ['Berry', 'Cherry'],
        expect.objectContaining({ reason: 'list-navigation' }),
      )
    })
    it('reports a pointer range as an item press', () => {
      const { change } = setup({ multiple: true })
      click('Apple')
      click('Berry', shift)
      expect(change.mock.calls.at(-1)?.[1].reason).toBe('item-press')
    })
    it('allows canceling an Enter press', () => {
      const { change } = setup({ cancel: true })
      focus('Apple')
      press('Enter')
      expect(change).toHaveBeenCalledOnce()
      expect(selectedNames()).toEqual([])
    })
    it('allows canceling select all', () => {
      const { change } = setup({ multiple: true, cancel: true, defaultValue: ['Berry'] })
      focus('Berry')
      press('a', ctrl)
      expect(change).toHaveBeenCalledOnce()
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('moves focus even if the navigation value is rejected', () => {
      setup({ cancel: true, activateOnFocus: true, defaultValue: 'Berry' })
      focus('Berry')
      press('ArrowDown')
      expect(document.activeElement).toBe(option('Cherry'))
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('does not move a range anchor after a canceled press', () => {
      const { change } = setup({ multiple: true })
      click('Apple')
      change.mockImplementationOnce((_, details) => details.cancel())
      click('Date')
      click('Berry', shift)
      expect(selectedNames()).toEqual(['Apple', 'Apricot', 'Berry'])
    })
    it('does not emit on a second select all', () => {
      const { change } = setup({ multiple: true })
      focus('Apple')
      press('a', ctrl)
      press('a', ctrl)
      expect(change).toHaveBeenCalledOnce()
    })
  })
  describe('prop: onItemHighlighted', () => {
    it('does not report selection as focus on mount', () => {
      const { highlight } = setup({ defaultValue: 'Date' })
      expect(highlight).not.toHaveBeenCalled()
    })
    it('reports programmatic focus with the rendered index', () => {
      const { highlight } = setup()
      focus('Cherry')
      expect(highlight).toHaveBeenCalledWith(
        'Cherry',
        expect.objectContaining({ reason: 'none', index: 3 }),
      )
    })
    it('reports a keyboard move without an intermediate blur', () => {
      const { highlight } = setup()
      focus('Apple')
      highlight.mockClear()
      press('End')
      expect(highlight).toHaveBeenCalledExactlyOnceWith(
        'Date',
        expect.objectContaining({ reason: 'keyboard', index: 4 }),
      )
    })
    it('reports a typeahead match as keyboard focus', () => {
      const { highlight } = setup()
      focus('Apple')
      press('b')
      expect(highlight).toHaveBeenLastCalledWith(
        'Berry',
        expect.objectContaining({ reason: 'keyboard', index: 2 }),
      )
    })
    it('reports leaving the list at index minus one', () => {
      const { highlight } = setup()
      focus('Apple')
      focus('Outside')
      expect(highlight).toHaveBeenLastCalledWith(
        undefined,
        expect.objectContaining({ reason: 'none', index: -1 }),
      )
    })
    it('does not repeat a highlight on boundary navigation', () => {
      const { highlight } = setup()
      focus('Apple')
      press('ArrowUp')
      expect(highlight).toHaveBeenCalledOnce()
    })
    it('reports disabled options reached by keyboard', () => {
      const { highlight } = setup({ inactive: ['Apricot'] })
      focus('Apple')
      press('ArrowDown')
      expect(highlight.mock.calls.at(-1)?.[0]).toBe('Apricot')
    })
    it('does not report hover while outside the list', () => {
      const { highlight } = setup()
      focus('Outside')
      fireEvent.pointerMove(option('Berry'), { pointerType: 'mouse' })
      expect(highlight).not.toHaveBeenCalled()
    })
    it('reports the replacement at the same position after removal', () => {
      const { highlight, replace } = setup()
      focus('Berry')
      replace(['Apple', 'Apricot', 'Cherry'])
      expect(highlight).toHaveBeenLastCalledWith('Cherry', expect.objectContaining({ index: 2 }))
    })
  })
  describe('prop: disabled', () => {
    it('blocks pointer selection', () => {
      const { change } = setup({ disabled: true })
      click('Berry')
      expect(change).not.toHaveBeenCalled()
      expect(selectedNames()).toEqual([])
    })
    it('removes all options from the tab order', () => {
      setup({ disabled: true })
      expect(screen.getAllByRole('option').every((el) => el.tabIndex === -1)).toBe(true)
    })
    it('marks every option unavailable', () => {
      setup({ disabled: true })
      expect(
        screen.getAllByRole('option').every((el) => el.getAttribute('aria-disabled') === 'true'),
      ).toBe(true)
    })
    it('keeps focus on the list when focused by script', () => {
      setup({ disabled: true })
      const list = screen.getByRole('listbox')
      list.focus()
      expect(document.activeElement).toBe(list)
    })
    it('ignores select all', () => {
      setup({ disabled: true, multiple: true })
      focus('Berry')
      press('a', ctrl)
      expect(selectedNames()).toEqual([])
    })
    it('does not type ahead', () => {
      setup({ disabled: true })
      focus('Apple')
      press('b')
      expect(document.activeElement).toBe(option('Apple'))
    })
    it('restores the selected tab stop when enabled', () => {
      const { setDisabled } = setup({ disabled: true, defaultValue: 'Berry' })
      setDisabled(false)
      flush()
      expect(tabStops()).toEqual([option('Berry')])
    })
    it('keeps selection when disabling a list', () => {
      const { setDisabled } = setup({ defaultValue: 'Date' })
      setDisabled(true)
      flush()
      expect(selectedNames()).toEqual(['Date'])
    })
  })
  describe('prop: activateOnFocus', () => {
    it('does not activate programmatic focus', () => {
      setup({ activateOnFocus: true })
      focus('Berry')
      expect(selectedNames()).toEqual([])
    })
    it('activates the first item on Home', () => {
      setup({ activateOnFocus: true })
      focus('Berry')
      press('Home')
      expect(selectedNames()).toEqual(['Apple'])
    })
    it('replaces enabled selections on End', () => {
      setup({ multiple: true, activateOnFocus: true, defaultValue: ['Berry', 'Cherry'] })
      focus('Apple')
      press('End')
      expect(selectedNames()).toEqual(['Date'])
    })
    it('preserves disabled selections on navigation to an enabled option', () => {
      setup({
        multiple: 'opt-in',
        activateOnFocus: true,
        inactive: ['Apple'],
        defaultValue: ['Apple', 'Date'],
      })
      focus('Cherry')
      press('ArrowUp')
      expect(selectedNames()).toEqual(['Apple', 'Berry'])
    })
    it('clears multiple selection at a disabled destination', () => {
      setup({
        multiple: true,
        activateOnFocus: true,
        inactive: ['Cherry'],
        defaultValue: ['Berry', 'Date'],
      })
      focus('Berry')
      press('ArrowDown')
      expect(document.activeElement).toBe(option('Cherry'))
      expect(selectedNames()).toEqual([])
    })
    it('moves without selecting on Ctrl+Arrow', () => {
      setup({ multiple: true, activateOnFocus: true, defaultValue: ['Berry'] })
      focus('Berry')
      press('ArrowUp', ctrl)
      expect(document.activeElement).toBe(option('Apricot'))
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('activates a match when typing', () => {
      setup({ activateOnFocus: true })
      focus('Apple')
      press('d')
      expect(selectedNames()).toEqual(['Date'])
    })
    it('can be enabled while focused without resetting the selection', () => {
      const { setActivate } = setup({ defaultValue: 'Apple' })
      focus('Berry')
      setActivate(true)
      flush()
      expect(selectedNames()).toEqual(['Apple'])
      press('ArrowDown')
      expect(selectedNames()).toEqual(['Cherry'])
    })
    it('can be disabled without resetting the last activated item', () => {
      const { setActivate } = setup({ activateOnFocus: true })
      focus('Berry')
      press('ArrowDown')
      setActivate(false)
      flush()
      press('End')
      expect(document.activeElement).toBe(option('Date'))
      expect(selectedNames()).toEqual(['Cherry'])
    })
    it('anchors the next Shift+press at the activated item', () => {
      setup({ multiple: 'opt-in', activateOnFocus: true })
      focus('Apple')
      press('ArrowDown')
      click('Cherry', shift)
      expect(selectedNames()).toEqual(['Apricot', 'Berry', 'Cherry'])
    })
  })
  describe('keyboard navigation', () => {
    it('does not wrap Down at the last item', () => {
      setup()
      focus('Date')
      expect(press('ArrowDown')).toBe(false)
      expect(document.activeElement).toBe(option('Date'))
    })
    it('keeps the first item on Up', () => {
      setup()
      focus('Apple')
      expect(press('ArrowUp')).toBe(false)
      expect(document.activeElement).toBe(option('Apple'))
    })
    it('prevents Shift+Arrow from scrolling in single mode', () => {
      setup()
      focus('Berry')
      expect(press('ArrowDown', shift)).toBe(false)
      expect(document.activeElement).toBe(option('Berry'))
      expect(selectedNames()).toEqual([])
    })
    it('leaves horizontal keys alone in a vertical list', () => {
      setup()
      focus('Berry')
      expect(press('ArrowRight')).toBe(true)
      expect(document.activeElement).toBe(option('Berry'))
    })
    it('leaves vertical keys alone in a horizontal list', () => {
      setup({ horizontal: true })
      focus('Berry')
      expect(press('ArrowUp')).toBe(true)
      expect(document.activeElement).toBe(option('Berry'))
    })
    it('moves forward on Right in horizontal LTR', () => {
      setup({ horizontal: true })
      focus('Berry')
      press('ArrowRight')
      expect(document.activeElement).toBe(option('Cherry'))
    })
    it('moves backward on Left in horizontal LTR', () => {
      setup({ horizontal: true })
      focus('Berry')
      press('ArrowLeft')
      expect(document.activeElement).toBe(option('Apricot'))
    })
    it('uses DOM order for Home even in horizontal RTL', () => {
      setup({ horizontal: true, rtl: true })
      focus('Berry')
      press('Home')
      expect(document.activeElement).toBe(option('Apple'))
    })
    it('uses DOM order for End even in horizontal RTL', () => {
      setup({ horizontal: true, rtl: true })
      focus('Berry')
      press('End')
      expect(document.activeElement).toBe(option('Date'))
    })
    it('moves to disabled options without selecting them', () => {
      setup({ inactive: ['Berry'], defaultValue: 'Apricot' })
      focus('Apricot')
      press('ArrowDown')
      expect(document.activeElement).toBe(option('Berry'))
      expect(selectedNames()).toEqual(['Apricot'])
    })
    it('keeps a multi-selection on plain navigation by default', () => {
      setup({ multiple: true, defaultValue: ['Apple', 'Date'] })
      focus('Apple')
      press('ArrowDown')
      expect(selectedNames()).toEqual(['Apple', 'Date'])
      expect(document.activeElement).toBe(option('Apricot'))
    })
    it('moves the roving tab stop along with keyboard focus', () => {
      setup()
      focus('Apple')
      press('End')
      expect(tabStops()).toEqual([option('Date')])
    })
  })
  describe('range selection', () => {
    it('uses the first selected item before any press', () => {
      setup({ multiple: true, defaultValue: ['Berry', 'Date'] })
      click('Apple', shift)
      expect(selectedNames()).toEqual(['Apple', 'Apricot', 'Berry', 'Date'])
    })
    it('starts at the first enabled option without a selection', () => {
      setup({ multiple: true, inactive: ['Apple'] })
      click('Cherry', shift)
      expect(selectedNames()).toEqual(['Apricot', 'Berry', 'Cherry'])
    })
    it('extends a range backwards', () => {
      setup({ multiple: true })
      click('Cherry')
      click('Apricot', shift)
      expect(selectedNames()).toEqual(['Apricot', 'Berry', 'Cherry'])
    })
    it('shrinks an existing range on Shift+click', () => {
      setup({ multiple: true })
      click('Apple')
      click('Date', shift)
      click('Berry', shift)
      expect(selectedNames()).toEqual(['Apple', 'Apricot', 'Berry'])
    })
    it('reverses a range without losing independent selections', () => {
      setup({ multiple: true, defaultValue: ['Date'] })
      click('Berry')
      click('Apple', shift)
      click('Cherry', shift)
      expect(selectedNames()).toEqual(['Berry', 'Cherry', 'Date'])
    })
    it('only adds on Ctrl+Shift+click inside a fully selected range', () => {
      setup({ multiple: true })
      click('Apple')
      click('Date', shift)
      click('Berry', extend)
      expect(selectedNames()).toEqual(['Apple', 'Apricot', 'Berry', 'Cherry', 'Date'])
    })
    it('retains the original anchor on Ctrl+Shift+click', () => {
      setup({ multiple: 'opt-in' })
      click('Berry')
      click('Date', extend)
      click('Apple', extend)
      expect(selectedNames()).toEqual(['Apple', 'Apricot', 'Berry', 'Cherry', 'Date'])
    })
    it('does not anchor a range on a disabled press', () => {
      setup({ multiple: true, inactive: ['Cherry'] })
      click('Apple')
      click('Cherry')
      click('Date', shift)
      expect(selectedNames()).toEqual(['Apple', 'Apricot', 'Berry', 'Date'])
    })
    it('skips disabled options in a pointer range', () => {
      setup({ multiple: true, inactive: ['Berry'] })
      click('Apricot')
      click('Cherry', shift)
      expect(selectedNames()).toEqual(['Apricot', 'Cherry'])
    })
    it('continues a pointer range with Shift+Arrow', () => {
      setup({ multiple: true })
      click('Apricot')
      click('Berry', shift)
      focus('Berry')
      press('ArrowDown', shift)
      expect(selectedNames()).toEqual(['Apricot', 'Berry', 'Cherry'])
    })
    it('extends a keyboard range with Shift+click', () => {
      setup({ multiple: true })
      focus('Apricot')
      press('ArrowDown', shift)
      click('Date', shift)
      expect(selectedNames()).toEqual(['Apricot', 'Berry', 'Cherry', 'Date'])
    })
    it('shrinks on returning toward the keyboard anchor', () => {
      setup({ multiple: true })
      focus('Berry')
      press('ArrowDown', shift)
      press('ArrowUp', shift)
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('extends to the previous option with Shift+Left in LTR', () => {
      setup({ multiple: true, horizontal: true })
      focus('Berry')
      press('ArrowLeft', shift)
      expect(selectedNames()).toEqual(['Apricot', 'Berry'])
    })
    it('extends to the next option with Shift+Left in RTL', () => {
      setup({ multiple: true, horizontal: true, rtl: true })
      focus('Berry')
      press('ArrowLeft', shift)
      expect(selectedNames()).toEqual(['Berry', 'Cherry'])
    })
    it('focuses a disabled range endpoint without selecting it', () => {
      setup({ multiple: true, inactive: ['Cherry'] })
      focus('Berry')
      press('ArrowDown', shift)
      expect(document.activeElement).toBe(option('Cherry'))
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('preserves selection across a range of only disabled options', () => {
      setup({ multiple: true, inactive: ['Berry', 'Cherry'], defaultValue: ['Date'] })
      focus('Berry')
      press('ArrowDown', shift)
      expect(selectedNames()).toEqual(['Date'])
    })
    it('adds through the first item with Ctrl+Shift+Home', () => {
      setup({ multiple: true, inactive: ['Apricot'], defaultValue: ['Date'] })
      focus('Berry')
      press('Home', extend)
      expect(document.activeElement).toBe(option('Apple'))
      expect(selectedNames()).toEqual(['Apple', 'Berry', 'Date'])
    })
    it('adds through the last item with Ctrl+Shift+End', () => {
      setup({ multiple: true, defaultValue: ['Apple'] })
      focus('Berry')
      press('End', extend)
      expect(document.activeElement).toBe(option('Date'))
      expect(selectedNames()).toEqual(['Apple', 'Berry', 'Cherry', 'Date'])
    })
    it('starts a new range at a typeahead match', () => {
      setup({ multiple: true })
      click('Apple')
      focus('Apple')
      press('c')
      press('ArrowDown', shift)
      expect(selectedNames()).toEqual(['Apple', 'Cherry', 'Date'])
    })
    it('preserves a range member disabled before shrinking', () => {
      const { setInactive } = setup({ multiple: true })
      click('Apple')
      click('Date', shift)
      setInactive(['Cherry'])
      flush()
      click('Apricot', shift)
      expect(selectedNames()).toEqual(['Apple', 'Apricot', 'Cherry'])
    })
    it('retains filtered-out values when shrinking', () => {
      const { replace } = setup({ multiple: true })
      click('Apple')
      click('Date', shift)
      replace(['Apple', 'Berry', 'Date'])
      click('Berry', shift)
      replace(['Apple', 'Apricot', 'Berry', 'Cherry', 'Date'])
      expect(selectedNames()).toEqual(['Apple', 'Apricot', 'Berry', 'Cherry'])
    })
    it('discards absent values on select all', () => {
      const { change } = setup({ multiple: true, defaultValue: ['Pear'] })
      focus('Apple')
      press('a', ctrl)
      expect(change.mock.calls[0]?.[0]).toEqual(['Apple', 'Apricot', 'Berry', 'Cherry', 'Date'])
    })
    it('preserves absent values when adding to the end', () => {
      const { change } = setup({ multiple: true, defaultValue: ['Pear'] })
      focus('Cherry')
      press('End', extend)
      expect(change.mock.calls[0]?.[0]).toEqual(['Pear', 'Cherry', 'Date'])
    })
    it('selects enabled options with Cmd+A', () => {
      setup({ multiple: 'opt-in', inactive: ['Berry'] })
      focus('Cherry')
      press('a', { metaKey: true })
      expect(selectedNames()).toEqual(['Apple', 'Apricot', 'Cherry', 'Date'])
    })
  })
  describe('typeahead sessions', () => {
    it('narrows the search as letters arrive', () => {
      setup()
      focus('Date')
      press('a')
      press('p')
      press('r')
      expect(document.activeElement).toBe(option('Apricot'))
    })
    it('retains the current match while the prefix still matches', () => {
      setup()
      focus('Date')
      press('a')
      press('p')
      expect(document.activeElement).toBe(option('Apple'))
    })
    it('cycles through repeated initials', () => {
      setup()
      focus('Date')
      press('a')
      press('a')
      expect(document.activeElement).toBe(option('Apricot'))
      press('a')
      expect(document.activeElement).toBe(option('Apple'))
    })
    it('starts a new prefix after a pause', () => {
      vi.useFakeTimers()
      setup()
      focus('Apple')
      press('b')
      vi.advanceTimersByTime(600)
      press('c')
      expect(document.activeElement).toBe(option('Cherry'))
    })
    it('lets Space activate after the search timeout', () => {
      vi.useFakeTimers()
      setup()
      focus('Apple')
      press('b')
      vi.advanceTimersByTime(600)
      press(' ')
      expect(selectedNames()).toEqual(['Berry'])
    })
    it('does not activate when Space continues a multiword search', () => {
      setup({ items: ['Red', 'Red Apple', 'Blue'] })
      focus('Blue')
      press('r')
      press('e')
      press('d')
      press(' ')
      expect(document.activeElement).toBe(option('Red Apple'))
      expect(selectedNames()).toEqual([])
    })
    it('ends the search on Enter', () => {
      setup()
      focus('Apple')
      press('b')
      press('Enter')
      press('d')
      expect(selectedNames()).toEqual(['Berry'])
      expect(document.activeElement).toBe(option('Date'))
    })
    it('preserves the search across Shift', () => {
      setup()
      focus('Date')
      press('a')
      press('Shift', shift)
      press('P', shift)
      press('r')
      expect(document.activeElement).toBe(option('Apricot'))
    })
    it('starts over after an arrow moves focus', () => {
      setup()
      focus('Apple')
      press('b')
      press('ArrowDown')
      press('d')
      expect(document.activeElement).toBe(option('Date'))
    })
    it('starts over after leaving the list', () => {
      setup()
      focus('Apple')
      press('b')
      focus('Outside')
      focus('Berry')
      press('c')
      expect(document.activeElement).toBe(option('Cherry'))
    })
    it('stops matching keys before outer key handlers', () => {
      const { outsideKey } = setup()
      focus('Apple')
      press('c')
      expect(outsideKey).not.toHaveBeenCalled()
    })
    it('allows unmatched keys to bubble', () => {
      const { outsideKey } = setup()
      focus('Apple')
      press('z')
      expect(outsideKey).toHaveBeenCalledOnce()
      expect(document.activeElement).toBe(option('Apple'))
    })
    it('ignores Alt shortcuts', () => {
      setup()
      focus('Apple')
      press('d', { altKey: true })
      expect(document.activeElement).toBe(option('Apple'))
    })
    it('matches newly rendered text', () => {
      const { replace } = setup()
      focus('Apple')
      replace(['Apple', 'Pear'])
      press('p')
      expect(document.activeElement).toBe(option('Pear'))
    })
  })
  describe('Tab stop and changing collections', () => {
    it('defaults to the first enabled item', () => {
      setup({ inactive: ['Apple', 'Apricot'] })
      expect(tabStops()).toEqual([option('Berry')])
    })
    it('allows a selected disabled item to hold the tab stop', () => {
      setup({ inactive: ['Berry'], defaultValue: 'Berry' })
      expect(tabStops()).toEqual([option('Berry')])
    })
    it('uses the first selected item in document order', () => {
      setup({ multiple: true, defaultValue: ['Date', 'Apricot'] })
      expect(tabStops()).toEqual([option('Apricot')])
    })
    it('keeps the selected tab stop across prepends', () => {
      const { replace } = setup({ defaultValue: 'Berry' })
      replace(['Pear', 'Apple', 'Berry'])
      expect(tabStops()).toEqual([option('Berry')])
    })
    it('falls back to the first item when the selected value disappears', () => {
      const { replace } = setup({ defaultValue: 'Date' })
      replace(['Apple', 'Berry'])
      expect(tabStops()).toEqual([option('Apple')])
    })
    it('moves the tab stop when its item becomes disabled', () => {
      const { setInactive } = setup()
      setInactive(['Apple'])
      flush()
      expect(tabStops()).toEqual([option('Apricot')])
    })
    it('moves to the first item to become enabled', () => {
      const { setInactive } = setup({ items: ['Apple', 'Berry'], inactive: ['Apple', 'Berry'] })
      setInactive(['Apple'])
      flush()
      expect(tabStops()).toEqual([option('Berry')])
    })
    it('returns the tab stop to selection after focus leaves', () => {
      setup({ defaultValue: 'Berry' })
      focus('Date')
      focus('Outside')
      expect(tabStops()).toEqual([option('Berry')])
    })
    it('clears highlight when leaving and restores it on return', () => {
      setup()
      focus('Berry')
      focus('Outside')
      expect(option('Berry').hasAttribute('data-highlighted')).toBe(false)
      focus('Berry')
      expect(option('Berry').hasAttribute('data-highlighted')).toBe(true)
    })
    it('keeps focus when a preceding option is removed', () => {
      const { replace } = setup()
      focus('Berry')
      replace(['Apricot', 'Berry', 'Cherry'])
      expect(document.activeElement).toBe(option('Berry'))
      expect(tabStops()).toEqual([option('Berry')])
    })
    it('moves to the preceding item when the last option disappears', () => {
      const { replace } = setup()
      focus('Date')
      replace(['Apple', 'Apricot', 'Berry', 'Cherry'])
      expect(document.activeElement).toBe(option('Cherry'))
    })
    it('holds focus on the list when all options are removed', () => {
      const { replace } = setup()
      focus('Date')
      replace([])
      expect(document.activeElement).toBe(screen.getByRole('listbox'))
    })
    it('preserves the range anchor when an earlier option is removed', () => {
      const { replace } = setup({ multiple: true })
      click('Berry')
      replace(['Apricot', 'Berry', 'Cherry', 'Date'])
      click('Date', shift)
      expect(selectedNames()).toEqual(['Berry', 'Cherry', 'Date'])
    })
    it('does not reclaim outside focus when a previously focused item moves', async () => {
      const { replace } = setup()
      focus('Berry')
      focus('Outside')
      replace(['Berry', 'Apple', 'Apricot', 'Cherry', 'Date'])
      await Promise.resolve()
      flush()
      expect(document.activeElement).toBe(option('Outside'))
      expect(option('Berry').hasAttribute('data-highlighted')).toBe(false)
    })
    it('keeps the highlight on a reordered item', async () => {
      const { replace, highlight } = setup()
      focus('Berry')
      highlight.mockClear()
      replace(['Berry', 'Apple', 'Apricot', 'Cherry', 'Date'])
      await Promise.resolve()
      flush()
      expect(document.activeElement).toBe(option('Berry'))
      expect(option('Berry').hasAttribute('data-highlighted')).toBe(true)
      expect(tabStops()).toEqual([option('Berry')])
      expect(highlight).toHaveBeenCalledExactlyOnceWith(
        'Berry',
        expect.objectContaining({ index: 0 }),
      )
      press('ArrowDown')
      expect(document.activeElement).toBe(option('Apple'))
    })
  })
})
