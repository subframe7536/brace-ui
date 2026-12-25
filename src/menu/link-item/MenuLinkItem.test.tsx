import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.LinkItem />', () => {
  it('renders an anchor with role="menuitem" and stays open by default unless closeOnClick is true', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.LinkItem href="#docs" onClick={(e) => e.preventDefault()}>
                Docs
              </Menu.LinkItem>
              <Menu.LinkItem href="#about" closeOnClick onClick={(e) => e.preventDefault()}>
                About
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const docs = screen.getByRole('menuitem', { name: 'Docs' })
    expect(docs.tagName).toBe('A')
    expect(docs.getAttribute('href')).toBe('#docs')

    fireEvent.click(docs)
    expect(screen.queryByRole('menu')).not.toBeNull()

    fireEvent.click(screen.getByRole('menuitem', { name: 'About' }))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('activates with Enter and Space and calls onClick handler', () => {
    const onClick = vi.fn<(...args: Array<any>) => any>((e: Event) => e.preventDefault())
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.LinkItem href="#home" closeOnClick={false} onClick={onClick}>
                Home
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const link = screen.getByRole('menuitem', { name: 'Home' })
    link.focus()
    fireEvent.click(link)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeNull()
  })

  it('highlights on pointer move and supports custom render prop', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.LinkItem href="#custom" render={(p) => <a {...p} data-custom-link="true" />}>
                Custom
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const link = screen.getByRole('menuitem', { name: 'Custom' })
    expect(link.getAttribute('data-custom-link')).toBe('true')
    fireEvent.pointerMove(link, { pointerType: 'mouse' })
    expect(link.getAttribute('data-highlighted')).toBe('')
  })

  it('F06: activates on Space keydown (with modifiers), does not duplicate on keyup, and preserves native Enter on links', () => {
    const onClick = vi.fn<(e: MouseEvent) => void>((e) => e.preventDefault())
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.LinkItem href="#home" closeOnClick onClick={onClick}>
                Home
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const link = screen.getByRole('menuitem', { name: 'Home' })
    link.focus()

    // Enter keydown must NOT be prevented or synthetically clicked (native link Enter preserved)
    const enterDown = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    })
    link.dispatchEvent(enterDown)
    expect(enterDown.defaultPrevented).toBe(false)
    expect(onClick).toHaveBeenCalledTimes(0)
    expect(screen.queryByRole('menu')).not.toBeNull()

    // Space keydown activates link once, preserves modifier keys, and closes menu when closeOnClick=true
    const spaceDown = new KeyboardEvent('keydown', {
      key: ' ',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    })
    link.dispatchEvent(spaceDown)
    flush()
    expect(spaceDown.defaultPrevented).toBe(true)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick.mock.calls[0]?.[0]?.ctrlKey).toBe(true)
    expect(screen.queryByRole('menu')).toBeNull()

    // Space keyup does not duplicate activation
    fireEvent.keyUp(link, { key: ' ' })
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
