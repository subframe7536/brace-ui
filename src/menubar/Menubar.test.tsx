import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../direction-provider'
import { Menu } from '../menu'

import { Menubar } from './Menubar'
import { useMenubarContext } from './MenubarContext'

function renderMenubar(
  props: {
    orientation?: 'horizontal' | 'vertical'
    modal?: boolean
    disabled?: boolean
    loopFocus?: boolean
  } = {},
) {
  return render(() => (
    <Menubar {...props}>
      <Menu.Root>
        <Menu.Trigger>File</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>New</Menu.Item>
              <Menu.Item>Open</Menu.Item>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>Share</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Email</Menu.Item>
                      <Menu.Item closeOnClick={false}>Copy Link</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <Menu.Root>
        <Menu.Trigger>Edit</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Undo</Menu.Item>
              <Menu.Item>Redo</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <Menu.Root>
        <Menu.Trigger>View</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Zoom In</Menu.Item>
              <Menu.Item>Zoom Out</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menubar>
  ))
}

describe('<Menubar />', () => {
  describe('role and attributes', () => {
    it('sets role="menubar" on the root element', () => {
      renderMenubar()
      expect(screen.getByRole('menubar')).toBeTruthy()
    })

    it('sets aria-orientation="horizontal" and data-orientation="horizontal" by default', () => {
      renderMenubar()
      const menubar = screen.getByRole('menubar')
      expect(menubar.getAttribute('aria-orientation')).toBe('horizontal')
      expect(menubar.getAttribute('data-orientation')).toBe('horizontal')
    })

    it('sets aria-orientation="vertical" and data-orientation="vertical" when vertical', () => {
      renderMenubar({ orientation: 'vertical' })
      const menubar = screen.getByRole('menubar')
      expect(menubar.getAttribute('aria-orientation')).toBe('vertical')
      expect(menubar.getAttribute('data-orientation')).toBe('vertical')
    })

    it('sets data-modal by default and omits it when modal={false}', () => {
      const { unmount } = renderMenubar()
      expect(screen.getByRole('menubar').getAttribute('data-modal')).toBe('')
      unmount()

      renderMenubar({ modal: false })
      expect(screen.getByRole('menubar').hasAttribute('data-modal')).toBe(false)
    })

    it('sets role="menuitem" on top-level triggers inside menubar', () => {
      renderMenubar()
      expect(screen.getByRole('menuitem', { name: 'File' })).toBeTruthy()
      expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeTruthy()
      expect(screen.getByRole('menuitem', { name: 'View' })).toBeTruthy()
    })

    it('supports function class, style, and render prop', () => {
      let seenModal: boolean | undefined
      render(() => (
        <Menubar
          modal={false}
          class={(state) => (state.modal ? 'modal' : 'non-modal')}
          style={(state) => ({ opacity: state.hasSubmenuOpen ? '1' : '0.9' })}
          render={(props, state) => {
            seenModal = state.modal
            return <nav {...props} data-custom="true" />
          }}
        >
          <Menu.Root>
            <Menu.Trigger>File</Menu.Trigger>
          </Menu.Root>
        </Menubar>
      ))
      const menubar = screen.getByRole('menubar')
      expect(menubar.tagName).toBe('NAV')
      expect(menubar.classList.contains('non-modal')).toBe(true)
      expect(menubar.style.opacity).toBe('0.9')
      expect(menubar.getAttribute('data-custom')).toBe('true')
      expect(seenModal).toBe(false)
    })

    it('forwards ref to the menubar element', () => {
      let el: HTMLDivElement | undefined
      render(() => (
        <Menubar
          ref={(node) => {
            el = node
          }}
        >
          <Menu.Root>
            <Menu.Trigger>File</Menu.Trigger>
          </Menu.Root>
        </Menubar>
      ))
      expect(el).toBe(screen.getByRole('menubar'))
    })
  })

  describe('pointer interactions', () => {
    it('opens the menu after clicking its trigger and closes when clicking again', () => {
      renderMenubar()
      const menubar = screen.getByRole('menubar')
      const fileTrigger = screen.getByRole('menuitem', { name: 'File' })

      fireEvent.click(fileTrigger)
      expect(menubar.getAttribute('data-has-submenu-open')).toBe('')
      expect(screen.getByRole('menuitem', { name: 'New' })).toBeTruthy()

      fireEvent.click(fileTrigger)
      expect(menubar.hasAttribute('data-has-submenu-open')).toBe(false)
      expect(screen.queryByRole('menuitem', { name: 'New' })).toBeNull()
    })

    it('does not open submenus on hover when no submenu is already open', () => {
      renderMenubar()
      const fileTrigger = screen.getByRole('menuitem', { name: 'File' })
      fireEvent.pointerEnter(fileTrigger, { pointerType: 'mouse' })
      expect(screen.queryByRole('menuitem', { name: 'New' })).toBeNull()
    })

    it('opens another menu on hover when a submenu is already open', () => {
      renderMenubar()
      const fileTrigger = screen.getByRole('menuitem', { name: 'File' })
      const editTrigger = screen.getByRole('menuitem', { name: 'Edit' })

      fireEvent.click(fileTrigger)
      expect(screen.getByRole('menuitem', { name: 'New' })).toBeTruthy()

      fireEvent.pointerEnter(editTrigger, { pointerType: 'mouse' })
      expect(screen.getByRole('menuitem', { name: 'Undo' })).toBeTruthy()
      expect(screen.queryByRole('menuitem', { name: 'New' })).toBeNull()
      expect(screen.getByRole('menu').getAttribute('data-instant')).toBe('group')
    })

    it('opens nested submenu on click inside open menubar menu', () => {
      renderMenubar()
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Share' }))
      expect(screen.getByRole('menuitem', { name: 'Email' })).toBeTruthy()
    })

    it('opens another top-level menu on hover when a nested submenu is open', () => {
      renderMenubar()
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Share' }))
      expect(screen.getByRole('menuitem', { name: 'Email' })).toBeTruthy()

      fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'Edit' }), {
        pointerType: 'mouse',
      })
      expect(screen.getByRole('menuitem', { name: 'Undo' })).toBeTruthy()
      expect(screen.queryByRole('menuitem', { name: 'Email' })).toBeNull()
    })

    it('closes menu when clicking a regular menu item', () => {
      renderMenubar()
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'New' }))
      expect(screen.queryByRole('menuitem', { name: 'New' })).toBeNull()
      expect(screen.getByRole('menubar').hasAttribute('data-has-submenu-open')).toBe(false)
    })

    it('respects closeOnClick={false} on nested items when opened on click', () => {
      renderMenubar()
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Share' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Copy Link' }))
      expect(screen.getByRole('menuitem', { name: 'Copy Link' })).toBeTruthy()
    })

    it('respects closeOnClick={false} on nested items when opened via hover handoff', () => {
      renderMenubar()
      fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }))
      fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'File' }), {
        pointerType: 'mouse',
      })
      fireEvent.click(screen.getByRole('menuitem', { name: 'Share' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Copy Link' }))
      expect(screen.getByRole('menuitem', { name: 'Copy Link' })).toBeTruthy()
    })

    it('closes the entire tree on outside pointer press', () => {
      render(() => (
        <div>
          <button type="button">Outside</button>
          <Menubar>
            <Menu.Root>
              <Menu.Trigger>File</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Item>New</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menubar>
        </div>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      expect(screen.getByRole('menuitem', { name: 'New' })).toBeTruthy()

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }))
      expect(screen.queryByRole('menuitem', { name: 'New' })).toBeNull()
    })

    it('switches across all three menus on hover while open', () => {
      renderMenubar()
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'Edit' }), {
        pointerType: 'mouse',
      })
      expect(screen.getByRole('menuitem', { name: 'Undo' })).toBeTruthy()

      fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'View' }), {
        pointerType: 'mouse',
      })
      expect(screen.getByRole('menuitem', { name: 'Zoom In' })).toBeTruthy()
      expect(screen.queryByRole('menuitem', { name: 'Undo' })).toBeNull()
    })
  })

  describe('focus behavior', () => {
    it('focuses a menubar trigger without immediately opening the menu', () => {
      renderMenubar()
      const fileTrigger = screen.getByRole('menuitem', { name: 'File' })
      fileTrigger.focus()
      expect(document.activeElement).toBe(fileTrigger)
      expect(screen.queryByRole('menuitem', { name: 'New' })).toBeNull()
    })

    it('keeps menubar reachable when the first trigger is disabled', () => {
      render(() => (
        <Menubar>
          <Menu.Root disabled>
            <Menu.Trigger>Disabled First</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>A</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <Menu.Root>
            <Menu.Trigger>Enabled Second</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>B</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ))

      const second = screen.getByRole('menuitem', { name: 'Enabled Second' })
      second.focus()
      expect(document.activeElement).toBe(second)
      fireEvent.click(second)
      expect(screen.getByRole('menuitem', { name: 'B' })).toBeTruthy()
    })

    it('supports controlled menu open inside Menubar', () => {
      const [open, setOpen] = createSignal(false)
      render(() => (
        <Menubar>
          <Menu.Root open={open()} onOpenChange={setOpen}>
            <Menu.Trigger>Controlled</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>Action</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ))

      setOpen(true)
      flush()
      expect(screen.getByRole('menuitem', { name: 'Action' })).toBeTruthy()
      expect(screen.getByRole('menubar').getAttribute('data-has-submenu-open')).toBe('')
    })

    it('updates data-has-submenu-open when controlled menu closes', async () => {
      const [open, setOpen] = createSignal(true)
      render(() => (
        <Menubar>
          <Menu.Root open={open()} onOpenChange={setOpen}>
            <Menu.Trigger>Controlled</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>Action</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ))

      expect(screen.getByRole('menubar').getAttribute('data-has-submenu-open')).toBe('')
      setOpen(false)
      flush()
      await Promise.resolve()
      expect(screen.getByRole('menubar').hasAttribute('data-has-submenu-open')).toBe(false)
    })
  })

  describe('keyboard interactions', () => {
    it('navigates between horizontal menubar triggers with ArrowRight and ArrowLeft', () => {
      renderMenubar()
      const file = screen.getByRole('menuitem', { name: 'File' })
      const edit = screen.getByRole('menuitem', { name: 'Edit' })
      const view = screen.getByRole('menuitem', { name: 'View' })

      file.focus()
      fireEvent.keyDown(file, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(edit)

      fireEvent.keyDown(edit, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(view)

      fireEvent.keyDown(view, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(edit)
    })

    it('moves focus to first and last triggers with Home and End', () => {
      renderMenubar()
      const file = screen.getByRole('menuitem', { name: 'File' })
      const edit = screen.getByRole('menuitem', { name: 'Edit' })
      const view = screen.getByRole('menuitem', { name: 'View' })

      edit.focus()
      fireEvent.keyDown(edit, { key: 'End' })
      expect(document.activeElement).toBe(view)

      fireEvent.keyDown(view, { key: 'Home' })
      expect(document.activeElement).toBe(file)
    })

    it('moves between triggers with ArrowDown and ArrowUp when vertical', () => {
      renderMenubar({ orientation: 'vertical' })
      const file = screen.getByRole('menuitem', { name: 'File' })
      const edit = screen.getByRole('menuitem', { name: 'Edit' })
      const view = screen.getByRole('menuitem', { name: 'View' })

      file.focus()
      fireEvent.keyDown(file, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(edit)

      fireEvent.keyDown(edit, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(view)

      fireEvent.keyDown(view, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(edit)
    })

    it('opens the menu with ArrowDown on horizontal trigger', () => {
      renderMenubar()
      const file = screen.getByRole('menuitem', { name: 'File' })
      file.focus()
      fireEvent.keyDown(file, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'New' })).toBeTruthy()
    })

    it('opens the menu with ArrowUp key on horizontal trigger', () => {
      renderMenubar()
      const file = screen.getByRole('menuitem', { name: 'File' })
      file.focus()
      fireEvent.keyDown(file, { key: 'ArrowUp' })
      expect(screen.getByRole('menuitem', { name: 'New' })).toBeTruthy()
    })

    it('opens the menu with ArrowRight key on vertical trigger', () => {
      renderMenubar({ orientation: 'vertical' })
      const file = screen.getByRole('menuitem', { name: 'File' })
      file.focus()
      fireEvent.keyDown(file, { key: 'ArrowRight' })
      expect(screen.getByRole('menuitem', { name: 'New' })).toBeTruthy()
    })

    it('closes open menu on Escape key', () => {
      renderMenubar()
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      expect(screen.getByRole('menuitem', { name: 'New' })).toBeTruthy()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menuitem', { name: 'New' })).toBeNull()
    })

    it('navigates within the open menu using ArrowDown and ArrowUp', () => {
      renderMenubar()
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      const menu = screen.getByRole('menu')
      const newItem = screen.getByRole('menuitem', { name: 'New' })
      const openItem = screen.getByRole('menuitem', { name: 'Open' })
      fireEvent.keyDown(menu, { key: 'ArrowDown' })
      expect(newItem.hasAttribute('data-highlighted')).toBe(true)
      fireEvent.keyDown(menu, { key: 'ArrowDown' })
      expect(openItem.hasAttribute('data-highlighted')).toBe(true)
      fireEvent.keyDown(menu, { key: 'ArrowUp' })
      expect(newItem.hasAttribute('data-highlighted')).toBe(true)
    })

    it('opens nested submenu with ArrowRight and closes with ArrowLeft', () => {
      renderMenubar()
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      const menu = screen.getByRole('menu')
      const share = screen.getByRole('menuitem', { name: 'Share' })
      fireEvent.click(share)
      const email = screen.getByRole('menuitem', { name: 'Email' })
      expect(email).toBeTruthy()

      fireEvent.keyDown(email, { key: 'ArrowLeft' })
      expect(screen.queryByRole('menuitem', { name: 'Email' })).toBeNull()
      expect(menu).toBeTruthy()
    })

    it('allows clicking a menu trigger then navigating between triggers with arrows after Escape', () => {
      renderMenubar()
      const file = screen.getByRole('menuitem', { name: 'File' })
      const edit = screen.getByRole('menuitem', { name: 'Edit' })
      fireEvent.click(file)
      fireEvent.keyDown(document, { key: 'Escape' })
      file.focus()
      fireEvent.keyDown(file, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(edit)
    })

    it('skips disabled triggers during keyboard navigation', () => {
      render(() => (
        <Menubar>
          <Menu.Root>
            <Menu.Trigger>First</Menu.Trigger>
          </Menu.Root>
          <Menu.Root disabled>
            <Menu.Trigger>Middle</Menu.Trigger>
          </Menu.Root>
          <Menu.Root>
            <Menu.Trigger>Last</Menu.Trigger>
          </Menu.Root>
        </Menubar>
      ))
      const first = screen.getByRole('menuitem', { name: 'First' })
      const last = screen.getByRole('menuitem', { name: 'Last' })
      first.focus()
      fireEvent.keyDown(first, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(last)
    })

    it('handles Home and End when vertical', () => {
      renderMenubar({ orientation: 'vertical' })
      const file = screen.getByRole('menuitem', { name: 'File' })
      const view = screen.getByRole('menuitem', { name: 'View' })
      file.focus()
      fireEvent.keyDown(file, { key: 'End' })
      expect(document.activeElement).toBe(view)
      fireEvent.keyDown(view, { key: 'Home' })
      expect(document.activeElement).toBe(file)
    })
  })

  describe('prop: loopFocus', () => {
    it('loops around to the first item after the last one when loopFocus is true (default)', () => {
      renderMenubar({ loopFocus: true })
      const file = screen.getByRole('menuitem', { name: 'File' })
      const view = screen.getByRole('menuitem', { name: 'View' })
      view.focus()
      fireEvent.keyDown(view, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(file)
    })

    it('loops around to the last item before the first one when loopFocus is true', () => {
      renderMenubar({ loopFocus: true })
      const file = screen.getByRole('menuitem', { name: 'File' })
      const view = screen.getByRole('menuitem', { name: 'View' })
      file.focus()
      fireEvent.keyDown(file, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(view)
    })

    it('stays on the last item when navigating beyond it if loopFocus is false', () => {
      renderMenubar({ loopFocus: false })
      const view = screen.getByRole('menuitem', { name: 'View' })
      view.focus()
      fireEvent.keyDown(view, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(view)
    })

    it('stays on the first item when navigating before it if loopFocus is false', () => {
      renderMenubar({ loopFocus: false })
      const file = screen.getByRole('menuitem', { name: 'File' })
      file.focus()
      fireEvent.keyDown(file, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(file)
    })

    it('respects loopFocus={false} in vertical orientation', () => {
      renderMenubar({ orientation: 'vertical', loopFocus: false })
      const file = screen.getByRole('menuitem', { name: 'File' })
      const view = screen.getByRole('menuitem', { name: 'View' })
      file.focus()
      fireEvent.keyDown(file, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(file)

      view.focus()
      fireEvent.keyDown(view, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(view)
    })
  })

  it('throws when the menubar context is missing', () => {
    function ContextConsumer() {
      useMenubarContext()
      return null
    }

    expect(() => render(() => <ContextConsumer />)).toThrow(/MenubarContext is missing/)
  })

  describe('prop: disabled', () => {
    it('disables menu items while the menubar is disabled', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menubar disabled>
          <Menu.Root open>
            <Menu.Trigger data-testid="file-trigger">File</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item data-testid="file-item" onClick={handleClick}>
                    Open
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ))

      const item = screen.getByTestId('file-item')
      expect(item.getAttribute('aria-disabled')).toBe('true')

      fireEvent.click(item)
      expect(handleClick).not.toHaveBeenCalled()
    })

    it('disables child menu triggers when menubar is disabled', () => {
      renderMenubar({ disabled: true })
      expect((screen.getByRole('menuitem', { name: 'File' }) as HTMLButtonElement).disabled).toBe(
        true,
      )
      expect((screen.getByRole('menuitem', { name: 'Edit' }) as HTMLButtonElement).disabled).toBe(
        true,
      )
      expect((screen.getByRole('menuitem', { name: 'View' }) as HTMLButtonElement).disabled).toBe(
        true,
      )
    })

    it('does not open child menus on click when menubar is disabled', () => {
      renderMenubar({ disabled: true })
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      expect(screen.queryByRole('menuitem', { name: 'New' })).toBeNull()
    })

    it('does not open child menus on keyboard activation when menubar is disabled', () => {
      renderMenubar({ disabled: true })
      const file = screen.getByRole('menuitem', { name: 'File' })
      fireEvent.keyDown(file, { key: 'Enter' })
      fireEvent.keyDown(file, { key: 'ArrowDown' })
      expect(screen.queryByRole('menuitem', { name: 'New' })).toBeNull()
    })

    it('toggles disabled reactively', () => {
      const [disabled, setDisabled] = createSignal(true)
      render(() => (
        <Menubar disabled={disabled()}>
          <Menu.Root>
            <Menu.Trigger>File</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>New</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ))

      const file = screen.getByRole('menuitem', { name: 'File' }) as HTMLButtonElement
      expect(file.disabled).toBe(true)

      setDisabled(false)
      flush()
      expect(file.disabled).toBe(false)
      fireEvent.click(file)
      expect(screen.getByRole('menuitem', { name: 'New' })).toBeTruthy()
    })

    it('calls onClick handler on menu item only when menubar is enabled', () => {
      const onSelect = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menubar>
          <Menu.Root>
            <Menu.Trigger>File</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item onClick={onSelect}>Save</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ))
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Save' }))
      expect(onSelect).toHaveBeenCalledTimes(1)
    })
  })

  describe('filterable menubar menus', () => {
    it('opens a Menu.FilterProvider menu inside Menubar', () => {
      render(() => (
        <Menubar>
          <Menu.FilterProvider>
            <Menu.Root>
              <Menu.Trigger>Commands</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input placeholder="Filter..." />
                    <Menu.List>
                      <Menu.Item>Open File</Menu.Item>
                      <Menu.Item>Close Tab</Menu.Item>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
        </Menubar>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Commands' }))
      expect(screen.getByPlaceholderText('Filter...')).toBeTruthy()
      expect(screen.getByRole('menuitem', { name: 'Open File' })).toBeTruthy()
    })
  })
})

describe('menubar Menu.Trigger press and touch cooldown contracts (C6)', () => {
  it('opens on primary mousedown, suppresses matching click, and honors preventBaseUIHandler', () => {
    let blockNext = true
    render(() => (
      <Menubar>
        <Menu.Root>
          <Menu.Trigger
            onMouseDown={(e) => {
              if (blockNext) {
                ;(e as MouseEvent & { preventBaseUIHandler?: () => void }).preventBaseUIHandler?.()
              }
            }}
          >
            File
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>New</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menubar>
    ))

    const fileBtn = screen.getByRole('menuitem', { name: 'File' })
    fireEvent.mouseDown(fileBtn, { button: 0 })
    expect(fileBtn.getAttribute('aria-expanded')).toBe('false')
    // Paired click after a vetoed mousedown must also be suppressed
    fireEvent.click(fileBtn, { detail: 1 })
    expect(fileBtn.getAttribute('aria-expanded')).toBe('false')

    blockNext = false
    fireEvent.mouseDown(fileBtn, { button: 0 })
    expect(fileBtn.getAttribute('aria-expanded')).toBe('true')
    // Matching click from the same press must not immediately close the menu
    fireEvent.click(fileBtn, { detail: 1 })
    expect(fileBtn.getAttribute('aria-expanded')).toBe('true')

    // Keyboard click (detail: 0) still toggles normally
    fireEvent.click(fileBtn, { detail: 0 })
    expect(fileBtn.getAttribute('aria-expanded')).toBe('false')
  })

  it('suppresses immediate touch click within 300ms after focus-open and allows closing after 310ms', () => {
    vi.useFakeTimers()
    try {
      render(() => (
        <Menubar>
          <Menu.Root>
            <Menu.Trigger>File</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>New</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <Menu.Root>
            <Menu.Trigger>Edit</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>Copy</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ))

      const fileBtn = screen.getByRole('menuitem', { name: 'File' })
      const editBtn = screen.getByRole('menuitem', { name: 'Edit' })

      fireEvent.mouseDown(fileBtn, { button: 0 })
      expect(fileBtn.getAttribute('aria-expanded')).toBe('true')

      // Touch-focusing Edit opens Edit via triggerFocus
      fireEvent.pointerDown(editBtn, { pointerType: 'touch' })
      fireEvent.focus(editBtn)
      expect(editBtn.getAttribute('aria-expanded')).toBe('true')

      // Immediate synthetic click at t=0 must NOT close Edit
      fireEvent.click(editBtn, { detail: 1 })
      expect(editBtn.getAttribute('aria-expanded')).toBe('true')

      // Touch click after 310ms SHOULD close Edit
      vi.advanceTimersByTime(310)
      fireEvent.pointerDown(editBtn, { pointerType: 'touch' })
      fireEvent.click(editBtn, { detail: 1 })
      expect(editBtn.getAttribute('aria-expanded')).toBe('false')
    } finally {
      vi.useRealTimers()
    }
  })

  it('opens closed menubar on real touch tap (pointerdown -> compat mousedown -> click) and closes after 340ms while preserving keyboard detail=0 within cooldown', () => {
    vi.useFakeTimers()
    try {
      render(() => (
        <Menubar>
          <Menu.Root>
            <Menu.Trigger>File</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>New</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ))

      const fileBtn = screen.getByRole('menuitem', { name: 'File' })
      expect(fileBtn.getAttribute('aria-expanded')).toBe('false')

      // Real touch first tap on closed Menubar: pointerdown(touch) -> compat mousedown -> click(detail=1)
      fireEvent.pointerDown(fileBtn, { pointerType: 'touch' })
      fireEvent.mouseDown(fileBtn, { button: 0 })
      fireEvent.click(fileBtn, { detail: 1 })
      expect(fileBtn.getAttribute('aria-expanded')).toBe('true')

      // Touch tap after 340ms closes the menu
      vi.advanceTimersByTime(340)
      fireEvent.pointerDown(fileBtn, { pointerType: 'touch' })
      fireEvent.mouseDown(fileBtn, { button: 0 })
      fireEvent.click(fileBtn, { detail: 1 })
      expect(fileBtn.getAttribute('aria-expanded')).toBe('false')

      // Re-open via touch, then keyboard detail=0 click within 300ms cooldown still closes
      fireEvent.pointerDown(fileBtn, { pointerType: 'touch' })
      fireEvent.focus(fileBtn)
      fireEvent.mouseDown(fileBtn, { button: 0 })
      fireEvent.click(fileBtn, { detail: 1 })
      expect(fileBtn.getAttribute('aria-expanded')).toBe('true')

      fireEvent.click(fileBtn, { detail: 0 })
      expect(fileBtn.getAttribute('aria-expanded')).toBe('false')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('vertical Menubar RTL keyboard and logical default side (C12)', () => {
  it('opens vertical menubar submenu on ArrowLeft in RTL and ignores ArrowRight, focusing first item', async () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <Menubar orientation="vertical">
          <Menu.Root>
            <Menu.Trigger>File</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner data-testid="v-menubar-pos">
                <Menu.Popup>
                  <Menu.Item>New</Menu.Item>
                  <Menu.Item>More</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      </DirectionProvider>
    ))

    const fileBtn = screen.getByRole('menuitem', { name: 'File' })
    fileBtn.focus()

    // Opposite arrow (ArrowRight in RTL) must not open
    fireEvent.keyDown(fileBtn, { key: 'ArrowRight' })
    expect(fileBtn.getAttribute('aria-expanded')).toBe('false')

    // Logical forward arrow (ArrowLeft in RTL) opens and focuses first enabled item
    fireEvent.keyDown(fileBtn, { key: 'ArrowLeft' })
    expect(fileBtn.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('v-menubar-pos').getAttribute('data-side')).toBe('inline-end')

    await vi.waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'New' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })
  })

  it('f10: ArrowRight navigates from File to Edit inside a ShadowRoot and inside a same-origin iframe', () => {
    // 1. ShadowRoot
    const host = document.createElement('div')
    document.body.append(host)
    const shadow = host.attachShadow({ mode: 'open' })
    const shadowContainer = document.createElement('div')
    shadow.append(shadowContainer)

    const { unmount: unmountShadow } = render(
      () => (
        <Menubar>
          <Menu.Root>
            <Menu.Trigger>File</Menu.Trigger>
          </Menu.Root>
          <Menu.Root>
            <Menu.Trigger>Edit</Menu.Trigger>
          </Menu.Root>
        </Menubar>
      ),
      { container: shadowContainer },
    )
    flush()

    const shadowTriggers = shadowContainer.querySelectorAll<HTMLElement>('[role="menuitem"]')
    expect(shadowTriggers).toHaveLength(2)
    shadowTriggers[0]!.focus()
    expect(shadow.activeElement).toBe(shadowTriggers[0])
    fireEvent.keyDown(shadowTriggers[0]!, { key: 'ArrowRight' })
    flush()
    expect(shadow.activeElement).toBe(shadowTriggers[1])
    unmountShadow()
    host.remove()

    // 2. Same-origin iframe
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    const iframeDoc = iframe.contentDocument!
    const iframeContainer = iframeDoc.createElement('div')
    iframeDoc.body.append(iframeContainer)

    const { unmount: unmountIframe } = render(
      () => (
        <Menubar>
          <Menu.Root>
            <Menu.Trigger>File</Menu.Trigger>
          </Menu.Root>
          <Menu.Root>
            <Menu.Trigger>Edit</Menu.Trigger>
          </Menu.Root>
        </Menubar>
      ),
      { container: iframeContainer },
    )
    flush()

    const iframeTriggers = iframeContainer.querySelectorAll<HTMLElement>('[role="menuitem"]')
    expect(iframeTriggers).toHaveLength(2)
    iframeTriggers[0]!.focus()
    expect(iframeDoc.activeElement).toBe(iframeTriggers[0])
    fireEvent.keyDown(iframeTriggers[0]!, { key: 'ArrowRight' })
    flush()
    expect(iframeDoc.activeElement).toBe(iframeTriggers[1])
    unmountIframe()
    iframe.remove()
  })
})

describe('<Menubar /> portal ownership and touch cooldown', () => {
  it('renders contained top-level portal ownership as an allowed menubar child', () => {
    render(() => (
      <Menubar>
        <Menu.Root>
          <Menu.Trigger data-testid="file-trigger">File</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner data-testid="file-menu">
              <Menu.Popup>
                <Menu.Item>New</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menubar>
    ))

    fireEvent.mouseDown(screen.getByTestId('file-trigger'), { button: 0 })
    flush()

    const portal = screen.getByTestId('file-menu').closest('[id^="menu-portal"]')
    expect(portal?.id).toBeTruthy()
    const owner = screen.getByRole('menubar').querySelector('span[aria-owns]')
    expect(owner?.getAttribute('role')).toBe('group')
    expect(owner?.getAttribute('aria-hidden')).toBeNull()
    expect(owner?.getAttribute('aria-owns')).toBe(portal?.id)
  })

  it('renders detached top-level portal ownership without an accessibility role', () => {
    const handle = Menu.createHandle()
    render(() => (
      <div>
        <Menubar>
          <Menu.Trigger handle={handle} data-testid="file-trigger">
            File
          </Menu.Trigger>
        </Menubar>
        <Menu.Root handle={handle}>
          <Menu.Portal>
            <Menu.Positioner data-testid="file-menu">
              <Menu.Popup>
                <Menu.Item>New</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    ))

    fireEvent.mouseDown(screen.getByTestId('file-trigger'), { button: 0 })
    flush()

    const portal = screen.getByTestId('file-menu').closest('[id^="menu-portal"]')
    const owner = document.querySelector('span[aria-owns]')
    expect(owner?.getAttribute('aria-owns')).toBe(portal?.id)
    expect(screen.getByRole('menubar').contains(owner)).toBe(false)
    expect(owner?.getAttribute('role')).toBeNull()
  })

  it('keeps a controlled menu open on a delayed touch click it ignores, until the cooldown ends', () => {
    vi.useFakeTimers()
    try {
      const onEditOpenChange = vi.fn<(open: boolean, reason: string) => void>()
      const [editOpen, setEditOpen] = createSignal(false)
      render(() => (
        <Menubar>
          <Menu.Root>
            <Menu.Trigger data-testid="file-trigger">File</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>Open</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <Menu.Root
            open={editOpen()}
            onOpenChange={(next, details) => {
              onEditOpenChange(next, details.reason)
              setEditOpen(next)
            }}
          >
            <Menu.Trigger data-testid="edit-trigger">Edit</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner data-testid="edit-menu">
                <Menu.Popup>
                  <Menu.Item>Copy</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ))
      fireEvent.mouseDown(screen.getByTestId('file-trigger'), { button: 0 })
      flush()
      const editTrigger = screen.getByTestId('edit-trigger')
      fireEvent.pointerDown(editTrigger, { pointerType: 'touch' })
      fireEvent.focus(editTrigger)
      flush()
      expect(onEditOpenChange).toHaveBeenLastCalledWith(true, 'trigger-focus')
      fireEvent.click(editTrigger, { detail: 1 })
      flush()
      expect(onEditOpenChange).toHaveBeenLastCalledWith(true, 'trigger-focus')
      expect(editTrigger.hasAttribute('data-popup-open')).toBe(true)
      vi.advanceTimersByTime(310)
      fireEvent.pointerDown(editTrigger, { pointerType: 'touch' })
      fireEvent.click(editTrigger, { detail: 1 })
      flush()
      expect(onEditOpenChange).toHaveBeenLastCalledWith(false, 'trigger-press')
      expect(screen.queryByTestId('edit-menu')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('closes on a touch item click immediately after focus opens another menu', () => {
    vi.useFakeTimers()
    try {
      render(() => (
        <Menubar>
          <Menu.Root>
            <Menu.Trigger data-testid="file-trigger">File</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>Open</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <Menu.Root>
            <Menu.Trigger data-testid="edit-trigger">Edit</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner data-testid="edit-menu">
                <Menu.Popup>
                  <Menu.Item data-testid="edit-item">Copy</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ))
      fireEvent.mouseDown(screen.getByTestId('file-trigger'), { button: 0 })
      flush()
      const editTrigger = screen.getByTestId('edit-trigger')
      fireEvent.pointerDown(editTrigger, { pointerType: 'touch' })
      fireEvent.focus(editTrigger)
      flush()
      expect(screen.getByTestId('edit-menu')).toBeTruthy()
      fireEvent.pointerDown(screen.getByTestId('edit-item'), { pointerType: 'touch' })
      fireEvent.click(screen.getByTestId('edit-item'), { detail: 1 })
      flush()
      vi.advanceTimersByTime(50)
      flush()
      expect(screen.queryByTestId('edit-menu')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps focus on an outside target when a triggerless menubar menu closes', () => {
    const [open, setOpen] = createSignal(true)
    render(() => (
      <div>
        <button data-testid="outside" type="button">
          Outside
        </button>
        <Menubar>
          <Menu.Root open={open()} onOpenChange={setOpen}>
            <Menu.Portal keepMounted>
              <Menu.Positioner>
                <Menu.Popup data-testid="triggerless-menu">
                  <Menu.Item>Item</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      </div>
    ))
    const outside = screen.getByTestId('outside')
    outside.focus()
    fireEvent.pointerDown(outside)
    flush()
    expect(screen.getByTestId('triggerless-menu').hasAttribute('data-open')).toBe(false)
    expect(document.activeElement).toBe(outside)
  })

  it('keeps the group instant type when a contained menu is opened with an arrow key', () => {
    renderMenubar()
    const fileTrigger = screen.getByRole('menuitem', { name: 'File' })
    fileTrigger.focus()
    fireEvent.keyDown(fileTrigger, { key: 'ArrowDown' })
    flush()
    expect(screen.getAllByRole('menu')[0]!.getAttribute('data-instant')).toBe('group')
  })
})
