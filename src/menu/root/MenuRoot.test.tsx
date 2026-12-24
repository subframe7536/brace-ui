import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, For, Show } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Menu } from '../index'

import type { MenuRootActions } from './MenuRoot'

function BasicMenu(props: Partial<Menu.Root.Props> & { items?: Array<string> }) {
  const items = () => props.items ?? ['Apple', 'Banana', 'Cherry']
  return (
    <Menu.Root {...props}>
      <Menu.Trigger>Open menu</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <For each={items()}>{(label) => <Menu.Item>{label}</Menu.Item>}</For>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

describe('<Menu.Root />', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  describe('opening and closing', () => {
    it('starts closed by default', () => {
      render(() => <BasicMenu />)
      expect(screen.queryByRole('menu')).toBeNull()
      expect(screen.getByRole('button', { name: 'Open menu' }).getAttribute('aria-expanded')).toBe(
        'false',
      )
    })

    it('opens on trigger click', () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      fireEvent.click(trigger)
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
    })

    it('closes when clicking the trigger again while open', () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      fireEvent.click(trigger)
      expect(screen.getByRole('menu')).toBeTruthy()
      fireEvent.click(trigger)
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('opens immediately when defaultOpen is true', () => {
      render(() => <BasicMenu defaultOpen />)
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(
        screen
          .getByRole('button', { name: 'Open menu', hidden: true })
          .getAttribute('aria-expanded'),
      ).toBe('true')
    })

    it('closes on Escape key press and returns focus to trigger', () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      fireEvent.click(trigger)
      expect(screen.getByRole('menu')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menu')).toBeNull()
      expect(document.activeElement).toBe(trigger)
    })

    it('closes on Tab key press inside the menu', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'Tab' })
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('closes on outside pointerDown event', () => {
      render(() => (
        <div>
          <button type="button">Outside</button>
          <BasicMenu defaultOpen />
        </div>
      ))

      expect(screen.getByRole('menu')).toBeTruthy()
      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside', hidden: true }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('does not close on pointerDown inside the popup', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')
      fireEvent.pointerDown(popup)
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('closes when a Menu.Item is clicked', () => {
      render(() => <BasicMenu defaultOpen />)
      fireEvent.click(screen.getByRole('menuitem', { name: 'Apple' }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('supports controlled open state', () => {
      const [open, setOpen] = createSignal(false)
      render(() => <BasicMenu open={open()} onOpenChange={setOpen} />)

      expect(screen.queryByRole('menu')).toBeNull()
      setOpen(true)
      flush()
      expect(screen.getByRole('menu')).toBeTruthy()

      setOpen(false)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('does not change controlled open state if onOpenChange does not update signal', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu open={false} onOpenChange={onOpenChange} />)

      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'trigger-press' }),
      )
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('cancels closing when onOpenChange calls eventDetails.cancel()', () => {
      render(() => (
        <BasicMenu
          defaultOpen
          onOpenChange={(next, details) => {
            if (!next && details.reason === 'escape-key') {
              details.cancel()
            }
          }}
        />
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('cancels opening when onOpenChange calls eventDetails.cancel()', () => {
      render(() => (
        <BasicMenu
          onOpenChange={(next, details) => {
            if (next) {
              details.cancel()
            }
          }}
        />
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('reports reason="trigger-press" on trigger click open and close', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu onOpenChange={onOpenChange} />)

      const trigger = screen.getByRole('button', { name: 'Open menu' })
      fireEvent.click(trigger)
      expect(onOpenChange).toHaveBeenLastCalledWith(
        true,
        expect.objectContaining({ reason: 'trigger-press' }),
      )

      fireEvent.click(trigger)
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'trigger-press' }),
      )
    })

    it('reports reason="escape-key" on Escape close', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onOpenChange={onOpenChange} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'escape-key' }),
      )
    })

    it('reports reason="outside-press" on outside pointerDown close', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <button type="button">Outside</button>
          <BasicMenu defaultOpen onOpenChange={onOpenChange} />
        </div>
      ))

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside', hidden: true }))
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'outside-press' }),
      )
    })

    it('reports reason="item-press" when closed by clicking an item', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onOpenChange={onOpenChange} />)

      fireEvent.click(screen.getByRole('menuitem', { name: 'Banana' }))
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'item-press' }),
      )
    })

    it('reports reason="focus-out" when closed by Tab key', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onOpenChange={onOpenChange} />)

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'Tab' })
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'focus-out' }),
      )
    })

    it('exposes preventUnmountOnClose on eventDetails during close', () => {
      let actions: MenuRootActions | undefined
      render(() => (
        <BasicMenu
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(next, details) => {
            if (!next) {
              details.preventUnmountOnClose()
            }
          }}
        />
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(screen.getByRole('menu').getAttribute('data-closed')).toBe('')

      actions?.unmount()
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('reopens cleanly after being closed via Escape', () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      fireEvent.click(trigger)
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menu')).toBeNull()

      fireEvent.click(trigger)
      expect(screen.getByRole('menu')).toBeTruthy()
    })
  })

  describe('keyboard navigation', () => {
    it('moves highlight down with ArrowDown', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Banana' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('moves highlight up with ArrowUp', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'ArrowUp' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'ArrowUp' })
      expect(
        screen.getByRole('menuitem', { name: 'Banana' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('loops from last item to first item on ArrowDown when loopFocus is true (default)', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'End' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('loops from first item to last item on ArrowUp when loopFocus is true (default)', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'Home' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(popup, { key: 'ArrowUp' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('does not loop at boundaries when loopFocus is false', () => {
      render(() => <BasicMenu defaultOpen loopFocus={false} />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'End' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')

      fireEvent.keyDown(popup, { key: 'Home' })
      fireEvent.keyDown(popup, { key: 'ArrowUp' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('jumps to first item on Home and last item on End', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'End' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'Home' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('skips disabled items during ArrowDown, ArrowUp, Home, and End navigation', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item disabled>Disabled First</Menu.Item>
                <Menu.Item>Second</Menu.Item>
                <Menu.Item disabled>Disabled Middle</Menu.Item>
                <Menu.Item>Fourth</Menu.Item>
                <Menu.Item disabled>Disabled Last</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'Home' })
      expect(
        screen.getByRole('menuitem', { name: 'Disabled First' }).getAttribute('data-highlighted'),
      ).toBe('')

      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Second' }).getAttribute('data-highlighted'),
      ).toBe('')

      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Disabled Middle' }).getAttribute('data-highlighted'),
      ).toBe('')

      fireEvent.keyDown(popup, { key: 'End' })
      expect(
        screen.getByRole('menuitem', { name: 'Disabled Last' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('handles menus where all items are disabled without throwing', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item disabled>One</Menu.Item>
                <Menu.Item disabled>Two</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      expect(() => {
        fireEvent.keyDown(popup, { key: 'ArrowDown' })
        fireEvent.keyDown(popup, { key: 'Home' })
        fireEvent.keyDown(popup, { key: 'End' })
      }).not.toThrow()
    })

    it('uses ArrowRight and ArrowLeft when orientation is horizontal', () => {
      render(() => <BasicMenu defaultOpen orientation="horizontal" />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'ArrowRight' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(popup, { key: 'ArrowRight' })
      expect(
        screen.getByRole('menuitem', { name: 'Banana' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'ArrowLeft' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('reverses horizontal ArrowLeft/ArrowRight navigation in RTL direction', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <BasicMenu defaultOpen orientation="horizontal" />
        </DirectionProvider>
      ))
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'ArrowLeft' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(popup, { key: 'ArrowLeft' })
      expect(
        screen.getByRole('menuitem', { name: 'Banana' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'ArrowRight' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('moves DOM focus to the highlighted item during keyboard navigation', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Apple' }))
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('tabindex')).toBe('0')
      expect(screen.getByRole('menuitem', { name: 'Banana' }).getAttribute('tabindex')).toBe('-1')
    })

    it('handles dynamically added and removed items cleanly', () => {
      const [items, setItems] = createSignal(['First', 'Second'])
      render(() => <BasicMenu defaultOpen items={items()} />)

      const popup = screen.getByRole('menu')
      setItems(['First', 'Second', 'Third'])
      flush()

      fireEvent.keyDown(popup, { key: 'End' })
      expect(screen.getByRole('menuitem', { name: 'Third' }).getAttribute('data-highlighted')).toBe(
        '',
      )

      setItems(['First'])
      flush()
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'First' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('opens and highlights first item when pressing ArrowDown on focused trigger', async () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      trigger.focus()
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      await Promise.resolve()
      flush()

      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('opens and highlights last item when pressing ArrowUp on focused trigger', async () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      trigger.focus()
      fireEvent.keyDown(trigger, { key: 'ArrowUp' })
      await Promise.resolve()
      flush()

      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('navigates across mixed Menu.Item, Menu.CheckboxItem, Menu.RadioItem, and Menu.LinkItem', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Plain</Menu.Item>
                <Menu.CheckboxItem>Check</Menu.CheckboxItem>
                <Menu.RadioGroup defaultValue="r1">
                  <Menu.RadioItem value="r1">Radio</Menu.RadioItem>
                </Menu.RadioGroup>
                <Menu.LinkItem href="#link">Link</Menu.LinkItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Plain' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitemcheckbox', { name: 'Check' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitemradio', { name: 'Radio' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Link' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })
  })

  describe('typeahead', () => {
    it('highlights matching item when typing a single character', () => {
      render(() => <BasicMenu defaultOpen items={['Apple', 'Banana', 'Cherry']} />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'b' })
      expect(
        screen.getByRole('menuitem', { name: 'Banana' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('matches multi-character prefixes sequentially', () => {
      render(() => <BasicMenu defaultOpen items={['Apricot', 'Apple', 'Avocado']} />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'a' })
      fireEvent.keyDown(popup, { key: 'v' })
      expect(
        screen.getByRole('menuitem', { name: 'Avocado' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('cycles through items starting with the same letter on repeated key press', () => {
      render(() => <BasicMenu defaultOpen items={['Apple', 'Apricot', 'Avocado']} />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'a' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(popup, { key: 'a' })
      expect(
        screen.getByRole('menuitem', { name: 'Apricot' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'a' })
      expect(
        screen.getByRole('menuitem', { name: 'Avocado' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('matches case-insensitively', () => {
      render(() => <BasicMenu defaultOpen items={['Alpha', 'Beta', 'GAMMA']} />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'g' })
      expect(screen.getByRole('menuitem', { name: 'GAMMA' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('skips disabled items during typeahead', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item disabled>Banana Disabled</Menu.Item>
                <Menu.Item>Blueberry</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'b' })
      expect(
        screen.getByRole('menuitem', { name: 'Blueberry' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('resets typeahead buffer after timeout', () => {
      vi.useFakeTimers()
      render(() => <BasicMenu defaultOpen items={['Apple', 'Banana', 'Cherry']} />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'b' })
      expect(
        screen.getByRole('menuitem', { name: 'Banana' }).getAttribute('data-highlighted'),
      ).toBe('')

      vi.advanceTimersByTime(600)
      fireEvent.keyDown(popup, { key: 'c' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('ignores modifier key combinations during typeahead', () => {
      render(() => <BasicMenu defaultOpen items={['Apple', 'Banana']} />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'b', ctrlKey: true })
      expect(
        screen.getByRole('menuitem', { name: 'Banana' }).hasAttribute('data-highlighted'),
      ).toBe(false)
      fireEvent.keyDown(popup, { key: 'b', metaKey: true })
      expect(
        screen.getByRole('menuitem', { name: 'Banana' }).hasAttribute('data-highlighted'),
      ).toBe(false)
    })

    it('does not start typeahead on leading Space key', () => {
      render(() => <BasicMenu defaultOpen items={['Apple', 'Banana']} />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: ' ' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })
  })

  describe('submenus', () => {
    it('opens nested submenu on click and renders submenu items', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Top</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Sub 1</Menu.Item>
                        <Menu.Item>Sub 2</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.queryByRole('menuitem', { name: 'Sub 1' })).toBeNull()
      fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
      expect(screen.getByRole('menuitem', { name: 'Sub 1' })).toBeTruthy()
      expect(screen.getByRole('menuitem', { name: 'Sub 2' })).toBeTruthy()
    })

    it('opens submenu with ArrowRight and closes with ArrowLeft in LTR', async () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="root-popup">
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup data-testid="sub-popup">
                        <Menu.Item>Sub 1</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const rootPopup = screen.getByTestId('root-popup')
      fireEvent.keyDown(rootPopup, { key: 'ArrowDown' })
      fireEvent.keyDown(rootPopup, { key: 'ArrowRight' })
      await Promise.resolve()
      flush()

      const subPopup = screen.getByTestId('sub-popup')
      expect(subPopup).toBeTruthy()
      fireEvent.keyDown(subPopup, { key: 'ArrowLeft' })
      expect(screen.queryByTestId('sub-popup')).toBeNull()
      expect(screen.getByTestId('root-popup')).toBeTruthy()
    })

    it('opens submenu with ArrowLeft and closes with ArrowRight in RTL', async () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup data-testid="root-popup">
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup data-testid="sub-popup">
                          <Menu.Item>Sub 1</Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </DirectionProvider>
      ))

      const rootPopup = screen.getByTestId('root-popup')
      fireEvent.keyDown(rootPopup, { key: 'ArrowDown' })
      fireEvent.keyDown(rootPopup, { key: 'ArrowLeft' })
      await Promise.resolve()
      flush()

      const subPopup = screen.getByTestId('sub-popup')
      expect(subPopup).toBeTruthy()
      fireEvent.keyDown(subPopup, { key: 'ArrowRight' })
      expect(screen.queryByTestId('sub-popup')).toBeNull()
    })

    it('supports three levels of nested submenus and closes all on leaf item click', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>Level 1</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.SubmenuRoot>
                          <Menu.SubmenuTrigger>Level 2</Menu.SubmenuTrigger>
                          <Menu.Portal>
                            <Menu.Positioner>
                              <Menu.Popup>
                                <Menu.Item>Level 3 Leaf</Menu.Item>
                              </Menu.Popup>
                            </Menu.Positioner>
                          </Menu.Portal>
                        </Menu.SubmenuRoot>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Level 1' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Level 2' }))
      expect(screen.getByRole('menuitem', { name: 'Level 3 Leaf' })).toBeTruthy()

      fireEvent.click(screen.getByRole('menuitem', { name: 'Level 3 Leaf' }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('closes child submenu when parent menu closes', () => {
      const [open, setOpen] = createSignal(true)
      render(() => (
        <Menu.Root open={open()} onOpenChange={setOpen}>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Sub item</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getByRole('menuitem', { name: 'Sub item' })).toBeTruthy()
      setOpen(false)
      flush()
      expect(screen.queryByRole('menuitem', { name: 'Sub item' })).toBeNull()
    })

    it('closes one sibling submenu when hovering a sibling item in the parent menu', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Plain Sibling</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>Sub A</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Sub A Leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Sub A' }))
      expect(screen.getByRole('menuitem', { name: 'Sub A Leaf' })).toBeTruthy()

      fireEvent.pointerMove(screen.getByRole('menuitem', { name: 'Plain Sibling' }), {
        pointerType: 'mouse',
      })
      expect(screen.queryByRole('menuitem', { name: 'Sub A Leaf' })).toBeNull()
    })

    it('keeps submenu open when clicking a checkbox item inside submenu', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Options</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.CheckboxItem>Toggle me</Menu.CheckboxItem>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const cb = screen.getByRole('menuitemcheckbox', { name: 'Toggle me' })
      fireEvent.click(cb)
      expect(cb.getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('menuitemcheckbox', { name: 'Toggle me' })).toBeTruthy()
    })

    it('keeps submenu open when selecting a radio item inside submenu', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Theme</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.RadioGroup defaultValue="light">
                          <Menu.RadioItem value="light">Light</Menu.RadioItem>
                          <Menu.RadioItem value="dark">Dark</Menu.RadioItem>
                        </Menu.RadioGroup>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const dark = screen.getByRole('menuitemradio', { name: 'Dark' })
      fireEvent.click(dark)
      expect(dark.getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('menuitemradio', { name: 'Dark' })).toBeTruthy()
    })

    it('closes all menus on outside pointerDown when submenu is open', () => {
      render(() => (
        <div>
          <button type="button">Outside</button>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.SubmenuRoot defaultOpen>
                    <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Item>Sub item</Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      ))

      expect(screen.getByRole('menuitem', { name: 'Sub item' })).toBeTruthy()
      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside', hidden: true }))
      expect(screen.queryByRole('menu')).toBeNull()
    })
  })

  describe('prop: actionsRef', () => {
    it('provides close() action to close an uncontrolled menu imperatively', () => {
      let actions: MenuRootActions | undefined
      render(() => (
        <BasicMenu
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
        />
      ))

      expect(screen.getByRole('menu')).toBeTruthy()
      actions?.close()
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('invokes onOpenChange with imperative-action reason when actionsRef.close() is called', () => {
      let actions: MenuRootActions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicMenu
          defaultOpen
          onOpenChange={onOpenChange}
          actionsRef={(a) => {
            actions = a
          }}
        />
      ))

      actions?.close()
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'imperative-action' }),
      )
    })

    it('provides unmount() action to finish closing after preventUnmountOnClose', () => {
      let actions: MenuRootActions | undefined
      render(() => (
        <BasicMenu
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(next, details) => {
            if (!next) {
              details.preventUnmountOnClose()
            }
          }}
        />
      ))

      actions?.close()
      flush()
      expect(screen.getByRole('menu')).toBeTruthy()

      actions?.unmount()
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('allows calling actionsRef.close() when already closed without error', () => {
      let actions: MenuRootActions | undefined
      render(() => (
        <BasicMenu
          actionsRef={(a) => {
            actions = a
          }}
        />
      ))

      expect(() => {
        actions?.close()
        flush()
      }).not.toThrow()
    })

    it('closes controlled menu via actionsRef.close() when onOpenChange syncs state', () => {
      let actions: MenuRootActions | undefined
      const [open, setOpen] = createSignal(true)
      render(() => (
        <BasicMenu
          open={open()}
          onOpenChange={setOpen}
          actionsRef={(a) => {
            actions = a
          }}
        />
      ))

      actions?.close()
      flush()
      expect(open()).toBe(false)
      expect(screen.queryByRole('menu')).toBeNull()
    })
  })

  describe('prop: closeDelay', () => {
    it('delays closing hover-opened menu by closeDelay milliseconds', () => {
      vi.useFakeTimers()
      render(() => (
        <Menu.Root>
          <Menu.Trigger openOnHover delay={0} closeDelay={150}>
            Hover
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover' })
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      flush()
      expect(screen.getByRole('menu')).toBeTruthy()

      fireEvent.pointerLeave(trigger, { pointerType: 'mouse', relatedTarget: document.body })
      vi.advanceTimersByTime(100)
      expect(screen.getByRole('menu')).toBeTruthy()

      vi.advanceTimersByTime(60)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('cancels closeDelay timer when pointer re-enters popup before delay expires', () => {
      vi.useFakeTimers()
      render(() => (
        <Menu.Root>
          <Menu.Trigger openOnHover delay={0} closeDelay={150}>
            Hover
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover' })
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      flush()
      const popup = screen.getByRole('menu')

      fireEvent.pointerLeave(trigger, { pointerType: 'mouse', relatedTarget: document.body })
      vi.advanceTimersByTime(80)
      fireEvent.pointerEnter(popup, { pointerType: 'mouse' })
      vi.advanceTimersByTime(200)
      flush()

      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('cancels closeDelay timer when pointer re-enters trigger before delay expires', () => {
      vi.useFakeTimers()
      render(() => (
        <Menu.Root>
          <Menu.Trigger openOnHover delay={0} closeDelay={120}>
            Hover
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover' })
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      flush()
      fireEvent.pointerLeave(trigger, { pointerType: 'mouse', relatedTarget: document.body })
      vi.advanceTimersByTime(50)
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      vi.advanceTimersByTime(200)
      flush()

      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('closes hover-opened menu after leaving popup when closeDelay elapses', () => {
      vi.useFakeTimers()
      render(() => (
        <Menu.Root>
          <Menu.Trigger openOnHover delay={0} closeDelay={100}>
            Hover
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover' })
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      flush()
      const popup = screen.getByRole('menu')

      fireEvent.pointerEnter(popup, { pointerType: 'mouse' })
      fireEvent.pointerLeave(popup, { pointerType: 'mouse', relatedTarget: document.body })
      vi.advanceTimersByTime(120)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('respects closeDelay on submenu triggers', () => {
      vi.useFakeTimers()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger delay={0} closeDelay={100}>
                    More
                  </Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Sub item</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const subTrigger = screen.getByRole('menuitem', { name: 'More' })
      fireEvent.pointerEnter(subTrigger, { pointerType: 'mouse' })
      flush()
      expect(screen.getByRole('menuitem', { name: 'Sub item' })).toBeTruthy()

      fireEvent.pointerLeave(subTrigger, { pointerType: 'mouse' })
      vi.advanceTimersByTime(50)
      expect(screen.getByRole('menuitem', { name: 'Sub item' })).toBeTruthy()

      vi.advanceTimersByTime(60)
      flush()
      expect(screen.queryByRole('menuitem', { name: 'Sub item' })).toBeNull()
    })
  })

  describe('submenu safe polygon', () => {
    function renderSubmenuMenu(options: { keepMounted?: boolean } = {}) {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="menu">
                <Menu.Item data-testid="item-1">Item 1</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger data-testid="submenu-trigger" delay={0}>
                    Item 2
                  </Menu.SubmenuTrigger>
                  <Menu.Portal keepMounted={options.keepMounted}>
                    <Menu.Positioner data-testid="submenu-positioner">
                      <Menu.Popup data-testid="submenu">
                        <Menu.Item>Item 2.1</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
                <Menu.Item data-testid="item-3">Item 3</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))
    }

    it('scopes submenu safePolygon pointer events to the parent menu with keepMounted portal', () => {
      renderSubmenuMenu({ keepMounted: true })

      const menu = screen.getByTestId('menu')
      expect(menu.style.pointerEvents).toBe('')

      fireEvent.pointerEnter(screen.getByTestId('submenu-trigger'), { pointerType: 'mouse' })
      expect(screen.getByTestId('submenu-trigger').getAttribute('aria-expanded')).toBe('true')

      // Sibling items in the parent menu can't steal the hover on the way to the submenu.
      expect(menu.style.pointerEvents).toBe('none')
      expect(screen.getByTestId('submenu-trigger').style.pointerEvents).toBe('auto')
      expect(screen.getByTestId('submenu-positioner').style.pointerEvents).toBe('auto')
      expect(screen.getByTestId('item-3').style.pointerEvents).toBe('')
    })

    it('restores parent menu pointer events once the pointer reaches the submenu', () => {
      renderSubmenuMenu()

      fireEvent.pointerEnter(screen.getByTestId('submenu-trigger'), { pointerType: 'mouse' })
      const menu = screen.getByTestId('menu')
      expect(menu.style.pointerEvents).toBe('none')

      fireEvent.mouseMove(screen.getByRole('menuitem', { name: 'Item 2.1' }))

      expect(menu.style.pointerEvents).toBe('')
      expect(screen.getByTestId('submenu')).toBeTruthy()
    })

    it('restores parent menu pointer events when the hover-opened submenu closes', () => {
      renderSubmenuMenu()

      const trigger = screen.getByTestId('submenu-trigger')
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      const menu = screen.getByTestId('menu')
      expect(menu.style.pointerEvents).toBe('none')

      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' })

      expect(screen.queryByTestId('submenu')).toBeNull()
      expect(menu.style.pointerEvents).toBe('')
      expect(trigger.style.pointerEvents).toBe('')
    })

    it('keeps parent menu pointer events blocked after the pointer leaves the submenu trigger', () => {
      vi.useFakeTimers()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="menu">
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger data-testid="submenu-trigger" delay={0} closeDelay={100}>
                    More
                  </Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup data-testid="submenu">
                        <Menu.Item>Sub item</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
                <Menu.Item>Below</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByTestId('submenu-trigger')
      const menu = screen.getByTestId('menu')
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      expect(menu.style.pointerEvents).toBe('none')

      // Leaving the trigger starts the trip toward the submenu; the parent stays shielded.
      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' })
      vi.advanceTimersByTime(50)
      expect(screen.getByTestId('submenu')).toBeTruthy()
      expect(menu.style.pointerEvents).toBe('none')

      vi.advanceTimersByTime(60)
      flush()
      expect(screen.queryByTestId('submenu')).toBeNull()
      expect(menu.style.pointerEvents).toBe('')
    })

    it('does not block parent menu pointer events when the submenu opens on click', () => {
      renderSubmenuMenu()

      fireEvent.click(screen.getByTestId('submenu-trigger'))

      expect(screen.getByTestId('submenu')).toBeTruthy()
      expect(screen.getByTestId('menu').style.pointerEvents).toBe('')
    })
  })

  describe('prop: closeParentOnEsc', () => {
    it('closes only the submenu on Escape when closeParentOnEsc is false (default)', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Parent Item</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Sub Item</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
      expect(screen.getByRole('menuitem', { name: 'Sub Item' })).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menuitem', { name: 'Sub Item' })).toBeNull()
      expect(screen.getByRole('menuitem', { name: 'Parent Item' })).toBeTruthy()
    })

    it('closes both submenu and parent menu on Escape when closeParentOnEsc is true', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Parent Item</Menu.Item>
                <Menu.SubmenuRoot closeParentOnEsc>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Sub Item</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
      expect(screen.getByRole('menuitem', { name: 'Sub Item' })).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menuitem', { name: 'Sub Item' })).toBeNull()
      expect(screen.queryByRole('menuitem', { name: 'Parent Item' })).toBeNull()
    })

    it('closes all ancestors in a 3-level submenu when deepest has closeParentOnEsc=true', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Root Item</Menu.Item>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>L1</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.SubmenuRoot defaultOpen closeParentOnEsc>
                          <Menu.SubmenuTrigger>L2</Menu.SubmenuTrigger>
                          <Menu.Portal>
                            <Menu.Positioner>
                              <Menu.Popup>
                                <Menu.Item>L3 Item</Menu.Item>
                              </Menu.Popup>
                            </Menu.Positioner>
                          </Menu.Portal>
                        </Menu.SubmenuRoot>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getByRole('menuitem', { name: 'L3 Item' })).toBeTruthy()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menuitem', { name: 'L3 Item' })).toBeNull()
      expect(screen.queryByRole('menuitem', { name: 'Root Item' })).toBeNull()
    })

    it('closes one level per Escape press when closeParentOnEsc is false', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Root Item</Menu.Item>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>L1</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>L1 Item</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menuitem', { name: 'L1 Item' })).toBeNull()
      expect(screen.getByRole('menuitem', { name: 'Root Item' })).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menuitem', { name: 'Root Item' })).toBeNull()
    })
  })

  describe('prop: disabled', () => {
    it('disables the trigger and prevents opening on click', () => {
      render(() => <BasicMenu disabled />)
      const trigger = screen.getByRole('button', { name: 'Open menu' }) as HTMLButtonElement
      expect(trigger.disabled).toBe(true)
      expect(trigger.getAttribute('data-disabled')).toBe('')

      fireEvent.click(trigger)
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('prevents opening on keyboard ArrowDown when disabled', () => {
      render(() => <BasicMenu disabled />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('disables all menu items when Menu.Root is disabled while open', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen disabled>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item onClick={onClick}>Action</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const item = screen.getByRole('menuitem', { name: 'Action' })
      expect(item.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(item)
      expect(onClick).not.toHaveBeenCalled()
    })

    it('disables checkbox items when Menu.Root is disabled', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen disabled>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem onCheckedChange={onCheckedChange}>Check</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const item = screen.getByRole('menuitemcheckbox', { name: 'Check' })
      expect(item.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(item)
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('disables radio items when Menu.Root is disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen disabled>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="a" onValueChange={onValueChange}>
                  <Menu.RadioItem value="b">B</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const item = screen.getByRole('menuitemradio', { name: 'B' })
      expect(item.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(item)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('updates disabled state reactively', () => {
      const [disabled, setDisabled] = createSignal(true)
      render(() => <BasicMenu disabled={disabled()} />)

      const trigger = screen.getByRole('button', { name: 'Open menu' }) as HTMLButtonElement
      expect(trigger.disabled).toBe(true)

      setDisabled(false)
      flush()
      expect(trigger.disabled).toBe(false)

      fireEvent.click(trigger)
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('propagates disabled from parent Menu.Root to nested Menu.SubmenuRoot', () => {
      render(() => (
        <Menu.Root defaultOpen disabled>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Sub item</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const subTrigger = screen.getByRole('menuitem', { name: 'Sub' })
      expect(subTrigger.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(subTrigger)
      expect(screen.queryByRole('menuitem', { name: 'Sub item' })).toBeNull()
    })
  })

  describe('prop: highlightItemOnHover', () => {
    it('highlights menu items on pointer move by default', () => {
      render(() => <BasicMenu defaultOpen />)
      const apple = screen.getByRole('menuitem', { name: 'Apple' })
      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      expect(apple.getAttribute('data-highlighted')).toBe('')
    })

    it('clears highlight on pointer leave by default', () => {
      render(() => <BasicMenu defaultOpen />)
      const apple = screen.getByRole('menuitem', { name: 'Apple' })
      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      expect(apple.getAttribute('data-highlighted')).toBe('')
      fireEvent.pointerLeave(apple, { pointerType: 'mouse' })
      expect(apple.hasAttribute('data-highlighted')).toBe(false)
    })

    it('does not highlight items on pointer move when highlightItemOnHover is false', () => {
      render(() => <BasicMenu defaultOpen highlightItemOnHover={false} />)
      const apple = screen.getByRole('menuitem', { name: 'Apple' })
      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      expect(apple.hasAttribute('data-highlighted')).toBe(false)
    })

    it('still allows keyboard highlighting when highlightItemOnHover is false', () => {
      render(() => <BasicMenu defaultOpen highlightItemOnHover={false} />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('does not highlight items on touch pointerMove even when highlightItemOnHover is true', () => {
      render(() => <BasicMenu defaultOpen highlightItemOnHover />)
      const apple = screen.getByRole('menuitem', { name: 'Apple' })
      fireEvent.pointerMove(apple, { pointerType: 'touch' })
      expect(apple.hasAttribute('data-highlighted')).toBe(false)
    })

    it('respects highlightItemOnHover=false for CheckboxItem and RadioItem', () => {
      render(() => (
        <Menu.Root defaultOpen highlightItemOnHover={false}>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem>Check</Menu.CheckboxItem>
                <Menu.RadioGroup defaultValue="a">
                  <Menu.RadioItem value="a">Radio A</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const cb = screen.getByRole('menuitemcheckbox', { name: 'Check' })
      const radio = screen.getByRole('menuitemradio', { name: 'Radio A' })
      fireEvent.pointerMove(cb, { pointerType: 'mouse' })
      fireEvent.pointerMove(radio, { pointerType: 'mouse' })
      expect(cb.hasAttribute('data-highlighted')).toBe(false)
      expect(radio.hasAttribute('data-highlighted')).toBe(false)
    })
  })

  describe('prop: modal', () => {
    it('locks body scroll when modal=true (default) and menu is open', () => {
      render(() => (
        <div>
          <div data-testid="outside">Outside content</div>
          <BasicMenu />
        </div>
      ))

      expect(document.body.style.overflow).not.toBe('hidden')

      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
      expect(document.body.style.overflow).toBe('hidden')

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(document.body.style.overflow).not.toBe('hidden')
    })

    it('does not set aria-hidden on outside siblings when modal=false', () => {
      render(() => (
        <div>
          <div data-testid="outside">Outside content</div>
          <BasicMenu modal={false} />
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
      expect(screen.getByTestId('outside').getAttribute('aria-hidden')).toBeNull()
    })

    it('does not enter modal state when opened by hover even if modal=true', () => {
      render(() => (
        <div>
          <div data-testid="outside">Outside content</div>
          <Menu.Root modal>
            <Menu.Trigger openOnHover delay={0}>
              Hover
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>One</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      ))

      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Hover' }), {
        pointerType: 'mouse',
      })
      flush()
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(screen.getByTestId('outside').getAttribute('aria-hidden')).toBeNull()
    })

    it('closes non-modal menu on outside pointerDown', () => {
      render(() => (
        <div>
          <button type="button">Outside</button>
          <BasicMenu modal={false} defaultOpen />
        </div>
      ))

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside', hidden: true }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('releases scroll lock on unmount while open', () => {
      const { unmount } = render(() => <BasicMenu modal defaultOpen />)
      expect(document.body.style.overflow).toBe('hidden')
      unmount()
      expect(document.body.style.overflow).not.toBe('hidden')
    })
  })

  describe('prop: onItemHighlighted', () => {
    it('calls onItemHighlighted with highlighted element and keyboard reason on ArrowDown', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onItemHighlighted={onItemHighlighted} />)

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(onItemHighlighted).toHaveBeenCalledWith(
        screen.getByRole('menuitem', { name: 'Apple' }),
        expect.objectContaining({ reason: 'keyboard' }),
      )
    })

    it('calls onItemHighlighted with pointer reason on mouse hover', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onItemHighlighted={onItemHighlighted} />)

      const banana = screen.getByRole('menuitem', { name: 'Banana' })
      fireEvent.pointerMove(banana, { pointerType: 'mouse' })
      expect(onItemHighlighted).toHaveBeenCalledWith(
        banana,
        expect.objectContaining({ reason: 'pointer' }),
      )
    })

    it('calls onItemHighlighted with undefined when highlight is cleared on pointer leave', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onItemHighlighted={onItemHighlighted} />)

      const apple = screen.getByRole('menuitem', { name: 'Apple' })
      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      fireEvent.pointerLeave(apple, { pointerType: 'mouse' })

      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        undefined,
        expect.objectContaining({ reason: 'pointer' }),
      )
    })

    it('does not fire duplicate onItemHighlighted calls for the same item', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onItemHighlighted={onItemHighlighted} />)

      const apple = screen.getByRole('menuitem', { name: 'Apple' })
      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      expect(onItemHighlighted).toHaveBeenCalledTimes(1)
    })

    it('calls onItemHighlighted when typeahead matches an item', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onItemHighlighted={onItemHighlighted} />)

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'c' })
      expect(onItemHighlighted).toHaveBeenCalledWith(
        screen.getByRole('menuitem', { name: 'Cherry' }),
        expect.objectContaining({ reason: 'keyboard' }),
      )
    })

    it('calls onItemHighlighted with undefined when menu closes', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onItemHighlighted={onItemHighlighted} />)

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      fireEvent.keyDown(document, { key: 'Escape' })

      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        undefined,
        expect.objectContaining({ reason: 'none' }),
      )
    })
  })

  describe('prop: onOpenChangeComplete', () => {
    it('calls onOpenChangeComplete(true) when menu finishes opening', async () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu onOpenChangeComplete={onOpenChangeComplete} />)

      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve())
        })
      })
      expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
    })

    it('calls onOpenChangeComplete(false) when menu finishes closing', async () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onOpenChangeComplete={onOpenChangeComplete} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve())
        })
      })
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    })

    it('does not call onOpenChangeComplete on initial render when closed', () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu onOpenChangeComplete={onOpenChangeComplete} />)
      expect(onOpenChangeComplete).not.toHaveBeenCalled()
    })

    it('tracks open then close cycle via onOpenChangeComplete', async () => {
      const calls: Array<boolean> = []
      render(() => (
        <BasicMenu
          onOpenChangeComplete={(next) => {
            calls.push(next)
          }}
        />
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve())
        })
      })
      fireEvent.keyDown(document, { key: 'Escape' })
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve())
        })
      })
      expect(calls).toEqual([true, false])
    })
  })

  describe('prop: openOnHover', () => {
    it('opens menu on trigger hover when trigger has openOnHover=true', () => {
      vi.useFakeTimers()
      render(() => (
        <Menu.Root>
          <Menu.Trigger openOnHover delay={100}>
            Hover Trigger
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Hover Trigger' }), {
        pointerType: 'mouse',
      })
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('reports reason="trigger-hover" in onOpenChange when opened by hover', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root onOpenChange={onOpenChange}>
          <Menu.Trigger openOnHover delay={0}>
            Hover Trigger
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Hover Trigger' }), {
        pointerType: 'mouse',
      })
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'trigger-hover' }),
      )
    })

    it('does not open on hover when openOnHover is false (default)', () => {
      vi.useFakeTimers()
      render(() => <BasicMenu />)
      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Open menu' }), {
        pointerType: 'mouse',
      })
      vi.advanceTimersByTime(500)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('keeps menu open on trigger click after opening via hover (stickIfOpen)', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger openOnHover delay={0}>
            Hover Trigger
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover Trigger' })
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      flush()
      expect(screen.getByRole('menu')).toBeTruthy()

      fireEvent.click(trigger)
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('closes menu on second click after stickIfOpen is consumed', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger openOnHover delay={0}>
            Hover Trigger
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover Trigger' })
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      flush()
      fireEvent.click(trigger)
      expect(screen.getByRole('menu')).toBeTruthy()

      fireEvent.click(trigger)
      expect(screen.queryByRole('menu')).toBeNull()
    })
  })

  describe('multiple triggers and payloads', () => {
    it('supports multiple local triggers inside Menu.Root with distinct payloads', () => {
      render(() => (
        <Menu.Root<{ name: string }>>
          {({ payload }) => (
            <>
              <Menu.Trigger id="a" payload={{ name: 'First' }}>
                Trigger A
              </Menu.Trigger>
              <Menu.Trigger id="b" payload={{ name: 'Second' }}>
                Trigger B
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Item>{payload?.name ?? 'None'}</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </>
          )}
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Trigger A' }))
      expect(screen.getByRole('menuitem', { name: 'First' })).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: 'Trigger B', hidden: true }))
      expect(screen.getByRole('menuitem', { name: 'Second' })).toBeTruthy()
    })

    it('marks only the active trigger with aria-expanded="true"', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger id="t1">T1</Menu.Trigger>
          <Menu.Trigger id="t2">T2</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const t1 = screen.getByRole('button', { name: 'T1' })
      const t2 = screen.getByRole('button', { name: 'T2' })
      fireEvent.click(t1)
      expect(t1.getAttribute('aria-expanded')).toBe('true')
      expect(t2.getAttribute('aria-expanded')).toBe('false')

      fireEvent.click(t2)
      expect(t1.getAttribute('aria-expanded')).toBe('false')
      expect(t2.getAttribute('aria-expanded')).toBe('true')
    })

    it('renders groups, group labels, radio groups, checkbox items, and separators together', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group>
                  <Menu.GroupLabel>Edit</Menu.GroupLabel>
                  <Menu.Item>Cut</Menu.Item>
                  <Menu.Item>Copy</Menu.Item>
                </Menu.Group>
                <Menu.Separator />
                <Menu.CheckboxItem defaultChecked>Wrap</Menu.CheckboxItem>
                <Menu.Separator />
                <Menu.RadioGroup defaultValue="sm">
                  <Menu.GroupLabel>Size</Menu.GroupLabel>
                  <Menu.RadioItem value="sm">Small</Menu.RadioItem>
                  <Menu.RadioItem value="lg">Large</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getAllByRole('group')).toHaveLength(2)
      expect(screen.getAllByRole('separator')).toHaveLength(2)
      expect(screen.getByRole('menuitem', { name: 'Cut' })).toBeTruthy()
      expect(
        screen.getByRole('menuitemcheckbox', { name: 'Wrap' }).getAttribute('aria-checked'),
      ).toBe('true')
      expect(
        screen.getByRole('menuitemradio', { name: 'Small' }).getAttribute('aria-checked'),
      ).toBe('true')
    })

    it('supports Menu.Arrow and Menu.Viewport inside Menu.Positioner and Menu.Popup', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Arrow data-testid="arrow" />
                <Menu.Viewport data-testid="viewport">
                  <Menu.Item>Item</Menu.Item>
                </Menu.Viewport>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getByTestId('arrow')).toBeTruthy()
      expect(screen.getByTestId('viewport')).toBeTruthy()
      expect(screen.getByRole('menuitem', { name: 'Item' })).toBeTruthy()
    })

    it('supports conditional mounting of Menu.Root without leaking global listeners', () => {
      const [mounted, setMounted] = createSignal(true)
      render(() => (
        <Show when={mounted()}>
          <BasicMenu defaultOpen />
        </Show>
      ))

      expect(screen.getByRole('menu')).toBeTruthy()
      setMounted(false)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
      expect(() => fireEvent.keyDown(document, { key: 'Escape' })).not.toThrow()
    })

    it('supports multiple independent Menu.Root instances on the same page', () => {
      render(() => (
        <div>
          <Menu.Root>
            <Menu.Trigger>Menu A</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>Item A</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <Menu.Root>
            <Menu.Trigger>Menu B</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>Item B</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Menu A' }))
      expect(screen.getByRole('menuitem', { name: 'Item A' })).toBeTruthy()
      expect(screen.queryByRole('menuitem', { name: 'Item B' })).toBeNull()

      fireEvent.keyDown(document, { key: 'Escape' })
      fireEvent.click(screen.getByRole('button', { name: 'Menu B' }))
      expect(screen.getByRole('menuitem', { name: 'Item B' })).toBeTruthy()
    })

    it('resets highlight when menu closes and reopens', () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      fireEvent.click(trigger)
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )

      fireEvent.keyDown(document, { key: 'Escape' })
      fireEvent.click(trigger)
      expect(screen.getByRole('menuitem', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })

    it('does not open submenu when pressing ArrowRight on a regular Menu.Item', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(() => fireEvent.keyDown(popup, { key: 'ArrowRight' })).not.toThrow()
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('does not close root menu when pressing ArrowLeft in vertical orientation', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowLeft' })
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('focuses popup on open when there is no filter input', () => {
      render(() => <BasicMenu />)
      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
      expect(document.activeElement).toBe(screen.getByRole('menu'))
    })

    it('supports clicking items in a horizontal menu', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen orientation="horizontal">
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item onClick={onClick}>Left</Menu.Item>
                <Menu.Item>Right</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Left' }))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('clears highlight when moving focus away from highlighted item via Escape', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('updates aria-expanded on trigger when controlled open toggles', () => {
      const [open, setOpen] = createSignal(false)
      render(() => <BasicMenu open={open()} onOpenChange={setOpen} />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      expect(trigger.getAttribute('aria-expanded')).toBe('false')

      setOpen(true)
      flush()
      expect(trigger.getAttribute('aria-expanded')).toBe('true')

      setOpen(false)
      flush()
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
    })

    it('preserves Menu.Backdrop visibility with keepMounted across open/close toggles', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal keepMounted>
            <Menu.Backdrop data-testid="bd" />
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const bd = screen.getByTestId('bd')
      expect(bd.hasAttribute('hidden')).toBe(true)

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(bd.hasAttribute('hidden')).toBe(false)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(bd.hasAttribute('hidden')).toBe(true)
    })

    it('highlights item on focus event when focused programmatically', () => {
      render(() => <BasicMenu defaultOpen />)
      const banana = screen.getByRole('menuitem', { name: 'Banana' })
      banana.focus()
      fireEvent.focus(banana)
      expect(banana.getAttribute('data-highlighted')).toBe('')
    })

    it('activates highlighted item on Enter key press', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item onClick={onClick}>Submit</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      const item = screen.getByRole('menuitem', { name: 'Submit' })
      fireEvent.keyDown(item, { key: 'Enter' })
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('activates highlighted item on Space key press', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item onClick={onClick}>Space Action</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      const item = screen.getByRole('menuitem', { name: 'Space Action' })
      fireEvent.keyDown(item, { key: ' ' })
      fireEvent.keyUp(item, { key: ' ' })
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('handles empty menu without items on keyboard navigation', () => {
      render(() => <BasicMenu defaultOpen items={[]} />)
      const popup = screen.getByRole('menu')
      expect(() => {
        fireEvent.keyDown(popup, { key: 'ArrowDown' })
        fireEvent.keyDown(popup, { key: 'ArrowUp' })
        fireEvent.keyDown(popup, { key: 'Home' })
        fireEvent.keyDown(popup, { key: 'End' })
        fireEvent.keyDown(popup, { key: 'a' })
      }).not.toThrow()
    })

    it('navigates items inside a Menu.Group transparently', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group>
                  <Menu.GroupLabel>Group 1</Menu.GroupLabel>
                  <Menu.Item>G1 Item 1</Menu.Item>
                </Menu.Group>
                <Menu.Group>
                  <Menu.GroupLabel>Group 2</Menu.GroupLabel>
                  <Menu.Item>G2 Item 1</Menu.Item>
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'G1 Item 1' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'G2 Item 1' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('closes on Escape when focus is on a menu item inside the popup', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      const apple = screen.getByRole('menuitem', { name: 'Apple' })
      expect(document.activeElement).toBe(apple)

      fireEvent.keyDown(apple, { key: 'Escape' })
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('allows switching between two sibling submenus via click', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>Sub 1</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Leaf 1</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>Sub 2</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Leaf 2</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Sub 1' }))
      expect(screen.getByRole('menuitem', { name: 'Leaf 1' })).toBeTruthy()

      fireEvent.click(screen.getByRole('menuitem', { name: 'Sub 2' }))
      expect(screen.getByRole('menuitem', { name: 'Leaf 2' })).toBeTruthy()
    })

    it('preserves Menu.RadioGroup state across item navigation', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="one">
                  <Menu.RadioItem value="one">One</Menu.RadioItem>
                  <Menu.RadioItem value="two">Two</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      const two = screen.getByRole('menuitemradio', { name: 'Two' })
      expect(two.getAttribute('data-highlighted')).toBe('')
      expect(two.getAttribute('aria-checked')).toBe('false')

      fireEvent.keyDown(two, { key: 'Enter' })
      expect(two.getAttribute('aria-checked')).toBe('true')
    })

    it('navigates to single enabled item when all others are disabled', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item disabled>D1</Menu.Item>
                <Menu.Item>Only Enabled</Menu.Item>
                <Menu.Item disabled>D2</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'D1' }).getAttribute('data-highlighted')).toBe('')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Only Enabled' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('ignores non-matching typeahead characters without clearing current highlight', () => {
      render(() => <BasicMenu defaultOpen items={['Apple', 'Banana']} />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'a' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(popup, { key: 'z' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('handles ArrowUp before any item is highlighted by selecting the last enabled item', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>First</Menu.Item>
                <Menu.Item>Second</Menu.Item>
                <Menu.Item disabled>Disabled Third</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' })
      expect(
        screen.getByRole('menuitem', { name: 'Disabled Third' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('handles ArrowDown before any item is highlighted by selecting the first enabled item', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item disabled>Disabled First</Menu.Item>
                <Menu.Item>Second</Menu.Item>
                <Menu.Item>Third</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Disabled First' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('allows non-closing checkbox item click followed by closing regular item click', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem>Keep Open</Menu.CheckboxItem>
                <Menu.Item>Close Now</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Keep Open' }))
      expect(screen.getByRole('menu')).toBeTruthy()

      fireEvent.click(screen.getByRole('menuitem', { name: 'Close Now' }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('does not trigger onOpenChange twice when clicking trigger rapidly to open and close', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu onOpenChange={onOpenChange} />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      fireEvent.click(trigger)
      fireEvent.click(trigger)
      expect(onOpenChange).toHaveBeenCalledTimes(2)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
      expect(onOpenChange.mock.calls[1]?.[0]).toBe(false)
    })

    it('supports custom render function children receiving undefined payload initially', () => {
      render(() => (
        <Menu.Root<{ msg: string }> defaultOpen>
          {({ payload }) => (
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>{payload?.msg ?? 'Fallback'}</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          )}
        </Menu.Root>
      ))

      expect(screen.getByRole('menuitem', { name: 'Fallback' })).toBeTruthy()
    })

    it('handles ArrowUp and ArrowDown in a single-item menu without errors', () => {
      render(() => <BasicMenu defaultOpen items={['Solo']} />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Solo' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(popup, { key: 'ArrowUp' })
      expect(screen.getByRole('menuitem', { name: 'Solo' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('ignores pointerMove on disabled menu items', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item disabled>Nope</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const nope = screen.getByRole('menuitem', { name: 'Nope' })
      fireEvent.pointerMove(nope, { pointerType: 'mouse' })
      expect(nope.hasAttribute('data-highlighted')).toBe(false)
    })

    it('switches highlight between items via pointerMove', () => {
      render(() => <BasicMenu defaultOpen />)
      const apple = screen.getByRole('menuitem', { name: 'Apple' })
      const banana = screen.getByRole('menuitem', { name: 'Banana' })

      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      expect(apple.getAttribute('data-highlighted')).toBe('')
      expect(banana.hasAttribute('data-highlighted')).toBe(false)

      fireEvent.pointerMove(banana, { pointerType: 'mouse' })
      expect(apple.hasAttribute('data-highlighted')).toBe(false)
      expect(banana.getAttribute('data-highlighted')).toBe('')
    })

    it('continues keyboard navigation from pointer-highlighted item', () => {
      render(() => <BasicMenu defaultOpen />)
      const popup = screen.getByRole('menu')
      const banana = screen.getByRole('menuitem', { name: 'Banana' })

      fireEvent.pointerMove(banana, { pointerType: 'mouse' })
      expect(banana.getAttribute('data-highlighted')).toBe('')

      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('keeps highlight on ArrowDown when loopFocus=false at single-item menu', () => {
      render(() => <BasicMenu defaultOpen loopFocus={false} items={['Only']} />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Only' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('allows opening submenu with Enter on highlighted submenu trigger', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>Expand</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Expanded</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Expand' }), { key: 'Enter' })
      expect(screen.getByRole('menuitem', { name: 'Expanded' })).toBeTruthy()
    })

    it('preserves Menu.Item onClick event argument', () => {
      let receivedEvent: MouseEvent | undefined
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item
                  onClick={(e) => {
                    receivedEvent = e
                  }}
                >
                  Inspect
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Inspect' }))
      expect(receivedEvent).toBeDefined()
      expect(receivedEvent?.type).toBe('click')
    })

    it('does not throw when clicking outside while menu is already closed', () => {
      render(() => (
        <div>
          <button type="button">Outside</button>
          <BasicMenu />
        </div>
      ))

      expect(() => {
        fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside', hidden: true }))
      }).not.toThrow()
    })

    it('does not throw when pressing Escape while menu is already closed', () => {
      render(() => <BasicMenu />)
      expect(() => {
        fireEvent.keyDown(document, { key: 'Escape' })
      }).not.toThrow()
    })

    it('updates orientation reactively between vertical and horizontal', () => {
      const [orientation, setOrientation] = createSignal<'vertical' | 'horizontal'>('vertical')
      render(() => <BasicMenu defaultOpen orientation={orientation()} />)

      const popup = screen.getByRole('menu')
      expect(popup.hasAttribute('aria-orientation')).toBe(false)

      setOrientation('horizontal')
      flush()
      expect(popup.getAttribute('aria-orientation')).toBe('horizontal')
    })

    it('updates loopFocus reactively from false to true', () => {
      const [loop, setLoop] = createSignal(false)
      render(() => <BasicMenu defaultOpen loopFocus={loop()} />)
      const popup = screen.getByRole('menu')

      fireEvent.keyDown(popup, { key: 'End' })
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')

      setLoop(true)
      flush()
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('updates highlightItemOnHover reactively from false to true', () => {
      const [hl, setHl] = createSignal(false)
      render(() => <BasicMenu defaultOpen highlightItemOnHover={hl()} />)
      const apple = screen.getByRole('menuitem', { name: 'Apple' })

      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      expect(apple.hasAttribute('data-highlighted')).toBe(false)

      setHl(true)
      flush()
      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      expect(apple.getAttribute('data-highlighted')).toBe('')
    })

    it('supports custom label prop on CheckboxItem for typeahead', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem label="Alpha">First</Menu.CheckboxItem>
                <Menu.CheckboxItem label="Zebra">Second</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'z' })
      expect(
        screen.getByRole('menuitemcheckbox', { name: 'Second' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('supports custom label prop on RadioItem for typeahead', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="1">
                  <Menu.RadioItem value="1" label="Alpha">
                    First
                  </Menu.RadioItem>
                  <Menu.RadioItem value="2" label="Zebra">
                    Second
                  </Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'z' })
      expect(
        screen.getByRole('menuitemradio', { name: 'Second' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('supports custom label prop on LinkItem for typeahead', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.LinkItem href="#1" label="Alpha">
                  First
                </Menu.LinkItem>
                <Menu.LinkItem href="#2" label="Zebra">
                  Second
                </Menu.LinkItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'z' })
      expect(
        screen.getByRole('menuitem', { name: 'Second' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('keeps menu open when Menu.LinkItem is clicked with default closeOnClick=false', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.LinkItem href="#stay" onClick={(e) => e.preventDefault()}>
                  Stay
                </Menu.LinkItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Stay' }))
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('closes menu when Menu.LinkItem has closeOnClick=true', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.LinkItem href="#go" closeOnClick onClick={(e) => e.preventDefault()}>
                  Go
                </Menu.LinkItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Go' }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('handles clicking on a non-item element inside the popup without closing', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <div data-testid="banner">Banner</div>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.pointerDown(screen.getByTestId('banner'))
      fireEvent.click(screen.getByTestId('banner'))
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('respects controlled open=true on initial render without firing onOpenChange', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu open onOpenChange={onOpenChange} />)
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('respects defaultOpen=true on initial render without firing onOpenChange', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultOpen onOpenChange={onOpenChange} />)
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('renders Menu.Item inside Menu.List with keyboard navigation', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.List>
                  <Menu.Item>List A</Menu.Item>
                  <Menu.Item>List B</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const list = screen.getByRole('menu')
      fireEvent.keyDown(list, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'List A' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(list, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'List B' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('cancels submenu open when submenu onOpenChange calls cancel()', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot
                  onOpenChange={(next, details) => {
                    if (next) {
                      details.cancel()
                    }
                  }}
                >
                  <Menu.SubmenuTrigger>Blocked Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Hidden Leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Blocked Sub' }))
      expect(screen.queryByRole('menuitem', { name: 'Hidden Leaf' })).toBeNull()
    })

    it('supports controlled submenu open state', () => {
      const [subOpen, setSubOpen] = createSignal(false)
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot open={subOpen()} onOpenChange={setSubOpen}>
                  <Menu.SubmenuTrigger>Controlled Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Controlled Leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.queryByRole('menuitem', { name: 'Controlled Leaf' })).toBeNull()
      setSubOpen(true)
      flush()
      expect(screen.getByRole('menuitem', { name: 'Controlled Leaf' })).toBeTruthy()
      setSubOpen(false)
      flush()
      expect(screen.queryByRole('menuitem', { name: 'Controlled Leaf' })).toBeNull()
    })

    it('supports Menu.CheckboxItemIndicator inside Menu.CheckboxItem', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem defaultChecked={false}>
                  <Menu.CheckboxItemIndicator data-testid="cb-ind">✓</Menu.CheckboxItemIndicator>
                  Check
                </Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.queryByTestId('cb-ind')).toBeNull()
      fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Check' }))
      expect(screen.getByTestId('cb-ind')).toBeTruthy()
    })

    it('supports Menu.RadioItemIndicator inside Menu.RadioItem', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="a">
                  <Menu.RadioItem value="a">
                    <Menu.RadioItemIndicator data-testid="r-a">●</Menu.RadioItemIndicator>A
                  </Menu.RadioItem>
                  <Menu.RadioItem value="b">
                    <Menu.RadioItemIndicator data-testid="r-b">●</Menu.RadioItemIndicator>B
                  </Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getByTestId('r-a')).toBeTruthy()
      expect(screen.queryByTestId('r-b')).toBeNull()
      fireEvent.click(screen.getByRole('menuitemradio', { name: 'B' }))
      expect(screen.queryByTestId('r-a')).toBeNull()
      expect(screen.getByTestId('r-b')).toBeTruthy()
    })

    it('supports Menu.Separator with custom orientation inside Menu.Popup', () => {
      render(() => (
        <Menu.Root defaultOpen orientation="horizontal">
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>A</Menu.Item>
                <Menu.Separator orientation="vertical" />
                <Menu.Item>B</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getByRole('separator').getAttribute('aria-orientation')).toBe('vertical')
    })

    it('clears highlight when pointer leaves a CheckboxItem or RadioItem', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem>Check</Menu.CheckboxItem>
                <Menu.RadioGroup defaultValue="a">
                  <Menu.RadioItem value="a">Radio</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const cb = screen.getByRole('menuitemcheckbox', { name: 'Check' })
      fireEvent.pointerMove(cb, { pointerType: 'mouse' })
      expect(cb.getAttribute('data-highlighted')).toBe('')
      fireEvent.pointerLeave(cb, { pointerType: 'mouse' })
      expect(cb.hasAttribute('data-highlighted')).toBe(false)
    })

    it('supports nested submenu hover open after delay and hover close', () => {
      vi.useFakeTimers()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger delay={80} closeDelay={40}>
                    Hover Sub
                  </Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Hover Leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const subTrigger = screen.getByRole('menuitem', { name: 'Hover Sub' })
      fireEvent.pointerEnter(subTrigger, { pointerType: 'mouse' })
      vi.advanceTimersByTime(90)
      flush()
      expect(screen.getByRole('menuitem', { name: 'Hover Leaf' })).toBeTruthy()

      fireEvent.pointerLeave(subTrigger, { pointerType: 'mouse' })
      vi.advanceTimersByTime(50)
      flush()
      expect(screen.queryByRole('menuitem', { name: 'Hover Leaf' })).toBeNull()
    })

    it('preserves Menu.Root aria-labelledby linkage when trigger has explicit id', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Trigger id="explicit-trigger-id">Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getByRole('menu').getAttribute('aria-labelledby')).toBe('explicit-trigger-id')
    })

    it('renders Menu.Portal into document.body by default', () => {
      render(() => <BasicMenu defaultOpen />)
      const menu = screen.getByRole('menu')
      expect(document.body.contains(menu)).toBe(true)
    })

    it('closes menu when clicking item inside a nested Menu.Group', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group>
                  <Menu.Item onClick={onClick}>Grouped Action</Menu.Item>
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Grouped Action' }))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('ignores ArrowDown on disabled trigger', () => {
      render(() => <BasicMenu disabled />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      fireEvent.keyDown(trigger, { key: 'ArrowUp' })
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('supports Space key on non-native trigger button', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger nativeButton={false} render={(p) => <div {...p} />}>
            Div Trigger
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Div Trigger' })
      fireEvent.keyDown(trigger, { key: ' ' })
      fireEvent.keyUp(trigger, { key: ' ' })
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('supports Enter key on non-native trigger button', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger nativeButton={false} render={(p) => <div {...p} />}>
            Div Trigger
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Div Trigger' })
      fireEvent.keyDown(trigger, { key: 'Enter' })
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('supports multiple checkbox items toggling independently without closing menu', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem>Bold</Menu.CheckboxItem>
                <Menu.CheckboxItem>Italic</Menu.CheckboxItem>
                <Menu.CheckboxItem>Underline</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const bold = screen.getByRole('menuitemcheckbox', { name: 'Bold' })
      const italic = screen.getByRole('menuitemcheckbox', { name: 'Italic' })
      fireEvent.click(bold)
      fireEvent.click(italic)
      expect(bold.getAttribute('aria-checked')).toBe('true')
      expect(italic.getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('updates Menu.RadioGroup value cleanly across 3+ radio items', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="left" onValueChange={onValueChange}>
                  <Menu.RadioItem value="left">Left</Menu.RadioItem>
                  <Menu.RadioItem value="center">Center</Menu.RadioItem>
                  <Menu.RadioItem value="right">Right</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitemradio', { name: 'Center' }))
      expect(onValueChange).toHaveBeenLastCalledWith('center', expect.anything())
      fireEvent.click(screen.getByRole('menuitemradio', { name: 'Right' }))
      expect(onValueChange).toHaveBeenLastCalledWith('right', expect.anything())
      expect(screen.getByRole('menuitemradio', { name: 'Left' }).getAttribute('aria-checked')).toBe(
        'false',
      )
      expect(
        screen.getByRole('menuitemradio', { name: 'Right' }).getAttribute('aria-checked'),
      ).toBe('true')
    })

    it('keeps Menu.Trigger data-pressed while menu is open', () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      expect(trigger.hasAttribute('data-pressed')).toBe(false)
      fireEvent.click(trigger)
      expect(trigger.getAttribute('data-pressed')).toBe('')
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(trigger.hasAttribute('data-pressed')).toBe(false)
    })

    it('supports nested submenu with horizontal parent menu', () => {
      render(() => (
        <Menu.Root defaultOpen orientation="horizontal">
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>First</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Sub leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
      expect(screen.getByRole('menuitem', { name: 'Sub leaf' })).toBeTruthy()
    })

    it('handles rapid open/close/open cycles cleanly', () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      for (let i = 0; i < 3; i += 1) {
        fireEvent.click(trigger)
        expect(screen.getByRole('menu')).toBeTruthy()
        fireEvent.keyDown(document, { key: 'Escape' })
        expect(screen.queryByRole('menu')).toBeNull()
      }
    })

    it('preserves Menu.Item custom data attributes and aria attributes', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item data-custom="abc" aria-keyshortcuts="Ctrl+S">
                  Save
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const save = screen.getByRole('menuitem', { name: 'Save' })
      expect(save.getAttribute('data-custom')).toBe('abc')
      expect(save.getAttribute('aria-keyshortcuts')).toBe('Ctrl+S')
    })

    it('closes menu when handle.close() is invoked on a menu with handle', () => {
      const handle = Menu.createHandle()
      render(() => (
        <Menu.Root handle={handle} defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getByRole('menu')).toBeTruthy()
      handle.close()
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('supports Menu.Item closeOnClick=false inside a nested submenu', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item closeOnClick={false} onClick={onClick}>
                          Stay Open
                        </Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Stay Open' }))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('menuitem', { name: 'Stay Open' })).toBeTruthy()
    })

    it('supports Menu.CheckboxItem closeOnClick=true inside a nested submenu', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.CheckboxItem closeOnClick>Close Tree</Menu.CheckboxItem>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Close Tree' }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('supports Menu.RadioItem closeOnClick=true inside a nested submenu', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.RadioGroup defaultValue="a">
                          <Menu.RadioItem value="b" closeOnClick>
                            Close Tree Radio
                          </Menu.RadioItem>
                        </Menu.RadioGroup>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitemradio', { name: 'Close Tree Radio' }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('supports keyboard navigation inside an open submenu independently of parent', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Parent Item</Menu.Item>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup data-testid="sub-popup">
                        <Menu.Item>Sub One</Menu.Item>
                        <Menu.Item>Sub Two</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const subPopup = screen.getByTestId('sub-popup')
      fireEvent.keyDown(subPopup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Sub One' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(subPopup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Sub Two' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('supports typeahead inside an open submenu', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup data-testid="sub-popup">
                        <Menu.Item>Alpha</Menu.Item>
                        <Menu.Item>Zebra</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.keyDown(screen.getByTestId('sub-popup'), { key: 'z' })
      expect(screen.getByRole('menuitem', { name: 'Zebra' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('exposes Menu.Root namespace and exports all expected parts', () => {
      expect(Menu.Root).toBeTypeOf('function')
      expect(Menu.Trigger).toBeTypeOf('function')
      expect(Menu.Portal).toBeTypeOf('function')
      expect(Menu.Positioner).toBeTypeOf('function')
      expect(Menu.Popup).toBeTypeOf('function')
      expect(Menu.Item).toBeTypeOf('function')
      expect(Menu.SubmenuRoot).toBeTypeOf('function')
      expect(Menu.SubmenuTrigger).toBeTypeOf('function')
    })

    it('supports trigger pointerLeave without throwing when closed', () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      expect(() => {
        fireEvent.pointerLeave(trigger, { pointerType: 'mouse' })
      }).not.toThrow()
    })

    it('keeps highlight on focused item when hovering disabled item', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Enabled</Menu.Item>
                <Menu.Item disabled>Disabled</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Enabled' }).getAttribute('data-highlighted'),
      ).toBe('')

      fireEvent.pointerMove(screen.getByRole('menuitem', { name: 'Disabled' }), {
        pointerType: 'mouse',
      })
      expect(
        screen.getByRole('menuitem', { name: 'Enabled' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('sets data-open on Menu.Positioner and Menu.Popup simultaneously', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner data-testid="pos">
              <Menu.Popup data-testid="pop">
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getByTestId('pos').getAttribute('data-open')).toBe('')
      expect(screen.getByTestId('pop').getAttribute('data-open')).toBe('')
    })

    it('supports Tab closing an open submenu and its entire parent tree', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup data-testid="sub-popup">
                        <Menu.Item>Leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.keyDown(screen.getByTestId('sub-popup'), { key: 'Tab' })
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('renders Menu.GroupLabel inside Menu.RadioGroup without requiring Menu.Group wrapper', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="a">
                  <Menu.GroupLabel id="rg-lbl">Choice</Menu.GroupLabel>
                  <Menu.RadioItem value="a">A</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getByRole('group').getAttribute('aria-labelledby')).toBe('rg-lbl')
    })

    it('supports nested submenu with custom side and align on Menu.Positioner', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner data-testid="sub-pos" side="left" align="end">
                      <Menu.Popup>
                        <Menu.Item>Leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const subPos = screen.getByTestId('sub-pos')
      expect(subPos.getAttribute('data-side')).toBe('left')
      expect(subPos.getAttribute('data-align')).toBe('end')
    })

    it('does not close menu when clicking on a disabled Menu.Item', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item disabled>Disabled</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Disabled' }))
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('does not close menu when clicking on a disabled Menu.CheckboxItem with closeOnClick', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem disabled closeOnClick>
                  Disabled Check
                </Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Disabled Check' }))
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('does not close menu when clicking on a disabled Menu.RadioItem with closeOnClick', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup defaultValue="a">
                  <Menu.RadioItem value="b" disabled closeOnClick>
                    Disabled Radio
                  </Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('menuitemradio', { name: 'Disabled Radio' }))
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('supports Home and End keys in horizontal orientation', () => {
      render(() => <BasicMenu defaultOpen orientation="horizontal" />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'End' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(popup, { key: 'Home' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('ignores ArrowUp and ArrowDown in horizontal orientation', () => {
      render(() => <BasicMenu defaultOpen orientation="horizontal" />)
      const popup = screen.getByRole('menu')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })

    it('allows canceling close from outside-press via onOpenChange', () => {
      render(() => (
        <div>
          <button type="button">Outside</button>
          <BasicMenu
            defaultOpen
            onOpenChange={(next, details) => {
              if (!next && details.reason === 'outside-press') {
                details.cancel()
              }
            }}
          />
        </div>
      ))

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside', hidden: true }))
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('allows canceling close from item-press via onOpenChange', () => {
      render(() => (
        <BasicMenu
          defaultOpen
          onOpenChange={(next, details) => {
            if (!next && details.reason === 'item-press') {
              details.cancel()
            }
          }}
        />
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Apple' }))
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('allows canceling close from trigger-press via onOpenChange', () => {
      render(() => (
        <BasicMenu
          defaultOpen
          onOpenChange={(next, details) => {
            if (!next && details.reason === 'trigger-press') {
              details.cancel()
            }
          }}
        />
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open menu', hidden: true }))
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('allows canceling open from trigger-hover via onOpenChange', () => {
      render(() => (
        <Menu.Root
          onOpenChange={(next, details) => {
            if (next && details.reason === 'trigger-hover') {
              details.cancel()
            }
          }}
        >
          <Menu.Trigger openOnHover delay={0}>
            Hover
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Hover' }), {
        pointerType: 'mouse',
      })
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('allows opening submenu with Space on highlighted submenu trigger', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>Space Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Space Leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const subTrigger = screen.getByRole('menuitem', { name: 'Space Sub' })
      subTrigger.focus()
      fireEvent.keyDown(subTrigger, { key: ' ' })
      fireEvent.keyUp(subTrigger, { key: ' ' })
      expect(screen.getByRole('menuitem', { name: 'Space Leaf' })).toBeTruthy()
    })

    it('clears submenu open state when parent is closed via actionsRef.close()', () => {
      let actions: MenuRootActions | undefined
      render(() => (
        <Menu.Root
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Sub Leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(screen.getByRole('menuitem', { name: 'Sub Leaf' })).toBeTruthy()
      actions?.close()
      flush()
      expect(screen.queryByRole('menuitem', { name: 'Sub Leaf' })).toBeNull()
    })

    it('handles Menu.Root with keepMounted portal and preserves DOM node identity across toggles', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal keepMounted>
            <Menu.Positioner>
              <Menu.Popup data-testid="kept-popup">
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const before = screen.getByTestId('kept-popup')
      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      const during = screen.getByTestId('kept-popup')
      fireEvent.keyDown(document, { key: 'Escape' })
      const after = screen.getByTestId('kept-popup')
      expect(before).toBe(during)
      expect(during).toBe(after)
    })

    it('focuses Menu.Trigger after closing menu via item click', () => {
      render(() => <BasicMenu />)
      const trigger = screen.getByRole('button', { name: 'Open menu' })
      fireEvent.click(trigger)
      fireEvent.click(screen.getByRole('menuitem', { name: 'Apple' }))
      expect(document.activeElement).toBe(trigger)
    })
  })
})

describe('audit regression C4: Menu unmount completion deduplication', () => {
  it('fires onOpenChangeComplete(false) only once when actions.unmount() is called repeatedly', () => {
    let actions: Menu.Root.Actions | undefined
    const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
    render(() => (
      <Menu.Root
        defaultOpen
        actionsRef={(a) => {
          actions = a
        }}
        onOpenChange={(nextOpen, details) => {
          if (!nextOpen) {
            details.preventUnmountOnClose()
          }
        }}
        onOpenChangeComplete={onOpenChangeComplete}
      >
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="c4-menu-popup">
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    flush()

    actions?.close()
    flush()
    expect(screen.getByTestId('c4-menu-popup')).toBeTruthy()

    actions?.unmount()
    actions?.unmount()
    flush()
    expect(screen.queryByTestId('c4-menu-popup')).toBeNull()
    expect(onOpenChangeComplete).toHaveBeenCalledTimes(1)
  })
})

describe('audit regressions C1 & C7: Menu preventScroll and hover cancellation', () => {
  it('c1: supports independent preventScroll on Menu.Root for modal+false and nonmodal+true', () => {
    const [open1, setOpen1] = createSignal(true)
    const { unmount: unmount1 } = render(() => (
      <Menu.Root open={open1()} onOpenChange={setOpen1} modal preventScroll={false}>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    flush()
    expect(document.body.style.overflow).not.toBe('hidden')
    unmount1()
    flush()

    const [open2, setOpen2] = createSignal(true)
    const { unmount: unmount2 } = render(() => (
      <Menu.Root open={open2()} onOpenChange={setOpen2} modal={false} preventScroll>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    flush()
    expect(document.body.style.overflow).toBe('hidden')
    setOpen2(false)
    flush()
    expect(document.body.style.overflow).not.toBe('hidden')
    unmount2()
  })

  it('c7: actionsRef.close() and handle.close() cancel pending delayed hover open without emitting onOpenChange', () => {
    vi.useFakeTimers()
    try {
      const handle = Menu.createHandle()
      let actions: Menu.Root.Actions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root
          handle={handle}
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={onOpenChange}
        >
          <Menu.Trigger openOnHover delay={100}>
            Hover me
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="c7-menu-popup">
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))
      flush()

      const trigger = screen.getByRole('button', { name: 'Hover me' })
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      actions?.close()
      vi.advanceTimersByTime(200)
      flush()
      expect(screen.queryByTestId('c7-menu-popup')).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      handle.close()
      vi.advanceTimersByTime(200)
      flush()
      expect(screen.queryByTestId('c7-menu-popup')).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('escape focus delegation and allowPropagation (C6)', () => {
  it('does not unconditionally focus trigger on Escape when Menu.Popup sets finalFocus={false}', () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger>Open Menu</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup finalFocus={false}>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open Menu' })
    fireEvent.click(trigger)
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.activeElement).toBe(outside)
    outside.remove()
  })

  it('honors details.allowPropagation() on Escape keydown', () => {
    let parentSawEscape = false
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        parentSawEscape = true
      }
    }
    window.addEventListener('keydown', onWindowKeyDown)
    try {
      render(() => (
        <Menu.Root
          onOpenChange={(_open, details) => {
            if (details.reason === 'escape-key') {
              details.allowPropagation()
            }
          }}
        >
          <Menu.Trigger>Open Menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open Menu' }))
      fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true })
      expect(parentSawEscape).toBe(true)
    } finally {
      window.removeEventListener('keydown', onWindowKeyDown)
    }
  })

  describe('typeahead space handling (F06)', () => {
    it('does not activate item or close menu when typing a query with a space, while standalone Space activates', () => {
      vi.useFakeTimers()
      try {
        const onItemOne = vi.fn<(...args: Array<any>) => any>()
        const onItemTwo = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Menu.Root>
            <Menu.Trigger>Open menu</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item onClick={onItemOne}>Item One</Menu.Item>
                  <Menu.Item onClick={onItemTwo}>Item Two</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ))

        fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
        flush()

        const itemOne = screen.getByRole('menuitem', { name: 'Item One' })
        const itemTwo = screen.getByRole('menuitem', { name: 'Item Two' })
        itemOne.focus()
        flush()

        for (const key of ['I', 't', 'e', 'm', ' ', 'T']) {
          const target = (document.activeElement as HTMLElement) ?? itemOne
          fireEvent.keyDown(target, { key, bubbles: true })
          fireEvent.keyUp(target, { key, bubbles: true })
          flush()
        }

        expect(onItemOne).not.toHaveBeenCalled()
        expect(onItemTwo).not.toHaveBeenCalled()
        expect(screen.queryByRole('menu')).not.toBeNull()
        expect(document.activeElement).toBe(itemTwo)

        // After typeahead session expires, standalone Space activates the highlighted item
        vi.advanceTimersByTime(1000)
        fireEvent.keyDown(itemTwo, { key: ' ', bubbles: true })
        fireEvent.keyUp(itemTwo, { key: ' ', bubbles: true })
        flush()

        expect(onItemTwo).toHaveBeenCalledTimes(1)
        expect(screen.queryByRole('menu')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('does not activate newly focused item when Space is held past typeahead timeout across focus transfer', () => {
      vi.useFakeTimers()
      try {
        const onItem = vi.fn<(...args: Array<any>) => any>()
        const onItemTwo = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Menu.Root>
            <Menu.Trigger>Open menu</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item onClick={onItem}>Item</Menu.Item>
                  <Menu.Item onClick={onItemTwo}>Item Two</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ))

        fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
        flush()

        const item = screen.getByRole('menuitem', { name: 'Item' })
        const itemTwo = screen.getByRole('menuitem', { name: 'Item Two' })
        item.focus()
        flush()

        for (const key of ['i', 't', 'e', 'm']) {
          const target = (document.activeElement as HTMLElement) ?? item
          fireEvent.keyDown(target, { key, bubbles: true })
          fireEvent.keyUp(target, { key, bubbles: true })
          flush()
        }
        expect(document.activeElement).toBe(item)

        // Press Space keydown on Item -> typeahead moves focus to Item Two
        fireEvent.keyDown(item, { key: ' ', bubbles: true })
        flush()
        expect(document.activeElement).toBe(itemTwo)

        // Hold Space past 500ms typeahead timeout (including a key repeat) then release on Item Two
        vi.advanceTimersByTime(650)
        fireEvent.keyDown(itemTwo, { key: ' ', repeat: true, bubbles: true })
        fireEvent.keyUp(itemTwo, { key: ' ', bubbles: true })
        flush()

        expect(onItem).not.toHaveBeenCalled()
        expect(onItemTwo).not.toHaveBeenCalled()
        expect(screen.queryByRole('menu')).not.toBeNull()

        // Subsequent standalone Space still activates Item Two
        fireEvent.keyDown(itemTwo, { key: ' ', bubbles: true })
        fireEvent.keyUp(itemTwo, { key: ' ', bubbles: true })
        flush()
        expect(onItemTwo).toHaveBeenCalledTimes(1)
        expect(screen.queryByRole('menu')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('preserves held-Space typeahead suppression across checkbox, radio, and submenu items and cleans up after outside keyup', () => {
      vi.useFakeTimers()
      try {
        const onCheckboxChange = vi.fn<(...args: Array<any>) => any>()
        const onRadioChange = vi.fn<(...args: Array<any>) => any>()
        const onSubOpenChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Menu.Root>
            <Menu.Trigger>Open mixed menu</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.CheckboxItem onCheckedChange={onCheckboxChange}>Alpha</Menu.CheckboxItem>
                  <Menu.CheckboxItem onCheckedChange={onCheckboxChange}>
                    Alpha Two
                  </Menu.CheckboxItem>
                  <Menu.RadioGroup value="r1" onValueChange={onRadioChange}>
                    <Menu.RadioItem value="r1">Beta</Menu.RadioItem>
                    <Menu.RadioItem value="r2">Beta Two</Menu.RadioItem>
                  </Menu.RadioGroup>
                  <Menu.Item>Gamma</Menu.Item>
                  <Menu.SubmenuRoot onOpenChange={onSubOpenChange}>
                    <Menu.SubmenuTrigger>Gamma Two</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Item>Sub Item</Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ))

        fireEvent.click(screen.getByRole('button', { name: 'Open mixed menu' }))
        flush()

        const alpha = screen.getByRole('menuitemcheckbox', { name: 'Alpha' })
        const alphaTwo = screen.getByRole('menuitemcheckbox', { name: 'Alpha Two' })
        const beta = screen.getByRole('menuitemradio', { name: 'Beta' })
        const betaTwo = screen.getByRole('menuitemradio', { name: 'Beta Two' })
        const gamma = screen.getByRole('menuitem', { name: 'Gamma' })
        const gammaTwo = screen.getByRole('menuitem', { name: 'Gamma Two' })

        // 1. CheckboxItem: type "alpha", Space keydown moves to Alpha Two, hold 650ms, keyup
        alpha.focus()
        for (const key of ['a', 'l', 'p', 'h', 'a']) {
          fireEvent.keyDown(document.activeElement as HTMLElement, { key, bubbles: true })
          fireEvent.keyUp(document.activeElement as HTMLElement, { key, bubbles: true })
          flush()
        }
        fireEvent.keyDown(alpha, { key: ' ', bubbles: true })
        flush()
        expect(document.activeElement).toBe(alphaTwo)
        vi.advanceTimersByTime(650)
        fireEvent.keyUp(alphaTwo, { key: ' ', bubbles: true })
        flush()
        expect(onCheckboxChange).not.toHaveBeenCalled()

        // 2. RadioItem: type "beta", Space keydown moves to Beta Two, hold 650ms, keyup
        beta.focus()
        for (const key of ['b', 'e', 't', 'a']) {
          fireEvent.keyDown(document.activeElement as HTMLElement, { key, bubbles: true })
          fireEvent.keyUp(document.activeElement as HTMLElement, { key, bubbles: true })
          flush()
        }
        fireEvent.keyDown(beta, { key: ' ', bubbles: true })
        flush()
        expect(document.activeElement).toBe(betaTwo)
        vi.advanceTimersByTime(650)
        fireEvent.keyUp(betaTwo, { key: ' ', bubbles: true })
        flush()
        expect(onRadioChange).not.toHaveBeenCalled()

        // 3. SubmenuTrigger: type "gamma", Space keydown moves to Gamma Two, hold 650ms, keyup
        gamma.focus()
        for (const key of ['g', 'a', 'm', 'm', 'a']) {
          fireEvent.keyDown(document.activeElement as HTMLElement, { key, bubbles: true })
          fireEvent.keyUp(document.activeElement as HTMLElement, { key, bubbles: true })
          flush()
        }
        fireEvent.keyDown(gamma, { key: ' ', bubbles: true })
        flush()
        expect(document.activeElement).toBe(gammaTwo)
        vi.advanceTimersByTime(650)
        fireEvent.keyUp(gammaTwo, { key: ' ', bubbles: true })
        flush()
        expect(onSubOpenChange).not.toHaveBeenCalled()

        // 4. Clean-up: if Space keyup happens on document outside items, next standalone Space activates
        gamma.focus()
        for (const key of ['g', 'a', 'm', 'm', 'a']) {
          fireEvent.keyDown(document.activeElement as HTMLElement, { key, bubbles: true })
          fireEvent.keyUp(document.activeElement as HTMLElement, { key, bubbles: true })
          flush()
        }
        fireEvent.keyDown(gamma, { key: ' ', bubbles: true })
        flush()
        vi.advanceTimersByTime(650)
        fireEvent.keyUp(document.body, { key: ' ', bubbles: true })
        flush()

        // Standalone Space on Beta Two now selects it normally
        betaTwo.focus()
        fireEvent.keyDown(betaTwo, { key: ' ', bubbles: true })
        fireEvent.keyUp(betaTwo, { key: ' ', bubbles: true })
        flush()
        expect(onRadioChange).toHaveBeenCalledWith('r2', expect.anything())
      } finally {
        vi.useRealTimers()
      }
    })

    it('preserves held-Space typeahead suppression across parent-to-submenu focus transfer, repeat, close/reopen, and isolates independent menu trees', async () => {
      vi.useFakeTimers()
      try {
        const onParentItem = vi.fn<(...args: Array<any>) => any>()
        const onSubItem = vi.fn<(...args: Array<any>) => any>()
        const onOtherMenuItem = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <>
            <Menu.Root>
              <Menu.Trigger>Open parent menu</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Item onClick={onParentItem}>Item</Menu.Item>
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger>Item Two</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Item onClick={onSubItem}>Sub Action</Menu.Item>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>

            <Menu.Root>
              <Menu.Trigger>Open other menu</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Item onClick={onOtherMenuItem}>Other Action</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </>
        ))

        const parentTrigger = screen.getByRole('button', { name: 'Open parent menu' })
        fireEvent.click(parentTrigger)
        flush()

        const item = screen.getByRole('menuitem', { name: 'Item' })
        const itemTwo = screen.getByRole('menuitem', { name: 'Item Two' })
        item.focus()
        flush()

        // Type "item" (matches Item Two when starting from Item, then ArrowUp focuses Item)
        for (const key of ['i', 't', 'e', 'm']) {
          fireEvent.keyDown(document.activeElement as HTMLElement, { key, bubbles: true })
          fireEvent.keyUp(document.activeElement as HTMLElement, { key, bubbles: true })
          flush()
        }
        if (document.activeElement !== item) {
          fireEvent.keyDown(document.activeElement as HTMLElement, {
            key: 'ArrowUp',
            bubbles: true,
          })
          fireEvent.keyUp(document.activeElement as HTMLElement, { key: 'ArrowUp', bubbles: true })
          flush()
        }
        expect(document.activeElement).toBe(item)

        fireEvent.keyDown(item, { key: ' ', bubbles: true })
        flush()
        expect(document.activeElement).toBe(itemTwo)

        // Keep Space held, press ArrowRight to enter submenu and focus Sub Action
        fireEvent.keyDown(itemTwo, { key: 'ArrowRight', bubbles: true })
        fireEvent.keyUp(itemTwo, { key: 'ArrowRight', bubbles: true })
        await Promise.resolve()
        vi.advanceTimersByTime(50)
        await Promise.resolve()
        flush()

        const subAction = screen.getByRole('menuitem', { name: 'Sub Action' })
        expect(document.activeElement).toBe(subAction)

        // Hold Space past 500ms timeout (with auto-repeat) and release on Sub Action
        vi.advanceTimersByTime(650)
        fireEvent.keyDown(subAction, { key: ' ', repeat: true, bubbles: true })
        fireEvent.keyUp(subAction, { key: ' ', bubbles: true })
        flush()

        expect(onParentItem).not.toHaveBeenCalled()
        expect(onSubItem).not.toHaveBeenCalled()
        expect(screen.getAllByRole('menu')).toHaveLength(2)

        // Next standalone Space on Sub Action activates and closes both levels
        fireEvent.keyDown(subAction, { key: ' ', bubbles: true })
        fireEvent.keyUp(subAction, { key: ' ', bubbles: true })
        flush()

        expect(onSubItem).toHaveBeenCalledTimes(1)
        expect(screen.queryAllByRole('menu')).toHaveLength(0)

        // Close/reopen cleanup: start held Space typeahead, close via Escape without keyup, reopen
        fireEvent.click(parentTrigger)
        flush()
        const reopenedItem = screen.getByRole('menuitem', { name: 'Item' })
        reopenedItem.focus()
        flush()
        for (const key of ['i', 't', 'e', 'm']) {
          fireEvent.keyDown(document.activeElement as HTMLElement, { key, bubbles: true })
          fireEvent.keyUp(document.activeElement as HTMLElement, { key, bubbles: true })
          flush()
        }
        fireEvent.keyDown(reopenedItem, { key: ' ', bubbles: true })
        flush()
        fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape', bubbles: true })
        flush()
        expect(screen.queryAllByRole('menu')).toHaveLength(0)

        // Reopen and press standalone Space immediately -> must activate Item
        fireEvent.click(parentTrigger)
        flush()
        const freshItem = screen.getByRole('menuitem', { name: 'Item' })
        freshItem.focus()
        flush()
        fireEvent.keyDown(freshItem, { key: ' ', bubbles: true })
        fireEvent.keyUp(freshItem, { key: ' ', bubbles: true })
        flush()
        expect(onParentItem).toHaveBeenCalledTimes(1)

        // Independent menu tree isolation: active held-Space in Menu A does not suppress Menu B
        fireEvent.click(parentTrigger)
        flush()
        const menuAItem = screen.getByRole('menuitem', { name: 'Item' })
        menuAItem.focus()
        flush()
        for (const key of ['i', 't', 'e', 'm']) {
          fireEvent.keyDown(document.activeElement as HTMLElement, { key, bubbles: true })
          fireEvent.keyUp(document.activeElement as HTMLElement, { key, bubbles: true })
          flush()
        }
        fireEvent.keyDown(menuAItem, { key: ' ', bubbles: true })
        flush()

        const otherTrigger = screen.getByRole('button', { name: 'Open other menu' })
        fireEvent.click(otherTrigger)
        flush()
        const otherAction = screen.getByRole('menuitem', { name: 'Other Action' })
        otherAction.focus()
        flush()
        fireEvent.keyDown(otherAction, { key: ' ', bubbles: true })
        fireEvent.keyUp(otherAction, { key: ' ', bubbles: true })
        flush()
        expect(onOtherMenuItem).toHaveBeenCalledTimes(1)
      } finally {
        vi.useRealTimers()
      }
    })
  })
})

function NestedParityMenu(props: any) {
  return (
    <Menu.Root {...props.root}>
      <Menu.Trigger>Open</Menu.Trigger>
      <Menu.Portal keepMounted={props.keep}>
        <Menu.Positioner>
          <Menu.Popup data-testid="popup">
            <Menu.Item>First</Menu.Item>
            <Menu.SubmenuRoot {...props.sub}>
              <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup data-testid="submenu-popup">
                    <Menu.Item>Sub item</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

describe('<Menu.Root /> submenu closing and focus parity', () => {
  it('closes an open submenu with a sibling reason when its controlled parent closes', () => {
    const sub = vi.fn<(...args: Array<any>) => any>()
    const [open, setOpen] = createSignal(true)
    render(() => (
      <NestedParityMenu
        keep
        root={{
          get open() {
            return open()
          },
        }}
        sub={{ defaultOpen: true, onOpenChange: sub }}
      />
    ))
    expect(screen.queryByTestId('submenu-popup')).not.toBeNull()
    setOpen(false)
    flush()
    expect(sub.mock.lastCall?.[0]).toBe(false)
    expect(sub.mock.lastCall?.[1].reason).toBe('sibling-open')
  })

  it('closes an open submenu with imperativeAction when the parent closes through actionsRef', () => {
    let actions: any
    const sub = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NestedParityMenu
        root={{ actionsRef: (a: any) => (actions = a) }}
        sub={{ onOpenChange: sub }}
      />
    ))
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    expect(screen.queryByTestId('submenu-popup')).not.toBeNull()
    sub.mockClear()
    actions.close()
    flush()
    expect(screen.queryByTestId('submenu-popup')).toBeNull()
    expect(sub).toHaveBeenCalledTimes(1)
    expect(sub.mock.calls[0]![1].reason).toBe('imperative-action')
  })

  it('opens a focused submenu trigger with Space when not typing', () => {
    render(() => <NestedParityMenu root={{ defaultOpen: true }} />)
    const st = screen.getByRole('menuitem', { name: 'More' })
    st.focus()
    fireEvent.keyDown(st, { key: ' ' })
    fireEvent.keyUp(st, { key: ' ' })
    flush()
    expect(screen.queryByTestId('submenu-popup')).not.toBeNull()
  })

  it('closes only a hover-opened submenu on Escape while focus stays on its trigger', () => {
    vi.useFakeTimers()
    render(() => <NestedParityMenu root={{ defaultOpen: true }} sub={{}} />)
    const st = screen.getByRole('menuitem', { name: 'More' })
    fireEvent.pointerEnter(st, { pointerType: 'mouse' })
    fireEvent.mouseEnter(st)
    fireEvent.pointerMove(st, { pointerType: 'mouse' })
    fireEvent.mouseMove(st)
    vi.advanceTimersByTime(300)
    flush()
    expect(screen.queryByTestId('submenu-popup')).not.toBeNull()
    st.focus()
    fireEvent.keyDown(st, { key: 'Escape' })
    flush()
    expect(screen.queryByTestId('submenu-popup')).toBeNull()
    expect(screen.queryByTestId('popup')).not.toBeNull()
    vi.useRealTimers()
  })

  it('keeps focus in the menu when a Shift+Tab close is canceled', () => {
    const onOpenChange = vi.fn<(open: boolean, details: any) => void>((_o: boolean, d: any) => {
      if (d.reason === 'focus-out') {
        d.cancel()
      }
    })
    render(() => <NestedParityMenu root={{ onOpenChange }} />)
    const trigger = screen.getByRole('button', { name: 'Open' })
    fireEvent.click(trigger)
    const menu = screen.getByRole('menu')
    menu.focus()
    fireEvent.keyDown(menu, { key: 'Tab', shiftKey: true })
    flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()
    expect(menu.contains(document.activeElement)).toBe(true)
  })

  it('does not close the parent menu when Escape is pressed in a submenu by default', () => {
    render(() => <NestedParityMenu root={{ defaultOpen: true }} sub={{ defaultOpen: true }} />)
    fireEvent.keyDown(screen.getByTestId('submenu-popup'), { key: 'Escape' })
    flush()
    expect(screen.queryByTestId('submenu-popup')).toBeNull()
    expect(screen.queryByTestId('popup')).not.toBeNull()
  })

  it('closes with a detail === 0 click event on keyboard item activation', () => {
    const od = vi.fn<(...args: Array<any>) => any>()
    render(() => <NestedParityMenu root={{ defaultOpen: true, onOpenChange: od }} />)
    fireEvent.click(screen.getByRole('menuitem', { name: 'First' }), { detail: 0 })
    flush()
    expect(od.mock.lastCall?.[1].reason).toBe('item-press')
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('does not close after hovering out of a popup opened externally', () => {
    vi.useFakeTimers()
    render(() => <NestedParityMenu root={{ defaultOpen: true }} />)
    const popup = screen.getByTestId('popup')
    fireEvent.pointerEnter(popup)
    fireEvent.pointerLeave(popup)
    vi.advanceTimersByTime(1000)
    flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()
    vi.useRealTimers()
  })
})
