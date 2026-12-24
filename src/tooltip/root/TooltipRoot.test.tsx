import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Tooltip } from '../index'
import { OPEN_DELAY } from '../utils/constants'

describe('<Tooltip.Root />', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('prop: defaultOpen', () => {
    it('renders closed by default when defaultOpen is omitted', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.queryByText('Content')).toBeNull()
    })

    it('renders open initially when defaultOpen is true', () => {
      render(() => (
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.textContent).toBe('Content')
      expect(popup.hasAttribute('data-open')).toBe(true)
    })

    it('sets data-popup-open on trigger when defaultOpen is true', () => {
      render(() => (
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.getByRole('button', { name: 'Toggle' }).hasAttribute('data-popup-open')).toBe(
        true,
      )
    })

    it('allows closing a defaultOpen tooltip via Escape', () => {
      render(() => (
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.getByText('Content')).not.toBeNull()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('allows closing a defaultOpen tooltip via mouseLeave on trigger', () => {
      render(() => (
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.mouseLeave(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('renders closed when defaultOpen is explicitly false', () => {
      render(() => (
        <Tooltip.Root defaultOpen={false}>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.queryByText('Content')).toBeNull()
    })
  })

  describe('prop: open', () => {
    it('controls open state externally via open prop', () => {
      const [open, setOpen] = createSignal(false)

      render(() => (
        <Tooltip.Root open={open()}>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Controlled Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.queryByText('Controlled Content')).toBeNull()

      setOpen(true)
      flush()
      expect(screen.getByText('Controlled Content')).not.toBeNull()

      setOpen(false)
      flush()
      expect(screen.queryByText('Controlled Content')).toBeNull()
    })

    it('does not change open state on hover when controlled without updating open', () => {
      render(() => (
        <Tooltip.Root open={false}>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('stays open on mouseLeave when controlled open={true} without state update', () => {
      render(() => (
        <Tooltip.Root open>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.mouseLeave(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('takes precedence over defaultOpen when both are provided', () => {
      render(() => (
        <Tooltip.Root open={false} defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.queryByText('Content')).toBeNull()
    })

    it('supports controlled open, onOpenChange reason, and details.cancel()', () => {
      const [open, setOpen] = createSignal(false)
      const reasons: Array<string> = []
      let shouldCancel = false

      render(() => (
        <Tooltip.Root
          open={open()}
          onOpenChange={(nextOpen, details) => {
            reasons.push(details.reason)
            if (shouldCancel) {
              details.cancel()
              return
            }
            setOpen(nextOpen)
          }}
        >
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      shouldCancel = true
      fireEvent.mouseEnter(trigger)
      expect(reasons).toEqual([REASONS.triggerHover])
      expect(screen.queryByText('Content')).toBeNull()

      shouldCancel = false
      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).not.toBeNull()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(reasons.at(-1)).toBe(REASONS.escapeKey)
      expect(screen.queryByText('Content')).toBeNull()
    })
  })

  describe('prop: delay', () => {
    it('opens on hover after default OPEN_DELAY when delay is not specified', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      fireEvent.mouseEnter(trigger)
      expect(screen.queryByText('Content')).toBeNull()

      vi.advanceTimersByTime(OPEN_DELAY - 1)
      flush()
      expect(screen.queryByText('Content')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('opens immediately when delay={0}', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('opens after custom delay value in milliseconds', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={350}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      vi.advanceTimersByTime(349)
      flush()
      expect(screen.queryByText('Content')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('cancels pending open timer if mouse leaves before delay completes', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={300}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(150)
      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(300)
      flush()

      expect(screen.queryByText('Content')).toBeNull()
    })

    it('cancels pending open timer if trigger is clicked before delay completes', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={300}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(100)
      fireEvent.click(trigger)
      vi.advanceTimersByTime(300)
      flush()

      expect(screen.queryByText('Content')).toBeNull()
    })

    it('uses Tooltip.Provider delay when trigger delay is omitted', () => {
      render(() => (
        <Tooltip.Provider delay={250}>
          <Tooltip.Root>
            <Tooltip.Trigger>Toggle</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      vi.advanceTimersByTime(249)
      flush()
      expect(screen.queryByText('Content')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('allows trigger delay to override Tooltip.Provider delay', () => {
      render(() => (
        <Tooltip.Provider delay={500}>
          <Tooltip.Root>
            <Tooltip.Trigger delay={100}>Toggle</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('bypasses delay when opening via keyboard focus', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={1000}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.focus(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.getByText('Content')).not.toBeNull()
    })
  })

  describe('prop: closeDelay', () => {
    it('closes immediately on mouseLeave when closeDelay is omitted (default 0)', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).not.toBeNull()

      fireEvent.mouseLeave(trigger)
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('waits for closeDelay milliseconds before closing after mouseLeave', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0} closeDelay={250}>
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).not.toBeNull()

      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(249)
      flush()
      expect(screen.getByText('Content')).not.toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('cancels pending closeDelay when pointer re-enters trigger', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0} closeDelay={300}>
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(150)

      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(300)
      flush()
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('cancels pending closeDelay when pointer enters hoverable popup', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0} closeDelay={300}>
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')

      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(100)
      fireEvent.mouseEnter(popup)
      vi.advanceTimersByTime(300)
      flush()
      expect(screen.getByTestId('popup')).not.toBeNull()

      fireEvent.mouseLeave(popup)
      vi.advanceTimersByTime(300)
      flush()
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('uses Tooltip.Provider closeDelay when trigger closeDelay is omitted', () => {
      render(() => (
        <Tooltip.Provider delay={0} closeDelay={200}>
          <Tooltip.Root>
            <Tooltip.Trigger>Toggle</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).not.toBeNull()

      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(199)
      flush()
      expect(screen.getByText('Content')).not.toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('allows trigger closeDelay to override Tooltip.Provider closeDelay', () => {
      render(() => (
        <Tooltip.Provider delay={0} closeDelay={500}>
          <Tooltip.Root>
            <Tooltip.Trigger closeDelay={50}>Toggle</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(50)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('cancels pending closeDelay when trigger receives focus', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0} closeDelay={300}>
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(100)
      fireEvent.focus(trigger)
      vi.advanceTimersByTime(300)
      flush()
      expect(screen.getByText('Content')).not.toBeNull()
    })
  })

  describe('prop: disabled', () => {
    it('reopens when re-enabled if the disabled close was canceled', () => {
      const [disabled, setDisabled] = createSignal(false)

      render(() => (
        <Tooltip.Root
          defaultOpen
          disabled={disabled()}
          onOpenChange={(open, details) => {
            if (!open && details.reason === REASONS.disabled) {
              details.cancel()
            }
          }}
        >
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))
      expect(screen.queryByText('Content')).not.toBeNull()

      setDisabled(true)
      flush()
      expect(screen.queryByText('Content')).toBeNull()

      setDisabled(false)
      flush()
      expect(screen.queryByText('Content')).not.toBeNull()
    })

    it('keeps the tooltip disabled when the root is disabled and the trigger opts back in', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tooltip.Root disabled onOpenChange={onOpenChange}>
          <Tooltip.Trigger disabled={false} delay={0}>
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      expect(trigger.hasAttribute('data-trigger-disabled')).toBe(true)

      fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseMove(trigger)
      flush()

      expect(screen.queryByText('Content')).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('prevents opening on hover when disabled is true', () => {
      render(() => (
        <Tooltip.Root disabled>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('prevents opening on focus when disabled is true', () => {
      render(() => (
        <Tooltip.Root disabled>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.focus(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('closes an open tooltip with REASONS.disabled when disabled transitions to true', () => {
      const [disabled, setDisabled] = createSignal(false)
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tooltip.Root disabled={disabled()} onOpenChange={onOpenChange}>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).not.toBeNull()

      setDisabled(true)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: REASONS.disabled }),
      )
    })

    it('sets data-trigger-disabled on trigger when Root disabled is true', () => {
      const [disabled, setDisabled] = createSignal(true)

      render(() => (
        <Tooltip.Root disabled={disabled()}>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      expect(trigger.hasAttribute('data-trigger-disabled')).toBe(true)

      setDisabled(false)
      flush()
      expect(trigger.hasAttribute('data-trigger-disabled')).toBe(false)

      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('allows reopening after disabled transitions back to false', () => {
      const [disabled, setDisabled] = createSignal(true)

      render(() => (
        <Tooltip.Root disabled={disabled()}>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      expect(screen.queryByText('Content')).toBeNull()

      setDisabled(false)
      flush()
      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('prevents imperative handle.open() when disabled is true', () => {
      const handle = Tooltip.createHandle<string>()
      render(() => (
        <>
          <Tooltip.Trigger handle={handle} id="t1" payload="Blocked">
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Root handle={handle} disabled>
            {(ctx) => (
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup>{ctx.payload}</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            )}
          </Tooltip.Root>
        </>
      ))

      handle.open('t1')
      flush()
      expect(handle.isOpen).toBe(false)
      expect(screen.queryByText('Blocked')).toBeNull()
    })
  })

  describe('prop: disableHoverablePopup', () => {
    it('keeps popup open when moving from trigger into popup by default', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')

      fireEvent.mouseLeave(trigger, { relatedTarget: popup })
      fireEvent.mouseEnter(popup)
      expect(screen.getByTestId('popup').hasAttribute('data-open')).toBe(true)

      fireEvent.mouseLeave(popup)
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('closes immediately when leaving trigger into popup if disableHoverablePopup is true', () => {
      render(() => (
        <Tooltip.Root disableHoverablePopup>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')

      fireEvent.mouseLeave(trigger, { relatedTarget: popup })
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('sets pointer-events: none on Positioner when disableHoverablePopup is true', () => {
      const [disableHoverable, setDisableHoverable] = createSignal(false)

      render(() => (
        <Tooltip.Root defaultOpen disableHoverablePopup={disableHoverable()}>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const positioner = screen.getByTestId('positioner')
      expect(positioner.style.pointerEvents).toBe('')

      setDisableHoverable(true)
      flush()
      expect(positioner.style.pointerEvents).toBe('none')
    })

    it('does not engage safe polygon tracking when disableHoverablePopup is true', () => {
      render(() => (
        <Tooltip.Root disableHoverablePopup>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner side="bottom">
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      trigger.getBoundingClientRect = () => new DOMRect(100, 100, 80, 30)

      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')
      popup.getBoundingClientRect = () => new DOMRect(80, 150, 120, 40)

      fireEvent.mouseLeave(trigger, { clientX: 140, clientY: 130 })
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('keeps popup open when moving back from popup to trigger', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')

      fireEvent.mouseLeave(trigger, { relatedTarget: popup })
      fireEvent.mouseEnter(popup)
      fireEvent.mouseLeave(popup, { relatedTarget: trigger })
      fireEvent.mouseEnter(trigger)

      expect(screen.getByTestId('popup')).not.toBeNull()
    })
  })

  describe('prop: trackCursorAxis', () => {
    it('does not set data-instant="tracking-cursor" when trackCursorAxis is "none" or omitted', () => {
      render(() => (
        <Tooltip.Root trackCursorAxis="none" defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.getByTestId('positioner').getAttribute('data-instant')).toBeNull()
    })

    it('sets data-instant="tracking-cursor" when trackCursorAxis is "x"', () => {
      render(() => (
        <Tooltip.Root trackCursorAxis="x" defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const positioner = screen.getByTestId('positioner')
      expect(positioner.getAttribute('data-instant')).toBe('tracking-cursor')
      expect(positioner.style.pointerEvents).toBe('')
    })

    it('sets data-instant="tracking-cursor" when trackCursorAxis is "y"', () => {
      render(() => (
        <Tooltip.Root trackCursorAxis="y" defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.getByTestId('positioner').getAttribute('data-instant')).toBe('tracking-cursor')
    })

    it('sets data-instant="tracking-cursor" and pointer-events: none when trackCursorAxis is "both"', () => {
      render(() => (
        <Tooltip.Root trackCursorAxis="both" defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const positioner = screen.getByTestId('positioner')
      expect(positioner.getAttribute('data-instant')).toBe('tracking-cursor')
      expect(positioner.style.pointerEvents).toBe('none')
    })

    it('tracks mousemove coordinates on trigger without throwing', () => {
      render(() => (
        <Tooltip.Root trackCursorAxis="both">
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger, { clientX: 50, clientY: 60 })
      expect(screen.getByTestId('positioner')).not.toBeNull()

      expect(() => {
        fireEvent.mouseMove(trigger, { clientX: 120, clientY: 140 })
        flush()
      }).not.toThrow()
    })

    it('disables hoverable popup behavior when trackCursorAxis is "both"', () => {
      render(() => (
        <Tooltip.Root trackCursorAxis="both">
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')

      fireEvent.mouseLeave(trigger, { relatedTarget: popup })
      expect(screen.queryByTestId('popup')).toBeNull()
    })
  })

  describe('prop: actionsRef', () => {
    it('closes an open tooltip via actionsRef.close() with REASONS.imperativeAction', () => {
      let actions: Tooltip.Root.Actions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tooltip.Root
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={onOpenChange}
        >
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.getByTestId('popup')).not.toBeNull()
      actions?.close()
      flush()

      expect(screen.queryByTestId('popup')).toBeNull()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: REASONS.imperativeAction }),
      )
    })

    it('supports preventUnmountOnClose() followed by actionsRef.unmount()', () => {
      let actions: Tooltip.Root.Actions | undefined
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tooltip.Root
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
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.getByTestId('popup').hasAttribute('data-open')).toBe(true)

      actions?.close()
      flush()

      expect(screen.getByTestId('popup').hasAttribute('data-closed')).toBe(true)
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)

      actions?.unmount()
      flush()
      expect(screen.queryByTestId('popup')).toBeNull()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    })

    it('reopens cleanly if hover occurs while unmount is prevented', () => {
      let actions: Tooltip.Root.Actions | undefined

      render(() => (
        <Tooltip.Root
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
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      actions?.close()
      flush()
      expect(screen.getByTestId('popup').hasAttribute('data-closed')).toBe(true)

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.getByTestId('popup').hasAttribute('data-open')).toBe(true)
    })

    it('is safe to call actionsRef.close() when tooltip is already closed', () => {
      let actions: Tooltip.Root.Actions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tooltip.Root
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={onOpenChange}
        >
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(() => {
        actions?.close()
        flush()
      }).not.toThrow()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('does not call onOpenChangeComplete(false) from actionsRef.unmount() while tooltip is open', () => {
      let actions: Tooltip.Root.Actions | undefined
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tooltip.Root
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChangeComplete={onOpenChangeComplete}
        >
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      actions?.unmount()
      flush()
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)
      expect(screen.getByTestId('popup')).not.toBeNull()
    })
  })

  describe('hover & safe polygon interactions', () => {
    it('does not open when a touch pointer hovers the trigger', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.pointerDown(trigger, { pointerType: 'touch' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('allows mouse hover to open again after a touch sequence leaves the trigger', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.pointerDown(trigger, { pointerType: 'touch' })
      fireEvent.mouseEnter(trigger)
      expect(screen.queryByText('Content')).toBeNull()

      fireEvent.mouseLeave(trigger)
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('keeps tooltip open while pointer travels through safe polygon corridor to bottom popup', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner side="bottom">
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      trigger.getBoundingClientRect = () => new DOMRect(100, 100, 80, 30)

      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')
      popup.getBoundingClientRect = () => new DOMRect(80, 150, 120, 40)

      fireEvent.mouseLeave(trigger, { clientX: 140, clientY: 130 })
      fireEvent.mouseMove(document, { clientX: 140, clientY: 140 })
      expect(screen.queryByTestId('popup')).not.toBeNull()

      fireEvent.mouseMove(document, { clientX: 500, clientY: 500 })
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('keeps tooltip open while pointer travels through safe polygon corridor to top popup', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner side="top">
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      trigger.getBoundingClientRect = () => new DOMRect(100, 200, 80, 30)

      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')
      popup.getBoundingClientRect = () => new DOMRect(80, 140, 120, 40)

      fireEvent.mouseLeave(trigger, { clientX: 140, clientY: 200 })
      fireEvent.mouseMove(document, { clientX: 140, clientY: 190 })
      expect(screen.queryByTestId('popup')).not.toBeNull()

      fireEvent.mouseMove(document, { clientX: 600, clientY: 600 })
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('applies closeDelay after leaving safe polygon corridor', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0} closeDelay={200}>
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner side="bottom">
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      trigger.getBoundingClientRect = () => new DOMRect(100, 100, 80, 30)

      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')
      popup.getBoundingClientRect = () => new DOMRect(80, 150, 120, 40)

      fireEvent.mouseLeave(trigger, { clientX: 140, clientY: 130 })
      fireEvent.mouseMove(document, { clientX: 500, clientY: 500 })
      expect(screen.queryByTestId('popup')).not.toBeNull()

      vi.advanceTimersByTime(200)
      flush()
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('stops safe polygon tracking once pointer enters popup', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner side="bottom">
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      trigger.getBoundingClientRect = () => new DOMRect(100, 100, 80, 30)

      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')
      popup.getBoundingClientRect = () => new DOMRect(80, 150, 120, 40)

      fireEvent.mouseLeave(trigger, { clientX: 140, clientY: 130 })
      fireEvent.mouseMove(popup, { clientX: 140, clientY: 160 })
      fireEvent.mouseEnter(popup)
      expect(screen.queryByTestId('popup')).not.toBeNull()
    })

    it('closes on pointerDown with REASONS.triggerPress when closeOnClick is true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Tooltip.Root onOpenChange={onOpenChange}>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal keepMounted>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).not.toBeNull()

      fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
      expect(screen.getByText('Content').getAttribute('data-instant')).toBe('dismiss')
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: REASONS.triggerPress }),
      )
    })

    it('stays open on pointerDown when closeOnClick is false', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0} closeOnClick={false}>
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
      expect(screen.getByText('Content')).not.toBeNull()
    })
  })

  describe('focus & keyboard interactions', () => {
    it('opens on focus with data-instant="focus" and closes on blur', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.focus(trigger)

      const popup = screen.getByTestId('popup')
      expect(popup.hasAttribute('data-open')).toBe(true)
      expect(popup.getAttribute('data-instant')).toBe('focus')

      fireEvent.blur(trigger)
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('calls onOpenChange with REASONS.triggerFocus on focus and blur', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Tooltip.Root onOpenChange={onOpenChange}>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.focus(trigger)
      expect(onOpenChange).toHaveBeenNthCalledWith(
        1,
        true,
        expect.objectContaining({ reason: REASONS.triggerFocus }),
      )

      fireEvent.blur(trigger)
      expect(onOpenChange).toHaveBeenNthCalledWith(
        2,
        false,
        expect.objectContaining({ reason: REASONS.triggerFocus }),
      )
    })

    it('stays open when focus moves from trigger into popup', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">
                <button type="button">Inner</button>
              </Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.focus(trigger)
      const inner = screen.getByRole('button', { name: 'Inner' })

      fireEvent.blur(trigger, { relatedTarget: inner })
      expect(screen.getByTestId('popup')).not.toBeNull()
    })

    it('marks popup data-instant="dismiss" when Escape closes it', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal keepMounted>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.focus(trigger)
      expect(screen.getByTestId('popup').hasAttribute('data-open')).toBe(true)

      fireEvent.keyDown(trigger, { key: 'Escape' })
      expect(screen.getByTestId('popup').hasAttribute('data-closed')).toBe(true)
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('dismiss')
    })

    it('ignores non-Escape keys while open', () => {
      render(() => (
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.keyDown(document, { key: 'Enter' })
      fireEvent.keyDown(document, { key: 'Tab' })
      fireEvent.keyDown(document, { key: 'a' })
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('does not close on Escape when onOpenChange calls details.cancel()', () => {
      render(() => (
        <Tooltip.Root
          defaultOpen
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen && details.reason === REASONS.escapeKey) {
              details.cancel()
            }
          }}
        >
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('stops Escape keydown propagation on document unless allowPropagation() is called', () => {
      const windowKeyDown = vi.fn<(...args: Array<any>) => any>()
      window.addEventListener('keydown', windowKeyDown)

      try {
        render(() => (
          <Tooltip.Root defaultOpen>
            <Tooltip.Trigger>Toggle</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        ))

        fireEvent.keyDown(document, { key: 'Escape' })
        expect(windowKeyDown).not.toHaveBeenCalled()
      } finally {
        window.removeEventListener('keydown', windowKeyDown)
      }
    })

    it('allows Escape keydown propagation when details.allowPropagation() is called', () => {
      const windowKeyDown = vi.fn<(...args: Array<any>) => any>()
      window.addEventListener('keydown', windowKeyDown)

      try {
        render(() => (
          <Tooltip.Root
            defaultOpen
            onOpenChange={(_nextOpen, details) => {
              details.allowPropagation()
            }}
          >
            <Tooltip.Trigger>Toggle</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        ))

        fireEvent.keyDown(document, { key: 'Escape' })
        expect(windowKeyDown).toHaveBeenCalledTimes(1)
      } finally {
        window.removeEventListener('keydown', windowKeyDown)
      }
    })

    it('closes only the top-most open tooltip on Escape when multiple tooltips are open', () => {
      render(() => (
        <>
          <Tooltip.Provider>
            <Tooltip.Root defaultOpen>
              <Tooltip.Trigger>First</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup>First Content</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>
          <Tooltip.Provider>
            <Tooltip.Root defaultOpen>
              <Tooltip.Trigger>Second</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup>Second Content</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>
        </>
      ))

      expect(screen.getByText('First Content')).not.toBeNull()
      expect(screen.getByText('Second Content')).not.toBeNull()

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(screen.queryByText('Second Content')).toBeNull()
      expect(screen.getByText('First Content')).not.toBeNull()

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(screen.queryByText('First Content')).toBeNull()
    })
  })

  describe('onOpenChangeComplete', () => {
    it('calls onOpenChangeComplete(true) when tooltip opens and (false) when it closes', () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Tooltip.Root onOpenChangeComplete={onOpenChangeComplete}>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(16)
      flush()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(true)

      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(16)
      flush()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    })

    it('does not call onOpenChangeComplete on initial mount when closed', () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Tooltip.Root onOpenChangeComplete={onOpenChangeComplete}>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      flush()
      expect(onOpenChangeComplete).not.toHaveBeenCalled()
    })
  })

  describe('provider delay group integration', () => {
    it('opens sibling tooltip immediately after first tooltip in provider opens', () => {
      render(() => (
        <Tooltip.Provider delay={400}>
          <Tooltip.Root>
            <Tooltip.Trigger>One</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Tip One</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root>
            <Tooltip.Trigger>Two</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="tip-two">Tip Two</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      const one = screen.getByRole('button', { name: 'One' })
      const two = screen.getByRole('button', { name: 'Two' })

      fireEvent.mouseEnter(one)
      vi.advanceTimersByTime(400)
      flush()
      expect(screen.getByText('Tip One')).not.toBeNull()

      fireEvent.mouseLeave(one)
      fireEvent.mouseEnter(two)
      flush()
      expect(screen.queryByText('Tip One')).toBeNull()
      expect(screen.getByTestId('tip-two').textContent).toBe('Tip Two')
      expect(screen.getByTestId('tip-two').getAttribute('data-instant')).toBe('delay')
    })

    it('closes previous sibling tooltip when another tooltip in the same provider opens', () => {
      render(() => (
        <Tooltip.Provider delay={0}>
          <Tooltip.Root>
            <Tooltip.Trigger>One</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Tip One</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root>
            <Tooltip.Trigger>Two</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Tip Two</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'One' }))
      flush()
      expect(screen.getByText('Tip One')).not.toBeNull()

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Two' }))
      flush()
      expect(screen.queryByText('Tip One')).toBeNull()
      expect(screen.getByText('Tip Two')).not.toBeNull()
    })

    it('restores normal open delay after provider timeout expires', () => {
      render(() => (
        <Tooltip.Provider delay={400} timeout={200}>
          <Tooltip.Root>
            <Tooltip.Trigger>One</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Tip One</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root>
            <Tooltip.Trigger>Two</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Tip Two</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      const one = screen.getByRole('button', { name: 'One' })
      const two = screen.getByRole('button', { name: 'Two' })

      fireEvent.mouseEnter(one)
      vi.advanceTimersByTime(400)
      flush()
      expect(screen.getByText('Tip One')).not.toBeNull()

      fireEvent.mouseLeave(one)
      vi.advanceTimersByTime(250)
      flush()

      fireEvent.mouseEnter(two)
      expect(screen.queryByText('Tip Two')).toBeNull()

      vi.advanceTimersByTime(400)
      flush()
      expect(screen.getByText('Tip Two')).not.toBeNull()
    })
  })

  describe('multiple inline triggers, payloads, & lifecycle', () => {
    it('does not open if trigger unmounts during open delay', () => {
      const [showTrigger, setShowTrigger] = createSignal(true)

      render(() => (
        <Tooltip.Root>
          <Show when={showTrigger()}>
            <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          </Show>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(100)
      flush()

      setShowTrigger(false)
      flush()

      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('closes if active trigger unmounts while tooltip is open', () => {
      const [showTrigger, setShowTrigger] = createSignal(true)

      render(() => (
        <Tooltip.Root>
          <Show when={showTrigger()}>
            <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          </Show>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.getByText('Content')).not.toBeNull()

      setShowTrigger(false)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('supports multiple inline triggers with render-function children and payload', () => {
      render(() => (
        <Tooltip.Root<string>>
          {(ctx) => (
            <>
              <Tooltip.Trigger id="a" delay={0} payload="Alpha">
                A
              </Tooltip.Trigger>
              <Tooltip.Trigger id="b" delay={0} payload="Beta">
                B
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </>
          )}
        </Tooltip.Root>
      ))

      const btnA = screen.getByRole('button', { name: 'A' })
      const btnB = screen.getByRole('button', { name: 'B' })

      fireEvent.mouseEnter(btnA)
      expect(screen.getByTestId('popup').textContent).toBe('Alpha')
      expect(btnA.hasAttribute('data-popup-open')).toBe(true)
      expect(btnB.hasAttribute('data-popup-open')).toBe(false)

      fireEvent.mouseEnter(btnB)
      expect(screen.getByTestId('popup').textContent).toBe('Beta')
      expect(btnA.hasAttribute('data-popup-open')).toBe(false)
      expect(btnB.hasAttribute('data-popup-open')).toBe(true)
    })

    it('supports defaultOpen with defaultTriggerId for inline triggers', () => {
      render(() => (
        <Tooltip.Root<string> defaultOpen defaultTriggerId="b">
          {(ctx) => (
            <>
              <Tooltip.Trigger id="a" payload="Alpha">
                A
              </Tooltip.Trigger>
              <Tooltip.Trigger id="b" payload="Beta">
                B
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </>
          )}
        </Tooltip.Root>
      ))

      flush()
      expect(screen.getByTestId('popup').textContent).toBe('Beta')
      expect(screen.getByRole('button', { name: 'B' }).hasAttribute('data-popup-open')).toBe(true)
    })

    it('clears payload when triggerId is controlled to null while open', () => {
      const [triggerId, setTriggerId] = createSignal<string | null>('a')

      render(() => (
        <Tooltip.Root<string> open triggerId={triggerId()}>
          {(ctx) => (
            <>
              <Tooltip.Trigger id="a" payload="Alpha">
                A
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup data-testid="popup">{ctx.payload ?? 'None'}</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </>
          )}
        </Tooltip.Root>
      ))

      flush()
      expect(screen.getByTestId('popup').textContent).toBe('Alpha')

      setTriggerId(null)
      flush()
      expect(screen.getByTestId('popup').textContent).toBe('None')
    })

    it('renders Tooltip.Arrow and Tooltip.Viewport together inside Tooltip.Root', () => {
      render(() => (
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner side="bottom">
              <Tooltip.Popup data-testid="popup">
                <Tooltip.Arrow data-testid="arrow" />
                <Tooltip.Viewport data-testid="viewport">Viewport Body</Tooltip.Viewport>
              </Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.getByTestId('popup')).not.toBeNull()
      expect(screen.getByTestId('arrow').getAttribute('data-side')).toBe('bottom')
      expect(screen.getByTestId('viewport').textContent).toBe('Viewport Body')
    })

    it('does not re-trigger onOpenChange when hovering an already-open single trigger', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Tooltip.Root onOpenChange={onOpenChange}>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseEnter(trigger)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
    })

    it('unmounts cleanly while open without leaving dangling listeners', () => {
      const { unmount } = render(() => (
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.getByText('Content')).not.toBeNull()
      unmount()
      expect(screen.queryByText('Content')).toBeNull()
      expect(() => fireEvent.keyDown(document, { key: 'Escape' })).not.toThrow()
    })

    it('unmounts cleanly while open delay timer is pending', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const { unmount } = render(() => (
        <Tooltip.Root onOpenChange={onOpenChange}>
          <Tooltip.Trigger delay={300}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      unmount()
      vi.advanceTimersByTime(500)
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('clears close timer on unmount when closeDelay is pending', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const { unmount } = render(() => (
        <Tooltip.Root onOpenChange={onOpenChange}>
          <Tooltip.Trigger delay={0} closeDelay={300}>
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseLeave(trigger)
      expect(onOpenChange).toHaveBeenCalledTimes(1)

      unmount()
      const callsAfterUnmount = onOpenChange.mock.calls.length
      vi.advanceTimersByTime(500)
      flush()
      expect(onOpenChange).toHaveBeenCalledTimes(callsAfterUnmount)
    })

    it('passes native event in onOpenChange eventDetails for hover and Escape', () => {
      const events: Array<Event | undefined> = []
      render(() => (
        <Tooltip.Root
          onOpenChange={(_open, details) => {
            events.push(details.event)
          }}
        >
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      fireEvent.keyDown(document, { key: 'Escape' })

      expect(events).toHaveLength(2)
      expect(events[0]).toBeInstanceOf(MouseEvent)
      expect(events[1]).toBeInstanceOf(KeyboardEvent)
    })

    it('toggles data-open and data-closed on Positioner and Popup when keepMounted is true', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal keepMounted>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const positioner = screen.getByTestId('positioner')
      const popup = screen.getByTestId('popup')
      expect(positioner.hasAttribute('data-closed')).toBe(true)
      expect(popup.hasAttribute('data-closed')).toBe(true)

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      expect(positioner.hasAttribute('data-open')).toBe(true)
      expect(positioner.hasAttribute('data-closed')).toBe(false)
      expect(popup.hasAttribute('data-open')).toBe(true)
      expect(popup.hasAttribute('data-closed')).toBe(false)

      fireEvent.mouseLeave(trigger)
      expect(positioner.hasAttribute('data-closed')).toBe(true)
      expect(popup.hasAttribute('data-closed')).toBe(true)
    })

    it('sets data-side and data-align on both Positioner and Popup', () => {
      render(() => (
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner data-testid="positioner" side="left" align="end">
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const positioner = screen.getByTestId('positioner')
      const popup = screen.getByTestId('popup')
      expect(positioner.getAttribute('data-side')).toBe('left')
      expect(positioner.getAttribute('data-align')).toBe('end')
      expect(popup.getAttribute('data-side')).toBe('left')
      expect(popup.getAttribute('data-align')).toBe('end')
    })

    it('supports repeated open and close cycles reliably', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      for (let i = 0; i < 3; i += 1) {
        fireEvent.mouseEnter(trigger)
        expect(screen.getByText('Content')).not.toBeNull()
        fireEvent.mouseLeave(trigger)
        expect(screen.queryByText('Content')).toBeNull()
      }
    })

    it('allows switching from hover-opened state to focus without closing on mouseLeave if focused', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).not.toBeNull()
      fireEvent.focus(trigger)
      expect(screen.getByText('Content')).not.toBeNull()
      fireEvent.blur(trigger)
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('handles controlled open={true} with no Tooltip.Trigger mounted', () => {
      render(() => (
        <Tooltip.Root open>
          <Tooltip.Portal>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup data-testid="popup">Triggerless</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.getByTestId('popup').textContent).toBe('Triggerless')
      expect(screen.getByTestId('positioner').hasAttribute('data-open')).toBe(true)
    })

    it('cancels Escape close on controlled tooltip when open stays true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Tooltip.Root open onOpenChange={onOpenChange}>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Stays Open</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: REASONS.escapeKey }),
      )
      expect(screen.getByText('Stays Open')).not.toBeNull()
    })

    it('renders independent Tooltip.Root instances without interfering with each other', () => {
      render(() => (
        <>
          <Tooltip.Provider>
            <Tooltip.Root>
              <Tooltip.Trigger delay={0}>Alpha</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup>Alpha Tip</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>
          <Tooltip.Root>
            <Tooltip.Trigger delay={0}>Beta</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Beta Tip</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Alpha' }))
      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Beta' }))

      expect(screen.getByText('Alpha Tip')).not.toBeNull()
      expect(screen.getByText('Beta Tip')).not.toBeNull()

      fireEvent.mouseLeave(screen.getByRole('button', { name: 'Alpha' }))
      expect(screen.queryByText('Alpha Tip')).toBeNull()
      expect(screen.getByText('Beta Tip')).not.toBeNull()
    })

    it('updates data-popup-open on trigger reactively when open changes', () => {
      const [open, setOpen] = createSignal(false)

      render(() => (
        <Tooltip.Root open={open()}>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      expect(trigger.hasAttribute('data-popup-open')).toBe(false)

      setOpen(true)
      flush()
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)

      setOpen(false)
      flush()
      expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    })

    it('does not open when trigger disabled prop is true even if Root disabled is false', () => {
      render(() => (
        <Tooltip.Root disabled={false}>
          <Tooltip.Trigger disabled delay={0}>
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      fireEvent.focus(trigger)
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('supports closing via click when opened by keyboard focus', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.focus(trigger)
      expect(screen.getByText('Content')).not.toBeNull()

      fireEvent.click(trigger)
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('does not call onOpenChange when clicking trigger while tooltip is closed', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Tooltip.Root onOpenChange={onOpenChange}>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('keeps popup visible while mouse moves inside popup', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.mouseEnter(trigger)
      const popup = screen.getByTestId('popup')
      fireEvent.mouseLeave(trigger, { relatedTarget: popup })
      fireEvent.mouseEnter(popup)
      fireEvent.mouseMove(popup)
      expect(screen.getByTestId('popup')).not.toBeNull()
    })

    it('supports dynamic delay prop changes on Tooltip.Trigger', () => {
      const [delay, setDelay] = createSignal(500)

      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={delay()}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      setDelay(50)
      flush()

      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(50)
      flush()
      expect(screen.getByText('Content')).not.toBeNull()
    })

    it('supports dynamic closeDelay prop changes on Tooltip.Trigger', () => {
      const [closeDelay, setCloseDelay] = createSignal(500)

      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0} closeDelay={closeDelay()}>
            Toggle
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      setCloseDelay(50)
      flush()

      fireEvent.mouseEnter(trigger)
      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(50)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('does not set data-instant="focus" when opened via mouse hover', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBeNull()
    })

    it('resets data-instant from focus to undefined on subsequent hover open', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.focus(trigger)
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('focus')

      fireEvent.blur(trigger)
      fireEvent.mouseEnter(trigger)
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBeNull()
    })

    it('sets pointer-events: none on Positioner when closed and keepMounted is true', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
          <Tooltip.Portal keepMounted>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const positioner = screen.getByTestId('positioner')
      expect(positioner.style.pointerEvents).toBe('none')

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Toggle' }))
      expect(positioner.style.pointerEvents).toBe('')
    })

    it('renders Tooltip.Popup with tabindex="-1" and supports explicit role="tooltip"', () => {
      render(() => (
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup role="tooltip">Accessible tip</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const tip = screen.getByRole('tooltip')
      expect(tip.textContent).toBe('Accessible tip')
      expect(tip.getAttribute('tabindex')).toBe('-1')
    })

    it('re-renders render-function children reactively as payload updates across triggers', () => {
      const renderFn = vi.fn<(ctx: { payload: string | undefined }) => any>()

      render(() => (
        <Tooltip.Root<string>>
          {(ctx) => {
            renderFn(ctx)
            return (
              <>
                <Tooltip.Trigger id="x" delay={0} payload="X-val">
                  X
                </Tooltip.Trigger>
                <Tooltip.Trigger id="y" delay={0} payload="Y-val">
                  Y
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Positioner>
                    <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
                  </Tooltip.Positioner>
                </Tooltip.Portal>
              </>
            )
          }}
        </Tooltip.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'X' }))
      expect(screen.getByTestId('popup').textContent).toBe('X-val')

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Y' }))
      expect(screen.getByTestId('popup').textContent).toBe('Y-val')
    })

    it('notifies Tooltip.Provider on unmount while open so sibling tooltips do not stay stuck in instant mode', () => {
      vi.useFakeTimers()
      try {
        const [showFirst, setShowFirst] = createSignal(true)

        render(() => (
          <Tooltip.Provider delay={600} timeout={500}>
            <Show when={showFirst()} fallback={null}>
              <Tooltip.Root>
                <Tooltip.Trigger>First</Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Positioner>
                    <Tooltip.Popup>First tip</Tooltip.Popup>
                  </Tooltip.Positioner>
                </Tooltip.Portal>
              </Tooltip.Root>
            </Show>
            <Tooltip.Root>
              <Tooltip.Trigger>Second</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup>Second tip</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>
        ))

        fireEvent.mouseEnter(screen.getByRole('button', { name: 'First' }))
        vi.advanceTimersByTime(600)
        flush()
        expect(screen.getByText('First tip')).toBeTruthy()
        setShowFirst(false)
        flush()

        vi.advanceTimersByTime(600)
        flush()
        fireEvent.mouseEnter(screen.getByRole('button', { name: 'Second' }))
        // Should wait for delay (600ms) instead of opening instantaneously
        expect(screen.queryByText('Second tip')).toBeNull()
        vi.advanceTimersByTime(600)
        flush()
        expect(screen.getByText('Second tip')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })
  })
})

describe('overlay review follow-up C8: canceled detached handle.open preserves active trigger and payload', () => {
  it('does not move active trigger or payload when handle.open(b) is canceled', () => {
    const handle = Tooltip.createHandle<string>()
    let cancelB = false
    render(() => (
      <Tooltip.Provider delay={0}>
        <Tooltip.Trigger handle={handle} id="a" payload="Payload A">
          Trigger A
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="b" payload="Payload B">
          Trigger B
        </Tooltip.Trigger>
        <Tooltip.Root
          handle={handle}
          onOpenChange={(nextOpen, details) => {
            if (nextOpen && cancelB) {
              details.cancel()
            }
          }}
        >
          {({ payload }) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="tt-popup">{payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </Tooltip.Provider>
    ))

    handle.open('a')
    flush()
    expect(screen.getByTestId('tt-popup').textContent).toBe('Payload A')

    cancelB = true
    handle.open('b')
    flush()
    expect(screen.getByTestId('tt-popup').textContent).toBe('Payload A')
  })
})
