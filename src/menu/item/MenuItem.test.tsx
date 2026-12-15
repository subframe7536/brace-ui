import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Dialog } from '../../dialog'
import { Menu } from '../index'

describe('<Menu.Item />', () => {
  it('keeps focus inside a dialog opened by a menu item', () => {
    const [open, setOpen] = createSignal(false)
    render(() => (
      <>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item onClick={() => setOpen(true)}>Edit</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <Dialog.Root open={open()}>
          <Dialog.Portal>
            <Dialog.Popup>
              <button type="button">Save</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </>
    ))
    fireEvent.click(screen.getByText('Edit'))
    flush()
    expect(document.activeElement).toBe(screen.getByText('Save'))
  })
  it('throws when rendered outside Menu.Root', () => {
    expect(() => {
      render(() => <Menu.Item>Orphan</Menu.Item>)
    }).toThrow(/MenuRootContext is missing/)
  })

  it('calls the onClick handler when clicked', () => {
    const onClick = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item onClick={onClick}>Action</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.click(screen.getByRole('menuitem', { name: 'Action' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('activates with Enter and Space keys when focused', () => {
    const onClick = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item closeOnClick={false} onClick={onClick}>
                Action
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const item = screen.getByRole('menuitem', { name: 'Action' })
    item.focus()
    fireEvent.keyDown(item, { key: 'Enter' })
    expect(onClick).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(item, { key: ' ' })
    fireEvent.keyUp(item, { key: ' ' })
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('preserves focus moved by onClick when finalFocus is false', () => {
    render(() => (
      <div>
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup finalFocus={false}>
                <Menu.Item onClick={() => screen.getByRole('textbox').focus()}>
                  Focus editor
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <textarea aria-label="Editor" />
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Focus editor' }))

    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('textbox'))
  })

  it('ignores clicks and sets aria-disabled / data-disabled when disabled', () => {
    const onClick = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item disabled onClick={onClick}>
                Disabled item
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const item = screen.getByRole('menuitem', { name: 'Disabled item' })
    expect(item.getAttribute('aria-disabled')).toBe('true')
    expect(item.getAttribute('data-disabled')).toBe('')

    fireEvent.click(item)
    expect(onClick).not.toHaveBeenCalled()
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('highlights on pointer move and clears highlight on pointer leave', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>First</Menu.Item>
              <Menu.Item>Second</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const first = screen.getByRole('menuitem', { name: 'First' })
    fireEvent.pointerMove(first, { pointerType: 'mouse' })
    expect(first.getAttribute('data-highlighted')).toBe('')

    fireEvent.pointerLeave(first, { pointerType: 'mouse' })
    expect(first.hasAttribute('data-highlighted')).toBe(false)
  })

  it('supports nativeButton with render={(p) => <button {...p} />}', () => {
    const onClick = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item nativeButton render={(p) => <button {...p} />} onClick={onClick}>
                Native Action
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const item = screen.getByRole('menuitem', { name: 'Native Action' })
    expect(item.tagName).toBe('BUTTON')
    fireEvent.click(item)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('supports custom label prop for keyboard typeahead', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item label="Alpha">Item 1</Menu.Item>
              <Menu.Item label="Zebra">Item 2</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const popup = screen.getByRole('menu')
    fireEvent.keyDown(popup, { key: 'z' })
    expect(screen.getByRole('menuitem', { name: 'Item 2' }).getAttribute('data-highlighted')).toBe(
      '',
    )
  })

  it('supports dynamic class callback receiving highlighted and disabled state', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item class={(s) => (s.highlighted ? 'hl-on' : 'hl-off')}>Styled</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const item = screen.getByRole('menuitem', { name: 'Styled' })
    expect(item.className).toBe('hl-off')
    fireEvent.pointerMove(item, { pointerType: 'mouse' })
    expect(item.className).toBe('hl-on')
  })

  describe('prop: closeOnClick', () => {
    it('closes the menu when clicked by default', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Close me</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Close me' }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('keeps the menu open when closeOnClick=false', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item closeOnClick={false} onClick={onClick}>
                  Keep open
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Keep open' }))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('menu')).not.toBeNull()
    })
  })
})
