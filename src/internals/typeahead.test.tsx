import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createPopupTypeahead } from './popup-typeahead'
import {
  createTypeahead,
  createTypeaheadCore,
  startsWithCaseInsensitive,
  startsWithCollator,
} from './typeahead'

function makeKeyDown(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  return new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
}

describe('createTypeaheadCore', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('stops reading labels lazily at the first match', () => {
    const labels = ['ab', 'b', 'c']
    const getLabel = vi.fn<(index: number) => string | null>((index) => labels[index] ?? null)
    const onMatch = vi.fn<(index: number, event: KeyboardEvent) => void>()

    const { ta, dispose } = createRoot((d) => ({
      ta: createTypeaheadCore({
        getLabel,
        getCount: () => labels.length,
        getActiveIndex: () => null,
        onMatch,
      }),
      dispose: d,
    }))

    try {
      ta.handleKeyDown(makeKeyDown('a'))
      expect(getLabel).toHaveBeenCalledTimes(1)
      expect(onMatch).toHaveBeenCalledWith(0, expect.any(KeyboardEvent))
    } finally {
      dispose()
    }
  })

  it('cycles repeated letter even when an unrelated item starts with a doubled letter (Eel)', () => {
    const labels = ['Apple', 'Apricot', 'Eel']
    let active: number | null = 0
    const matches: Array<number> = []

    const { ta, dispose } = createRoot((d) => ({
      ta: createTypeaheadCore({
        getLabel: (i) => labels[i] ?? null,
        getCount: () => labels.length,
        getActiveIndex: () => active,
        onMatch: (index) => {
          active = index
          matches.push(index)
        },
      }),
      dispose: d,
    }))

    try {
      ta.handleKeyDown(makeKeyDown('a'))
      ta.handleKeyDown(makeKeyDown('a'))
      ta.handleKeyDown(makeKeyDown('a'))

      expect(matches).toEqual([1, 0, 1])
    } finally {
      dispose()
    }
  })

  it('matches genuine doubled-letter prefix (aa -> Aaron) instead of cycling', () => {
    const labels = ['Apple', 'Apricot', 'Aaron']
    let active: number | null = null
    const matches: Array<number> = []

    const { ta, dispose } = createRoot((d) => ({
      ta: createTypeaheadCore({
        getLabel: (i) => labels[i] ?? null,
        getCount: () => labels.length,
        getActiveIndex: () => active,
        onMatch: (index) => {
          active = index
          matches.push(index)
        },
      }),
      dispose: d,
    }))

    try {
      ta.handleKeyDown(makeKeyDown('a'))
      ta.handleKeyDown(makeKeyDown('a'))

      expect(matches).toEqual([0, 2])
    } finally {
      dispose()
    }
  })

  it('supports Space continuation during typing, ignores leading Space, and stops Space while typing', () => {
    const labels = ['New York', 'New Jersey', 'Nevada']
    let active: number | null = null
    const matches: Array<number> = []

    const { ta, dispose } = createRoot((d) => ({
      ta: createTypeaheadCore({
        getLabel: (i) => labels[i] ?? null,
        getCount: () => labels.length,
        getActiveIndex: () => active,
        onMatch: (index) => {
          active = index
          matches.push(index)
        },
      }),
      dispose: d,
    }))

    try {
      // Leading Space does not start a session
      const leadingSpace = makeKeyDown(' ')
      expect(ta.handleKeyDown(leadingSpace)).toBe(false)
      expect(ta.isTyping()).toBe(false)
      expect(leadingSpace.defaultPrevented).toBe(false)

      ta.handleKeyDown(makeKeyDown('n'))
      ta.handleKeyDown(makeKeyDown('e'))
      ta.handleKeyDown(makeKeyDown('w'))
      const midSpace = makeKeyDown(' ')
      const stopSpy = vi.spyOn(midSpace, 'stopPropagation')
      ta.handleKeyDown(midSpace)
      expect(midSpace.defaultPrevented).toBe(true)
      expect(stopSpy).toHaveBeenCalledTimes(1)

      ta.handleKeyDown(makeKeyDown('j'))
      expect(matches.at(-1)).toBe(1)
    } finally {
      dispose()
    }
  })

  it('skips disabled items during matching and cycling', () => {
    const items = [
      { label: 'Apple', disabled: false },
      { label: 'Apricot', disabled: true },
      { label: 'Avocado', disabled: false },
    ]
    let active: number | null = 0
    const matches: Array<number> = []

    const { ta, dispose } = createRoot((d) => ({
      ta: createTypeaheadCore({
        getLabel: (i) => items[i]?.label ?? null,
        getCount: () => items.length,
        isDisabled: (i) => items[i]?.disabled ?? false,
        getActiveIndex: () => active,
        onMatch: (index) => {
          active = index
          matches.push(index)
        },
      }),
      dispose: d,
    }))

    try {
      ta.handleKeyDown(makeKeyDown('a'))
      expect(matches).toEqual([2])
    } finally {
      dispose()
    }
  })

  it('resets session after timeout, supports endSession/reset, and cleans up timer on owner disposal', () => {
    vi.useFakeTimers()
    const labels = ['ab', 'b', 'c']
    const onTyping = vi.fn<(typing: boolean) => void>()
    const matches: Array<number> = []

    const { ta, dispose } = createRoot((d) => ({
      ta: createTypeaheadCore({
        getLabel: (i) => labels[i] ?? null,
        getCount: () => labels.length,
        getActiveIndex: () => null,
        resetMs: 500,
        stopTypingKeys: true,
        onTyping,
        onMatch: (index) => matches.push(index),
      }),
      dispose: d,
    }))

    ta.handleKeyDown(makeKeyDown('a'))
    expect(ta.isTyping()).toBe(true)
    expect(onTyping).toHaveBeenLastCalledWith(true)

    vi.advanceTimersByTime(500)
    expect(ta.isTyping()).toBe(false)
    expect(onTyping).toHaveBeenLastCalledWith(false)

    ta.handleKeyDown(makeKeyDown('a'))
    ta.endSession()
    expect(ta.isTyping()).toBe(false)
    ta.handleKeyDown(makeKeyDown('b'))
    expect(matches).toEqual([0, 0, 1])

    ta.handleKeyDown(makeKeyDown('a'))

    // Disposing owner clears pending timeout without firing onTyping(false) again
    const callsBeforeDispose = onTyping.mock.calls.length
    dispose()
    vi.advanceTimersByTime(1000)
    expect(onTyping.mock.calls.length).toBe(callsBeforeDispose)
  })

  it('ignores modifier keys and uses locale-independent case folding by default', () => {
    const toLocaleLowerCase = String.prototype.toLocaleLowerCase
    const spy = vi.spyOn(String.prototype, 'toLocaleLowerCase').mockImplementation(function (
      this: string,
    ) {
      return toLocaleLowerCase.call(this, 'tr')
    })

    const matches: Array<number> = []
    const { ta, dispose } = createRoot((d) => ({
      ta: createTypeaheadCore({
        getLabel: () => 'Istanbul',
        getCount: () => 1,
        getActiveIndex: () => null,
        onMatch: (index) => matches.push(index),
      }),
      dispose: d,
    }))

    try {
      expect(ta.handleKeyDown(makeKeyDown('i', { ctrlKey: true }))).toBe(false)
      expect(ta.handleKeyDown(makeKeyDown('i', { metaKey: true }))).toBe(false)
      expect(ta.handleKeyDown(makeKeyDown('i', { altKey: true }))).toBe(false)
      expect(ta.handleKeyDown(makeKeyDown('i'))).toBe(true)
      expect(matches).toEqual([0])
    } finally {
      dispose()
      spy.mockRestore()
    }
  })

  it('exports distinct case-insensitive and collator prefix matchers', () => {
    expect(startsWithCaseInsensitive('Istanbul', 'i')).toBe(true)
    expect(startsWithCaseInsensitive('Café', 'cafe')).toBe(false)
    expect(startsWithCollator('Café', 'cafe')).toBe(true)
    expect(startsWithCollator('  Banana', 'ba')).toBe(true)
  })
})

describe('createTypeahead (item-array adapter)', () => {
  it('supports accent-insensitive trimmed matching, a,a cycling with unrelated Eel, and genuine aa prefix', () => {
    const [items, setItems] = createSignal([
      { label: '  Apple', disabled: false },
      { label: 'Apricot', disabled: false },
      { label: 'Eel', disabled: false },
      { label: 'Café', disabled: false },
    ])
    let activeIndex = -1
    const matched: Array<string> = []

    const { ta, dispose } = createRoot((d) => ({
      ta: createTypeahead({
        items,
        getText: (item) => item.label,
        isDisabled: (item) => item.disabled,
        getActiveIndex: () => activeIndex,
        onMatch: (item, index) => {
          activeIndex = index
          matched.push(item.label.trim())
        },
      }),
      dispose: d,
    }))

    try {
      // Accent-insensitive match
      expect(ta.handleKeyDown(makeKeyDown('c'))).toBe(true)
      expect(ta.handleKeyDown(makeKeyDown('a'))).toBe(true)
      expect(ta.handleKeyDown(makeKeyDown('f'))).toBe(true)
      expect(ta.handleKeyDown(makeKeyDown('e'))).toBe(true)
      expect(matched.at(-1)).toBe('Café')

      ta.reset()
      matched.length = 0
      activeIndex = -1

      // Repeated 'a' cycles Apple -> Apricot despite unrelated 'Eel'
      ta.handleKeyDown(makeKeyDown('a'))
      ta.handleKeyDown(makeKeyDown('a'))
      expect(matched).toEqual(['Apple', 'Apricot'])

      // Genuine 'aa' prefix matches Aaron
      setItems([
        { label: 'Apple', disabled: false },
        { label: 'Apricot', disabled: false },
        { label: 'Aaron', disabled: false },
      ])
      flush()
      ta.reset()
      matched.length = 0
      activeIndex = -1

      ta.handleKeyDown(makeKeyDown('a'))
      ta.handleKeyDown(makeKeyDown('a'))
      expect(matched).toEqual(['Apple', 'Aaron'])
    } finally {
      dispose()
    }
  })
})

describe('createPopupTypeahead', () => {
  it('keeps typing session across anchor <-> popup blur, ends session on outside blur, and resets on open change', () => {
    const anchor = document.createElement('button')
    const popup = document.createElement('div')
    const popupChild = document.createElement('div')
    popup.append(popupChild)
    const outside = document.createElement('button')
    document.body.append(anchor, popup, outside)

    const [open, setOpen] = createSignal(true)
    const [enabled, setEnabled] = createSignal(true)
    let activeIndex = -1
    const matched: Array<string> = []

    const { ta, dispose } = createRoot((d) => ({
      ta: createPopupTypeahead({
        open,
        enabled,
        anchorElement: () => anchor,
        popupElement: () => popup,
        items: () => ['Apple', 'Apricot', 'Banana'],
        getText: (s) => s,
        getActiveIndex: () => activeIndex,
        onMatch: (item, index) => {
          activeIndex = index
          matched.push(item)
        },
      }),
      dispose: d,
    }))

    try {
      ta.handleKeyDown(makeKeyDown('a'))
      expect(ta.isTyping).toBe(true)

      // Focus moves from anchor to popup child -> session stays active
      ta.onBlur(new FocusEvent('blur', { relatedTarget: popupChild }))
      expect(ta.isTyping).toBe(true)

      // Focus leaves composite entirely -> session ends
      ta.onBlur(new FocusEvent('blur', { relatedTarget: outside }))
      expect(ta.isTyping).toBe(false)

      // Start a new session, then close popup -> resets session
      ta.handleKeyDown(makeKeyDown('b'))
      expect(ta.isTyping).toBe(true)
      setOpen(false)
      flush()
      expect(ta.isTyping).toBe(false)

      // Disabled popup typeahead ignores keys
      setEnabled(false)
      flush()
      expect(ta.handleKeyDown(makeKeyDown('a'))).toBe(false)
    } finally {
      dispose()
      anchor.remove()
      popup.remove()
      outside.remove()
    }
  })

  it('preserves closed-trigger typing session when selectedIndex updates while closed', () => {
    const [open, setOpen] = createSignal(false)
    const [selected, setSelected] = createSignal<number | null>(null)
    const items = ['Apple', 'Apricot', 'Avocado']

    const { ta, dispose } = createRoot((d) => ({
      ta: createPopupTypeahead({
        open,
        selectedIndex: selected,
        items: () => items,
        getText: (s) => s,
        getActiveIndex: () => selected() ?? -1,
        onMatch: (_item, index) => setSelected(index),
      }),
      dispose: d,
    }))

    try {
      ta.handleKeyDown(makeKeyDown('a'))
      flush()
      expect(selected()).toBe(0)
      expect(ta.isTyping).toBe(true)

      ta.handleKeyDown(makeKeyDown('v'))
      flush()
      expect(selected()).toBe(2)

      // Opening popup resets the closed typing session
      setOpen(true)
      flush()
      expect(ta.isTyping).toBe(false)
    } finally {
      dispose()
    }
  })
})
