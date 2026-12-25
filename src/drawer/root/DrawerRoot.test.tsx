import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Drawer } from '../index'
import type { DrawerRootActions, DrawerRootChangeEventDetails } from '../index'

afterEach(cleanup)

describe('Drawer.Root', () => {
  describe('uncontrolled open/close', () => {
    it('opens and closes uncontrolled via Trigger, Close, Escape, and outside press', () => {
      render(() => (
        <Drawer.Root>
          <Drawer.Trigger>Open drawer</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport data-testid="viewport">
              <Drawer.Popup data-testid="popup">
                <Drawer.Title>Drawer Title</Drawer.Title>
                <Drawer.Description>Drawer Description</Drawer.Description>
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open drawer' })
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.hasAttribute('data-popup-open')).toBe(false)
      expect(screen.queryByRole('dialog')).toBeNull()

      fireEvent.click(trigger)

      const popup = screen.getByRole('dialog')
      expect(popup).toBeTruthy()
      expect(popup.getAttribute('aria-modal')).toBe('true')
      expect(popup.hasAttribute('data-open')).toBe(true)
      expect(popup.getAttribute('data-swipe-direction')).toBe('down')

      const title = screen.getByText('Drawer Title')
      const desc = screen.getByText('Drawer Description')
      expect(popup.getAttribute('aria-labelledby')).toBe(title.id)
      expect(popup.getAttribute('aria-describedby')).toBe(desc.id)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(trigger.getAttribute('aria-expanded')).toBe('false')

      // Re-open and dismiss with Escape
      fireEvent.click(trigger)
      expect(screen.getByRole('dialog')).toBeTruthy()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()

      // Re-open and dismiss with outside press
      fireEvent.click(trigger)
      expect(screen.getByRole('dialog')).toBeTruthy()
      fireEvent.pointerDown(document.body, { button: 0, pointerId: 1, pointerType: 'mouse' })
      fireEvent.pointerUp(document.body, { button: 0, pointerId: 1, pointerType: 'mouse' })
      fireEvent.click(document.body, { button: 0, detail: 1 })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('renders initially open when defaultOpen is true', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Initially Open</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('popup')).toBeTruthy()
      expect(
        screen.getByRole('button', { name: 'Open', hidden: true }).getAttribute('aria-expanded'),
      ).toBe('true')
    })

    it('renders initially closed when defaultOpen is false', () => {
      render(() => (
        <Drawer.Root defaultOpen={false}>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Closed</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('keeps popup in DOM with hidden attribute when Portal has keepMounted', () => {
      render(() => (
        <Drawer.Root>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal keepMounted>
            <Drawer.Viewport data-testid="viewport">
              <Drawer.Popup data-testid="popup">Mounted</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.hasAttribute('hidden')).toBe(true)

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(popup.hasAttribute('hidden')).toBe(false)
    })

    it('toggles drawer closed when clicking Trigger while already open in non-modal mode', () => {
      render(() => (
        <Drawer.Root modal={false}>
          <Drawer.Trigger>Toggle</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Body</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.click(trigger)
      expect(screen.getByTestId('popup')).toBeTruthy()

      fireEvent.click(trigger)
      expect(screen.queryByTestId('popup')).toBeNull()
    })
  })

  describe('controlled open and onOpenChange', () => {
    it('respects controlled open, onOpenChange details, and eventDetails.cancel()', () => {
      const reasons: Array<string> = []
      let cancelNext = false

      const [open, setOpen] = createSignal(false)

      render(() => (
        <Drawer.Root
          open={open()}
          onOpenChange={(nextOpen, details: DrawerRootChangeEventDetails) => {
            reasons.push(details.reason)
            if (cancelNext) {
              details.cancel()
              return
            }
            setOpen(nextOpen)
          }}
        >
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(open()).toBe(true)
      expect(reasons).toEqual(['trigger-press'])

      cancelNext = true
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(open()).toBe(true)
      expect(reasons).toEqual(['trigger-press', 'escape-key'])

      cancelNext = false
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(open()).toBe(false)
      expect(reasons).toEqual(['trigger-press', 'escape-key', 'close-press'])
    })

    it('stays open when controlled open prop is not updated in onOpenChange', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root open onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'close-press' }),
      )
      expect(screen.getByTestId('popup')).toBeTruthy()
    })

    it('updates DOM when controlled open signal toggles programmatically', () => {
      const [open, setOpen] = createSignal(false)

      render(() => (
        <Drawer.Root open={open()}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Controlled</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.queryByTestId('popup')).toBeNull()

      setOpen(true)
      flush()
      expect(screen.getByTestId('popup')).toBeTruthy()

      setOpen(false)
      flush()
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('emits outside-press reason in onOpenChange when clicking outside', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.pointerDown(document.body, { button: 0, pointerId: 1, pointerType: 'mouse' })
      fireEvent.pointerUp(document.body, { button: 0, pointerId: 1, pointerType: 'mouse' })
      fireEvent.click(document.body, { button: 0, detail: 1 })

      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'outside-press' }),
      )
    })

    it('passes the trigger element in eventDetails.trigger on open', () => {
      let receivedTrigger: Element | undefined

      render(() => (
        <Drawer.Root
          onOpenChange={(_open, details) => {
            receivedTrigger = details.trigger
          }}
        >
          <Drawer.Trigger data-testid="trigger">Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const trigger = screen.getByTestId('trigger')
      fireEvent.click(trigger)
      expect(receivedTrigger).toBe(trigger)
    })

    it('invokes onOpenChangeComplete when opening and closing', async () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root onOpenChangeComplete={onOpenChangeComplete}>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      vi.useFakeTimers()
      try {
        fireEvent.click(screen.getByRole('button', { name: 'Open' }))
        vi.runAllTimers()
        expect(onOpenChangeComplete).toHaveBeenCalledWith(true)

        fireEvent.click(screen.getByRole('button', { name: 'Close' }))
        vi.runAllTimers()
        expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
      } finally {
        vi.useRealTimers()
      }
    })

    it('does not open uncontrolled drawer when onOpenChange calls eventDetails.cancel()', () => {
      render(() => (
        <Drawer.Root
          onOpenChange={(nextOpen, details) => {
            if (nextOpen) {
              details.cancel()
            }
          }}
        >
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Blocked</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('does not close on Escape when defaultPrevented is already true on keydown event', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      event.preventDefault()
      document.dispatchEvent(event)

      expect(screen.getByTestId('popup')).toBeTruthy()
    })
  })

  describe('modal prop', () => {
    it('sets aria-modal="true" by default when modal is true', () => {
      render(() => (
        <Drawer.Root defaultOpen modal>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Modal</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('popup').getAttribute('aria-modal')).toBe('true')
    })

    it('omits aria-modal and allows outside interaction when modal is false', () => {
      const onOutsideClick = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <>
          <button type="button" onClick={onOutsideClick}>
            Outside Action
          </button>
          <Drawer.Root defaultOpen modal={false} disablePointerDismissal>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">Non-modal</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        </>
      ))

      expect(screen.getByTestId('popup').getAttribute('aria-modal')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Outside Action' }))
      expect(onOutsideClick).toHaveBeenCalledTimes(1)
    })

    it('omits aria-modal but still traps focus when modal="trap-focus"', () => {
      render(() => (
        <Drawer.Root defaultOpen modal="trap-focus">
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <button type="button" data-testid="first">
                  First
                </button>
                <button type="button" data-testid="last">
                  Last
                </button>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.getAttribute('aria-modal')).toBeNull()

      const last = screen.getByTestId('last')
      last.focus()
      fireEvent.keyDown(popup, { key: 'Tab' })
      expect(document.activeElement).toBe(screen.getByTestId('first'))
    })

    it('closes non-modal drawer on outside press when disablePointerDismissal is false', () => {
      render(() => (
        <Drawer.Root defaultOpen modal={false}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Non-modal dismissible</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('popup')).toBeTruthy()
      fireEvent.pointerDown(document.body, { button: 0, pointerId: 1, pointerType: 'mouse' })
      fireEvent.pointerUp(document.body, { button: 0, pointerId: 1, pointerType: 'mouse' })
      fireEvent.click(document.body, { button: 0, detail: 1 })
      expect(screen.queryByTestId('popup')).toBeNull()
    })
  })

  describe('disablePointerDismissal', () => {
    it('prevents outside dismissal when disablePointerDismissal is true', () => {
      render(() => (
        <Drawer.Root defaultOpen disablePointerDismissal>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      fireEvent.pointerDown(document.body, { button: 0, pointerId: 1, pointerType: 'mouse' })
      fireEvent.pointerUp(document.body, { button: 0, pointerId: 1, pointerType: 'mouse' })
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('still allows Escape key dismissal when disablePointerDismissal is true', () => {
      render(() => (
        <Drawer.Root defaultOpen disablePointerDismissal>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('still allows Drawer.Close button when disablePointerDismissal is true', () => {
      render(() => (
        <Drawer.Root defaultOpen disablePointerDismissal>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>
                <Drawer.Close>Dismiss</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('does not close when clicking inside the popup itself', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <button type="button">Inner</button>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const inner = screen.getByRole('button', { name: 'Inner' })
      fireEvent.pointerDown(inner, { button: 0, pointerId: 1, pointerType: 'mouse' })
      fireEvent.pointerUp(inner, { button: 0, pointerId: 1, pointerType: 'mouse' })
      expect(screen.getByTestId('popup')).toBeTruthy()
    })
  })

  describe('actionsRef', () => {
    it('supports actionsRef.close() and emits imperative-action reason', () => {
      let actions: DrawerRootActions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen onOpenChange={onOpenChange} actionsRef={(a) => (actions = a)}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      actions?.close()
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'imperative-action' }),
      )
    })

    it('supports actionsRef.unmount()', () => {
      let actions: DrawerRootActions | undefined

      render(() => (
        <Drawer.Root defaultOpen actionsRef={(a) => (actions = a)}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      actions?.unmount()
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('treats actionsRef.close() as a safe no-op when already closed', () => {
      let actions: DrawerRootActions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root onOpenChange={onOpenChange} actionsRef={(a) => (actions = a)}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      actions?.close()
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  describe('detached triggers and handle', () => {
    it('supports detached triggers with Drawer.createHandle() and payloads', () => {
      const handle = Drawer.createHandle<{ label: string }>()

      render(() => (
        <>
          <Drawer.Trigger id="trigger-a" handle={handle} payload={{ label: 'Alpha' }}>
            Open Alpha
          </Drawer.Trigger>
          <Drawer.Trigger id="trigger-b" handle={handle} payload={{ label: 'Beta' }}>
            Open Beta
          </Drawer.Trigger>
          <Drawer.Root handle={handle}>
            {({ payload }) => (
              <Drawer.Portal>
                <Drawer.Viewport>
                  <Drawer.Popup>
                    <Drawer.Title>{payload?.label ?? 'None'}</Drawer.Title>
                    <Drawer.Close>Close</Drawer.Close>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            )}
          </Drawer.Root>
        </>
      ))

      expect(handle.isOpen).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: 'Open Alpha' }))
      expect(handle.isOpen).toBe(true)
      expect(screen.getByText('Alpha')).toBeTruthy()

      handle.close()
      flush()
      expect(handle.isOpen).toBe(false)
      expect(screen.queryByRole('dialog')).toBeNull()

      handle.open('trigger-b')
      flush()
      expect(handle.isOpen).toBe(true)
      expect(screen.getByText('Beta')).toBeTruthy()

      handle.openWithPayload({ label: 'Imperative' })
      flush()
      expect(screen.getByText('Imperative')).toBeTruthy()
    })

    it('updates payload when switching between detached triggers', () => {
      const handle = Drawer.createHandle<{ title: string }>()

      render(() => (
        <>
          <Drawer.Trigger id="t1" handle={handle} payload={{ title: 'First' }}>
            T1
          </Drawer.Trigger>
          <Drawer.Trigger id="t2" handle={handle} payload={{ title: 'Second' }}>
            T2
          </Drawer.Trigger>
          <Drawer.Root handle={handle} modal={false}>
            {({ payload }) => (
              <Drawer.Portal>
                <Drawer.Viewport>
                  <Drawer.Popup>{payload?.title ?? 'Empty'}</Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            )}
          </Drawer.Root>
        </>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'T1' }))
      expect(screen.getByText('First')).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: 'T2' }))
      expect(screen.getByText('Second')).toBeTruthy()
    })

    it('supports controlled triggerId with open prop', () => {
      const handle = Drawer.createHandle<{ item: string }>()
      const [open, setOpen] = createSignal(true)
      const [triggerId, setTriggerId] = createSignal<string | null>('item-1')

      render(() => (
        <>
          <Drawer.Trigger id="item-1" handle={handle} payload={{ item: 'One' }}>
            One
          </Drawer.Trigger>
          <Drawer.Trigger id="item-2" handle={handle} payload={{ item: 'Two' }}>
            Two
          </Drawer.Trigger>
          <Drawer.Root handle={handle} open={open()} triggerId={triggerId()} onOpenChange={setOpen}>
            {({ payload }) => (
              <Drawer.Portal>
                <Drawer.Viewport>
                  <Drawer.Popup data-testid="popup">{payload?.item ?? 'None'}</Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            )}
          </Drawer.Root>
        </>
      ))

      expect(screen.getByTestId('popup').textContent).toBe('One')

      setTriggerId('item-2')
      flush()
      expect(screen.getByTestId('popup').textContent).toBe('Two')
    })

    it('supports defaultTriggerId with defaultOpen', () => {
      const handle = Drawer.createHandle<{ name: string }>()

      render(() => (
        <>
          <Drawer.Trigger id="init-trigger" handle={handle} payload={{ name: 'Initial' }}>
            Open Initial
          </Drawer.Trigger>
          <Drawer.Root handle={handle} defaultOpen defaultTriggerId="init-trigger">
            {({ payload }) => (
              <Drawer.Portal>
                <Drawer.Viewport>
                  <Drawer.Popup data-testid="popup">{payload?.name ?? 'Missing'}</Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            )}
          </Drawer.Root>
        </>
      ))

      expect(screen.getByTestId('popup').textContent).toBe('Initial')
    })

    it('passes undefined payload to render function children when opened without payload', () => {
      let seenPayload: unknown = 'sentinel'

      render(() => (
        <Drawer.Root defaultOpen>
          {({ payload }) => {
            seenPayload = payload
            return (
              <Drawer.Portal>
                <Drawer.Viewport>
                  <Drawer.Popup>No Payload</Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            )
          }}
        </Drawer.Root>
      ))

      expect(seenPayload).toBeUndefined()
    })
  })

  describe('swipeDirection prop', () => {
    it('defaults swipeDirection to down', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Default Dir</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('popup').getAttribute('data-swipe-direction')).toBe('down')
    })

    it('updates swipeDirection reactively', () => {
      const [dir, setDir] = createSignal<'down' | 'up' | 'left' | 'right'>('left')

      render(() => (
        <Drawer.Root defaultOpen swipeDirection={dir()}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Dynamic Dir</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.getAttribute('data-swipe-direction')).toBe('left')

      setDir('right')
      flush()
      expect(popup.getAttribute('data-swipe-direction')).toBe('right')

      setDir('up')
      flush()
      expect(popup.getAttribute('data-swipe-direction')).toBe('up')
    })
  })

  describe('snapPoints props', () => {
    it('resets the active snap point when closing and respects canceled close', () => {
      const onSnapPointChange = vi.fn<(...args: Array<any>) => any>()
      let cancelClose = true

      render(() => (
        <Drawer.Root
          defaultOpen
          snapPoints={[0.4, 1]}
          defaultSnapPoint={0.4}
          onSnapPointChange={onSnapPointChange}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen && cancelClose) {
              details.cancel()
            }
          }}
        >
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      // Canceled close should not reset snap point
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(onSnapPointChange).not.toHaveBeenCalled()

      // Allowed close resets snap point to defaultSnapPoint
      cancelClose = false
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(onSnapPointChange).toHaveBeenCalledWith(
        0.4,
        expect.objectContaining({ reason: 'close-press' }),
      )
    })

    it('defaults active snap point to the first entry in snapPoints', () => {
      render(() => (
        <Drawer.Root defaultOpen snapPoints={[1, 0.5]}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Snap First</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('popup').hasAttribute('data-expanded')).toBe(true)
    })

    it('respects controlled snapPoint prop', () => {
      const [snap, setSnap] = createSignal<number | string | null>(0.3)

      render(() => (
        <Drawer.Root defaultOpen snapPoints={[0.3, 1]} snapPoint={snap()}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Controlled Snap</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.hasAttribute('data-expanded')).toBe(false)

      setSnap(1)
      flush()
      expect(popup.hasAttribute('data-expanded')).toBe(true)
    })

    it('falls back to defaultSnapPoint when snapPoints array changes and excludes current snap point', () => {
      const [points, setPoints] = createSignal<Array<number>>([0.4, 0.8])

      render(() => (
        <Drawer.Root defaultOpen snapPoints={points()}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Dynamic Snaps</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.hasAttribute('data-expanded')).toBe(false)

      setPoints([1, 0.8])
      flush()
      expect(popup.hasAttribute('data-expanded')).toBe(true)
    })

    it('supports pixel and rem string snap points', () => {
      render(() => (
        <Drawer.Root defaultOpen snapPoints={['148px', '30rem', 1]} defaultSnapPoint={1}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Unit Snaps</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('popup').hasAttribute('data-expanded')).toBe(true)
    })

    it('resets snap point to first snap point on close when defaultSnapPoint is omitted', () => {
      const onSnapPointChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen snapPoints={[0.25, 1]} onSnapPointChange={onSnapPointChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(onSnapPointChange).toHaveBeenCalledWith(
        0.25,
        expect.objectContaining({ reason: 'close-press' }),
      )
    })

    it('defers snap point reset until onOpenChangeComplete(false)', () => {
      const events: Array<string> = []
      let actions: Drawer.Root.Actions | undefined

      render(() => (
        <Drawer.Root
          defaultOpen
          snapPoints={[0.4, 1]}
          defaultSnapPoint={0.4}
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              events.push('open-change-false')
              details.preventUnmountOnClose()
            }
          }}
          onSnapPointChange={(next) => {
            events.push(`snap:${String(next)}`)
          }}
          onOpenChangeComplete={(nextOpen) => {
            if (!nextOpen) {
              events.push('complete-false')
            }
          }}
        >
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      flush()
      expect(events).toEqual(['open-change-false'])

      actions?.unmount()
      flush()
      expect(events).toEqual(['open-change-false', 'snap:0.4', 'complete-false'])
    })
  })

  describe('nested drawers and CloseWatcher', () => {
    it('closes only the topmost nested drawer on Escape', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="parent-popup">
                Parent
                <Drawer.Root defaultOpen>
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup data-testid="child-popup">Child</Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('parent-popup')).toBeTruthy()
      expect(screen.getByTestId('child-popup')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('child-popup')).toBeNull()
      expect(screen.getByTestId('parent-popup')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('parent-popup')).toBeNull()
    })

    it('closes topmost drawer on Android CloseWatcher cancel event with reason="close-watcher"', () => {
      const originalUA = Object.getOwnPropertyDescriptor(navigator, 'userAgent')
      const originalCW = Object.getOwnPropertyDescriptor(window, 'CloseWatcher')
      const instances: Array<{ target: EventTarget; destroyed: boolean }> = []

      class MockCloseWatcher extends EventTarget {
        destroyed = false
        constructor() {
          super()
          instances.push({ target: this, destroyed: false })
        }
        destroy() {
          this.destroyed = true
          const entry = instances.find((i) => i.target === this)
          if (entry) {
            entry.destroyed = true
          }
        }
      }

      Object.defineProperty(navigator, 'userAgent', {
        configurable: true,
        value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
      })
      Object.defineProperty(window, 'CloseWatcher', {
        configurable: true,
        value: MockCloseWatcher,
      })

      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      try {
        render(() => (
          <Drawer.Root defaultOpen onOpenChange={onOpenChange}>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">Android Drawer</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ))

        expect(instances.length).toBeGreaterThanOrEqual(1)
        const activeWatcher = instances.at(-1)!
        const cancelEvent = new Event('cancel', { cancelable: true })
        activeWatcher.target.dispatchEvent(cancelEvent)
        flush()

        expect(onOpenChange).toHaveBeenCalledWith(
          false,
          expect.objectContaining({ reason: 'close-watcher' }),
        )
        expect(screen.queryByTestId('popup')).toBeNull()
        expect(activeWatcher.destroyed).toBe(true)
      } finally {
        if (originalUA) {
          Object.defineProperty(navigator, 'userAgent', originalUA)
        } else {
          Reflect.deleteProperty(navigator, 'userAgent')
        }
        if (originalCW) {
          Object.defineProperty(window, 'CloseWatcher', originalCW)
        } else {
          Object.defineProperty(window, 'CloseWatcher', { configurable: true, value: undefined })
        }
      }
    })

    it('calls event.preventDefault() on CloseWatcher cancel when onOpenChange cancels close', () => {
      const originalUA = Object.getOwnPropertyDescriptor(navigator, 'userAgent')
      const originalCW = Object.getOwnPropertyDescriptor(window, 'CloseWatcher')
      const watchers: Array<EventTarget> = []

      function MockCloseWatcher() {
        const target = new EventTarget()
        watchers.push(target)
        return Object.assign(target, { destroy() {} })
      }

      Object.defineProperty(navigator, 'userAgent', {
        configurable: true,
        value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
      })
      Object.defineProperty(window, 'CloseWatcher', {
        configurable: true,
        value: MockCloseWatcher,
      })

      try {
        render(() => (
          <Drawer.Root
            defaultOpen
            onOpenChange={(nextOpen, details) => {
              if (!nextOpen) {
                details.cancel()
              }
            }}
          >
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">Android Canceled</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ))

        const cancelEvent = new Event('cancel', { cancelable: true })
        watchers.at(-1)!.dispatchEvent(cancelEvent)

        expect(cancelEvent.defaultPrevented).toBe(true)
        expect(screen.getByTestId('popup')).toBeTruthy()
      } finally {
        if (originalUA) {
          Object.defineProperty(navigator, 'userAgent', originalUA)
        } else {
          Reflect.deleteProperty(navigator, 'userAgent')
        }
        if (originalCW) {
          Object.defineProperty(window, 'CloseWatcher', originalCW)
        } else {
          Object.defineProperty(window, 'CloseWatcher', { configurable: true, value: undefined })
        }
      }
    })

    it('destroys CloseWatcher when drawer unmounts', () => {
      const originalUA = Object.getOwnPropertyDescriptor(navigator, 'userAgent')
      const originalCW = Object.getOwnPropertyDescriptor(window, 'CloseWatcher')
      const destroySpy = vi.fn<(...args: Array<any>) => any>()

      function MockCloseWatcher() {
        const target = new EventTarget()
        return Object.assign(target, {
          destroy() {
            destroySpy()
          },
        })
      }

      Object.defineProperty(navigator, 'userAgent', {
        configurable: true,
        value: 'Mozilla/5.0 (Linux; Android 14)',
      })
      Object.defineProperty(window, 'CloseWatcher', {
        configurable: true,
        value: MockCloseWatcher,
      })

      try {
        const { unmount } = render(() => (
          <Drawer.Root defaultOpen>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup>Android</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ))

        unmount()
        expect(destroySpy).toHaveBeenCalled()
      } finally {
        if (originalUA) {
          Object.defineProperty(navigator, 'userAgent', originalUA)
        } else {
          Reflect.deleteProperty(navigator, 'userAgent')
        }
        if (originalCW) {
          Object.defineProperty(window, 'CloseWatcher', originalCW)
        } else {
          Object.defineProperty(window, 'CloseWatcher', { configurable: true, value: undefined })
        }
      }
    })

    it('closes topmost drawer on Android CloseWatcher close event when cancel is skipped', () => {
      const originalUA = Object.getOwnPropertyDescriptor(navigator, 'userAgent')
      const originalCW = Object.getOwnPropertyDescriptor(window, 'CloseWatcher')
      const instances: Array<EventTarget> = []

      class MockCloseWatcher extends EventTarget {
        destroyed = false
        constructor() {
          super()
          instances.push(this)
        }
        destroy() {
          this.destroyed = true
        }
      }

      Object.defineProperty(navigator, 'userAgent', {
        configurable: true,
        value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
      })
      Object.defineProperty(window, 'CloseWatcher', {
        configurable: true,
        value: MockCloseWatcher,
      })

      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      try {
        render(() => (
          <Drawer.Root defaultOpen onOpenChange={onOpenChange}>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">Android Drawer</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ))

        const activeWatcher = instances.at(-1)!
        activeWatcher.dispatchEvent(new Event('close', { cancelable: false }))
        flush()

        expect(onOpenChange).toHaveBeenCalledTimes(1)
        expect(onOpenChange).toHaveBeenCalledWith(
          false,
          expect.objectContaining({ reason: 'close-watcher' }),
        )
      } finally {
        if (originalUA) {
          Object.defineProperty(navigator, 'userAgent', originalUA)
        } else {
          Reflect.deleteProperty(navigator, 'userAgent')
        }
        if (originalCW) {
          Object.defineProperty(window, 'CloseWatcher', originalCW)
        } else {
          Object.defineProperty(window, 'CloseWatcher', { configurable: true, value: undefined })
        }
      }
    })

    it('does not fire duplicate close on CloseWatcher cancel followed by close', () => {
      const originalUA = Object.getOwnPropertyDescriptor(navigator, 'userAgent')
      const originalCW = Object.getOwnPropertyDescriptor(window, 'CloseWatcher')
      const instances: Array<EventTarget> = []

      class MockCloseWatcher extends EventTarget {
        destroyed = false
        constructor() {
          super()
          instances.push(this)
        }
        destroy() {
          this.destroyed = true
        }
      }

      Object.defineProperty(navigator, 'userAgent', {
        configurable: true,
        value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
      })
      Object.defineProperty(window, 'CloseWatcher', {
        configurable: true,
        value: MockCloseWatcher,
      })

      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      try {
        render(() => (
          <Drawer.Root open onOpenChange={onOpenChange}>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">Controlled Drawer</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ))

        const activeWatcher = instances.at(-1)!
        activeWatcher.dispatchEvent(new Event('cancel', { cancelable: true }))
        activeWatcher.dispatchEvent(new Event('close', { cancelable: false }))
        flush()

        expect(onOpenChange).toHaveBeenCalledTimes(1)
      } finally {
        if (originalUA) {
          Object.defineProperty(navigator, 'userAgent', originalUA)
        } else {
          Reflect.deleteProperty(navigator, 'userAgent')
        }
        if (originalCW) {
          Object.defineProperty(window, 'CloseWatcher', originalCW)
        } else {
          Object.defineProperty(window, 'CloseWatcher', { configurable: true, value: undefined })
        }
      }
    })
  })

  describe('context errors and subparts', () => {
    it('throws a descriptive error when Drawer.Backdrop is rendered outside Drawer.Root', () => {
      expect(() => render(() => <Drawer.Backdrop />)).toThrow(/Dialog|Drawer/)
    })

    it('throws a descriptive error when Drawer.Popup is rendered outside Drawer.Root', () => {
      expect(() => render(() => <Drawer.Popup />)).toThrow(/Dialog|Drawer/)
    })

    it('throws a descriptive error when Drawer.Viewport is rendered outside Drawer.Root', () => {
      expect(() => render(() => <Drawer.Viewport />)).toThrow(/Dialog|Drawer/)
    })

    it('renders Drawer.Backdrop with data-open when open and removes when closed', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport>
              <Drawer.Popup>
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('backdrop').hasAttribute('data-open')).toBe(true)

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.queryByTestId('backdrop')).toBeNull()
    })

    it('supports custom Portal container', () => {
      const container = document.createElement('div')
      container.id = 'custom-drawer-portal'
      document.body.append(container)

      try {
        render(() => (
          <Drawer.Root defaultOpen>
            <Drawer.Portal container={container}>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">Portaled</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ))

        expect(container.contains(screen.getByTestId('popup'))).toBe(true)
      } finally {
        container.remove()
      }
    })

    it('supports disabled Drawer.Close button', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <Drawer.Close disabled>Disabled Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Disabled Close' }))
      expect(screen.getByTestId('popup')).toBeTruthy()
    })
  })
})

describe('audit regression C4: Drawer actions.unmount forwarding', () => {
  it('unmounts Drawer via actions.unmount() after preventUnmountOnClose()', () => {
    let actions: Drawer.Root.Actions | undefined
    const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
    render(() => (
      <Drawer.Root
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
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="c4-drawer-popup">Drawer</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))
    flush()

    actions?.close()
    flush()
    expect(screen.getByTestId('c4-drawer-popup')).toBeTruthy()

    actions?.unmount()
    flush()
    expect(screen.queryByTestId('c4-drawer-popup')).toBeNull()
    expect(onOpenChangeComplete).toHaveBeenCalledTimes(1)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
  })
})

describe('audit regression C1: Drawer.Root preventScroll', () => {
  it('supports independent preventScroll for modal=true/false and modal=false/true without changing modal behavior', () => {
    const [open1, setOpen1] = createSignal(true)
    const { unmount: unmount1 } = render(() => (
      <Drawer.Root open={open1()} onOpenChange={setOpen1} modal preventScroll={false}>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup>Modal no scroll lock</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))
    flush()
    expect(document.body.style.overflow).not.toBe('hidden')
    unmount1()
    flush()

    const [open2, setOpen2] = createSignal(true)
    const { unmount: unmount2 } = render(() => (
      <Drawer.Root open={open2()} onOpenChange={setOpen2} modal={false} preventScroll>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup>Nonmodal scroll lock</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))
    flush()
    expect(document.body.style.overflow).toBe('hidden')
    setOpen2(false)
    flush()
    expect(document.body.style.overflow).not.toBe('hidden')
    unmount2()
  })
})

describe('audit regression F13: modal Drawer backdrop closes on click, not pointerdown', () => {
  it('stays open on backdrop pointerdown and closes on full click', () => {
    render(() => (
      <Drawer.Root defaultOpen modal>
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">Drawer content</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const backdrop = screen.getByTestId('backdrop')
    fireEvent.pointerDown(backdrop, { button: 0, pointerId: 1, pointerType: 'mouse' })
    expect(screen.queryByTestId('popup')).not.toBeNull()

    fireEvent.pointerUp(backdrop, { button: 0, pointerId: 1, pointerType: 'mouse' })
    expect(screen.queryByTestId('popup')).not.toBeNull()

    fireEvent.click(backdrop, { button: 0, detail: 1 })
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('F13: stays open on backdrop-to-popup drag and popup-to-backdrop drag, while closing on normal full click', () => {
    render(() => (
      <Drawer.Root defaultOpen modal>
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">Drawer content</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const backdrop = screen.getByTestId('backdrop')
    const viewport = screen.getByTestId('viewport')
    const popup = screen.getByTestId('popup')

    // Outside (backdrop) -> Inside (popup) -> browser dispatches click on common ancestor (document.body)
    fireEvent.pointerDown(backdrop, { button: 0, pointerId: 1, pointerType: 'mouse' })
    fireEvent.pointerUp(popup, { button: 0, pointerId: 1, pointerType: 'mouse' })
    fireEvent.click(document.body, { button: 0, detail: 1 })
    expect(screen.queryByTestId('popup')).not.toBeNull()

    // Outside (viewport) -> Inside (popup) -> click on viewport
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 2, pointerType: 'mouse' })
    fireEvent.pointerUp(popup, { button: 0, pointerId: 2, pointerType: 'mouse' })
    fireEvent.click(viewport, { button: 0, detail: 1 })
    expect(screen.queryByTestId('popup')).not.toBeNull()

    // Inside (popup) -> Outside (backdrop) -> click on common ancestor
    fireEvent.pointerDown(popup, { button: 0, pointerId: 3, pointerType: 'mouse' })
    fireEvent.pointerUp(backdrop, { button: 0, pointerId: 3, pointerType: 'mouse' })
    fireEvent.click(document.body, { button: 0, detail: 1 })
    expect(screen.queryByTestId('popup')).not.toBeNull()

    // Right-click on backdrop does not close
    fireEvent.pointerDown(backdrop, { button: 2, pointerId: 4, pointerType: 'mouse' })
    fireEvent.pointerUp(backdrop, { button: 2, pointerId: 4, pointerType: 'mouse' })
    fireEvent.click(backdrop, { button: 2, detail: 1 })
    expect(screen.queryByTestId('popup')).not.toBeNull()

    // Normal full primary click on backdrop still closes
    fireEvent.pointerDown(backdrop, { button: 0, pointerId: 5, pointerType: 'mouse' })
    fireEvent.pointerUp(backdrop, { button: 0, pointerId: 5, pointerType: 'mouse' })
    fireEvent.click(backdrop, { button: 0, detail: 1 })
    expect(screen.queryByTestId('popup')).toBeNull()
  })
})
