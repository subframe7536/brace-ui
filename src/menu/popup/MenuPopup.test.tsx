import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { userClick } from '../../test-util/user-click'
import { Menu } from '../index'

describe('<Menu.Popup />', () => {
  it('throws when rendered outside Menu.Root / Menu.Positioner', () => {
    expect(() => {
      render(() => <Menu.Popup />)
    }).toThrow(/Context|missing/)
  })

  it('renders role="menu" and data-open when opened', () => {
    render(() => (
      <Menu.Root defaultOpen>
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

    const popup = screen.getByRole('menu')
    expect(popup.getAttribute('data-open')).toBe('')
    expect(popup.getAttribute('tabindex')).toBe('-1')
  })

  it('supports horizontal aria-orientation from Menu.Root', () => {
    render(() => (
      <Menu.Root defaultOpen orientation="horizontal">
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Left</Menu.Item>
              <Menu.Item>Right</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    expect(screen.getByRole('menu').getAttribute('aria-orientation')).toBe('horizontal')
  })

  it('reflects side and align data attributes from positioner', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="top" align="end">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const popup = screen.getByRole('menu')
    expect(popup.getAttribute('data-side')).toBe('top')
    expect(popup.getAttribute('data-align')).toBe('end')
  })

  it('sets data-nested on submenu popup', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="root-popup">
              <Menu.SubmenuRoot defaultOpen>
                <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="sub-popup">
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

    expect(screen.getByTestId('root-popup').hasAttribute('data-nested')).toBe(false)
    expect(screen.getByTestId('sub-popup').getAttribute('data-nested')).toBe('')
  })

  it('focuses popup when opened via trigger click', () => {
    render(() => (
      <Menu.Root>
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

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(document.activeElement).toBe(screen.getByRole('menu'))
  })

  it('sets aria-labelledby to the trigger id by default', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger id="my-trigger">Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    expect(screen.getByRole('menu').getAttribute('aria-labelledby')).toBe('my-trigger')
  })

  it('respects custom id prop and links trigger aria-controls', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup id="custom-popup-id">
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    expect(screen.getByRole('menu').id).toBe('custom-popup-id')
    expect(screen.getByRole('button', { name: 'Open' }).getAttribute('aria-controls')).toBe(
      'custom-popup-id',
    )
  })

  it('supports custom render prop and class/style state callbacks', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner side="right" align="start">
            <Menu.Popup
              render={(p) => <nav {...p} />}
              class={(s) => `${s.open ? 'is-open' : 'is-closed'} ${s.side}-${s.align}`}
              style={(s) => ({ opacity: s.open ? '1' : '0' })}
            >
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const popup = screen.getByRole('menu')
    expect(popup.tagName).toBe('NAV')
    expect(popup.className).toBe('is-open right-start')
    expect(popup.style.opacity).toBe('1')
  })

  it('keeps popup mounted with data-closed when portal keepMounted is true', () => {
    const [open, setOpen] = createSignal(false)
    render(() => (
      <Menu.Root open={open()} onOpenChange={setOpen}>
        <Menu.Portal keepMounted>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.getAttribute('data-closed')).toBe('')
    setOpen(true)
    flush()
    expect(popup.getAttribute('data-open')).toBe('')
  })

  describe('data-instant', () => {
    function NestedMenu(props: { keepSubmenuMounted?: boolean }) {
      return (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Item>Item</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger data-testid="submenu-trigger">More</Menu.SubmenuTrigger>
                  <Menu.Portal keepMounted={props.keepSubmenuMounted}>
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

    it('is absent when the menu is opened with a mouse click', () => {
      render(() => <NestedMenu />)

      userClick(screen.getByRole('button', { name: 'Open' }))

      expect(screen.getByTestId('popup').hasAttribute('data-instant')).toBe(false)
    })

    it('is "click" when the menu is opened with an arrow key', () => {
      render(() => <NestedMenu />)

      const trigger = screen.getByRole('button', { name: 'Open' })
      trigger.focus()
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })

      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('click')
    })

    it('is "click" when a submenu is opened with an arrow key', async () => {
      render(() => <NestedMenu />)

      userClick(screen.getByRole('button', { name: 'Open' }))
      const popup = screen.getByTestId('popup')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      const submenuTrigger = screen.getByTestId('submenu-trigger')
      expect(document.activeElement).toBe(submenuTrigger)

      fireEvent.keyDown(submenuTrigger, { key: 'ArrowRight' })
      await Promise.resolve()
      flush()

      expect(screen.getByTestId('submenu-popup').getAttribute('data-instant')).toBe('click')
    })

    it('is "dismiss" when a submenu is closed with an arrow key', async () => {
      render(() => <NestedMenu keepSubmenuMounted />)

      userClick(screen.getByRole('button', { name: 'Open' }))
      const popup = screen.getByTestId('popup')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      const submenuTrigger = screen.getByTestId('submenu-trigger')
      expect(document.activeElement).toBe(submenuTrigger)

      // Open with Enter so the starting instant value differs from the close value.
      fireEvent.click(submenuTrigger, { detail: 0 })
      await Promise.resolve()
      flush()
      const submenuPopup = screen.getByTestId('submenu-popup')
      expect(submenuPopup.hasAttribute('data-open')).toBe(true)
      expect(submenuPopup.getAttribute('data-instant')).toBe('click')

      fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Sub item' }), { key: 'ArrowLeft' })

      expect(submenuPopup.hasAttribute('data-closed')).toBe(true)
      expect(submenuPopup.getAttribute('data-instant')).toBe('dismiss')
    })
  })

  describe('prop: finalFocus', () => {
    it('returns focus to the trigger by default when closed with Escape', () => {
      render(() => (
        <Menu.Root>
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

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(document.activeElement).toBe(trigger)
    })

    it('focuses a specific HTMLElement passed to finalFocus', () => {
      let targetEl: HTMLInputElement | undefined
      render(() => (
        <div>
          <input
            aria-label="Target"
            ref={(el) => {
              targetEl = el
            }}
          />
          <Menu.Root>
            <Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup finalFocus={() => targetEl}>
                  <Menu.Item>One</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(document.activeElement).toBe(targetEl)
    })

    it('does not move focus when finalFocus is false', () => {
      render(() => (
        <div>
          <Menu.Root>
            <Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup finalFocus={false}>
                  <Menu.Item onClick={() => screen.getByRole('textbox').focus()}>
                    Focus input
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <input aria-label="Other" />
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Focus input' }))
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Other' }))
    })

    it('resets the closing interaction type when a controlled menu reopens', () => {
      const finalFocus = vi.fn<(...args: Array<any>) => any>(() => true)
      const [open, setOpen] = createSignal(true)
      render(() => (
        <Menu.Root
          open={open()}
          onOpenChange={(next, details) => {
            if (details.reason === 'trigger-press' || details.reason === 'item-press') {
              setOpen(next)
            }
          }}
        >
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup finalFocus={finalFocus}>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.pointerDown(screen.getByRole('menuitem'), { pointerType: 'touch' })
      fireEvent.click(screen.getByRole('menuitem'), { detail: 1 })
      flush()
      expect(finalFocus).toHaveBeenLastCalledWith('touch')

      setOpen(true)
      flush()
      expect(screen.queryByRole('menu')).not.toBeNull()
      setOpen(false)
      flush()
      expect(finalFocus).toHaveBeenCalledTimes(2)
      expect(finalFocus).toHaveBeenLastCalledWith('')
    })

    it('passes interaction type to finalFocus callback on keyboard Escape close', () => {
      const finalFocus = vi.fn<(...args: Array<any>) => any>(() => true)
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup finalFocus={finalFocus}>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      fireEvent.keyDown(document, { key: 'Escape' })

      expect(finalFocus).toHaveBeenCalledWith('keyboard')
      expect(document.activeElement).toBe(trigger)
    })

    it('skips focus restoration when finalFocus callback returns false or null', () => {
      render(() => (
        <div>
          <input aria-label="Stay" />
          <Menu.Root>
            <Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup finalFocus={() => false}>
                  <Menu.Item onClick={() => screen.getByRole('textbox').focus()}>Move</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Move' }))
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Stay' }))
    })

    it('accepts a direct HTMLElement instance for finalFocus', () => {
      const target = document.createElement('button')
      target.textContent = 'External target'
      document.body.append(target)

      try {
        render(() => (
          <Menu.Root>
            <Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup finalFocus={target}>
                  <Menu.Item>One</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ))

        fireEvent.click(screen.getByRole('button', { name: 'Open' }))
        fireEvent.keyDown(document, { key: 'Escape' })
        expect(document.activeElement).toBe(target)
      } finally {
        target.remove()
      }
    })
  })

  it('focuses popup menu content when opened with Enter inside a ShadowRoot', () => {
    const shadowHost = document.createElement('div')
    document.body.append(shadowHost)
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' })
    const mountPoint = document.createElement('div')
    shadowRoot.append(mountPoint)

    try {
      render(
        () => (
          <Menu.Root>
            <Menu.Trigger data-testid="shadow-menu-trigger">Open Shadow Menu</Menu.Trigger>
            <Menu.Portal container={shadowRoot}>
              <Menu.Positioner>
                <Menu.Popup data-testid="shadow-menu-popup">
                  <Menu.Item data-testid="shadow-menu-item">First</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ),
        { container: mountPoint },
      )

      const trigger = shadowRoot.querySelector<HTMLButtonElement>(
        '[data-testid="shadow-menu-trigger"]',
      )!
      trigger.focus()
      fireEvent.keyDown(trigger, { key: 'Enter' })
      fireEvent.click(trigger, { detail: 0 })

      const popup = shadowRoot.querySelector('[data-testid="shadow-menu-popup"]')
      expect(popup).not.toBeNull()
      expect(shadowRoot.activeElement).not.toBeNull()
      expect(popup?.contains(shadowRoot.activeElement)).toBe(true)
    } finally {
      shadowHost.remove()
    }
  })
})

describe('<Menu.Popup /> finalFocus interaction type', () => {
  function renderMenu(finalFocus: (type: string) => boolean) {
    render(() => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup finalFocus={finalFocus}>
              <Menu.Item>Close</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    return screen.getByRole('button', { name: 'Open' })
  }

  it('receives the interaction type of the item press that closed the menu', () => {
    const finalFocus = vi.fn<(type: string) => boolean>(() => true)
    const trigger = renderMenu(finalFocus)

    fireEvent.click(trigger)
    let item = screen.getByRole('menuitem', { name: 'Close' })
    fireEvent.pointerDown(item, { pointerType: 'touch' })
    fireEvent.click(item, { detail: 1 })
    expect(finalFocus).toHaveBeenLastCalledWith('touch')

    fireEvent.click(trigger)
    item = screen.getByRole('menuitem', { name: 'Close' })
    fireEvent.pointerDown(item, { pointerType: 'mouse' })
    fireEvent.click(item, { detail: 1 })
    expect(finalFocus).toHaveBeenLastCalledWith('mouse')

    fireEvent.click(trigger)
    item = screen.getByRole('menuitem', { name: 'Close' })
    fireEvent.click(item, { detail: 0 })
    expect(finalFocus).toHaveBeenLastCalledWith('keyboard')
  })
})
