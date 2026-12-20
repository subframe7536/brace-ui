import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Combobox } from '../index'

const FIREFOX_GECKO_UA = 'Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0'

function withUserAgent<T>(ua: string, fn: () => T): T {
  const originalDescriptor = Object.getOwnPropertyDescriptor(navigator, 'userAgent')
  Object.defineProperty(navigator, 'userAgent', {
    configurable: true,
    value: ua,
  })
  try {
    return fn()
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(navigator, 'userAgent', originalDescriptor)
    } else {
      Reflect.deleteProperty(navigator, 'userAgent')
    }
  }
}

describe('<Combobox.Input /> (composition & Gecko RTL caret jsdom simulation)', () => {
  it('ignores ArrowDown and Enter while isComposing is true without closing popup or selecting highlighted option', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root
        items={['Apple', 'Banana']}
        defaultOpen
        onValueChange={onValueChange}
        onOpenChange={onOpenChange}
      >
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox')
    const popup = screen.getByTestId('popup')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBeNull()

    // Composing ArrowDown does not move highlight or aria-activedescendant.
    fireEvent.keyDown(input, { key: 'ArrowDown', isComposing: true })
    flush()
    expect(input.getAttribute('aria-activedescendant')).toBeNull()
    for (const option of screen.getAllByRole('option')) {
      expect(option.hasAttribute('data-highlighted')).toBe(false)
    }

    // Composing Enter with no highlighted option keeps popup open and does not call onOpenChange.
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    flush()
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(input.getAttribute('aria-activedescendant')).toBeNull()

    // Highlight Apple with normal ArrowDown, then verify composing Enter does not select or close.
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    const apple = screen.getByRole('option', { name: 'Apple' })
    expect(apple.hasAttribute('data-highlighted')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)

    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(apple.hasAttribute('data-highlighted')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)
  })

  it('uses Gecko RTL caret positions (Home -> end, End -> start) from a middle caret without changing listbox highlight (Firefox UA jsdom simulation)', () => {
    withUserAgent(FIREFOX_GECKO_UA, () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <Combobox.Root items={['Apple', 'Banana']} defaultOpen defaultInputValue="apple">
            <Combobox.Input />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.List>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </DirectionProvider>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.focus()
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      const apple = screen.getByRole('option', { name: 'Apple' })
      expect(apple.hasAttribute('data-highlighted')).toBe(true)
      expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)

      // Start from middle caret: Gecko RTL Home moves caret to end (value.length).
      input.setSelectionRange(2, 2)
      expect(input.selectionStart).toBe(2)

      const homeEvent = new KeyboardEvent('keydown', {
        key: 'Home',
        bubbles: true,
        cancelable: true,
      })
      input.dispatchEvent(homeEvent)
      flush()
      expect(homeEvent.defaultPrevented).toBe(true)
      expect(input.selectionStart).toBe(input.value.length)
      expect(apple.hasAttribute('data-highlighted')).toBe(true)
      expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)

      // Reset to middle caret: Gecko RTL End moves caret to start (0).
      input.setSelectionRange(2, 2)
      expect(input.selectionStart).toBe(2)

      const endEvent = new KeyboardEvent('keydown', {
        key: 'End',
        bubbles: true,
        cancelable: true,
      })
      input.dispatchEvent(endEvent)
      flush()
      expect(endEvent.defaultPrevented).toBe(true)
      expect(input.selectionStart).toBe(0)
      expect(apple.hasAttribute('data-highlighted')).toBe(true)
      expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)
    })
  })
})
