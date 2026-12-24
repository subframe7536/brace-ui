import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { PreviewCard } from '../index'
import { CLOSE_DELAY, OPEN_DELAY } from '../utils/constants'

afterEach(() => {
  vi.useRealTimers()
})

describe('<PreviewCard.Root />', () => {
  describe('uncontrolled open', () => {
    it('opens when the trigger is hovered after OPEN_DELAY', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByRole('link', { name: 'Link' })
      expect(screen.queryByText('Content')).toBeNull()
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseMove(trigger)
      expect(screen.queryByText('Content')).toBeNull()

      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    })

    it('closes when the trigger is unhovered after CLOSE_DELAY', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()

      fireEvent.mouseLeave(trigger)
      expect(screen.getByText('Content')).toBeTruthy()
      vi.advanceTimersByTime(CLOSE_DELAY)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
      expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    })

    it('opens when the trigger is focused', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-testid="popup">Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      fireEvent.focus(screen.getByRole('link', { name: 'Link' }))
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('focus')
    })

    it('closes when the trigger is blurred', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.focus(trigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()

      fireEvent.blur(trigger)
      vi.advanceTimersByTime(CLOSE_DELAY)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })
  })

  describe('data-instant', () => {
    it('does not mark an outside press as an Escape dismissal', () => {
      render(() => (
        <PreviewCard.Root defaultOpen>
          <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
          <PreviewCard.Portal keepMounted>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-testid="popup" />
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))
      const popup = screen.getByTestId('popup')
      expect(popup.hasAttribute('data-open')).toBe(true)
      fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' })
      fireEvent.pointerUp(document.body, { button: 0, pointerType: 'mouse' })
      fireEvent.click(document.body, { detail: 1 })
      expect(popup.hasAttribute('data-open')).toBe(false)
      expect(popup.hasAttribute('data-instant')).toBe(false)
    })
    it('is focus when the card opens from trigger focus', () => {
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={0}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal keepMounted>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-testid="popup">Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      fireEvent.focus(screen.getByRole('link', { name: 'Link' }))
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('focus')
    })

    it('is dismiss when Escape closes the card', () => {
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={0}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal keepMounted>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-testid="popup">Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.focus(trigger)
      fireEvent.keyDown(trigger, { key: 'Escape' })
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('dismiss')
    })
  })

  describe('prop: onOpenChange', () => {
    it('calls onOpenChange when the open state changes', () => {
      vi.useFakeTimers()
      const handleChange = vi.fn<(...args: Array<any>) => any>()

      function App() {
        const [open, setOpen] = createSignal(false)
        return (
          <PreviewCard.Root
            open={open()}
            onOpenChange={(nextOpen, details) => {
              handleChange(nextOpen, details.reason)
              setOpen(nextOpen)
            }}
          >
            <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup>Content</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </PreviewCard.Root>
        )
      }

      render(() => <App />)
      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(CLOSE_DELAY)
      flush()

      expect(handleChange).toHaveBeenCalledTimes(2)
      expect(handleChange).toHaveBeenNthCalledWith(1, true, REASONS.triggerHover)
      expect(handleChange).toHaveBeenNthCalledWith(2, false, REASONS.triggerHover)
    })

    it('respects details.cancel() in onOpenChange', () => {
      render(() => (
        <PreviewCard.Root
          onOpenChange={(_next, details) => {
            details.cancel()
          }}
        >
          <PreviewCard.Trigger href="#" delay={0}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('link', { name: 'Link' }))
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('does not commit hover state when controlled open ignores onOpenChange', () => {
      vi.useFakeTimers()
      const [open, setOpen] = createSignal(false)
      const onOpenChange = vi.fn<(open: boolean, details: unknown) => void>()

      render(() => (
        <PreviewCard.Root open={open()} onOpenChange={onOpenChange}>
          <PreviewCard.Trigger href="https://example.com" delay={0} closeDelay={0}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Controlled content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      // Hover trigger while controlled open refuses to open.
      fireEvent.mouseEnter(screen.getByRole('link', { name: 'Link' }))
      vi.advanceTimersByTime(10)
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything())
      expect(screen.queryByText('Controlled content')).toBeNull()

      // Open externally later — hovering out of the popup should NOT close it
      // because the earlier refused hover never committed.
      onOpenChange.mockClear()
      setOpen(true)
      flush()
      const popup = screen.getByText('Controlled content')
      fireEvent.mouseLeave(popup)
      vi.advanceTimersByTime(10)
      flush()

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByText('Controlled content')).toBeTruthy()
    })

    it('does not close after hovering out of a popup opened externally', () => {
      vi.useFakeTimers()

      function App() {
        const [open, setOpen] = createSignal(false)
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              Show
            </button>
            <PreviewCard.Root open={open()} onOpenChange={setOpen}>
              <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
              <PreviewCard.Portal>
                <PreviewCard.Positioner data-testid="positioner">
                  <PreviewCard.Popup>Content</PreviewCard.Popup>
                </PreviewCard.Positioner>
              </PreviewCard.Portal>
            </PreviewCard.Root>
          </>
        )
      }

      render(() => <App />)
      fireEvent.click(screen.getByRole('button', { name: 'Show' }))
      const positioner = screen.getByTestId('positioner')
      fireEvent.mouseEnter(positioner)
      fireEvent.mouseLeave(positioner)
      vi.advanceTimersByTime(CLOSE_DELAY)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()
    })

    it('closes after hovering out of a popup opened by its trigger', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="positioner">
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()

      const positioner = screen.getByTestId('positioner')
      fireEvent.mouseLeave(trigger, { relatedTarget: positioner })
      fireEvent.mouseEnter(positioner)
      fireEvent.mouseLeave(positioner)
      vi.advanceTimersByTime(CLOSE_DELAY)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('does not call onOpenChange again when the trigger is re-hovered while open', () => {
      vi.useFakeTimers()
      const handleChange = vi.fn<(...args: Array<any>) => any>()

      function App() {
        const [open, setOpen] = createSignal(false)
        return (
          <PreviewCard.Root
            open={open()}
            onOpenChange={(nextOpen) => {
              handleChange(nextOpen)
              setOpen(nextOpen)
            }}
          >
            <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup>Content</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </PreviewCard.Root>
        )
      }

      render(() => <App />)
      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      expect(handleChange).toHaveBeenCalledTimes(1)

      fireEvent.mouseLeave(trigger)
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      expect(handleChange).toHaveBeenCalledTimes(1)
    })

    it('calls onOpenChangeComplete when opening and closing', async () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <PreviewCard.Root onOpenChangeComplete={onOpenChangeComplete}>
          <PreviewCard.Trigger href="#" delay={0} closeDelay={0}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.mouseEnter(trigger)
      await vi.waitFor(() => {
        expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
      })
      fireEvent.mouseLeave(trigger)
      await vi.waitFor(() => {
        expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
      })
    })
  })

  describe('prop: defaultOpen', () => {
    it('renders open initially when defaultOpen is true', () => {
      render(() => (
        <PreviewCard.Root defaultOpen>
          <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))
      expect(screen.getByText('Content')).toBeTruthy()
    })

    it('closes when the trigger is unhovered after opening by default', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root defaultOpen>
          <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      fireEvent.mouseLeave(screen.getByRole('link', { name: 'Link' }))
      vi.advanceTimersByTime(CLOSE_DELAY)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('does not close after hovering out of a popup opened without trigger hover', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root defaultOpen>
          <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="positioner">
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const positioner = screen.getByTestId('positioner')
      fireEvent.mouseEnter(positioner)
      fireEvent.mouseLeave(positioner)
      vi.advanceTimersByTime(CLOSE_DELAY)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()
    })
  })

  describe('prop: delay', () => {
    it('opens after the configured delay', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={150}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('link', { name: 'Link' }))
      vi.advanceTimersByTime(149)
      flush()
      expect(screen.queryByText('Content')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()
    })

    it('cancels pending open when unhovered before delay elapses', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={200}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(100)
      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(300)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })
  })

  describe('prop: closeDelay', () => {
    it('closes after the configured closeDelay', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={0} closeDelay={120}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.mouseEnter(trigger)
      expect(screen.getByText('Content')).toBeTruthy()

      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(119)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('cancels pending close when re-entering trigger before closeDelay elapses', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={0} closeDelay={200}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(100)
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(300)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()
    })
  })

  describe('prop: actionsRef', () => {
    it('closes the preview card when actionsRef.close() is called', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      let actions: PreviewCard.Root.Actions | undefined

      render(() => (
        <PreviewCard.Root
          defaultOpen
          onOpenChange={onOpenChange}
          actionsRef={(a) => {
            actions = a
          }}
        >
          <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="positioner">
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      expect(screen.getByTestId('positioner')).toBeTruthy()
      actions?.close()
      flush()
      expect(screen.queryByTestId('positioner')).toBeNull()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: REASONS.imperativeAction }),
      )
    })

    it('unmounts the preview card when actionsRef.unmount() is called after preventUnmountOnClose', () => {
      let actions: PreviewCard.Root.Actions | undefined

      render(() => (
        <PreviewCard.Root
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              details.preventUnmountOnClose()
            }
          }}
        >
          <PreviewCard.Trigger href="#" delay={0} closeDelay={0}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="positioner">
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('link', { name: 'Link' }))
      actions?.close()
      flush()
      expect(screen.queryByTestId('positioner')).not.toBeNull()

      actions?.unmount()
      flush()
      expect(screen.queryByTestId('positioner')).toBeNull()
    })
  })

  describe('dismissal', () => {
    it('reports the active trigger for an Escape close and reopens on hover', () => {
      vi.useFakeTimers()
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <PreviewCard.Root onOpenChange={onOpenChange}>
          <PreviewCard.Trigger href="#" delay={100}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByRole('link', { name: 'Link' })
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()

      fireEvent.keyDown(document.body, { key: 'Escape' })
      expect(screen.queryByText('Content')).toBeNull()
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: REASONS.escapeKey, trigger }),
      )

      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByText('Content')).toBeTruthy()
    })

    it('keeps the payload while a controlled reopen moves to another trigger', () => {
      const handle = PreviewCard.createHandle<string>()
      const payloads: Array<string | undefined> = []
      let setState!: (state: { open: boolean; triggerId: string | null }) => void

      function App() {
        const [state, setStateInternal] = createSignal<{ open: boolean; triggerId: string | null }>(
          {
            open: true,
            triggerId: 'first',
          },
        )
        setState = setStateInternal

        return (
          <>
            <PreviewCard.Trigger handle={handle} id="first" payload="First">
              First
            </PreviewCard.Trigger>
            <PreviewCard.Trigger handle={handle} id="second" payload="Second">
              Second
            </PreviewCard.Trigger>
            <PreviewCard.Root handle={handle} open={state().open} triggerId={state().triggerId}>
              {(props) => (
                <PreviewCard.Portal>
                  <PreviewCard.Positioner>
                    <PreviewCard.Popup>
                      {(() => {
                        const p = props.payload
                        payloads.push(p)
                        return p
                      })()}
                    </PreviewCard.Popup>
                  </PreviewCard.Positioner>
                </PreviewCard.Portal>
              )}
            </PreviewCard.Root>
          </>
        )
      }

      render(() => <App />)
      setState({ open: false, triggerId: null })
      flush()

      payloads.length = 0
      setState({ open: true, triggerId: 'second' })
      flush()

      expect(payloads).not.toContain(undefined)
      expect(payloads.at(-1)).toBe('Second')
    })
  })

  describe('nested preview card interactions', () => {
    it('keeps the parent open when press starts in nested popup and ends outside', () => {
      render(() => (
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <PreviewCard.Root defaultOpen>
            <PreviewCard.Trigger href="#">Parent</PreviewCard.Trigger>
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="parent-popup">
                  <PreviewCard.Root defaultOpen>
                    <PreviewCard.Trigger href="#">Child</PreviewCard.Trigger>
                    <PreviewCard.Portal>
                      <PreviewCard.Positioner>
                        <PreviewCard.Popup data-testid="child-popup">
                          Child content
                        </PreviewCard.Popup>
                      </PreviewCard.Positioner>
                    </PreviewCard.Portal>
                  </PreviewCard.Root>
                </PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </PreviewCard.Root>
        </div>
      ))

      expect(screen.queryByTestId('parent-popup')).not.toBeNull()
      expect(screen.queryByTestId('child-popup')).not.toBeNull()

      fireEvent.pointerDown(screen.getByTestId('child-popup'), { pointerType: 'mouse', button: 0 })
      fireEvent.click(screen.getByTestId('outside'))
      flush()

      expect(screen.queryByTestId('parent-popup')).not.toBeNull()
      expect(screen.queryByTestId('child-popup')).not.toBeNull()
    })

    it('keeps the parent open and re-opens the child when re-entering after partial close', () => {
      vi.useFakeTimers()

      render(() => (
        <PreviewCard.Root defaultOpen>
          <PreviewCard.Trigger href="#" data-testid="parent-trigger">
            Parent
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-testid="parent-popup">
                <div>Parent content</div>
                <PreviewCard.Root>
                  <PreviewCard.Trigger href="#" data-testid="child-trigger">
                    Child
                  </PreviewCard.Trigger>
                  <PreviewCard.Portal>
                    <PreviewCard.Positioner>
                      <PreviewCard.Popup data-testid="child-popup">Child content</PreviewCard.Popup>
                    </PreviewCard.Positioner>
                  </PreviewCard.Portal>
                </PreviewCard.Root>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const parentPositioner = screen.getByTestId('parent-popup').parentElement!
      const childTrigger = screen.getByTestId('child-trigger')

      fireEvent.mouseEnter(childTrigger)
      fireEvent.mouseMove(childTrigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()

      const childPositioner = screen.getByTestId('child-popup').parentElement!
      fireEvent.mouseLeave(childPositioner)
      fireEvent.mouseLeave(parentPositioner)
      fireEvent.mouseMove(document.body)

      vi.advanceTimersByTime(CLOSE_DELAY / 2)
      flush()
      fireEvent.mouseEnter(parentPositioner)

      vi.advanceTimersByTime(CLOSE_DELAY)
      flush()

      expect(screen.queryByTestId('parent-popup')).not.toBeNull()
      expect(screen.queryByTestId('child-popup')).toBeNull()

      fireEvent.mouseEnter(childTrigger)
      fireEvent.mouseMove(childTrigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()

      expect(screen.queryByTestId('parent-popup')).not.toBeNull()
      expect(screen.queryByTestId('child-popup')).not.toBeNull()
    })

    it('keeps parent open when clicking or hovering nested trigger', () => {
      render(() => (
        <PreviewCard.Root defaultOpen>
          <PreviewCard.Trigger href="#">Parent</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="parent-positioner">
              <PreviewCard.Popup data-testid="parent-popup">
                <PreviewCard.Root>
                  <PreviewCard.Trigger href="#" data-testid="child-trigger" delay={0}>
                    Child
                  </PreviewCard.Trigger>
                  <PreviewCard.Portal>
                    <PreviewCard.Positioner data-testid="child-positioner">
                      <PreviewCard.Popup data-testid="child-popup">Child content</PreviewCard.Popup>
                    </PreviewCard.Positioner>
                  </PreviewCard.Portal>
                </PreviewCard.Root>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      expect(screen.queryByTestId('parent-popup')).not.toBeNull()
      const childTrigger = screen.getByTestId('child-trigger')
      fireEvent.click(childTrigger)
      expect(screen.queryByTestId('parent-popup')).not.toBeNull()

      fireEvent.mouseEnter(childTrigger)
      expect(screen.queryByTestId('parent-popup')).not.toBeNull()
      expect(screen.queryByTestId('child-popup')).not.toBeNull()
    })

    it('closes nested preview card and its parent when the pointer leaves both', () => {
      vi.useFakeTimers()

      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" data-testid="parent-trigger">
            Parent
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="parent-positioner">
              <PreviewCard.Popup data-testid="parent-popup">
                <PreviewCard.Root>
                  <PreviewCard.Trigger href="#" data-testid="child-trigger">
                    Child
                  </PreviewCard.Trigger>
                  <PreviewCard.Portal>
                    <PreviewCard.Positioner data-testid="child-positioner">
                      <PreviewCard.Popup data-testid="child-popup">Child content</PreviewCard.Popup>
                    </PreviewCard.Positioner>
                  </PreviewCard.Portal>
                </PreviewCard.Root>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const parentTrigger = screen.getByTestId('parent-trigger')
      fireEvent.mouseEnter(parentTrigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()

      const parentPositioner = screen.getByTestId('parent-positioner')
      const childTrigger = screen.getByTestId('child-trigger')
      fireEvent.mouseLeave(parentTrigger, { relatedTarget: parentPositioner })
      fireEvent.mouseEnter(parentPositioner)
      fireEvent.mouseEnter(childTrigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()

      const childPositioner = screen.getByTestId('child-positioner')
      fireEvent.mouseLeave(childTrigger, { relatedTarget: childPositioner })
      fireEvent.mouseLeave(parentPositioner, { relatedTarget: childPositioner })
      fireEvent.mouseEnter(childPositioner)

      fireEvent.mouseLeave(childPositioner, { relatedTarget: document.body })
      vi.advanceTimersByTime(CLOSE_DELAY + 10)
      flush()

      expect(screen.queryByTestId('child-popup')).toBeNull()
      expect(screen.queryByTestId('parent-popup')).toBeNull()
    })

    it('closes on leave after a nested preview card unmounts while open', () => {
      vi.useFakeTimers()
      const [showChild, setShowChild] = createSignal(true)

      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={0} closeDelay={50} data-testid="parent-trigger">
            Parent
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="parent-positioner">
              <PreviewCard.Popup data-testid="parent-popup">
                <Show when={showChild()}>
                  <PreviewCard.Root defaultOpen>
                    <PreviewCard.Trigger href="#">Child</PreviewCard.Trigger>
                    <PreviewCard.Portal>
                      <PreviewCard.Positioner>
                        <PreviewCard.Popup>Child</PreviewCard.Popup>
                      </PreviewCard.Positioner>
                    </PreviewCard.Portal>
                  </PreviewCard.Root>
                </Show>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const parentTrigger = screen.getByTestId('parent-trigger')
      fireEvent.mouseEnter(parentTrigger)
      expect(screen.getByTestId('parent-popup')).toBeTruthy()

      setShowChild(false)
      flush()

      fireEvent.mouseLeave(parentTrigger)
      vi.advanceTimersByTime(60)
      flush()
      expect(screen.queryByTestId('parent-popup')).toBeNull()
    })

    it('closes on leave while a kept-mounted nested preview card is closed', () => {
      vi.useFakeTimers()
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={0} closeDelay={50} data-testid="parent-trigger">
            Parent
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="parent-positioner">
              <PreviewCard.Popup data-testid="parent-popup">
                <PreviewCard.Root>
                  <PreviewCard.Trigger href="#">Child</PreviewCard.Trigger>
                  <PreviewCard.Portal keepMounted>
                    <PreviewCard.Positioner>
                      <PreviewCard.Popup>Child</PreviewCard.Popup>
                    </PreviewCard.Positioner>
                  </PreviewCard.Portal>
                </PreviewCard.Root>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const parentTrigger = screen.getByTestId('parent-trigger')
      fireEvent.mouseEnter(parentTrigger)
      expect(screen.getByTestId('parent-popup')).toBeTruthy()

      fireEvent.mouseLeave(parentTrigger)
      vi.advanceTimersByTime(60)
      flush()
      expect(screen.queryByTestId('parent-popup')).toBeNull()
    })
  })
})
