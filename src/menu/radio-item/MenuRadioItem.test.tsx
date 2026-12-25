import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.RadioItem />', () => {
  it('throws when rendered outside Menu.RadioGroup', () => {
    expect(() => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.RadioItem value="one">One</Menu.RadioItem>
        </Menu.Root>
      ))
    }).toThrow(/MenuRadioGroupContext is missing/)
  })

  describe('state management', () => {
    it('adds state and ARIA attributes when selected', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="0">
                  <Menu.RadioItem value="1">Item</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      const item = screen.getByRole('menuitemradio')
      expect(item.getAttribute('aria-checked')).toBe('false')
      expect(item.getAttribute('data-unchecked')).toBe('')

      fireEvent.click(item)
      expect(item.getAttribute('aria-checked')).toBe('true')
      expect(item.getAttribute('data-checked')).toBe('')
    })

    it('selects the item when Space is pressed', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="0">
                  <Menu.RadioItem value="1">Item</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const item = screen.getByRole('menuitemradio')
      item.focus()
      fireEvent.keyDown(item, { key: ' ' })
      fireEvent.keyUp(item, { key: ' ' })
      expect(item.getAttribute('aria-checked')).toBe('true')
      expect(item.getAttribute('data-checked')).toBe('')
    })

    it('selects the item when Enter is pressed', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="0">
                  <Menu.RadioItem value="1">Item</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const item = screen.getByRole('menuitemradio')
      item.focus()
      fireEvent.keyDown(item, { key: 'Enter' })
      expect(item.getAttribute('aria-checked')).toBe('true')
      expect(item.getAttribute('data-checked')).toBe('')
    })

    it('calls onValueChange on RadioGroup when clicked', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue={0} onValueChange={onValueChange}>
                  <Menu.RadioItem value={1}>Item</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitemradio'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenLastCalledWith(
        1,
        expect.objectContaining({ reason: 'item-press' }),
      )
    })

    it('does not select when onValueChange cancels the event', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup
                  defaultValue={0}
                  onValueChange={(_, details) => {
                    details.cancel()
                  }}
                >
                  <Menu.RadioItem value={1}>Item</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const item = screen.getByRole('menuitemradio')
      fireEvent.click(item)
      expect(item.getAttribute('aria-checked')).toBe('false')
      expect(item.hasAttribute('data-checked')).toBe(false)
    })

    it('switches selection exclusively between sibling radio items', () => {
      const [val, setVal] = createSignal('a')
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup value={val()} onValueChange={(v) => setVal(v)}>
                  <Menu.RadioItem value="a">Alpha</Menu.RadioItem>
                  <Menu.RadioItem value="b">Beta</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const alpha = screen.getByRole('menuitemradio', { name: 'Alpha' })
      const beta = screen.getByRole('menuitemradio', { name: 'Beta' })
      expect(alpha.getAttribute('aria-checked')).toBe('true')
      expect(beta.getAttribute('aria-checked')).toBe('false')

      fireEvent.click(beta)
      expect(val()).toBe('b')
      expect(alpha.getAttribute('aria-checked')).toBe('false')
      expect(beta.getAttribute('aria-checked')).toBe('true')

      setVal('a')
      flush()
      expect(alpha.getAttribute('aria-checked')).toBe('true')
    })

    it('keeps selected state when closed and reopened with keepMounted', async () => {
      render(() => (
        <Menu.Root modal={false}>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal keepMounted>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue={0}>
                  <Menu.RadioItem value={1}>Item</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      fireEvent.click(screen.getByRole('menuitemradio'))

      fireEvent.click(trigger)
      fireEvent.click(trigger)

      const item = await waitFor(() => screen.getByRole('menuitemradio'))
      expect(item.getAttribute('aria-checked')).toBe('true')
      expect(item.getAttribute('data-checked')).toBe('')
    })

    it('inherits disabled state from parent RadioGroup', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup disabled defaultValue="a" onValueChange={onValueChange}>
                  <Menu.RadioItem value="b">Beta</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const beta = screen.getByRole('menuitemradio', { name: 'Beta' })
      expect(beta.getAttribute('aria-disabled')).toBe('true')
      expect(beta.getAttribute('data-disabled')).toBe('')
      fireEvent.click(beta)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('highlights on pointer move and clears highlight on pointer leave', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="a">
                  <Menu.RadioItem value="a">Alpha</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const item = screen.getByRole('menuitemradio')
      fireEvent.pointerMove(item, { pointerType: 'mouse' })
      expect(item.getAttribute('data-highlighted')).toBe('')
      fireEvent.pointerLeave(item, { pointerType: 'mouse' })
      expect(item.hasAttribute('data-highlighted')).toBe(false)
    })
  })

  describe('prop: closeOnClick', () => {
    it('closes the menu when closeOnClick=true and item is clicked', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue={0}>
                  <Menu.RadioItem value={1} closeOnClick>
                    Item
                  </Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      fireEvent.click(screen.getByRole('menuitemradio'))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('does not close the menu when clicked by default', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue={0}>
                  <Menu.RadioItem value={1}>Item</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      fireEvent.click(screen.getByRole('menuitemradio'))
      expect(screen.queryByRole('menu')).not.toBeNull()
    })
  })

  describe('prop: focusableWhenDisabled', () => {
    it('can be focused but ignores click, Enter, and Space when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const onClick = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue={0} onValueChange={onValueChange}>
                  <Menu.RadioItem value={1} disabled onClick={onClick}>
                    Item
                  </Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const item = screen.getByRole('menuitemradio')
      item.focus()
      expect(document.activeElement).toBe(item)

      fireEvent.keyDown(item, { key: 'Enter' })
      fireEvent.keyDown(item, { key: ' ' })
      fireEvent.keyUp(item, { key: ' ' })
      fireEvent.click(item)

      expect(onValueChange).not.toHaveBeenCalled()
      expect(onClick).not.toHaveBeenCalled()
      expect(item.getAttribute('aria-checked')).toBe('false')
    })
  })
})
