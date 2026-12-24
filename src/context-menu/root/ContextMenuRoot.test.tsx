import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { Dialog } from '../../dialog'
import { DirectionProvider } from '../../direction-provider'
import { REASONS } from '../../internals/reasons'
import { ContextMenu } from '../index'

describe('<ContextMenu.Root />', () => {
  it('opens on right click (contextmenu) and closes on Escape or item click', () => {
    const onSelect = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger>Right click area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item onClick={onSelect}>Copy</ContextMenu.Item>
              <ContextMenu.Item>Paste</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const trigger = screen.getByText('Right click area')
    expect(screen.queryByRole('menu')).toBeNull()

    fireEvent.contextMenu(trigger, { clientX: 100, clientY: 120 })
    expect(screen.getByRole('menu')).toBeTruthy()
    expect(trigger.getAttribute('data-popup-open')).toBe('')

    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy' }))
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('supports controlled open state and cancelable onOpenChange', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>((_open, details) => {
      if (details.reason === 'escape-key') {
        details.cancel()
      }
    })
    const [open, setOpen] = createSignal(false)

    render(() => (
      <ContextMenu.Root
        open={open()}
        onOpenChange={(next, details) => {
          onOpenChange(next, details)
          if (!details.isCanceled) {
            setOpen(next)
          }
        }}
      >
        <ContextMenu.Trigger>Target</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Action</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByText('Target'))
    expect(screen.getByRole('menu')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('does not open when disabled', () => {
    render(() => (
      <ContextMenu.Root disabled>
        <ContextMenu.Trigger>Disabled target</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Action</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByText('Disabled target'))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('supports defaultOpen', () => {
    render(() => (
      <ContextMenu.Root defaultOpen>
        <ContextMenu.Trigger>Target</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Open Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    expect(screen.getByRole('menu')).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Open Item' })).toBeTruthy()
  })

  it('supports imperative close via actionsRef', () => {
    let actions: ContextMenu.Root.Actions | undefined
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <ContextMenu.Root
        defaultOpen
        onOpenChange={onOpenChange}
        actionsRef={(a) => {
          actions = a
        }}
      >
        <ContextMenu.Trigger>Target</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    expect(screen.getByRole('menu')).toBeTruthy()
    actions?.close()
    flush()
    expect(screen.queryByRole('menu')).toBeNull()
    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: REASONS.imperativeAction }),
    )
  })

  it('supports nested submenus and closes submenu on ArrowLeft', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger>Area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Top Item</ContextMenu.Item>
              <ContextMenu.SubmenuRoot>
                <ContextMenu.SubmenuTrigger>More</ContextMenu.SubmenuTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.Positioner>
                    <ContextMenu.Popup>
                      <ContextMenu.Item>Sub Item</ContextMenu.Item>
                    </ContextMenu.Popup>
                  </ContextMenu.Positioner>
                </ContextMenu.Portal>
              </ContextMenu.SubmenuRoot>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByText('Area'))
    const subTrigger = screen.getByRole('menuitem', { name: 'More' })
    fireEvent.click(subTrigger)
    const subItem = screen.getByRole('menuitem', { name: 'Sub Item' })
    expect(subItem).toBeTruthy()

    fireEvent.keyDown(subItem, { key: 'ArrowLeft' })
    expect(screen.queryByRole('menuitem', { name: 'Sub Item' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: 'Top Item' })).toBeTruthy()
  })

  it('keeps a hover-opened submenu open while the pointer crosses the parent menu toward it', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger>Area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner data-testid="positioner">
            <ContextMenu.Popup data-testid="menu">
              <ContextMenu.SubmenuRoot>
                <ContextMenu.SubmenuTrigger delay={0}>Add to Playlist</ContextMenu.SubmenuTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.Positioner data-testid="submenu-positioner">
                    <ContextMenu.Popup data-testid="submenu">
                      <ContextMenu.Item>Get Up!</ContextMenu.Item>
                      <ContextMenu.Item>New playlist</ContextMenu.Item>
                    </ContextMenu.Popup>
                  </ContextMenu.Positioner>
                </ContextMenu.Portal>
              </ContextMenu.SubmenuRoot>
              <ContextMenu.Item>Play Next</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByText('Area'))
    const menu = screen.getByTestId('menu')
    const subTrigger = screen.getByRole('menuitem', { name: 'Add to Playlist' })
    expect(menu.style.pointerEvents).toBe('')

    fireEvent.pointerEnter(subTrigger, { pointerType: 'mouse' })
    const submenu = screen.getByTestId('submenu')

    // Only the parent menu is shielded; the submenu trigger and the submenu stay interactive.
    expect(menu.style.pointerEvents).toBe('none')
    expect(subTrigger.style.pointerEvents).toBe('auto')
    expect(screen.getByTestId('submenu-positioner').style.pointerEvents).toBe('auto')

    // Trigger above "Play Next"; the submenu opens to its right and extends downward.
    subTrigger.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 0, y: 40, width: 100, height: 20 })
    submenu.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 104, y: 36, width: 100, height: 120 })

    // Leave through the trigger's bottom edge, heading down-right toward "New playlist".
    fireEvent.pointerLeave(subTrigger, { pointerType: 'mouse', clientX: 95, clientY: 60 })

    // The parent menu is shielded, so the browser targets its positioner rather than "Play Next".
    const parentPositioner = screen.getByTestId('positioner')
    fireEvent.pointerMove(parentPositioner, { pointerType: 'mouse', clientX: 97, clientY: 62 })
    fireEvent.mouseMove(parentPositioner, { clientX: 97, clientY: 62 })

    expect(screen.getByTestId('submenu')).toBe(submenu)
    expect(menu.style.pointerEvents).toBe('none')
    expect(
      screen.getByRole('menuitem', { name: 'Play Next' }).hasAttribute('data-highlighted'),
    ).toBe(false)

    const newPlaylist = screen.getByRole('menuitem', { name: 'New playlist' })
    fireEvent.pointerMove(newPlaylist, { pointerType: 'mouse', clientX: 150, clientY: 140 })
    fireEvent.mouseMove(newPlaylist, { clientX: 150, clientY: 140 })

    expect(screen.getByTestId('submenu')).toBe(submenu)
    expect(newPlaylist.hasAttribute('data-highlighted')).toBe(true)
    expect(menu.style.pointerEvents).toBe('')
  })

  it('closes the submenu when the pointer leaves the safe area for a parent menu item', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger>Area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner data-testid="positioner">
            <ContextMenu.Popup data-testid="menu">
              <ContextMenu.SubmenuRoot>
                <ContextMenu.SubmenuTrigger delay={0}>Add to Playlist</ContextMenu.SubmenuTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.Positioner>
                    <ContextMenu.Popup data-testid="submenu">
                      <ContextMenu.Item>New playlist</ContextMenu.Item>
                    </ContextMenu.Popup>
                  </ContextMenu.Positioner>
                </ContextMenu.Portal>
              </ContextMenu.SubmenuRoot>
              <ContextMenu.Item>Play Next</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByText('Area'))
    const subTrigger = screen.getByRole('menuitem', { name: 'Add to Playlist' })
    fireEvent.pointerEnter(subTrigger, { pointerType: 'mouse' })
    subTrigger.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 0, y: 40, width: 100, height: 20 })
    screen.getByTestId('submenu').getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 104, y: 36, width: 100, height: 120 })

    // Straight down onto "Play Next", away from the submenu.
    fireEvent.pointerLeave(subTrigger, { pointerType: 'mouse', clientX: 30, clientY: 60 })
    const parentPositioner = screen.getByTestId('positioner')
    fireEvent.pointerMove(parentPositioner, { pointerType: 'mouse', clientX: 30, clientY: 72 })

    expect(screen.queryByTestId('submenu')).toBeNull()
    expect(screen.getByTestId('menu').style.pointerEvents).toBe('')

    const playNext = screen.getByRole('menuitem', { name: 'Play Next' })
    fireEvent.pointerMove(playNext, { pointerType: 'mouse', clientX: 30, clientY: 74 })
    expect(playNext.hasAttribute('data-highlighted')).toBe(true)
  })

  it('stays open when pressing ArrowLeft on a top-level item', () => {
    render(() => (
      <ContextMenu.Root defaultOpen>
        <ContextMenu.Trigger>Area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Top Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const item = screen.getByRole('menuitem', { name: 'Top Item' })
    fireEvent.keyDown(item, { key: 'ArrowLeft' })
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('closes on outside pointer down', () => {
    render(() => (
      <div>
        <button type="button">Outside</button>
        <ContextMenu.Root>
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      </div>
    ))

    fireEvent.contextMenu(screen.getByText('Area'))
    expect(screen.getByRole('menu')).toBeTruthy()

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('supports checkbox and radio items inside context menu', () => {
    const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
    const onValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <ContextMenu.Root defaultOpen>
        <ContextMenu.Trigger>Area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.CheckboxItem onCheckedChange={onCheckedChange}>
                Grid
              </ContextMenu.CheckboxItem>
              <ContextMenu.RadioGroup defaultValue="a" onValueChange={onValueChange}>
                <ContextMenu.RadioItem value="a">A</ContextMenu.RadioItem>
                <ContextMenu.RadioItem value="b">B</ContextMenu.RadioItem>
              </ContextMenu.RadioGroup>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Grid' }))
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything())

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'B' }))
    expect(onValueChange).toHaveBeenCalledWith('b', expect.anything())
  })

  it('calls onOpenChangeComplete when opening and closing', async () => {
    const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <ContextMenu.Root onOpenChangeComplete={onOpenChangeComplete}>
        <ContextMenu.Trigger>Area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByText('Area'))
    await vi.waitFor(() => {
      expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
    })

    fireEvent.keyDown(document, { key: 'Escape' })
    await vi.waitFor(() => {
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    })
  })

  describe('prop: collisionAvoidance', () => {
    it('accepts collisionAvoidance config on ContextMenu.Positioner', () => {
      render(() => (
        <ContextMenu.Root defaultOpen>
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner
              data-testid="positioner"
              side="bottom"
              collisionAvoidance={{ side: 'flip', align: 'shift' }}
            >
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const positioner = screen.getByTestId('positioner')
      expect(positioner.hasAttribute('data-side')).toBe(true)
      expect(positioner.hasAttribute('data-align')).toBe(true)
    })

    it('supports collisionAvoidance side none', () => {
      render(() => (
        <ContextMenu.Root defaultOpen>
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner
              data-testid="positioner"
              side="right"
              collisionAvoidance={{ side: 'none', align: 'none' }}
            >
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      expect(screen.getByTestId('positioner').getAttribute('data-side')).toBe('right')
    })
  })

  describe('prop: finalFocus', () => {
    it.each([
      ['omitted', undefined],
      ['true', true],
      ['a callback returning true', () => true],
    ])(
      'restores focus to the previously focused element when finalFocus is %s',
      (_name, finalFocus) => {
        render(() => (
          <>
            <button data-testid="surface">Surface</button>
            <ContextMenu.Root>
              <ContextMenu.Trigger>Area</ContextMenu.Trigger>
              <ContextMenu.Portal>
                <ContextMenu.Positioner>
                  <ContextMenu.Popup finalFocus={finalFocus as any}>
                    <ContextMenu.Item>Item</ContextMenu.Item>
                  </ContextMenu.Popup>
                </ContextMenu.Positioner>
              </ContextMenu.Portal>
            </ContextMenu.Root>
          </>
        ))

        const surface = screen.getByTestId('surface')
        surface.focus()
        fireEvent.contextMenu(screen.getByText('Area'))
        expect(screen.getByRole('menu')).toBeTruthy()
        fireEvent.keyDown(document, { key: 'Escape' })
        flush()
        expect(document.activeElement).toBe(surface)
      },
    )
  })

  describe('prop: preventScroll', () => {
    it('locks body scroll by default when open and releases it on close', () => {
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      expect(document.body.style.overflow).toBe('')

      fireEvent.contextMenu(screen.getByText('Area'))
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(document.body.style.overflow).toBe('hidden')

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menu')).toBeNull()
      expect(document.body.style.overflow).toBe('')
    })

    it('releases body scroll lock when unmounted while open', () => {
      const { unmount } = render(() => (
        <ContextMenu.Root defaultOpen>
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      expect(document.body.style.overflow).toBe('hidden')
      unmount()
      expect(document.body.style.overflow).toBe('')
    })

    it('skips body scroll lock when preventScroll is false while preserving backdrop, ARIA, focus, and outside dismissal', () => {
      render(() => (
        <div>
          <button type="button">Outside</button>
          <ContextMenu.Root preventScroll={false}>
            <ContextMenu.Trigger>Area</ContextMenu.Trigger>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup>
                  <ContextMenu.Item>Item</ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>
        </div>
      ))

      const trigger = screen.getByText('Area')
      fireEvent.contextMenu(trigger)

      const menu = screen.getByRole('menu')
      expect(menu).toBeTruthy()
      expect(trigger.getAttribute('data-popup-open')).toBe('')
      expect(document.body.style.overflow).toBe('')
      expect(document.querySelector('[role="presentation"]')).toBeTruthy()

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('releases and reacquires body scroll lock when preventScroll changes reactively', () => {
      const [preventScroll, setPreventScroll] = createSignal(true)
      render(() => (
        <ContextMenu.Root defaultOpen preventScroll={preventScroll()}>
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      expect(document.body.style.overflow).toBe('hidden')

      setPreventScroll(false)
      flush()
      expect(document.body.style.overflow).toBe('')

      setPreventScroll(true)
      flush()
      expect(document.body.style.overflow).toBe('hidden')
    })

    it('keeps Escape closing the top Dialog rather than the underlying ContextMenu when preventScroll toggles', () => {
      const [preventScroll, setPreventScroll] = createSignal(true)
      const [dialogOpen, setDialogOpen] = createSignal(false)

      render(() => (
        <div>
          <ContextMenu.Root preventScroll={preventScroll()}>
            <ContextMenu.Trigger>Area</ContextMenu.Trigger>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup>
                  <ContextMenu.Item>Item</ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>
          <Dialog.Root open={dialogOpen()} onOpenChange={setDialogOpen}>
            <Dialog.Portal>
              <Dialog.Popup>
                <Dialog.Title>Top Dialog</Dialog.Title>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      fireEvent.contextMenu(screen.getByText('Area'))
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(document.body.style.overflow).toBe('hidden')

      setDialogOpen(true)
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()

      // Toggling preventScroll on the underlying ContextMenu must not re-push its overlay layer;
      // Dialog still holds its own scroll lock until dismissed.
      setPreventScroll(false)
      flush()
      expect(document.body.style.overflow).toBe('hidden')

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(document.body.style.overflow).toBe('')

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menu')).toBeNull()
    })
  })

  describe('upstream interaction parity (mac pointer release)', () => {
    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'platform')
    beforeAll(() => {
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true })
    })
    afterAll(() => {
      if (descriptor) {
        Object.defineProperty(navigator, 'platform', descriptor)
      } else {
        delete (navigator as any).platform
      }
    })

    it('returns focus to the focused surface when closing with Escape', () => {
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger render={(p) => <button {...p} />}>Surface</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))
      const surface = screen.getByRole('button', { name: 'Surface' })
      surface.focus()
      fireEvent.contextMenu(surface, { clientX: 20, clientY: 20, button: 2 })
      flush()
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
      expect(document.activeElement).toBe(surface)
    })

    for (const [name, off, x] of [
      ['0', 0, 12],
      ['neg', -5, 18],
    ] as const) {
      it(`ignores mouseup directly under the cursor when alignOffset is ${name}`, () => {
        const onOpenChange = vi.fn<(...args: Array<any>) => any>()
        render(() => (
          <ContextMenu.Root onOpenChange={onOpenChange}>
            <ContextMenu.Trigger data-testid="t">Surface</ContextMenu.Trigger>
            <ContextMenu.Portal>
              <ContextMenu.Positioner alignOffset={off}>
                <ContextMenu.Popup data-testid="p">
                  <ContextMenu.Item data-testid="i">Action</ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>
        ))
        fireEvent.contextMenu(screen.getByTestId('t'), { clientX: x, clientY: x, button: 2 })
        fireEvent.mouseUp(screen.getByTestId('i'), { button: 2, clientX: x, clientY: x })
        flush()
        expect(screen.queryByTestId('p')).not.toBeNull()
        expect(onOpenChange).toHaveBeenCalledTimes(1)
      })
    }

    it('allows mouseup after leaving the initial cursor point', () => {
      vi.useFakeTimers()
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <ContextMenu.Root onOpenChange={onOpenChange}>
          <ContextMenu.Trigger data-testid="t">Surface</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner alignOffset={0}>
              <ContextMenu.Popup data-testid="p">
                <ContextMenu.Item data-testid="i">Action</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))
      fireEvent.contextMenu(screen.getByTestId('t'), { clientX: 20, clientY: 20, button: 2 })
      fireEvent.pointerMove(document.body, { clientX: 24, clientY: 24 })
      fireEvent.mouseUp(screen.getByTestId('i'), { button: 2, clientX: 24, clientY: 24 })
      flush()
      expect(screen.queryByTestId('p')).toBeNull()
      expect(onOpenChange.mock.lastCall?.[0]).toBe(false)
      vi.useRealTimers()
    })

    it('does not activate a submenu trigger when releasing the context menu pointer over it', () => {
      const sub = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger data-testid="t">Surface</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup data-testid="p">
                <ContextMenu.SubmenuRoot onOpenChange={sub}>
                  <ContextMenu.SubmenuTrigger data-testid="st" openOnHover={false}>
                    More
                  </ContextMenu.SubmenuTrigger>
                  <ContextMenu.Portal>
                    <ContextMenu.Positioner>
                      <ContextMenu.Popup data-testid="sp">
                        <ContextMenu.Item>Deep</ContextMenu.Item>
                      </ContextMenu.Popup>
                    </ContextMenu.Positioner>
                  </ContextMenu.Portal>
                </ContextMenu.SubmenuRoot>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))
      fireEvent.contextMenu(screen.getByTestId('t'), { clientX: 20, clientY: 20, button: 2 })
      fireEvent.pointerMove(document.body, { clientX: 24, clientY: 24 })
      fireEvent.mouseUp(screen.getByTestId('st'), { button: 2, clientX: 24, clientY: 24 })
      flush()
      expect(screen.queryByTestId('sp')).toBeNull()
      expect(sub).not.toHaveBeenCalled()
    })

    it('closes nested submenus when releasing the context menu pointer over an item', () => {
      vi.useFakeTimers()
      const rootChange = vi.fn<(...args: Array<any>) => any>()
      const subChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <ContextMenu.Root onOpenChange={rootChange}>
          <ContextMenu.Trigger data-testid="t">Surface</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup data-testid="p">
                <ContextMenu.SubmenuRoot defaultOpen onOpenChange={subChange}>
                  <ContextMenu.SubmenuTrigger delay={1} data-testid="st">
                    More
                  </ContextMenu.SubmenuTrigger>
                  <ContextMenu.Portal>
                    <ContextMenu.Positioner>
                      <ContextMenu.Popup data-testid="sp">
                        <ContextMenu.Item data-testid="si">Deep</ContextMenu.Item>
                      </ContextMenu.Popup>
                    </ContextMenu.Positioner>
                  </ContextMenu.Portal>
                </ContextMenu.SubmenuRoot>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))
      fireEvent.contextMenu(screen.getByTestId('t'), { clientX: 10, clientY: 10, button: 2 })
      flush()
      fireEvent.mouseUp(screen.getByTestId('si'), { button: 2 })
      flush()
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.queryByTestId('sp')).toBeNull()
      expect(screen.queryByTestId('p')).toBeNull()
      expect(subChange.mock.lastCall?.[1].reason).toBe(REASONS.itemPress)
      expect(rootChange.mock.lastCall?.[1].reason).toBe(REASONS.itemPress)
      vi.useRealTimers()
    })

    for (const [dir, openKey, closeKey] of [
      ['ltr', 'ArrowRight', 'ArrowLeft'],
      ['rtl', 'ArrowLeft', 'ArrowRight'],
    ] as const) {
      it(`horizontal arrow keys keep top-level open and close only the submenu (${dir})`, async () => {
        const onOpenChange = vi.fn<(...args: Array<any>) => any>()
        render(() => (
          <DirectionProvider direction={dir}>
            <ContextMenu.Root onOpenChange={onOpenChange}>
              <ContextMenu.Trigger>Surface</ContextMenu.Trigger>
              <ContextMenu.Portal>
                <ContextMenu.Positioner>
                  <ContextMenu.Popup>
                    <ContextMenu.Item>Item 1</ContextMenu.Item>
                    <ContextMenu.SubmenuRoot>
                      <ContextMenu.SubmenuTrigger>More</ContextMenu.SubmenuTrigger>
                      <ContextMenu.Portal>
                        <ContextMenu.Positioner>
                          <ContextMenu.Popup>
                            <ContextMenu.Item>Nested item</ContextMenu.Item>
                          </ContextMenu.Popup>
                        </ContextMenu.Positioner>
                      </ContextMenu.Portal>
                    </ContextMenu.SubmenuRoot>
                  </ContextMenu.Popup>
                </ContextMenu.Positioner>
              </ContextMenu.Portal>
            </ContextMenu.Root>
          </DirectionProvider>
        ))
        fireEvent.contextMenu(screen.getByText('Surface'), {
          clientX: 20,
          clientY: 20,
          button: 2,
        })
        flush()
        const menu = screen.getByRole('menu')
        fireEvent.keyDown(menu, { key: 'ArrowDown' })
        flush()
        fireEvent.keyDown(menu, { key: closeKey })
        flush()
        expect(screen.queryByRole('menu')).not.toBeNull()
        expect(onOpenChange).not.toHaveBeenCalledWith(false, expect.anything())
        fireEvent.keyDown(menu, { key: 'End' })
        flush()
        fireEvent.keyDown(menu, { key: openKey })
        await Promise.resolve()
        flush()
        const nested = screen.getByRole('menuitem', { name: 'Nested item' })
        expect(nested.getAttribute('data-highlighted')).toBe('')
        fireEvent.keyDown(nested, { key: closeKey })
        flush()
        expect(screen.queryByRole('menuitem', { name: 'Nested item' })).toBeNull()
        expect(onOpenChange).not.toHaveBeenCalledWith(false, expect.anything())
      })
    }

    for (const shift of [false, true]) {
      it(`returns focus to the focused surface when closing with ${shift ? 'Shift+Tab' : 'Tab'}`, () => {
        render(() => (
          <ContextMenu.Root>
            <ContextMenu.Trigger render={(p) => <button {...p} />}>Surface</ContextMenu.Trigger>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup>
                  <ContextMenu.Item>Item</ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>
        ))
        const surface = screen.getByRole('button', { name: 'Surface' })
        surface.focus()
        fireEvent.contextMenu(surface, { clientX: 20, clientY: 20, button: 2 })
        flush()
        expect(document.activeElement).toBe(screen.getByRole('menu'))
        fireEvent.keyDown(screen.getByRole('menu'), { key: 'Tab', shiftKey: shift })
        flush()
        expect(screen.queryByRole('menu')).toBeNull()
        expect(document.activeElement).toBe(surface)
      })
    }
  })
})
