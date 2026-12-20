import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Combobox } from '../index'

describe('<Combobox.Input /> (Gecko composition & RTL caret jsdom simulation)', () => {
  it('ignores Enter and ArrowDown while isComposing is true without moving highlight or aria-activedescendant', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen onValueChange={onValueChange}>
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
    ))
    flush()

    const input = screen.getByRole('combobox')
    expect(input.getAttribute('aria-activedescendant')).toBeNull()

    fireEvent.keyDown(input, { key: 'ArrowDown', isComposing: true })
    flush()
    expect(input.getAttribute('aria-activedescendant')).toBeNull()
    for (const option of screen.getAllByRole('option')) {
      expect(option.hasAttribute('data-highlighted')).toBe(false)
    }

    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(input.getAttribute('aria-activedescendant')).toBeNull()
  })

  it('moves input caret on Home and End in RTL without changing listbox highlight (jsdom simulation)', () => {
    // Note: runs in jsdom simulation (not real Firefox/Gecko); verifies Brace's RTL Home/End handler.
    render(() => (
      <DirectionProvider direction="rtl">
        <Combobox.Root items={['Apple', 'Banana']} defaultOpen defaultInputValue="ap">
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
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    const apple = screen.getByRole('option', { name: 'Apple' })
    expect(apple.hasAttribute('data-highlighted')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)

    const endEvent = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })
    input.dispatchEvent(endEvent)
    flush()
    expect(endEvent.defaultPrevented).toBe(true)
    expect(input.selectionStart).toBe(2)
    expect(apple.hasAttribute('data-highlighted')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)

    const homeEvent = new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true })
    input.dispatchEvent(homeEvent)
    flush()
    expect(homeEvent.defaultPrevented).toBe(true)
    expect(input.selectionStart).toBe(0)
    expect(apple.hasAttribute('data-highlighted')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)
  })
})
