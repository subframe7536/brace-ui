import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Popover } from '../index'

afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('<Popover.Trigger />', () => {
  it('throws when rendered outside Popover.Root without a handle', () => {
    expect(() => render(() => <Popover.Trigger>Orphan</Popover.Trigger>)).toThrow(
      /Popover\.Trigger/,
    )
  })

  it('renders a native button with default type="button" and ARIA attributes', () => {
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
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
  })

  it('allows overriding native button type attribute', () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger type="submit">Submit Trigger</Popover.Trigger>
      </Popover.Root>
    ))

    expect(screen.getByRole('button', { name: 'Submit Trigger' }).getAttribute('type')).toBe(
      'submit',
    )
  })

  it('toggles popover open and closed on left click and ignores non-primary mouse buttons', () => {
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

    fireEvent.click(trigger, { button: 2 })
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(trigger, { button: 0 })
    const popup = screen.getByRole('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(trigger.hasAttribute('data-pressed')).toBe(true)

    fireEvent.click(trigger, { button: 0 })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(trigger.hasAttribute('data-pressed')).toBe(false)
  })

  describe('prop: disabled', () => {
    it('ignores click interaction when disabled and sets disabled and data-disabled on native button', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger disabled>Disabled Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Should not open</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole<HTMLButtonElement>('button', { name: 'Disabled Trigger' })
      expect(trigger.disabled).toBe(true)
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
      expect(trigger.hasAttribute('aria-disabled')).toBe(false)

      fireEvent.click(trigger)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('sets aria-disabled and removes tabindex on disabled non-native button', () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger render={(p) => <div {...p} />} nativeButton={false} disabled>
            Disabled Div
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Should not open</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Disabled Div' })
      expect(trigger.getAttribute('aria-disabled')).toBe('true')
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
      expect(trigger.hasAttribute('tabindex')).toBe(false)

      fireEvent.click(trigger)
      fireEvent.keyDown(trigger, { key: 'Enter' })
      fireEvent.keyDown(trigger, { key: ' ' })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('does not open on hover when disabled', () => {
      vi.useFakeTimers()

      render(() => (
        <Popover.Root>
          <Popover.Trigger disabled openOnHover delay={0}>
            Disabled Hover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Should not open</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Disabled Hover' }))
      vi.advanceTimersByTime(500)
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('updates disabled state reactively', () => {
      const [disabled, setDisabled] = createSignal(true)

      render(() => (
        <Popover.Root>
          <Popover.Trigger disabled={disabled()}>Reactive Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Reactive Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByRole<HTMLButtonElement>('button', { name: 'Reactive Trigger' })
      expect(trigger.disabled).toBe(true)
      fireEvent.click(trigger)
      expect(screen.queryByRole('dialog')).toBeNull()

      setDisabled(false)
      flush()
      expect(trigger.disabled).toBe(false)
      expect(trigger.hasAttribute('data-disabled')).toBe(false)

      fireEvent.click(trigger)
      expect(screen.getByRole('dialog')).toBeTruthy()
    })
  })

  it('supports non-native button rendering with Enter and Space keyboard activation', () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger render={(p) => <div {...p} />} nativeButton={false}>
          Custom Trigger
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Opened by div</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Custom Trigger' })
    expect(trigger.tagName).toBe('DIV')
    expect(trigger.getAttribute('role')).toBe('button')
    expect(trigger.getAttribute('tabindex')).toBe('0')

    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(screen.getByRole('dialog')).toBeTruthy()

    fireEvent.keyDown(trigger, { key: ' ' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('ignores non-activation keys on non-native button trigger', () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger render={(p) => <span {...p} />} nativeButton={false}>
          Span Trigger
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    fireEvent.keyDown(screen.getByRole('button', { name: 'Span Trigger' }), { key: 'a' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('respects event.preventBaseUIHandler() on onClick', () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger
          onClick={(e) => {
            e.preventBaseUIHandler()
          }}
        >
          Blocked
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Never opens</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Blocked' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('forwards custom id attribute to the rendered trigger', () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger id="my-trigger-id">ID Trigger</Popover.Trigger>
      </Popover.Root>
    ))

    expect(screen.getByRole('button', { name: 'ID Trigger' }).id).toBe('my-trigger-id')
  })

  it('opens and closes on hover with delay, closeDelay, and safe-polygon corridor', () => {
    vi.useFakeTimers()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Popover.Root onOpenChange={onOpenChange}>
        <Popover.Trigger openOnHover delay={100} closeDelay={50}>
          Hover Me
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom">
            <Popover.Popup>Hover Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Hover Me' })
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 100,
      right: 200,
      bottom: 130,
      width: 100,
      height: 30,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    })

    fireEvent.mouseEnter(trigger)
    expect(screen.queryByRole('dialog')).toBeNull()

    vi.advanceTimersByTime(100)
    flush()
    const popup = screen.getByRole('dialog')
    expect(popup).toBeTruthy()
    expect(onOpenChange.mock.calls[0]?.[1].reason).toBe(REASONS.triggerHover)
    expect(trigger.hasAttribute('data-pressed')).toBe(false)

    vi.spyOn(popup, 'getBoundingClientRect').mockReturnValue({
      left: 80,
      top: 150,
      right: 220,
      bottom: 250,
      width: 140,
      height: 100,
      x: 80,
      y: 150,
      toJSON: () => ({}),
    })

    fireEvent.mouseLeave(trigger, { clientX: 150, clientY: 131 })
    fireEvent.mouseMove(document, { clientX: 150, clientY: 140 })
    vi.advanceTimersByTime(100)
    flush()
    expect(screen.getByRole('dialog')).toBeTruthy()

    fireEvent.mouseMove(document, { clientX: 500, clientY: 500 })
    expect(screen.getByRole('dialog')).toBeTruthy()
    vi.advanceTimersByTime(50)
    flush()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('cancels pending hover open if mouse leaves before delay completes', () => {
    vi.useFakeTimers()

    render(() => (
      <Popover.Root>
        <Popover.Trigger openOnHover delay={200}>
          Hover Cancel
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Hover Cancel' })
    fireEvent.mouseEnter(trigger)
    vi.advanceTimersByTime(100)
    fireEvent.mouseLeave(trigger)
    vi.advanceTimersByTime(200)
    flush()

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('uses default OPEN_DELAY (300ms) when openOnHover is true without explicit delay', () => {
    vi.useFakeTimers()

    render(() => (
      <Popover.Root>
        <Popover.Trigger openOnHover>Default Delay</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Delayed Body</Popover.Popup>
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

  it('sticks open when clicked after opening on hover', () => {
    vi.useFakeTimers()

    render(() => (
      <Popover.Root>
        <Popover.Trigger openOnHover delay={0} closeDelay={0}>
          Hover then Click
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Sticky Hover</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Hover then Click' })
    fireEvent.mouseEnter(trigger)
    expect(screen.getByRole('dialog')).toBeTruthy()

    fireEvent.click(trigger)
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(trigger.hasAttribute('data-pressed')).toBe(true)

    fireEvent.mouseLeave(trigger, { clientX: 500, clientY: 500 })
    fireEvent.mouseMove(document, { clientX: 500, clientY: 500 })
    vi.advanceTimersByTime(100)
    flush()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('stays open when moving mouse directly from trigger into popup', () => {
    vi.useFakeTimers()

    render(() => (
      <Popover.Root>
        <Popover.Trigger openOnHover delay={0} closeDelay={0}>
          Trigger
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Hover Popup</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Trigger' })
    fireEvent.mouseEnter(trigger)
    const popup = screen.getByRole('dialog')

    fireEvent.mouseLeave(trigger, { relatedTarget: popup })
    vi.advanceTimersByTime(100)
    flush()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('supports functional class, style, ref, and render prop', () => {
    let capturedRef: HTMLElement | undefined

    render(() => (
      <Popover.Root>
        <Popover.Trigger
          ref={(el) => {
            capturedRef = el
          }}
          class={(state) => (state.open ? 'is-open' : 'is-closed')}
          style={(state) => ({ opacity: state.open ? '1' : '0.5' })}
          render={(props, state) => (
            <button {...props} data-custom-open={String(state.open)}>
              Render Trigger
            </button>
          )}
        />
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Render Trigger' })
    expect(capturedRef).toBe(trigger)
    expect(trigger.classList.contains('is-closed')).toBe(true)
    expect(trigger.style.opacity).toBe('0.5')
    expect(trigger.getAttribute('data-custom-open')).toBe('false')

    fireEvent.click(trigger)
    expect(trigger.classList.contains('is-open')).toBe(true)
    expect(trigger.style.opacity).toBe('1')
  })
})

describe('<Popover.Trigger /> hover handoff after a press', () => {
  function MultiTriggerPopover() {
    return (
      <Popover.Root>
        {(props: { payload: string | undefined }) => (
          <>
            <Popover.Trigger payload="One" openOnHover delay={0} closeDelay={0}>
              One
            </Popover.Trigger>
            <Popover.Trigger payload="Two" openOnHover delay={0} closeDelay={0}>
              Two
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>
                  <span data-testid="content">{props.payload}</span>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </>
        )}
      </Popover.Root>
    )
  }

  function pressTrigger(trigger: HTMLElement, pointerType: 'mouse' | 'touch') {
    fireEvent.pointerDown(trigger, { pointerType })
    fireEvent.mouseDown(trigger)
    fireEvent.pointerUp(trigger, { pointerType })
    fireEvent.mouseUp(trigger)
    fireEvent.click(trigger, { detail: 1 })
    flush()
  }

  function hoverTrigger(trigger: HTMLElement) {
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    fireEvent.mouseEnter(trigger)
    fireEvent.mouseMove(trigger)
    flush()
  }

  // A touch tap leaves the pointer parked wherever the cursor happens to be, so hover must stay
  // disarmed until the popover is reopened by some other means. Otherwise a stray hover over a
  // sibling trigger silently swaps the content the user just tapped for.
  it('keeps ownership on the tapped trigger when a sibling trigger is hovered', () => {
    render(() => <MultiTriggerPopover />)

    const one = screen.getByRole('button', { name: 'One' })
    const two = screen.getByRole('button', { name: 'Two' })

    pressTrigger(one, 'touch')
    expect(screen.getByTestId('content').textContent).toBe('One')

    hoverTrigger(two)

    expect(screen.getByTestId('content').textContent).toBe('One')
    expect(two.getAttribute('aria-expanded')).toBe('false')
  })

  // The same hover must still take over when the popover was opened with a mouse, so the guard
  // above can't be a blanket disable.
  it('hands ownership to a hovered sibling trigger when opened by mouse', () => {
    render(() => <MultiTriggerPopover />)

    const one = screen.getByRole('button', { name: 'One' })
    const two = screen.getByRole('button', { name: 'Two' })

    pressTrigger(one, 'mouse')
    expect(screen.getByTestId('content').textContent).toBe('One')

    hoverTrigger(two)

    expect(screen.getByTestId('content').textContent).toBe('Two')
    expect(two.getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps aria-controls on active trigger while popup remains mounted after close', () => {
    let actions: { close: () => void; unmount: () => void } | undefined
    render(() => (
      <Popover.Root
        actionsRef={(a) => {
          actions = a
        }}
        onOpenChange={(nextOpen, details) => {
          if (!nextOpen) {
            details.preventUnmountOnClose()
          }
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

    const trigger = screen.getByRole('button', { name: 'Open' })
    fireEvent.click(trigger)
    flush()
    const popup = screen.getByRole('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)

    actions?.close()
    flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)

    actions?.unmount()
    flush()
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
  })
})
