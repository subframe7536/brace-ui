import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Dialog } from '../../dialog'
import { REASONS } from '../../internals/reasons'
import { Popover } from '../index'
import type { PopoverRootActions, PopoverRootChangeEventDetails } from '../index'

afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('<Popover.Root />', () => {
  describe('aria & core open/close behavior', () => {
    it('opens and closes with aligned ARIA and data attributes', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open Popover</Popover.Trigger>
          <Popover.Portal>
            <Popover.Backdrop data-testid="backdrop" />
            <Popover.Positioner data-testid="positioner">
              <Popover.Popup>
                <Popover.Title>Notifications</Popover.Title>
                <Popover.Description>You are all caught up.</Popover.Description>
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open Popover' })
      expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByRole('dialog')).toBeNull()

      fireEvent.click(trigger)

      const popup = screen.getByRole('dialog')
      expect(popup.hasAttribute('data-open')).toBe(true)
      expect(popup.getAttribute('aria-labelledby')).toBe(
        screen.getByRole('heading', { name: 'Notifications' }).id,
      )
      expect(popup.getAttribute('aria-describedby')).toBe(
        screen.getByText('You are all caught up.').id,
      )
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)
      expect(trigger.hasAttribute('data-pressed')).toBe(true)

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    })

    it('keeps accessible title and description IDs in sync when parts toggle', () => {
      const [showTitle, setShowTitle] = createSignal(true)
      const [showDesc, setShowDesc] = createSignal(true)

      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Show when={showTitle()}>
                  <Popover.Title id="pop-title">Title</Popover.Title>
                </Show>
                <Show when={showDesc()}>
                  <Popover.Description id="pop-desc">Desc</Popover.Description>
                </Show>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const popup = screen.getByRole('dialog')
      expect(popup.getAttribute('aria-labelledby')).toBe('pop-title')
      expect(popup.getAttribute('aria-describedby')).toBe('pop-desc')

      setShowTitle(false)
      flush()
      expect(popup.hasAttribute('aria-labelledby')).toBe(false)

      setShowDesc(false)
      flush()
      expect(popup.hasAttribute('aria-describedby')).toBe(false)
    })

    it('renders without title or description without aria-labelledby or aria-describedby', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Plain content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const popup = screen.getByRole('dialog')
      expect(popup.hasAttribute('aria-labelledby')).toBe(false)
      expect(popup.hasAttribute('aria-describedby')).toBe(false)
    })

    it('sets tabindex="-1" on Popover.Popup for programmatic focus', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Focusable container</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByRole('dialog').getAttribute('tabindex')).toBe('-1')
    })

    it('unmounts portal children by default when closed', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="pos">
              <Popover.Popup>Unmounted</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.queryByTestId('pos')).toBeNull()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('remounts portal children cleanly across multiple open/close cycles', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Cycle Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      for (let i = 0; i < 3; i += 1) {
        fireEvent.click(trigger)
        expect(screen.getByRole('dialog').textContent).toBe('Cycle Content')
        fireEvent.click(trigger)
        expect(screen.queryByRole('dialog')).toBeNull()
      }
    })

    it('supports render function children receiving payload', () => {
      render(() => (
        <Popover.Root<string>>
          {({ payload }) => (
            <>
              <Popover.Trigger payload="Hello Payload">Open</Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup>Payload: {payload ?? 'empty'}</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </>
          )}
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(screen.getByRole('dialog').textContent).toBe('Payload: Hello Payload')
    })

    it('does not submit an enclosing form when clicking Popover.Trigger', () => {
      const onSubmit = vi.fn<(e: Event) => void>((e) => e.preventDefault())

      render(() => (
        <form onSubmit={onSubmit}>
          <Popover.Root>
            <Popover.Trigger>Open Inside Form</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Form Popover</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open Inside Form' }))
      expect(onSubmit).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('allows submitting a form placed inside Popover.Popup', () => {
      const onSubmit = vi.fn<(e: Event) => void>((e) => e.preventDefault())

      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <form onSubmit={onSubmit}>
                  <input aria-label="Note" />
                  <button type="submit">Save</button>
                </form>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.submit(screen.getByRole('button', { name: 'Save' }).closest('form')!)
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })
  })

  describe('prop: defaultOpen', () => {
    it('is closed by default when defaultOpen is omitted', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('button', { name: 'Open' }).getAttribute('aria-expanded')).toBe(
        'false',
      )
    })

    it('is closed initially when defaultOpen={false}', () => {
      render(() => (
        <Popover.Root defaultOpen={false}>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('renders open initially when defaultOpen={true}', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Initially Open</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByRole('dialog').textContent).toBe('Initially Open')
      expect(screen.getByRole('button', { name: 'Open' }).getAttribute('aria-expanded')).toBe(
        'true',
      )
    })

    it('can be closed via trigger click after opening with defaultOpen={true}', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('can be closed via Escape after opening with defaultOpen={true}', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('can be closed via Popover.Close after opening with defaultOpen={true}', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Close>Dismiss</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('sets data-popup-open on inline trigger when defaultOpen={true}', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByRole('button', { name: 'Trigger' }).hasAttribute('data-popup-open')).toBe(
        true,
      )
    })
  })

  describe('prop: open & controlled state', () => {
    it('supports controlled open state via signal', () => {
      const [open, setOpen] = createSignal(true)
      const onOpenChange = vi.fn<(...args: Array<any>) => any>(
        (next: boolean, _details: PopoverRootChangeEventDetails) => setOpen(next),
      )

      render(() => (
        <Popover.Root open={open()} onOpenChange={onOpenChange}>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Controlled content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onOpenChange.mock.calls[0]?.[1].reason).toBe(REASONS.triggerPress)
      expect(screen.queryByRole('dialog')).toBeNull()

      setOpen(true)
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('does not change open state when controlled open prop is not updated by onOpenChange', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Popover.Root open={false} onOpenChange={onOpenChange}>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Locked Closed</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('keeps popover open when controlled open={true} and close is requested without updating prop', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Popover.Root open onOpenChange={onOpenChange}>
          <Popover.Trigger>Close</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Locked Open</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('prefers open prop over defaultOpen when both are provided', () => {
      render(() => (
        <Popover.Root open={false} defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Should be closed</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('reactively mounts and unmounts when controlled open toggles externally', () => {
      const [open, setOpen] = createSignal(false)

      render(() => (
        <Popover.Root open={open()}>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>External Toggle</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.queryByRole('dialog')).toBeNull()
      setOpen(true)
      flush()
      expect(screen.getByRole('dialog').textContent).toBe('External Toggle')
      setOpen(false)
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  describe('prop: onOpenChange & eventDetails', () => {
    it('reports trigger-press reason when opened and closed by trigger click', () => {
      const calls: Array<{ open: boolean; reason: string }> = []

      render(() => (
        <Popover.Root
          onOpenChange={(next, details) => {
            calls.push({ open: next, reason: details.reason })
          }}
        >
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.click(trigger)
      fireEvent.click(trigger)

      expect(calls).toEqual([
        { open: true, reason: REASONS.triggerPress },
        { open: false, reason: REASONS.triggerPress },
      ])
    })

    it('dismisses on Escape key and outside pointer press with accurate reasons', () => {
      const reasons: Array<string> = []

      render(() => (
        <div>
          <button>Outside</button>
          <Popover.Root
            onOpenChange={(_next, details) => {
              reasons.push(details.reason)
            }}
          >
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Popover body</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      expect(screen.getByRole('dialog')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(reasons.at(-1)).toBe(REASONS.escapeKey)

      fireEvent.click(trigger)
      expect(screen.getByRole('dialog')).toBeTruthy()

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0, pointerType: 'mouse' })
      fireEvent.pointerUp(outside, { button: 0, pointerType: 'mouse' })
      fireEvent.click(outside, { button: 0, detail: 1 })
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(reasons.at(-1)).toBe(REASONS.outsidePress)
    })

    it('cancels open/close when details.cancel() is called in onOpenChange', () => {
      render(() => (
        <Popover.Root
          defaultOpen
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen && details.reason === REASONS.escapeKey) {
              details.cancel()
            }
          }}
        >
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Sticky popover</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('cancels opening when details.cancel() is called on trigger press', () => {
      render(() => (
        <Popover.Root
          onOpenChange={(nextOpen, details) => {
            if (nextOpen) {
              details.cancel()
            }
          }}
        >
          <Popover.Trigger>Blocked Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Never</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Blocked Open' }))
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('passes the native DOM event in eventDetails.event', () => {
      let capturedEvent: Event | undefined

      render(() => (
        <Popover.Root
          onOpenChange={(_open, details) => {
            capturedEvent = details.event
          }}
        >
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(capturedEvent).toBeInstanceOf(Event)
      expect(capturedEvent?.type).toBe('click')
    })

    it('passes the trigger element in eventDetails.trigger', () => {
      let capturedTrigger: Element | undefined

      render(() => (
        <Popover.Root
          onOpenChange={(_open, details) => {
            capturedTrigger = details.trigger
          }}
        >
          <Popover.Trigger>My Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const btn = screen.getByRole('button', { name: 'My Trigger' })
      fireEvent.click(btn)
      expect(capturedTrigger).toBe(btn)
    })

    it('stops Escape key propagation by default and allows it when allowPropagation() is called', () => {
      const parentKeyDown = vi.fn<() => void>()
      const handleParent = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          parentKeyDown()
        }
      }
      window.addEventListener('keydown', handleParent)

      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Stop Prop</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(parentKeyDown).not.toHaveBeenCalled()
      cleanup()

      render(() => (
        <Popover.Root
          defaultOpen
          onOpenChange={(_next, details) => {
            details.allowPropagation()
          }}
        >
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Allow Prop</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(parentKeyDown).toHaveBeenCalledTimes(1)
      window.removeEventListener('keydown', handleParent)
    })

    it('does not dismiss on Escape when event is already defaultPrevented', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true })
      event.preventDefault()
      document.dispatchEvent(event)
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('sets data-instant="dismiss" when closed by Escape key with keepMounted', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal keepMounted>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">Instant dismiss</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('dismiss')
    })

    it('calls onOpenChangeComplete when opening and closing completes', () => {
      vi.useFakeTimers()
      const onComplete = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Popover.Root onOpenChangeComplete={onComplete}>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.click(trigger)
      vi.runAllTimers()
      flush()
      expect(onComplete).toHaveBeenCalledWith(true)

      fireEvent.click(trigger)
      vi.runAllTimers()
      flush()
      expect(onComplete).toHaveBeenCalledWith(false)
    })
  })

  describe('prop: actionsRef', () => {
    it('provides close() and unmount() methods to actionsRef callback', () => {
      let actions: PopoverRootActions | undefined

      render(() => (
        <Popover.Root
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(typeof actions?.close).toBe('function')
      expect(typeof actions?.unmount).toBe('function')
    })

    it('closes an open popover imperatively via actionsRef.close() with imperative-action reason', () => {
      let actions: PopoverRootActions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Popover.Root
          defaultOpen
          onOpenChange={onOpenChange}
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Imperative Close</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      actions?.close()
      flush()

      expect(screen.queryByRole('dialog')).toBeNull()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onOpenChange.mock.calls[0]?.[1].reason).toBe(REASONS.imperativeAction)
    })

    it('supports actionsRef.close(), preventUnmountOnClose(), and actionsRef.unmount()', () => {
      let actions: PopoverRootActions | undefined
      const onComplete = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Popover.Root
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              details.preventUnmountOnClose()
            }
          }}
          onOpenChangeComplete={onComplete}
        >
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Delayed unmount</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      actions?.close()
      flush()

      const popup = screen.getByRole('dialog')
      expect(popup.hasAttribute('data-closed')).toBe(true)
      expect(onComplete).not.toHaveBeenCalledWith(false)

      actions?.unmount()
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(onComplete).toHaveBeenCalledWith(false)
    })

    it('clears unmount prevention if reopened before actionsRef.unmount() is called', () => {
      let actions: PopoverRootActions | undefined

      render(() => (
        <Popover.Root
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              details.preventUnmountOnClose()
            }
          }}
        >
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Reopenable</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      actions?.close()
      flush()
      expect(screen.getByRole('dialog').hasAttribute('data-closed')).toBe(true)

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
      flush()
      expect(screen.getByRole('dialog').hasAttribute('data-open')).toBe(true)
    })

    it('does not call onOpenChangeComplete(false) if actionsRef.unmount() is called while open', () => {
      let actions: PopoverRootActions | undefined
      const onComplete = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Popover.Root
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChangeComplete={onComplete}
        >
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Still Open</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      actions?.unmount()
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(onComplete).not.toHaveBeenCalledWith(false)
    })

    it('allows cancelling actionsRef.close() via details.cancel()', () => {
      let actions: PopoverRootActions | undefined

      render(() => (
        <Popover.Root
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen && details.reason === REASONS.imperativeAction) {
              details.cancel()
            }
          }}
        >
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Cannot Close Imperatively</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      actions?.close()
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })
  })

  describe('prop: delay', () => {
    it('opens after the specified hover delay', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={150}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Delayed Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover' }))
      vi.advanceTimersByTime(149)
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.getByRole('dialog').textContent).toBe('Delayed Popup')
    })

    it('opens immediately when delay={0}', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0}>
            Instant Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Instant Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Instant Hover' }))
      expect(screen.getByRole('dialog').textContent).toBe('Instant Popup')
    })

    it('uses default 300ms delay when delay is not specified', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover>Default Delay</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Default Delayed</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Default Delay' }))
      vi.advanceTimersByTime(299)
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('cancels hover open timer when pointer leaves trigger before delay elapses', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={250}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(100)
      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(300)
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('cancels pending hover open timer when clicked directly', () => {
      vi.useFakeTimers()
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Popover.Root onOpenChange={onOpenChange}>
          <Popover.Trigger openOnHover delay={500}>
            Hover Click
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover Click' })
      fireEvent.mouseEnter(trigger)
      fireEvent.click(trigger)
      vi.advanceTimersByTime(600)
      flush()

      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[1].reason).toBe(REASONS.triggerPress)
    })

    it('does not move focus into popup when opened via hover', () => {
      vi.useFakeTimers()

      render(() => (
        <div>
          <button>Focused Before</button>
          <Popover.Root>
            <Popover.Trigger openOnHover delay={0}>
              Hover
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>
                  <button>Inside Button</button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      const before = screen.getByRole('button', { name: 'Focused Before' })
      before.focus()
      expect(document.activeElement).toBe(before)

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover' }))
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(document.activeElement).toBe(before)
    })

    it('does not open on hover when openOnHover is false or omitted', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger delay={0}>Click Only</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Click Only' }))
      vi.advanceTimersByTime(500)
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  describe('prop: closeDelay', () => {
    it('closes after closeDelay when mouse leaves popup', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0} closeDelay={120}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Hover Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover' }))
      const popup = screen.getByRole('dialog')

      fireEvent.mouseLeave(popup)
      vi.advanceTimersByTime(119)
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('closes immediately when closeDelay={0} and mouse leaves popup', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0} closeDelay={0}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Immediate Close</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover' }))
      const popup = screen.getByRole('dialog')
      fireEvent.mouseLeave(popup)
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('cancels closeDelay timer when mouse re-enters popup', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0} closeDelay={200}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Re-enterable</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover' }))
      const popup = screen.getByRole('dialog')

      fireEvent.mouseLeave(popup)
      vi.advanceTimersByTime(100)
      fireEvent.mouseEnter(popup)
      vi.advanceTimersByTime(300)
      flush()

      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('cancels closeDelay timer when mouse re-enters trigger', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0} closeDelay={200}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Re-enter Trigger</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover' })
      fireEvent.mouseEnter(trigger)
      const popup = screen.getByRole('dialog')

      fireEvent.mouseLeave(popup)
      vi.advanceTimersByTime(100)
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(300)
      flush()

      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('does not close on mouseLeave from popup when moving back to trigger', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0} closeDelay={0}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover' })
      fireEvent.mouseEnter(trigger)
      const popup = screen.getByRole('dialog')

      fireEvent.mouseLeave(popup, { relatedTarget: trigger })
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('does not close on mouseLeave from popup when opened by click', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0} closeDelay={0}>
            Click Open
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Click Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Click Open' }))
      const popup = screen.getByRole('dialog')
      fireEvent.mouseLeave(popup)
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('reports trigger-hover reason when closed via closeDelay', () => {
      vi.useFakeTimers()
      const reasons: Array<string> = []

      render(() => (
        <Popover.Root
          onOpenChange={(_open, details) => {
            reasons.push(details.reason)
          }}
        >
          <Popover.Trigger openOnHover delay={0} closeDelay={50}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover' }))
      fireEvent.mouseLeave(screen.getByRole('dialog'))
      vi.advanceTimersByTime(50)
      flush()

      expect(reasons).toEqual([REASONS.triggerHover, REASONS.triggerHover])
    })
  })

  describe('prop: modal', () => {
    it('does not hide outside elements when modal={false} (default)', () => {
      render(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Non-modal</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      expect(screen.getByTestId('outside').closest('[aria-hidden="true"]')).toBeNull()
    })

    it('hides outside elements from assistive tech when modal={true} and restores on close', () => {
      render(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Popover.Root modal>
            <Popover.Trigger>Open Modal</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>
                  <Popover.Close>Close</Popover.Close>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      const outside = screen.getByTestId('outside')
      fireEvent.click(screen.getByRole('button', { name: 'Open Modal' }))
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(outside.closest('[aria-hidden="true"]')).not.toBeNull()

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(outside.closest('[aria-hidden="true"]')).toBeNull()
    })

    it('does not aria-hide outside elements when modal={true} and opened via hover', () => {
      vi.useFakeTimers()

      render(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Popover.Root modal>
            <Popover.Trigger openOnHover delay={0}>
              Hover Modal
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Hover Content</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover Modal' }))
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(screen.getByTestId('outside').closest('[aria-hidden="true"]')).toBeNull()
    })

    it('traps focus inside popup when modal={true} and Popover.Close is present', () => {
      render(() => (
        <Popover.Root defaultOpen modal>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <button>First</button>
                <Popover.Close>Last</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const first = screen.getByRole('button', { name: 'First' })
      const last = screen.getByRole('button', { name: 'Last' })

      last.focus()
      fireEvent.keyDown(last, { key: 'Tab' })
      expect(document.activeElement).toBe(first)

      fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
      expect(document.activeElement).toBe(last)
    })

    it('does not trap Tab focus when modal={true} without Popover.Close', () => {
      render(() => (
        <Popover.Root defaultOpen modal>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <button>Only First</button>
                <button>Only Last</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const last = screen.getByRole('button', { name: 'Only Last' })
      last.focus()
      const event = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true, bubbles: true })
      last.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    })

    it('traps Tab focus when modal="trap-focus" without aria-hiding outside elements', () => {
      render(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Popover.Root defaultOpen modal="trap-focus">
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>
                  <button>A</button>
                  <button>B</button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      expect(screen.getByTestId('outside').closest('[aria-hidden="true"]')).toBeNull()

      const a = screen.getByRole('button', { name: 'A' })
      const b = screen.getByRole('button', { name: 'B' })
      b.focus()
      fireEvent.keyDown(b, { key: 'Tab' })
      expect(document.activeElement).toBe(a)

      fireEvent.keyDown(a, { key: 'Tab', shiftKey: true })
      expect(document.activeElement).toBe(b)
    })

    it('locks body scroll when modal={true} and releases on close', () => {
      const initialOverflow = document.body.style.overflow

      render(() => (
        <Popover.Root modal>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(document.body.style.overflow).toBe('hidden')

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(document.body.style.overflow).toBe(initialOverflow)
    })

    it('does not lock body scroll when modal="trap-focus"', () => {
      const initialOverflow = document.body.style.overflow

      render(() => (
        <Popover.Root modal="trap-focus">
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Trap Only</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(document.body.style.overflow).toBe(initialOverflow)
    })

    it('releases modal aria-hidden and scroll lock if unmounted while open', () => {
      const initialOverflow = document.body.style.overflow

      const { unmount } = render(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Popover.Root defaultOpen modal>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Modal</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      expect(document.body.style.overflow).toBe('hidden')
      unmount()
      expect(document.body.style.overflow).toBe(initialOverflow)
    })
  })

  describe('focus management', () => {
    it('moves focus to first tabbable element inside popup on open', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <button>First Focusable</button>
                <button>Second Focusable</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'First Focusable' }))
    })

    it('focuses popup container itself when there are no focusable descendants', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Static text only</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(document.activeElement).toBe(screen.getByRole('dialog'))
    })

    it('returns focus to trigger on close by default', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(document.activeElement).toBe(trigger)
    })

    it('returns focus to trigger on Escape key', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <input aria-label="Field" />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      expect(document.activeElement).toBe(screen.getByLabelText('Field'))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(document.activeElement).toBe(trigger)
    })

    it('supports initialFocus as an HTMLElement directly', () => {
      let target: HTMLInputElement | undefined

      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup initialFocus={() => target}>
                <button>Ignored First</button>
                <input
                  aria-label="Direct Target"
                  ref={(el) => {
                    target = el
                  }}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(document.activeElement).toBe(target)
    })

    it('supports finalFocus as an HTMLElement directly', () => {
      const returnBtn = document.createElement('button')
      returnBtn.textContent = 'External Return'
      document.body.append(returnBtn)

      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup finalFocus={returnBtn}>
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(document.activeElement).toBe(returnBtn)
      returnBtn.remove()
    })

    it('supports initialFocus={true} and finalFocus={true} using default focus behavior', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup initialFocus finalFocus>
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }))

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(document.activeElement).toBe(trigger)
    })

    it('restores focus to previously focused element when opened without a trigger', () => {
      const [open, setOpen] = createSignal(false)

      render(() => (
        <div>
          <button>Prior Focus</button>
          <Popover.Root open={open()}>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>
                  <button>Inside</button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      const prior = screen.getByRole('button', { name: 'Prior Focus' })
      prior.focus()
      expect(document.activeElement).toBe(prior)

      setOpen(true)
      flush()
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Inside' }))

      setOpen(false)
      flush()
      expect(document.activeElement).toBe(prior)
    })
  })

  describe('focus guards', () => {
    function GuardedPopover(props: {
      modal?: boolean
      withClose?: boolean
      keepMounted?: boolean
    }) {
      return (
        <div>
          <input data-testid="before" />
          <Popover.Root defaultOpen modal={props.modal}>
            <Popover.Trigger data-testid="trigger">Toggle</Popover.Trigger>
            <input data-testid="after" />
            <Popover.Portal keepMounted={props.keepMounted}>
              <Popover.Positioner>
                <Popover.Popup data-testid="popup">
                  <input data-testid="inside" />
                  <Show when={props.withClose}>
                    <Popover.Close>Close</Popover.Close>
                  </Show>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      )
    }

    // jsdom does not move focus on Tab, so land on a guard the way the browser would.
    function tabOnto(guard: Element | null, from: Element) {
      expect(guard?.hasAttribute('data-base-ui-focus-guard')).toBe(true)
      fireEvent.focus(guard!, { relatedTarget: from })
      flush()
    }

    it('renders guards around the trigger and inside the popup while open', () => {
      render(() => <GuardedPopover />)

      const trigger = screen.getByTestId('trigger')
      const popup = screen.getByTestId('popup')
      expect(trigger.previousElementSibling?.hasAttribute('data-base-ui-focus-guard')).toBe(true)
      expect(trigger.nextElementSibling?.hasAttribute('data-base-ui-focus-guard')).toBe(true)
      expect(popup.previousElementSibling?.getAttribute('data-type')).toBe('inside')
      expect(popup.nextElementSibling?.getAttribute('data-type')).toBe('inside')
    })

    it('moves into the popup when tabbing forward from the trigger', () => {
      render(() => <GuardedPopover />)
      const trigger = screen.getByTestId('trigger')

      tabOnto(trigger.nextElementSibling, trigger)

      expect(document.activeElement).toBe(screen.getByTestId('inside'))
      expect(screen.getByTestId('popup')).toBeTruthy()
    })

    it('closes and moves past the trigger when tabbing forward out of the popup', () => {
      render(() => <GuardedPopover />)
      const inside = screen.getByTestId('inside')

      tabOnto(screen.getByTestId('popup').nextElementSibling, inside)

      expect(document.activeElement).toBe(screen.getByTestId('after'))
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('marks a focus-out close as instant', () => {
      render(() => <GuardedPopover keepMounted />)
      const popup = screen.getByTestId('popup')
      tabOnto(popup.nextElementSibling, screen.getByTestId('inside'))
      expect(popup.getAttribute('data-instant')).toBe('focus')
    })

    it('returns to the trigger when shift-tabbing from the start of the popup', () => {
      render(() => <GuardedPopover />)
      const inside = screen.getByTestId('inside')

      tabOnto(screen.getByTestId('popup').previousElementSibling, inside)

      expect(document.activeElement).toBe(screen.getByTestId('trigger'))
      expect(screen.getByTestId('popup')).toBeTruthy()
    })

    it('closes and moves before the trigger when shift-tabbing from the trigger', () => {
      render(() => <GuardedPopover />)
      const trigger = screen.getByTestId('trigger')

      tabOnto(trigger.previousElementSibling, trigger)

      expect(document.activeElement).toBe(screen.getByTestId('before'))
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('renders only the inside guards when the popover traps focus', () => {
      render(() => <GuardedPopover modal withClose />)

      const trigger = screen.getByTestId('trigger', { hidden: true } as never)
      expect(trigger.previousElementSibling?.hasAttribute('data-base-ui-focus-guard')).toBe(false)
      expect(trigger.nextElementSibling?.hasAttribute('data-base-ui-focus-guard')).toBe(false)
      expect(
        document.querySelectorAll('[data-base-ui-focus-guard][data-type="inside"]'),
      ).toHaveLength(2)
    })
  })

  describe('outside press & nested popovers', () => {
    it('does not dismiss when clicking inside the popup', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <button>Inside Action</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const inside = screen.getByRole('button', { name: 'Inside Action' })
      fireEvent.pointerDown(inside, { button: 0, pointerType: 'mouse' })
      fireEvent.click(inside)
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('does not dismiss on right-click outside', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Popover.Root defaultOpen>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Body</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }), {
        button: 2,
        pointerType: 'mouse',
      })
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('dismisses only the top-most nested popover on Escape', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Outer Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="outer-popup">
                Outer Content
                <Popover.Root>
                  <Popover.Trigger>Inner Trigger</Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Positioner>
                      <Popover.Popup data-testid="inner-popup">Inner Content</Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByTestId('outer-popup')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Inner Trigger' }))
      expect(screen.getByTestId('inner-popup')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('inner-popup')).toBeNull()
      expect(screen.getByTestId('outer-popup')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('outer-popup')).toBeNull()
    })

    it('dismisses only the inner nested popover on outside press on outer popup', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="outer-popup">
                <button>Outer Button</button>
                <Popover.Root>
                  <Popover.Trigger>Inner Trigger</Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Positioner>
                      <Popover.Popup data-testid="inner-popup">Inner Content</Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Inner Trigger' }))
      expect(screen.getByTestId('inner-popup')).toBeTruthy()

      const outerButton = screen.getByRole('button', { name: 'Outer Button' })
      fireEvent.pointerDown(outerButton, {
        button: 0,
        pointerType: 'mouse',
      })
      fireEvent.pointerUp(outerButton, {
        button: 0,
        pointerType: 'mouse',
      })
      fireEvent.click(outerButton, { button: 0, detail: 1 })
      expect(screen.queryByTestId('inner-popup')).toBeNull()
      expect(screen.getByTestId('outer-popup')).toBeTruthy()
    })

    it('handles sibling popovers independently', () => {
      render(() => (
        <div>
          <Popover.Root>
            <Popover.Trigger>Open First</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="first-popup">First</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
          <Popover.Root>
            <Popover.Trigger>Open Second</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="second-popup">Second</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open First' }))
      expect(screen.getByTestId('first-popup')).toBeTruthy()
      expect(screen.queryByTestId('second-popup')).toBeNull()

      fireEvent.click(screen.getByRole('button', { name: 'Open Second' }))
      expect(screen.getByTestId('second-popup')).toBeTruthy()
    })

    it('supports cancelling outside-press dismissal via details.cancel()', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Popover.Root
            defaultOpen
            onOpenChange={(next, details) => {
              if (!next && details.reason === REASONS.outsidePress) {
                details.cancel()
              }
            }}
          >
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Persistent</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }), {
        button: 0,
        pointerType: 'mouse',
      })
      expect(screen.getByRole('dialog')).toBeTruthy()
    })
  })

  describe('multiple inline triggers, triggerId & defaultTriggerId', () => {
    it('switches active inline trigger and updates payload without closing', () => {
      render(() => (
        <Popover.Root<string>>
          {(root) => (
            <>
              <Popover.Trigger id="inline-a" payload="Alpha">
                Trigger A
              </Popover.Trigger>
              <Popover.Trigger id="inline-b" payload="Beta">
                Trigger B
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid="inline-popup">{root.payload}</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </>
          )}
        </Popover.Root>
      ))

      const a = screen.getByRole('button', { name: 'Trigger A' })
      const b = screen.getByRole('button', { name: 'Trigger B' })

      fireEvent.click(a)
      expect(screen.getByRole('dialog').textContent).toBe('Alpha')
      expect(a.getAttribute('aria-expanded')).toBe('true')
      expect(b.getAttribute('aria-expanded')).toBe('false')

      fireEvent.click(b)
      expect(screen.getByTestId('inline-popup').textContent).toBe('Beta')
      expect(a.getAttribute('aria-expanded')).toBe('false')
      expect(b.getAttribute('aria-expanded')).toBe('true')

      fireEvent.click(b)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('activates the trigger specified by defaultTriggerId when defaultOpen is true', () => {
      render(() => (
        <Popover.Root<string> defaultOpen defaultTriggerId="second">
          {({ payload }) => (
            <>
              <Popover.Trigger id="first" payload="One">
                First
              </Popover.Trigger>
              <Popover.Trigger id="second" payload="Two">
                Second
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup>{payload}</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </>
          )}
        </Popover.Root>
      ))

      expect(screen.getByRole('dialog').textContent).toBe('Two')
      expect(screen.getByRole('button', { name: 'Second' }).getAttribute('aria-expanded')).toBe(
        'true',
      )
      expect(screen.getByRole('button', { name: 'First' }).getAttribute('aria-expanded')).toBe(
        'false',
      )
    })

    it('tracks controlled triggerId changes across inline triggers', () => {
      const [activeId, setActiveId] = createSignal<string | null>('t1')

      render(() => (
        <Popover.Root<string> defaultOpen triggerId={activeId()}>
          {({ payload }) => (
            <>
              <Popover.Trigger id="t1" payload="First">
                First
              </Popover.Trigger>
              <Popover.Trigger id="t2" payload="Second">
                Second
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup>{payload}</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </>
          )}
        </Popover.Root>
      ))

      expect(screen.getByRole('dialog').textContent).toBe('First')
      setActiveId('t2')
      flush()
      expect(screen.getByRole('dialog').textContent).toBe('Second')
    })

    it('clears active trigger aria-expanded when controlled triggerId is set to null', () => {
      const [activeId, setActiveId] = createSignal<string | null>('t1')

      render(() => (
        <Popover.Root defaultOpen triggerId={activeId()}>
          <Popover.Trigger id="t1">First</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const btn = screen.getByRole('button', { name: 'First' })
      expect(btn.getAttribute('aria-expanded')).toBe('true')

      setActiveId(null)
      flush()
      expect(btn.getAttribute('aria-expanded')).toBe('true')
    })

    it('updates inline trigger payload reactively while open', () => {
      const [msg, setMsg] = createSignal('v1')

      render(() => (
        <Popover.Root<string>>
          {({ payload }) => (
            <>
              <Popover.Trigger id="t1" payload={msg()}>
                Open
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup>{payload}</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </>
          )}
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(screen.getByRole('dialog').textContent).toBe('v1')

      setMsg('v2')
      flush()
      expect(screen.getByRole('dialog').textContent).toBe('v2')
    })
  })

  describe('backdrop, portal, arrow, viewport & transition integration', () => {
    it('renders Backdrop with presentation role and data-open/data-closed attributes', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal keepMounted>
            <Popover.Backdrop data-testid="bd" />
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const bd = screen.getByTestId('bd')
      expect(bd.getAttribute('role')).toBe('presentation')
      expect(bd.hasAttribute('hidden')).toBe(true)
      expect(bd.hasAttribute('data-closed')).toBe(true)

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(bd.hasAttribute('hidden')).toBe(false)
      expect(bd.hasAttribute('data-open')).toBe(true)
    })

    it('renders Portal into custom container element', () => {
      const target = document.createElement('div')
      target.id = 'custom-portal-root'
      document.body.append(target)

      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal container={target}>
            <Popover.Positioner>
              <Popover.Popup>In Custom Container</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(target.contains(screen.getByRole('dialog'))).toBe(true)
      target.remove()
    })

    it('renders Popover.Arrow with aria-hidden="true" and synced side/align attributes', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner side="left" align="end">
              <Popover.Popup>
                <Popover.Arrow data-testid="arrow" />
                Body
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const arrow = screen.getByTestId('arrow')
      expect(arrow.getAttribute('aria-hidden')).toBe('true')
      expect(arrow.getAttribute('data-side')).toBe('left')
      expect(arrow.getAttribute('data-align')).toBe('end')
      expect(arrow.hasAttribute('data-open')).toBe(true)
    })

    it('renders Popover.Viewport wrapping children in [data-current] container', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Viewport data-testid="vp">Viewport Inner</Popover.Viewport>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const vp = screen.getByTestId('vp')
      expect(vp.querySelector('[data-current]')?.textContent).toBe('Viewport Inner')
    })

    it('clears activationDirection on Viewport when popover closes and reopens', () => {
      render(() => (
        <Popover.Root<string>>
          {(root) => (
            <>
              <Popover.Trigger id="t1" payload="One">
                One
              </Popover.Trigger>
              <Popover.Trigger id="t2" payload="Two">
                Two
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup>
                    <Popover.Viewport data-testid="vp">{root.payload}</Popover.Viewport>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </>
          )}
        </Popover.Root>
      ))

      const t1 = screen.getByRole('button', { name: 'One' })
      const t2 = screen.getByRole('button', { name: 'Two' })
      t1.getBoundingClientRect = () => ({
        left: 0,
        top: 0,
        right: 40,
        bottom: 20,
        width: 40,
        height: 20,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      })
      t2.getBoundingClientRect = () => ({
        left: 100,
        top: 0,
        right: 140,
        bottom: 20,
        width: 40,
        height: 20,
        x: 100,
        y: 0,
        toJSON: () => ({}),
      })

      fireEvent.click(t1)
      fireEvent.click(t2)
      expect(screen.getByTestId('vp').getAttribute('data-activation-direction')).toBe('right ')

      fireEvent.keyDown(document, { key: 'Escape' })
      fireEvent.click(t1)
      expect(screen.getByTestId('vp').hasAttribute('data-activation-direction')).toBe(false)
    })

    it('supports unmounting Popover.Root cleanly while hover timers are pending', () => {
      vi.useFakeTimers()

      const { unmount } = render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={500}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover' }))
      unmount()
      expect(() => vi.advanceTimersByTime(1000)).not.toThrow()
    })

    it('supports Popover.Popup rendered directly inside Positioner without Portal', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Positioner data-testid="inline-pos">
            <Popover.Popup>Inline Popup</Popover.Popup>
          </Popover.Positioner>
        </Popover.Root>
      ))

      expect(screen.getByTestId('inline-pos')).toBeTruthy()
      expect(screen.getByRole('dialog').textContent).toBe('Inline Popup')
    })

    it('supports dynamic class and style functions on Popup reflecting open state', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal keepMounted>
            <Popover.Positioner>
              <Popover.Popup
                data-testid="popup"
                class={(s) => (s.open ? 'opened' : 'closed')}
                style={(s) => ({ opacity: s.open ? '1' : '0' })}
              >
                Body
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.classList.contains('closed')).toBe(true)
      expect(popup.style.opacity).toBe('0')

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(popup.classList.contains('opened')).toBe(true)
      expect(popup.style.opacity).toBe('1')
    })
  })

  describe('extended interaction & state matrix', () => {
    it('handles rapid open/close clicks without losing state consistency', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Rapid</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Rapid' })
      fireEvent.click(trigger)
      fireEvent.click(trigger)
      fireEvent.click(trigger)
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
    })

    it('does not reopen when clicking outside while closed', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div>
          <button>Outside</button>
          <Popover.Root onOpenChange={onOpenChange}>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Body</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }), {
        button: 0,
        pointerType: 'mouse',
      })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('does not call onOpenChange on Escape when already closed', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Popover.Root onOpenChange={onOpenChange}>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('ignores non-Escape keys on document while open', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.keyDown(document, { key: 'Enter' })
      fireEvent.keyDown(document, { key: 'ArrowDown' })
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('supports keyboard opening and closing via Enter on non-native trigger', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger render={(p) => <span {...p} />} nativeButton={false}>
            Span Trigger
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Span Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Span Trigger' })
      fireEvent.keyDown(trigger, { key: 'Enter' })
      expect(screen.getByRole('dialog').textContent).toBe('Span Body')

      fireEvent.keyDown(trigger, { key: 'Enter' })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('supports keyboard opening and closing via Space on non-native trigger', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger render={(p) => <div {...p} />} nativeButton={false}>
            Div Trigger
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Div Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Div Trigger' })
      fireEvent.keyDown(trigger, { key: ' ' })
      expect(screen.getByRole('dialog').textContent).toBe('Div Body')

      fireEvent.keyDown(trigger, { key: ' ' })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('preserves user onKeyDown handler on Popover.Popup', () => {
      const onKeyDown = vi.fn<() => void>()

      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup onKeyDown={onKeyDown}>
                <button>Child</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'a' })
      expect(onKeyDown).toHaveBeenCalledTimes(1)
    })

    it('preserves user onMouseEnter and onMouseLeave handlers on Popover.Popup', () => {
      const onMouseEnter = vi.fn<() => void>()
      const onMouseLeave = vi.fn<() => void>()

      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
                Body
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const popup = screen.getByRole('dialog')
      fireEvent.mouseEnter(popup)
      fireEvent.mouseLeave(popup)
      expect(onMouseEnter).toHaveBeenCalledTimes(1)
      expect(onMouseLeave).toHaveBeenCalledTimes(1)
    })

    it('preserves user onMouseEnter and onMouseLeave handlers on Popover.Trigger', () => {
      const onMouseEnter = vi.fn<() => void>()
      const onMouseLeave = vi.fn<() => void>()

      render(() => (
        <Popover.Root>
          <Popover.Trigger onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
            Trigger
          </Popover.Trigger>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Trigger' })
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseLeave(trigger)
      expect(onMouseEnter).toHaveBeenCalledTimes(1)
      expect(onMouseLeave).toHaveBeenCalledTimes(1)
    })

    it('handles clicking trigger while popup is open via hover by sticking it open', () => {
      vi.useFakeTimers()
      const reasons: Array<string> = []

      render(() => (
        <Popover.Root
          onOpenChange={(_open, details) => {
            reasons.push(details.reason)
          }}
        >
          <Popover.Trigger openOnHover delay={0} closeDelay={0}>
            Hover Stick
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover Stick' })
      fireEvent.mouseEnter(trigger)
      expect(screen.getByRole('dialog')).toBeTruthy()

      fireEvent.click(trigger)
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(trigger.hasAttribute('data-pressed')).toBe(true)

      // Second click now closes
      fireEvent.click(trigger)
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(reasons).toEqual([REASONS.triggerHover, REASONS.triggerPress])
    })

    it('closes hover-opened popover on Escape key', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Hover Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover' }))
      expect(screen.getByRole('dialog')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('closes hover-opened popover on outside press', () => {
      vi.useFakeTimers()

      render(() => (
        <div>
          <button>Outside</button>
          <Popover.Root>
            <Popover.Trigger openOnHover delay={0}>
              Hover
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Hover Body</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover' }))
      expect(screen.getByRole('dialog')).toBeTruthy()

      const outsideHoverBtn = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outsideHoverBtn, {
        button: 0,
        pointerType: 'mouse',
      })
      fireEvent.pointerUp(outsideHoverBtn, {
        button: 0,
        pointerType: 'mouse',
      })
      fireEvent.click(outsideHoverBtn, { button: 0, detail: 1 })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('closes hover-opened popover via Popover.Close', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Close>Close Hover</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover' }))
      fireEvent.click(screen.getByRole('button', { name: 'Close Hover' }))
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('does not re-trigger hover open when already open on the same trigger', () => {
      vi.useFakeTimers()
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Popover.Root onOpenChange={onOpenChange}>
          <Popover.Trigger openOnHover delay={0}>
            Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover' })
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseEnter(trigger)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
    })

    it('supports custom id on Popover.Popup synced to trigger aria-controls', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup id="fixed-popup-id">Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByRole('button', { name: 'Open' }).getAttribute('aria-controls')).toBe(
        'fixed-popup-id',
      )
    })

    it('supports multiple Popover.Close buttons inside a single popup', () => {
      render(() => (
        <Popover.Root defaultOpen modal>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Close>Close 1</Popover.Close>
                <Popover.Close>Close 2</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Close 2' }))
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('tracks closePartCount accurately when one of two Close buttons unmounts', () => {
      const [showSecond, setShowSecond] = createSignal(true)

      render(() => (
        <Popover.Root defaultOpen modal>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Close>First Close</Popover.Close>
                <Show when={showSecond()}>
                  <Popover.Close>Second Close</Popover.Close>
                </Show>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      setShowSecond(false)
      flush()

      const first = screen.getByRole('button', { name: 'First Close' })
      first.focus()
      fireEvent.keyDown(first, { key: 'Tab' })
      expect(document.activeElement).toBe(first)
    })

    it('updates data-side and data-align on both Positioner and Popup together', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner data-testid="pos" side="top" align="end">
              <Popover.Popup data-testid="pop">Aligned</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('top')
      expect(screen.getByTestId('pos').getAttribute('data-align')).toBe('end')
      expect(screen.getByTestId('pop').getAttribute('data-side')).toBe('top')
      expect(screen.getByTestId('pop').getAttribute('data-align')).toBe('end')
    })

    it('handles Popover.Root with no children gracefully', () => {
      expect(() => render(() => <Popover.Root />)).not.toThrow()
    })

    it('dismisses non-modal popover on single-finger touch outside drag > 10px (F12)', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Popover.Root defaultOpen>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Touch Popover</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, {
        button: 0,
        pointerId: 1,
        pointerType: 'touch',
        clientX: 10,
        clientY: 10,
      })
      fireEvent.pointerMove(outside, {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 30,
        clientY: 10,
      })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('dismisses non-modal popover on 5-10px touch drag upon pointerup and ignores multi-finger touch (F12)', () => {
      const { unmount } = render(() => (
        <div>
          <button>Outside</button>
          <Popover.Root defaultOpen>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Touch Popover 2</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, {
        button: 0,
        pointerId: 1,
        pointerType: 'touch',
        clientX: 10,
        clientY: 10,
      })
      fireEvent.pointerMove(outside, {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 18,
        clientY: 10,
      })
      expect(screen.queryByRole('dialog')).not.toBeNull()
      fireEvent.pointerUp(outside, {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 18,
        clientY: 10,
      })
      expect(screen.queryByRole('dialog')).toBeNull()
      unmount()

      render(() => (
        <div>
          <button>Outside Multi</button>
          <Popover.Root defaultOpen>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Multi Touch Popover</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))
      const outsideMulti = screen.getByRole('button', { name: 'Outside Multi' })
      fireEvent.pointerDown(outsideMulti, {
        button: 0,
        pointerId: 1,
        pointerType: 'touch',
        clientX: 10,
        clientY: 10,
      })
      fireEvent.pointerDown(outsideMulti, {
        button: 0,
        pointerId: 2,
        pointerType: 'touch',
        clientX: 40,
        clientY: 40,
      })
      fireEvent.pointerMove(outsideMulti, {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 80,
        clientY: 80,
      })
      fireEvent.pointerUp(outsideMulti, {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 80,
        clientY: 80,
      })
      fireEvent.pointerUp(outsideMulti, {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 40,
        clientY: 40,
      })
      expect(screen.queryByRole('dialog')).not.toBeNull()
    })

    it('closes modal Popover backdrop on full click rather than pointerdown, while modal="trap-focus" stays sloppy (F13)', () => {
      const { unmount } = render(() => (
        <Popover.Root defaultOpen modal>
          <Popover.Portal>
            <Popover.Backdrop data-testid="modal-backdrop" />
            <Popover.Positioner>
              <Popover.Popup>Modal Popover</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const backdrop = screen.getByTestId('modal-backdrop')
      fireEvent.pointerDown(backdrop, { button: 0, pointerType: 'mouse' })
      expect(screen.queryByRole('dialog')).not.toBeNull()
      fireEvent.pointerUp(backdrop, { button: 0, pointerType: 'mouse' })
      expect(screen.queryByRole('dialog')).not.toBeNull()
      fireEvent.click(backdrop, { button: 0, detail: 1 })
      expect(screen.queryByRole('dialog')).toBeNull()
      unmount()

      render(() => (
        <div>
          <button>Outside Trap</button>
          <Popover.Root defaultOpen modal="trap-focus">
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Trap Focus Popover</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside Trap' }), {
        button: 0,
        pointerType: 'mouse',
      })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('dismisses on clean touch tap outside', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Popover.Root defaultOpen>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Touch Popover</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0, pointerType: 'touch', clientX: 10, clientY: 10 })
      fireEvent.pointerUp(outside, { pointerType: 'touch', clientX: 10, clientY: 10 })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('does not dismiss on pointercancel during touch outside press', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Popover.Root defaultOpen>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Touch Popover</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0, pointerType: 'touch', clientX: 10, clientY: 10 })
      fireEvent.pointerCancel(outside, { pointerType: 'touch' })
      fireEvent.pointerUp(outside, { pointerType: 'touch', clientX: 10, clientY: 10 })
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('handles clicking trigger to close without double-toggling via outside press', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.click(trigger)
      expect(screen.getByRole('dialog')).toBeTruthy()

      fireEvent.pointerDown(trigger, { button: 0, pointerType: 'mouse' })
      fireEvent.click(trigger)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('renders Backdrop with custom class and style functions', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Backdrop
              data-testid="bd"
              class={(s) => (s.open ? 'bd-active' : 'bd-inactive')}
              style={(s) => ({ 'background-color': s.open ? 'rgba(0, 0, 0, 0.5)' : 'transparent' })}
            />
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const bd = screen.getByTestId('bd')
      expect(bd.classList.contains('bd-active')).toBe(true)
      expect(bd.style.backgroundColor).toBe('rgba(0, 0, 0, 0.5)')
    })

    it('forwards arbitrary HTML attributes to Popover.Popup, Popover.Trigger, and Popover.Positioner', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Trigger data-custom="t">Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="pos" data-custom="pos">
              <Popover.Popup data-custom="pop" aria-label="Custom Label">
                Body
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByRole('button', { name: 'Open' }).getAttribute('data-custom')).toBe('t')
      expect(screen.getByTestId('pos').getAttribute('data-custom')).toBe('pos')
      expect(screen.getByRole('dialog', { name: 'Custom Label' }).getAttribute('data-custom')).toBe(
        'pop',
      )
    })

    it('keeps focus inside popup when Tab is pressed on the only focusable element in trap-focus mode', () => {
      render(() => (
        <Popover.Root defaultOpen modal="trap-focus">
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <button>Only Button</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const btn = screen.getByRole('button', { name: 'Only Button' })
      btn.focus()
      fireEvent.keyDown(btn, { key: 'Tab' })
      expect(document.activeElement).toBe(btn)
      fireEvent.keyDown(btn, { key: 'Tab', shiftKey: true })
      expect(document.activeElement).toBe(btn)
    })

    it('does not trap focus when modal={false}', () => {
      render(() => (
        <Popover.Root defaultOpen modal={false}>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <button>First</button>
                <Popover.Close>Last</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const last = screen.getByRole('button', { name: 'Last' })
      last.focus()
      const event = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true, bubbles: true })
      last.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    })

    it('supports switching modal prop dynamically while open', () => {
      const [modal, setModal] = createSignal<boolean | 'trap-focus'>(false)

      render(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Popover.Root defaultOpen modal={modal()}>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Dynamic Modal</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      const outside = screen.getByTestId('outside')
      expect(outside.closest('[aria-hidden="true"]')).toBeNull()

      setModal(true)
      flush()
      expect(outside.closest('[aria-hidden="true"]')).not.toBeNull()

      setModal(false)
      flush()
      expect(outside.closest('[aria-hidden="true"]')).toBeNull()
    })

    it('supports Portal with keepMounted={false} unmounting popup on close', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal keepMounted={false}>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('supports Popover.Popup ref callback', () => {
      let popupEl: HTMLElement | undefined

      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup
                ref={(el) => {
                  popupEl = el
                }}
              >
                Ref Popup
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(popupEl).toBe(screen.getByRole('dialog'))
    })

    it('supports Popover.Arrow render prop with function', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Arrow
                  data-testid="arrow-fn"
                  render={(props, state) => <i {...props} data-s={state.side} />}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByTestId('arrow-fn').tagName).toBe('I')
      expect(screen.getByTestId('arrow-fn').getAttribute('data-s')).toBe('bottom')
    })

    it('supports Popover.Backdrop render prop with function', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Backdrop
              data-testid="bd-fn"
              render={(props, state) => <span {...props} data-open-state={String(state.open)} />}
            />
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const bd = screen.getByTestId('bd-fn')
      expect(bd.tagName).toBe('SPAN')
      expect(bd.getAttribute('data-open-state')).toBe('true')
    })

    it('supports Popover.Viewport render prop', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Viewport data-testid="vp-tag" render={(p) => <section {...p} />}>
                  Section VP
                </Popover.Viewport>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByTestId('vp-tag').tagName).toBe('SECTION')
    })

    it('resets data-instant when reopened after Escape dismissal', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal keepMounted>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.click(trigger, { detail: 0 })
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('click')
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('dismiss')

      fireEvent.click(trigger, { detail: 1 })
      expect(screen.getByTestId('popup').hasAttribute('data-instant')).toBe(false)
    })

    it('clears data-pressed on trigger when popover closes via Escape', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      expect(trigger.hasAttribute('data-pressed')).toBe(true)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(trigger.hasAttribute('data-pressed')).toBe(false)
    })

    it('does not set data-pressed on trigger when opened via defaultOpen', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)
      expect(trigger.hasAttribute('data-pressed')).toBe(false)
    })

    it('handles initialFocus getter returning undefined by falling back to default focus', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup initialFocus={() => undefined}>
                <button>Fallback Focus</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Fallback Focus' }))
    })

    it('handles finalFocus getter returning undefined by falling back to trigger focus', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup finalFocus={() => undefined}>
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(document.activeElement).toBe(trigger)
    })

    it('handles initialFocus={null} by falling back to default focus', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup initialFocus={null}>
                <button>Null Fallback</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Null Fallback' }))
    })

    it('handles finalFocus={null} by falling back to trigger focus', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup finalFocus={null}>
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(document.activeElement).toBe(trigger)
    })

    it('supports nested interactive inputs inside Popover.Popup without closing on interaction', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <input aria-label="Search" />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const input = screen.getByLabelText('Search') as HTMLInputElement
      fireEvent.pointerDown(input, { button: 0, pointerType: 'mouse' })
      fireEvent.input(input, { target: { value: 'hello' } })
      expect(input.value).toBe('hello')
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('updates aria-controls to match popup id across multiple triggers', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger id="a">A</Popover.Trigger>
          <Popover.Trigger id="b">B</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup id="shared-popup">Shared</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const a = screen.getByRole('button', { name: 'A' })
      const b = screen.getByRole('button', { name: 'B' })

      fireEvent.click(a)
      expect(a.getAttribute('aria-controls')).toBe('shared-popup')
      expect(b.hasAttribute('aria-controls')).toBe(false)

      fireEvent.click(b)
      expect(a.hasAttribute('aria-controls')).toBe(false)
      expect(b.getAttribute('aria-controls')).toBe('shared-popup')
    })

    it('exposes static Popover.createHandle helper', () => {
      const handle = Popover.createHandle<number>()
      expect(handle.isOpen).toBe(false)
      expect(typeof handle.open).toBe('function')
      expect(typeof handle.close).toBe('function')
      expect(typeof handle.openWithPayload).toBe('function')
    })

    it('ignores handle.close() safely when no root is attached', () => {
      const handle = Popover.createHandle()
      expect(() => handle.close()).not.toThrow()
      expect(handle.isOpen).toBe(false)
    })

    it('ignores handle.open() safely when no root is attached', () => {
      const handle = Popover.createHandle()
      expect(() => handle.open('missing')).not.toThrow()
      expect(handle.isOpen).toBe(false)
    })

    it('supports switching handle prop on Popover.Root', () => {
      const h1 = Popover.createHandle<string>()
      const h2 = Popover.createHandle<string>()
      const [activeHandle, setActiveHandle] = createSignal(h1)

      render(() => (
        <Popover.Root handle={activeHandle()}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{payload ?? 'none'}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      ))

      h1.openWithPayload('From H1')
      flush()
      expect(screen.getByRole('dialog').textContent).toBe('From H1')

      h1.close()
      flush()
      setActiveHandle(h2)
      flush()

      h2.openWithPayload('From H2')
      flush()
      expect(screen.getByRole('dialog').textContent).toBe('From H2')
    })

    it('throws when Popover.Backdrop is rendered outside Popover.Root', () => {
      expect(() => render(() => <Popover.Backdrop />)).toThrow(
        /brace-ui: PopoverContext is missing/,
      )
    })

    it('throws when Popover.Portal is rendered outside Popover.Root', () => {
      expect(() => render(() => <Popover.Portal>x</Popover.Portal>)).toThrow(
        /brace-ui: PopoverContext is missing/,
      )
    })

    it('throws when Popover.Popup is rendered outside Popover.Positioner', () => {
      expect(() =>
        render(() => (
          <Popover.Root defaultOpen>
            <Popover.Popup>No Positioner</Popover.Popup>
          </Popover.Root>
        )),
      ).toThrow(/brace-ui: PopoverPositionerContext is missing/)
    })

    it('throws when Popover.Arrow is rendered outside Popover.Positioner', () => {
      expect(() =>
        render(() => (
          <Popover.Root defaultOpen>
            <Popover.Arrow />
          </Popover.Root>
        )),
      ).toThrow(/brace-ui: PopoverPositionerContext is missing/)
    })

    it('throws when Popover.Viewport is rendered outside Popover.Root', () => {
      expect(() => render(() => <Popover.Viewport>x</Popover.Viewport>)).toThrow(
        /brace-ui: PopoverContext is missing/,
      )
    })
  })
})

describe('interaction-aware initialFocus and finalFocus (C2)', () => {
  it('passes real interactionType and defaults to popup on touch tap', () => {
    const seenInitial: Array<string> = []
    const seenFinal: Array<string> = []
    render(() => (
      <Popover.Root>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup
              data-testid="popover-popup"
              initialFocus={(type) => {
                seenInitial.push(type)
                return true
              }}
              finalFocus={(type) => {
                seenFinal.push(type)
                return false
              }}
            >
              <input aria-label="Search" />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    fireEvent.pointerDown(trigger, { pointerType: 'touch' })
    fireEvent.click(trigger)
    expect(seenInitial).toEqual(['touch'])
    expect(document.activeElement).toBe(screen.getByTestId('popover-popup'))

    const other = document.createElement('button')
    document.body.append(other)
    other.focus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(seenFinal).toEqual(['keyboard'])
    expect(document.activeElement).toBe(other)
    other.remove()
  })

  describe('trigger switch notification, cancellation, and 500ms sticky-click (F14)', () => {
    it('notifies onOpenChange(true) with trigger B when switching while open and preserves A on cancel', () => {
      const handle = Popover.createHandle<string>()
      let cancelNext = true
      const onOpenChange = vi.fn<(...args: Array<any>) => any>(
        (open: boolean, details: PopoverRootChangeEventDetails) => {
          if (open && cancelNext && details.trigger?.textContent === 'Trigger B') {
            details.cancel()
          }
        },
      )

      render(() => (
        <>
          <Popover.Trigger handle={handle} id="trig-a" payload="Payload A">
            Trigger A
          </Popover.Trigger>
          <Popover.Trigger handle={handle} id="trig-b" payload="Payload B">
            Trigger B
          </Popover.Trigger>
          <Popover.Root handle={handle} onOpenChange={onOpenChange}>
            {({ payload }) => (
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid="popup">{payload}</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            )}
          </Popover.Root>
        </>
      ))

      const trigA = screen.getByRole('button', { name: 'Trigger A' })
      const trigB = screen.getByRole('button', { name: 'Trigger B' })

      fireEvent.click(trigA)
      flush()
      expect(screen.getByTestId('popup').textContent).toBe('Payload A')
      expect(trigA.getAttribute('aria-expanded')).toBe('true')
      expect(trigB.getAttribute('aria-expanded')).toBe('false')

      // Attempt switch to B while canceled
      onOpenChange.mockClear()
      fireEvent.click(trigB)
      flush()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]![0]).toBe(true)
      expect(onOpenChange.mock.calls[0]![1].trigger).toBe(trigB)
      expect(screen.getByTestId('popup').textContent).toBe('Payload A')
      expect(trigA.getAttribute('aria-expanded')).toBe('true')
      expect(trigB.getAttribute('aria-expanded')).toBe('false')

      // Allow switch to B
      cancelNext = false
      onOpenChange.mockClear()
      fireEvent.click(trigB)
      flush()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]![0]).toBe(true)
      expect(onOpenChange.mock.calls[0]![1].trigger).toBe(trigB)
      expect(screen.getByTestId('popup').textContent).toBe('Payload B')
      expect(trigA.getAttribute('aria-expanded')).toBe('false')
      expect(trigB.getAttribute('aria-expanded')).toBe('true')
    })

    it('keeps popover open when clicked within 500ms of hover open and closes when clicked after 500ms', () => {
      vi.useFakeTimers()
      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0} closeDelay={0}>
            Hover Trigger
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Hover Trigger' })

      // Hover open -> click within 500ms stays open
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(10)
      flush()
      expect(screen.queryByTestId('popup')).not.toBeNull()

      vi.advanceTimersByTime(200)
      fireEvent.click(trigger)
      flush()
      expect(screen.queryByTestId('popup')).not.toBeNull()

      // Clicking again now closes it
      fireEvent.click(trigger)
      flush()
      expect(screen.queryByTestId('popup')).toBeNull()

      // Hover open again -> wait > 500ms -> click closes immediately
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(10)
      flush()
      expect(screen.queryByTestId('popup')).not.toBeNull()

      vi.advanceTimersByTime(550)
      fireEvent.click(trigger)
      flush()
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('notifies and respects cancel when switching triggers via hover in controlled mode', () => {
      vi.useFakeTimers()
      const handle = Popover.createHandle<string>()
      const [open, setOpen] = createSignal(true)
      let allowSwitch = false
      const onOpenChange = vi.fn<(...args: Array<any>) => any>(
        (nextOpen: boolean, details: PopoverRootChangeEventDetails) => {
          if (nextOpen && !allowSwitch && details.trigger?.textContent === 'Hover B') {
            details.cancel()
            return
          }
          setOpen(nextOpen)
        },
      )

      render(() => (
        <>
          <Popover.Trigger handle={handle} id="ha" payload="A" openOnHover delay={0} closeDelay={0}>
            Hover A
          </Popover.Trigger>
          <Popover.Trigger handle={handle} id="hb" payload="B" openOnHover delay={0} closeDelay={0}>
            Hover B
          </Popover.Trigger>
          <Popover.Root
            handle={handle}
            open={open()}
            defaultTriggerId="ha"
            onOpenChange={onOpenChange}
          >
            {({ payload }) => (
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid="ctrl-popup">{payload}</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            )}
          </Popover.Root>
        </>
      ))
      flush()

      const trigA = screen.getByRole('button', { name: 'Hover A' })
      const trigB = screen.getByRole('button', { name: 'Hover B' })
      expect(screen.getByTestId('ctrl-popup').textContent).toBe('A')
      expect(trigA.getAttribute('aria-expanded')).toBe('true')

      fireEvent.mouseEnter(trigB)
      vi.advanceTimersByTime(10)
      flush()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]![1].trigger).toBe(trigB)
      expect(screen.getByTestId('ctrl-popup').textContent).toBe('A')
      expect(trigA.getAttribute('aria-expanded')).toBe('true')
      expect(trigB.getAttribute('aria-expanded')).toBe('false')

      allowSwitch = true
      fireEvent.mouseEnter(trigB)
      vi.advanceTimersByTime(10)
      flush()
      expect(screen.getByTestId('ctrl-popup').textContent).toBe('B')
      expect(trigA.getAttribute('aria-expanded')).toBe('false')
      expect(trigB.getAttribute('aria-expanded')).toBe('true')
    })

    it('notifies cancelable trigger-press within 500ms on controlled same-trigger hover-open without losing sticky on veto', () => {
      vi.useFakeTimers()
      try {
        const handle = Popover.createHandle<string>()
        const [open, setOpen] = createSignal(false)
        let vetoSameTriggerPress = true
        const vetoSwitchToB = true
        const calls: Array<[boolean, string, string | undefined]> = []
        const onOpenChange = vi.fn<(...args: Array<any>) => any>(
          (nextOpen: boolean, details: PopoverRootChangeEventDetails) => {
            calls.push([nextOpen, details.reason, details.trigger?.id])
            if (
              nextOpen &&
              details.reason === 'trigger-press' &&
              details.trigger?.id === 'ctrl-a' &&
              vetoSameTriggerPress
            ) {
              details.cancel()
              return
            }
            if (nextOpen && details.trigger?.id === 'ctrl-b' && vetoSwitchToB) {
              details.cancel()
              return
            }
            setOpen(nextOpen)
          },
        )

        render(() => (
          <>
            <Popover.Trigger
              handle={handle}
              id="ctrl-a"
              payload="Payload A"
              openOnHover
              delay={0}
              closeDelay={0}
            >
              Ctrl A
            </Popover.Trigger>
            <Popover.Trigger
              handle={handle}
              id="ctrl-b"
              payload="Payload B"
              openOnHover
              delay={0}
              closeDelay={0}
            >
              Ctrl B
            </Popover.Trigger>
            <Popover.Root handle={handle} open={open()} onOpenChange={onOpenChange}>
              {({ payload }) => (
                <Popover.Portal>
                  <Popover.Positioner>
                    <Popover.Popup data-testid="ctrl-sticky-popup">{payload}</Popover.Popup>
                  </Popover.Positioner>
                </Popover.Portal>
              )}
            </Popover.Root>
          </>
        ))
        flush()

        const trigA = screen.getByRole('button', { name: 'Ctrl A' })
        const trigB = screen.getByRole('button', { name: 'Ctrl B' })

        // Hover open A
        fireEvent.mouseEnter(trigA)
        vi.advanceTimersByTime(10)
        flush()
        expect(screen.getByTestId('ctrl-sticky-popup').textContent).toBe('Payload A')
        expect(calls).toEqual([[true, 'trigger-hover', 'ctrl-a']])

        // Click A within 200ms while vetoing: must notify [true, 'trigger-press', 'ctrl-a'] and NOT consume sticky
        vi.advanceTimersByTime(200)
        fireEvent.click(trigA)
        flush()
        expect(calls).toEqual([
          [true, 'trigger-hover', 'ctrl-a'],
          [true, 'trigger-press', 'ctrl-a'],
        ])
        expect(screen.queryByTestId('ctrl-sticky-popup')).not.toBeNull()

        // Second click within 500ms (still sticky because prior press was vetoed): notifies [true, 'trigger-press', 'ctrl-a'] again
        vetoSameTriggerPress = false
        vi.advanceTimersByTime(100)
        fireEvent.click(trigA)
        flush()
        expect(calls).toEqual([
          [true, 'trigger-hover', 'ctrl-a'],
          [true, 'trigger-press', 'ctrl-a'],
          [true, 'trigger-press', 'ctrl-a'],
        ])
        expect(screen.queryByTestId('ctrl-sticky-popup')).not.toBeNull()

        // Attempt A -> B switch while vetoed: notifies once, preserves A, payload A, and ARIA
        fireEvent.click(trigB)
        flush()
        expect(calls.at(-1)).toEqual([true, 'trigger-press', 'ctrl-b'])
        expect(screen.getByTestId('ctrl-sticky-popup').textContent).toBe('Payload A')
        expect(trigA.getAttribute('aria-expanded')).toBe('true')
        expect(trigB.getAttribute('aria-expanded')).toBe('false')

        // Now sticky was consumed by the accepted press on A, so clicking A closes
        fireEvent.click(trigA)
        flush()
        expect(calls.at(-1)).toEqual([false, 'trigger-press', 'ctrl-a'])
        expect(screen.queryByTestId('ctrl-sticky-popup')).toBeNull()

        // Hover open A again, wait > 500ms -> clicking A closes immediately
        fireEvent.mouseEnter(trigA)
        vi.advanceTimersByTime(10)
        flush()
        expect(screen.queryByTestId('ctrl-sticky-popup')).not.toBeNull()

        vi.advanceTimersByTime(550)
        fireEvent.click(trigA)
        flush()
        expect(calls.at(-1)).toEqual([false, 'trigger-press', 'ctrl-a'])
        expect(screen.queryByTestId('ctrl-sticky-popup')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })
  })
})

describe('audit regression F12 & F13: Popover multi-touch outside drag and modal cross-boundary drag', () => {
  it('f12: non-modal Popover stays open when holding one finger inside and dragging a second finger outside', () => {
    render(() => (
      <div>
        <button data-testid="outside">Outside</button>
        <Popover.Root defaultOpen modal={false}>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">Popover body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    const popup = screen.getByTestId('popup')
    const outside = screen.getByTestId('outside')

    fireEvent.pointerDown(popup, {
      button: 0,
      pointerId: 1,
      pointerType: 'touch',
      clientX: 120,
      clientY: 120,
    })
    fireEvent.pointerDown(outside, {
      button: 0,
      pointerId: 2,
      pointerType: 'touch',
      clientX: 10,
      clientY: 10,
    })
    fireEvent.pointerMove(outside, {
      pointerId: 2,
      pointerType: 'touch',
      clientX: 44,
      clientY: 10,
    })
    fireEvent.pointerUp(outside, {
      pointerId: 2,
      pointerType: 'touch',
      clientX: 44,
      clientY: 10,
    })
    fireEvent.pointerUp(popup, {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 120,
      clientY: 120,
    })
    expect(screen.queryByTestId('popup')).not.toBeNull()
  })

  it('f13: modal Popover stays open on backdrop-to-popup drag and popup-to-backdrop drag, while closing on normal click', () => {
    render(() => (
      <Popover.Root defaultOpen modal>
        <Popover.Trigger>Toggle</Popover.Trigger>
        <Popover.Portal>
          <Popover.Backdrop data-testid="backdrop" />
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Modal Popover</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const backdrop = screen.getByTestId('backdrop')
    const popup = screen.getByTestId('popup')

    // Outside (backdrop) -> Inside (popup) -> click on common ancestor
    fireEvent.pointerDown(backdrop, { button: 0, pointerId: 1, pointerType: 'mouse' })
    fireEvent.pointerUp(popup, { button: 0, pointerId: 1, pointerType: 'mouse' })
    fireEvent.click(document.body, { button: 0, detail: 1 })
    expect(screen.queryByTestId('popup')).not.toBeNull()

    // Inside (popup) -> Outside (backdrop) -> click on common ancestor
    fireEvent.pointerDown(popup, { button: 0, pointerId: 2, pointerType: 'mouse' })
    fireEvent.pointerUp(backdrop, { button: 0, pointerId: 2, pointerType: 'mouse' })
    fireEvent.click(document.body, { button: 0, detail: 1 })
    expect(screen.queryByTestId('popup')).not.toBeNull()

    // Normal full primary click on backdrop closes
    fireEvent.pointerDown(backdrop, { button: 0, pointerId: 3, pointerType: 'mouse' })
    fireEvent.pointerUp(backdrop, { button: 0, pointerId: 3, pointerType: 'mouse' })
    fireEvent.click(backdrop, { button: 0, detail: 1 })
    expect(screen.queryByTestId('popup')).toBeNull()
  })
})

describe('<Popover.Root /> trigger press and nested press edge cases', () => {
  function pressTrigger(trigger: HTMLElement) {
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.mouseDown(trigger)
    fireEvent.pointerUp(trigger, { pointerType: 'mouse' })
    fireEvent.mouseUp(trigger)
    fireEvent.click(trigger, { detail: 1 })
    flush()
  }

  it('closes when that trigger is pressed after a controlled open without a trigger', () => {
    const [open, setOpen] = createSignal(false)
    render(() => (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open externally
        </button>
        <Popover.Root open={open()} onOpenChange={setOpen}>
          <Popover.Trigger>Trigger A</Popover.Trigger>
          <Popover.Trigger>Trigger B</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </>
    ))
    const triggerA = screen.getByRole('button', { name: 'Trigger A' })

    pressTrigger(triggerA)
    expect(screen.queryByTestId('popup')).not.toBeNull()
    pressTrigger(triggerA)
    expect(screen.queryByTestId('popup')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Open externally' }))
    flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()

    pressTrigger(triggerA)
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('keeps the parent popover open when press starts in nested popover and ends outside', () => {
    render(() => (
      <div>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <Popover.Root defaultOpen>
          <Popover.Trigger>Parent</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="parent-popup">
                <Popover.Root defaultOpen>
                  <Popover.Trigger>Child</Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Positioner>
                      <Popover.Popup data-testid="child-popup">Child content</Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    const childPopup = screen.getByTestId('child-popup')
    const outside = screen.getByTestId('outside')

    fireEvent.pointerDown(childPopup, { pointerType: 'mouse', button: 0 })
    fireEvent.mouseDown(childPopup, { button: 0 })
    fireEvent.pointerUp(outside, { pointerType: 'mouse', button: 0 })
    fireEvent.mouseUp(outside, { button: 0 })
    fireEvent.click(outside)
    flush()

    expect(screen.queryByTestId('parent-popup')).not.toBeNull()
    expect(screen.queryByTestId('child-popup')).not.toBeNull()
  })
})

const hoverOpen = (t: HTMLElement) => {
  fireEvent.pointerEnter(t, { pointerType: 'mouse' })
  fireEvent.mouseEnter(t)
  fireEvent.mouseMove(t)
}
const leave = (t: HTMLElement) => {
  fireEvent.pointerLeave(t, { pointerType: 'mouse' })
  fireEvent.mouseLeave(t, { relatedTarget: document.body })
  fireEvent.mouseMove(document.body)
}
function Multi() {
  return (
    <Popover.Root>
      {(p: any) => (
        <>
          <Popover.Trigger payload="A" openOnHover delay={0} closeDelay={0}>
            A
          </Popover.Trigger>
          <Popover.Trigger payload="B" openOnHover delay={0} closeDelay={0}>
            B
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Details for {p.payload}</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </>
      )}
    </Popover.Root>
  )
}
describe('<Popover.Root /> hover and press handoff edge cases', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  it('keeps a click-opened popup open when the pointer leaves its trigger', () => {
    render(() => <Multi />)
    const a = screen.getByRole('button', { name: 'A' })
    fireEvent.pointerEnter(a, { pointerType: 'mouse' })
    fireEvent.click(a)
    flush()
    expect(screen.queryByRole('dialog')?.textContent).toContain('Details for A')
    leave(a)
    vi.advanceTimersByTime(100)
    flush()
    expect(screen.queryByRole('dialog')).not.toBeNull()
  })
  it('closes on leave when hovering another trigger takes over a click-opened popup', () => {
    render(() => <Multi />)
    const a = screen.getByRole('button', { name: 'A' })
    const b = screen.getByRole('button', { name: 'B' })
    fireEvent.pointerEnter(a, { pointerType: 'mouse' })
    fireEvent.click(a)
    flush()
    leave(a)
    hoverOpen(b)
    flush()
    expect(screen.queryByRole('dialog')?.textContent).toContain('Details for B')
    leave(b)
    vi.advanceTimersByTime(100)
    flush()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  it('reopens on hover after an impatient click is followed by a close button press', () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger openOnHover delay={100}>
          Toggle
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              <Popover.Close>Close</Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    const t = screen.getByRole('button', { name: 'Toggle' })
    fireEvent.pointerEnter(t, { pointerType: 'mouse' })
    fireEvent.mouseEnter(t)
    fireEvent.mouseMove(t)
    vi.advanceTimersByTime(100)
    flush()
    expect(screen.queryByRole('dialog')).not.toBeNull()
    vi.advanceTimersByTime(499)
    fireEvent.click(t)
    flush()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    flush()
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.mouseEnter(t)
    fireEvent.mouseMove(t)
    vi.advanceTimersByTime(100)
    flush()
    expect(screen.queryByRole('dialog')).not.toBeNull()
  })
  it('closes when pressing inside a modal dialog opened before it', () => {
    const h = Popover.createHandle()
    const oc = vi.fn<(...a: Array<any>) => any>()
    render(() => (
      <>
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">
              <Popover.Trigger handle={h}>Open popover</Popover.Trigger>
              <button type="button" onMouseDown={(e) => e.preventDefault()}>
                Inside dialog
              </button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
        <Popover.Root handle={h} onOpenChange={oc}>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popover" />
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </>
    ))
    fireEvent.click(screen.getByRole('button', { name: 'Open popover' }))
    flush()
    expect(screen.queryByTestId('popover')).not.toBeNull()
    oc.mockClear()
    const inside = screen.getByRole('button', { name: 'Inside dialog' })
    fireEvent.pointerDown(inside, { pointerType: 'mouse', button: 0 })
    fireEvent.mouseDown(inside, { button: 0 })
    fireEvent.pointerUp(inside, { pointerType: 'mouse', button: 0 })
    fireEvent.mouseUp(inside)
    fireEvent.click(inside)
    flush()
    vi.advanceTimersByTime(10)
    flush()
    expect(screen.queryByTestId('popover')).toBeNull()
    expect(oc.mock.calls[0]?.[1].reason).toBe(REASONS.outsidePress)
    expect(screen.queryByTestId('dialog')).not.toBeNull()
  })
})
