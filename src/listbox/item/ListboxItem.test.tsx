import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Portal } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'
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

describe('option activation', () => {
  describe('prop: value', () => {
    it('commits the latest item value without remounting', () => {
      const [value, setValue] = createSignal('a')
      const change = vi.fn<(value: unknown) => void>()
      render(() => (
        <Listbox.Root onValueChange={change}>
          <Listbox.List>
            <Listbox.Item value={value()} />
          </Listbox.List>
        </Listbox.Root>
      ))
      const item = screen.getByRole('option')
      setValue('b')
      flush()
      fireEvent.click(item)
      expect(change.mock.calls[0]?.[0]).toBe('b')
    })
    it('matches object values by identity', () => {
      const value = { id: 1 }
      render(() => (
        <Listbox.Root defaultValue={value}>
          <Listbox.List>
            <Listbox.Item value={{ id: 1 }}>Copy</Listbox.Item>
            <Listbox.Item value={value}>Original</Listbox.Item>
          </Listbox.List>
        </Listbox.Root>
      ))
      expect(screen.getByRole('option', { selected: true }).textContent).toBe('Original')
    })
    it('preserves a falsy numeric value on press', () => {
      const change = vi.fn<(value: unknown) => void>()
      render(() => (
        <Listbox.Root onValueChange={change}>
          <Listbox.List>
            <Listbox.Item value={0} />
          </Listbox.List>
        </Listbox.Root>
      ))
      fireEvent.click(screen.getByRole('option'))
      expect(change.mock.calls[0]?.[0]).toBe(0)
    })
  })
  describe('prop: disabled', () => {
    it('prevents the default click action', () => {
      render(() => (
        <Listbox.Root>
          <Listbox.List>
            <Listbox.Item disabled value="a" />
          </Listbox.List>
        </Listbox.Root>
      ))
      expect(fireEvent.click(screen.getByRole('option'))).toBe(false)
    })
    it('lets unrelated key presses through', () => {
      render(() => (
        <Listbox.Root>
          <Listbox.List>
            <Listbox.Item disabled value="a" />
          </Listbox.List>
        </Listbox.Root>
      ))
      expect(fireEvent.keyDown(screen.getByRole('option'), { key: 'F2' })).toBe(true)
    })
    it('does not disable a portaled control', () => {
      const click = vi.fn<() => void>()
      render(() => (
        <Listbox.Root>
          <Listbox.List>
            <Listbox.Item disabled value="a">
              <Portal>
                <button onClick={click}>Edit</button>
              </Portal>
            </Listbox.Item>
          </Listbox.List>
        </Listbox.Root>
      ))
      expect(fireEvent.click(screen.getByRole('button'))).toBe(true)
      expect(click).toHaveBeenCalledOnce()
    })
    it('keeps a portaled editor usable after disabling its owner', () => {
      const [disabled, setDisabled] = createSignal(false)
      render(() => (
        <Listbox.Root>
          <Listbox.List>
            <Listbox.Item disabled={disabled()} value="a">
              <Portal>
                <input />
              </Portal>
            </Listbox.Item>
          </Listbox.List>
        </Listbox.Root>
      ))
      const input = screen.getByRole('textbox')
      input.focus()
      setDisabled(true)
      flush()
      expect(fireEvent.keyDown(input, { key: ' ' })).toBe(true)
      expect(document.activeElement).toBe(input)
    })
  })
  describe('prop: nativeButton', () => {
    it('does not submit its parent form', () => {
      const submit = vi.fn<() => void>()
      render(() => (
        <form onSubmit={submit}>
          <Listbox.Root>
            <Listbox.List>
              <Listbox.Item nativeButton render={(props) => <button {...props} />} value="a" />
            </Listbox.List>
          </Listbox.Root>
        </form>
      ))
      const item = screen.getByRole('option')
      expect(item.getAttribute('type')).toBe('button')
      fireEvent.click(item)
      expect(submit).not.toHaveBeenCalled()
    })
    it('supports native activation by click', () => {
      render(() => (
        <Listbox.Root>
          <Listbox.List>
            <Listbox.Item nativeButton render={(props) => <button {...props} />} value="a" />
          </Listbox.List>
        </Listbox.Root>
      ))
      const item = screen.getByRole('option')
      item.click()
      flush()
      expect(item.getAttribute('aria-selected')).toBe('true')
    })
  })
  it('distinguishes child clicks from portaled actions', () => {
    const change = vi.fn<(value: unknown) => void>()
    render(() => (
      <Listbox.Root onValueChange={change}>
        <Listbox.List>
          <Listbox.Item value="a">
            <span>Apple</span>
            <Portal>
              <button>Edit</button>
            </Portal>
          </Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))
    fireEvent.click(screen.getByRole('button'))
    expect(change).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Apple'))
    expect(change).toHaveBeenCalledOnce()
  })
  function mouseDown(modifiers: MouseEventInit, multiple = true) {
    render(() => (
      <Listbox.Root multiple={multiple}>
        <Listbox.List>
          <Listbox.Item value="a" />
        </Listbox.List>
      </Listbox.Root>
    ))
    return fireEvent.mouseDown(screen.getByRole('option'), modifiers)
  }
  it('prevents text selection for range presses', () => {
    expect(mouseDown({ shiftKey: true })).toBe(false)
    expect(document.activeElement).toBe(screen.getByRole('option'))
  })
  it('prevents text selection on Ctrl+press', () => {
    expect(mouseDown({ ctrlKey: true })).toBe(false)
  })
  it('leaves modified presses to the browser in single mode', () => {
    expect(mouseDown({ metaKey: true }, false)).toBe(true)
  })
  it('leaves secondary button presses alone', () => {
    expect(mouseDown({ shiftKey: true, button: 2 })).toBe(true)
  })
  it('resets the repeat guard when a held Space is released', () => {
    const change = vi.fn<(value: unknown) => void>()
    render(() => (
      <Listbox.Root multiple onValueChange={change}>
        <Listbox.List>
          <Listbox.Item value="a" />
        </Listbox.List>
      </Listbox.Root>
    ))
    const item = screen.getByRole('option')
    item.focus()
    fireEvent.keyDown(item, { key: ' ', repeat: true })
    fireEvent.keyUp(item, { key: ' ' })
    change.mockClear()
    fireEvent.click(item)
    expect(change).toHaveBeenCalledOnce()
  })
})
