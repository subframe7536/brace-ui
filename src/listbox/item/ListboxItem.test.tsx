import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Listbox } from '../index'

describe('<Listbox.Item />', () => {
  it('sets option role, aria-selected, data-selected, data-highlighted, and data-disabled', () => {
    render(() => (
      <Listbox.Root defaultValue="a">
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b" disabled>
            Banana
          </Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    const options = screen.getAllByRole('option')
    expect(options[0]!.getAttribute('aria-selected')).toBe('true')
    expect(options[0]!.getAttribute('data-selected')).toBe('')
    expect(options[1]!.getAttribute('aria-disabled')).toBe('true')
    expect(options[1]!.getAttribute('data-disabled')).toBe('')

    options[0]!.focus()
    flush()
    expect(options[0]!.getAttribute('data-highlighted')).toBe('')
  })

  it('ignores click and Space/Enter activation when disabled', () => {
    const onValueChange = vi.fn<(value: unknown) => void>()

    render(() => (
      <Listbox.Root onValueChange={onValueChange}>
        <Listbox.List>
          <Listbox.Item value="a" disabled>
            Apple
          </Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    const option = screen.getByRole('option')
    fireEvent.click(option)
    fireEvent.keyDown(option, { key: 'Enter' })
    fireEvent.keyDown(option, { key: ' ' })
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('supports custom label prop for typeahead matching', () => {
    render(() => (
      <Listbox.Root>
        <Listbox.List>
          <Listbox.Item value="us" label="United States">
            US
          </Listbox.Item>
          <Listbox.Item value="uk" label="United Kingdom">
            UK
          </Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    const options = screen.getAllByRole('option')
    options[0]!.focus()
    fireEvent.keyDown(options[0]!, { key: 'u' })
    fireEvent.keyDown(options[0]!, { key: 'n' })
    fireEvent.keyDown(options[0]!, { key: 'i' })
    fireEvent.keyDown(options[0]!, { key: 't' })
    fireEvent.keyDown(options[0]!, { key: 'e' })
    fireEvent.keyDown(options[0]!, { key: 'd' })
    fireEvent.keyDown(options[0]!, { key: ' ' })
    fireEvent.keyDown(options[0]!, { key: 'k' })
    expect(document.activeElement).toBe(options[1])
  })

  describe('disabled item activation guard (F01)', () => {
    it('blocks user onClick on disabled item while keeping it focusable and allowing cancellation on enabled item', () => {
      const disabledClick = vi.fn<(...args: Array<any>) => any>()
      const enabledClick = vi.fn<(...args: Array<any>) => any>()
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Listbox.Root onValueChange={onValueChange}>
          <Listbox.List>
            <Listbox.Item value="a" disabled onClick={disabledClick}>
              Apple
            </Listbox.Item>
            <Listbox.Item
              value="b"
              onClick={(e) => {
                enabledClick(e)
                e.preventBaseUIHandler()
              }}
            >
              Banana
            </Listbox.Item>
          </Listbox.List>
        </Listbox.Root>
      ))

      const options = screen.getAllByRole('option')
      const apple = options[0]!
      const banana = options[1]!

      apple.focus()
      expect(document.activeElement).toBe(apple)

      fireEvent.click(apple)
      apple.click()
      fireEvent.keyDown(apple, { key: 'Enter' })
      fireEvent.keyDown(apple, { key: ' ' })
      fireEvent.keyUp(apple, { key: ' ' })
      expect(disabledClick).not.toHaveBeenCalled()
      expect(onValueChange).not.toHaveBeenCalled()

      fireEvent.click(banana)
      expect(enabledClick).toHaveBeenCalledTimes(1)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})
