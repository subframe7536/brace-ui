import { fireEvent, render, screen } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Tooltip } from '../index'
import type { TooltipHandle } from '../store/TooltipHandle'

describe('<Tooltip.Root /> detached triggers', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('opens and updates payload across multiple detached triggers', () => {
    const handle = Tooltip.createHandle<{ label: string }>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" delay={0} payload={{ label: 'First tooltip' }}>
          One
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="t2" delay={0} payload={{ label: 'Second tooltip' }}>
          Two
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload?.label}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    const t1 = screen.getByRole('button', { name: 'One' })
    const t2 = screen.getByRole('button', { name: 'Two' })

    fireEvent.mouseEnter(t1)
    expect(screen.getByTestId('popup')?.textContent).toBe('First tooltip')
    expect(t1.hasAttribute('data-popup-open')).toBe(true)
    expect(t2.hasAttribute('data-popup-open')).toBe(false)

    fireEvent.mouseEnter(t2)
    expect(screen.getByTestId('popup')?.textContent).toBe('Second tooltip')
    expect(t2.hasAttribute('data-popup-open')).toBe(true)
    expect(t1.hasAttribute('data-popup-open')).toBe(false)

    fireEvent.mouseLeave(t2)
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('supports imperative handle.open(triggerId), handle.close(), and handle.isOpen', () => {
    const handle = Tooltip.createHandle<string>()

    // Calls before mount are safely ignored.
    expect(handle.isOpen).toBe(false)
    expect(() => handle.open('t1')).not.toThrow()
    expect(() => handle.close()).not.toThrow()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" payload="Alpha">
          One
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="t2" payload="Beta">
          Two
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    handle.open('t2')
    flush()
    expect(handle.isOpen).toBe(true)
    expect(screen.getByTestId('popup')?.textContent).toBe('Beta')

    handle.close()
    flush()
    expect(handle.isOpen).toBe(false)
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('supports handle.open(null) without associating a specific trigger', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" payload="Alpha">
          One
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload ?? 'Empty'}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    handle.open(null)
    flush()
    expect(handle.isOpen).toBe(true)
    expect(screen.getByTestId('popup').textContent).toBe('Empty')
    expect(screen.getByRole('button', { name: 'One' }).hasAttribute('data-popup-open')).toBe(false)
  })

  it('supports handle.openWithPayload(payload)', () => {
    const handle = Tooltip.createHandle<{ text: string }>()

    render(() => (
      <Tooltip.Root handle={handle}>
        {(ctx) => (
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">{ctx.payload?.text}</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        )}
      </Tooltip.Root>
    ))

    handle.openWithPayload({ text: 'Dynamic Payload' })
    flush()
    expect(handle.isOpen).toBe(true)
    expect(screen.getByTestId('popup').textContent).toBe('Dynamic Payload')
  })

  it('supports controlled open and triggerId with detached triggers', () => {
    const handle = Tooltip.createHandle<string>()
    const [open, setOpen] = createSignal(false)
    const [triggerId, setTriggerId] = createSignal<string | null>(null)

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="first" delay={0} payload="First">
          First
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="second" delay={0} payload="Second">
          Second
        </Tooltip.Trigger>
        <Tooltip.Root
          handle={handle}
          open={open()}
          triggerId={triggerId()}
          onOpenChange={(nextOpen, details) => {
            setOpen(nextOpen)
            setTriggerId(nextOpen ? (details.trigger?.id ?? null) : null)
          }}
        >
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    const first = screen.getByRole('button', { name: 'First' })
    const second = screen.getByRole('button', { name: 'Second' })

    fireEvent.mouseEnter(first)
    expect(screen.getByTestId('popup')?.textContent).toBe('First')

    fireEvent.mouseEnter(second)
    expect(screen.getByTestId('popup')?.textContent).toBe('Second')

    fireEvent.mouseLeave(second)
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('supports defaultOpen with defaultTriggerId on detached triggers', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" payload="Alpha">
          One
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="t2" payload="Beta">
          Two
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle} defaultOpen defaultTriggerId="t2">
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    flush()
    expect(screen.getByTestId('popup').textContent).toBe('Beta')
    expect(screen.getByRole('button', { name: 'Two' }).hasAttribute('data-popup-open')).toBe(true)
    expect(screen.getByRole('button', { name: 'One' }).hasAttribute('data-popup-open')).toBe(false)
  })

  it('switches immediately between detached triggers even when triggers have open delay', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" delay={300} payload="One">
          One
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="t2" delay={300} payload="Two">
          Two
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    const t1 = screen.getByRole('button', { name: 'One' })
    const t2 = screen.getByRole('button', { name: 'Two' })

    fireEvent.mouseEnter(t1)
    expect(screen.queryByTestId('popup')).toBeNull()
    vi.advanceTimersByTime(300)
    flush()
    expect(screen.getByTestId('popup').textContent).toBe('One')

    // Moving directly to second trigger while open switches immediately without 300ms delay.
    fireEvent.mouseEnter(t2)
    expect(screen.getByTestId('popup').textContent).toBe('Two')
  })

  it('opens detached trigger on focus and closes on blur', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" payload="Focus One">
          One
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="t2" payload="Focus Two">
          Two
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    const t1 = screen.getByRole('button', { name: 'One' })
    fireEvent.focus(t1)
    expect(screen.getByTestId('popup').textContent).toBe('Focus One')
    expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('focus')

    fireEvent.blur(t1)
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('closes when the active detached trigger unmounts', () => {
    const handle = Tooltip.createHandle<string>()
    const [showT1, setShowT1] = createSignal(true)

    render(() => (
      <>
        <Show when={showT1()}>
          <Tooltip.Trigger handle={handle} id="t1" delay={0} payload="One">
            One
          </Tooltip.Trigger>
        </Show>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'One' }))
    expect(screen.getByTestId('popup').textContent).toBe('One')

    setShowT1(false)
    flush()
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('ignores mouseLeave from an inactive detached trigger', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" delay={0} payload="One">
          One
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="t2" delay={0} payload="Two">
          Two
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    const t1 = screen.getByRole('button', { name: 'One' })
    const t2 = screen.getByRole('button', { name: 'Two' })

    fireEvent.mouseEnter(t1)
    expect(screen.getByTestId('popup').textContent).toBe('One')

    fireEvent.mouseLeave(t2)
    expect(screen.getByTestId('popup').textContent).toBe('One')
  })

  it('passes active trigger element in onOpenChange eventDetails', () => {
    const handle = Tooltip.createHandle<string>()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" delay={0} payload="One">
          One
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle} onOpenChange={onOpenChange}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    const t1 = screen.getByRole('button', { name: 'One' })
    fireEvent.mouseEnter(t1)
    expect(onOpenChange).toHaveBeenCalledWith(
      true,
      expect.objectContaining({
        reason: REASONS.triggerHover,
        trigger: t1,
      }),
    )
  })

  it('allows canceling trigger switch via eventDetails.cancel() in onOpenChange', () => {
    const handle = Tooltip.createHandle<string>()
    const [open, setOpen] = createSignal(false)
    const [triggerId, setTriggerId] = createSignal<string | null>(null)

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" delay={0} payload="One">
          One
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="t2" delay={0} payload="Two">
          Two
        </Tooltip.Trigger>
        <Tooltip.Root
          handle={handle}
          open={open()}
          triggerId={triggerId()}
          onOpenChange={(nextOpen, details) => {
            if (details.trigger?.id === 't2') {
              details.cancel()
              return
            }
            setOpen(nextOpen)
            setTriggerId(nextOpen ? (details.trigger?.id ?? null) : null)
          }}
        >
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    const t1 = screen.getByRole('button', { name: 'One' })
    const t2 = screen.getByRole('button', { name: 'Two' })

    fireEvent.mouseEnter(t1)
    expect(screen.getByTestId('popup').textContent).toBe('One')

    fireEvent.mouseEnter(t2)
    expect(t1.hasAttribute('data-popup-open')).toBe(true)
    expect(t2.hasAttribute('data-popup-open')).toBe(false)
  })

  it('prevents detached trigger from opening when that trigger is disabled', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" delay={0} disabled payload="Disabled">
          One
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="t2" delay={0} payload="Enabled">
          Two
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'One' }))
    expect(screen.queryByTestId('popup')).toBeNull()

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Two' }))
    expect(screen.getByTestId('popup').textContent).toBe('Enabled')
  })

  it('closes detached tooltip on Escape key press', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" delay={0} payload="Escapable">
          One
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'One' }))
    expect(screen.getByTestId('popup').textContent).toBe('Escapable')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('respects closeDelay on detached trigger when leaving', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" delay={0} closeDelay={200} payload="Delayed Close">
          One
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    const t1 = screen.getByRole('button', { name: 'One' })
    fireEvent.mouseEnter(t1)
    expect(screen.getByTestId('popup').textContent).toBe('Delayed Close')

    fireEvent.mouseLeave(t1)
    vi.advanceTimersByTime(199)
    flush()
    expect(screen.getByTestId('popup').textContent).toBe('Delayed Close')

    vi.advanceTimersByTime(1)
    flush()
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('closes detached trigger on click by default and stays open when closeOnClick={false}', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="t1" delay={0} payload="Close on click">
          One
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="t2" delay={0} closeOnClick={false} payload="Stay open">
          Two
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">{ctx.payload}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    const t1 = screen.getByRole('button', { name: 'One' })
    fireEvent.mouseEnter(t1)
    expect(screen.getByTestId('popup').textContent).toBe('Close on click')
    fireEvent.click(t1)
    expect(screen.queryByTestId('popup')).toBeNull()

    const t2 = screen.getByRole('button', { name: 'Two' })
    fireEvent.mouseEnter(t2)
    expect(screen.getByTestId('popup').textContent).toBe('Stay open')
    fireEvent.click(t2)
    expect(screen.getByTestId('popup').textContent).toBe('Stay open')
  })
})

describe('audit regressions C7 & C8: Tooltip hover cancel, canceled switch, and openWithPayload', () => {
  it('C7: actionsRef.close() and handle.close() cancel pending delayed hover open', () => {
    vi.useFakeTimers()
    try {
      const handle = Tooltip.createHandle()
      let actions: Tooltip.Root.Actions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Tooltip.Root
          handle={handle}
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={onOpenChange}
        >
          <Tooltip.Trigger delay={100}>Hover Tooltip</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="c7-tooltip-popup">Tip</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))
      flush()

      const trigger = screen.getByRole('button', { name: 'Hover Tooltip' })
      fireEvent.mouseEnter(trigger)
      actions?.close()
      vi.advanceTimersByTime(200)
      flush()
      expect(screen.queryByTestId('c7-tooltip-popup')).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()

      fireEvent.mouseEnter(trigger)
      handle.close()
      vi.advanceTimersByTime(200)
      flush()
      expect(screen.queryByTestId('c7-tooltip-popup')).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('C8: canceling trigger B switch preserves trigger A payload, and openWithPayload clears previous trigger association', () => {
    const handle = Tooltip.createHandle<string>()
    render(() => (
      <div>
        <Tooltip.Trigger id="A" handle={handle} payload="payload-A" delay={0}>
          Trigger A
        </Tooltip.Trigger>
        <Tooltip.Trigger id="B" handle={handle} payload="payload-B" delay={0}>
          Trigger B
        </Tooltip.Trigger>
        <Tooltip.Root
          handle={handle}
          onOpenChange={(nextOpen, details) => {
            if (nextOpen && details.trigger?.id === 'B') {
              details.cancel()
            }
          }}
        >
          {({ payload }) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="c8-tooltip-popup">{payload ?? 'NONE'}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </div>
    ))
    flush()

    handle.open('A')
    flush()
    expect(screen.getByTestId('c8-tooltip-popup').textContent).toBe('payload-A')

    // Hover B and cancel -> payload stays on A
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Trigger B' }))
    flush()
    expect(screen.getByTestId('c8-tooltip-popup').textContent).toBe('payload-A')

    // Close then openWithPayload('direct') -> renders 'direct', not 'payload-A'
    handle.close()
    flush()
    handle.openWithPayload('direct')
    flush()
    expect(screen.getByTestId('c8-tooltip-popup').textContent).toBe('direct')
  })
})

describe('<Tooltip.Root /> detached trigger press and disabled handoff', () => {
  function renderDisabledHandoff(trigger2: (handle: TooltipHandle<number>) => JSX.Element) {
    const handle = Tooltip.createHandle<number>()
    render(() => (
      <div>
        <Tooltip.Trigger handle={handle} payload={1} delay={0}>
          Trigger 1
        </Tooltip.Trigger>
        {trigger2(handle)}
        <Tooltip.Root handle={handle}>
          {({ payload }) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>
                  <span data-testid="content">{payload}</span>
                </Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </div>
    ))
    return {
      trigger1: screen.getByRole('button', { name: 'Trigger 1' }),
      trigger2: screen.getByRole('button', { name: 'Trigger 2' }),
    }
  }

  it('closes a cursor-tracking tooltip when an inactive trigger is pressed', () => {
    const handle = Tooltip.createHandle()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <div>
        <Tooltip.Trigger handle={handle} id="trigger-1">
          Trigger 1
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="trigger-2">
          Trigger 2
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle} trackCursorAxis="both" onOpenChange={onOpenChange}>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      </div>
    ))

    handle.open('trigger-1')
    flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()

    const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })
    fireEvent.pointerDown(trigger2, { pointerType: 'touch' })
    fireEvent.click(trigger2)
    flush()

    expect(screen.queryByTestId('popup')).toBeNull()
    expect(onOpenChange.mock.lastCall?.[1]?.reason).toBe(REASONS.triggerPress)
  })

  it('should close when hovering a disabled trigger while another trigger is open', () => {
    const { trigger1, trigger2 } = renderDisabledHandoff((handle) => (
      <Tooltip.Trigger handle={handle} payload={2} disabled>
        Trigger 2
      </Tooltip.Trigger>
    ))

    fireEvent.mouseEnter(trigger1)
    fireEvent.mouseMove(trigger1)
    flush()
    expect(screen.getByTestId('content').textContent).toBe('1')

    fireEvent.mouseLeave(trigger1)
    fireEvent.mouseEnter(trigger2)
    fireEvent.mouseMove(trigger2)
    flush()

    expect(screen.queryByTestId('content')).toBeNull()
    expect(trigger2.hasAttribute('data-popup-open')).toBe(false)
  })

  it('should close when focusing a disabled trigger while another trigger is open', () => {
    const { trigger1, trigger2 } = renderDisabledHandoff((handle) => (
      <Tooltip.Trigger handle={handle} payload={2} disabled>
        Trigger 2
      </Tooltip.Trigger>
    ))

    trigger1.focus()
    flush()
    expect(screen.getByTestId('content').textContent).toBe('1')

    trigger2.focus()
    flush()

    expect(screen.queryByTestId('content')).toBeNull()
    expect(trigger2.hasAttribute('data-popup-open')).toBe(false)
  })

  it('should switch to a rendered disabled button trigger when trigger hover is enabled', () => {
    const { trigger1, trigger2 } = renderDisabledHandoff((handle) => (
      <Tooltip.Trigger
        handle={handle}
        payload={2}
        delay={0}
        render={(props) => (
          <button {...props} type="button" disabled>
            Trigger 2
          </button>
        )}
      />
    ))

    fireEvent.mouseEnter(trigger1)
    fireEvent.mouseMove(trigger1)
    flush()
    expect(screen.getByTestId('content').textContent).toBe('1')

    fireEvent.mouseLeave(trigger1)
    fireEvent.mouseEnter(trigger2)
    fireEvent.mouseMove(trigger2)
    flush()

    expect(screen.getByTestId('content').textContent).toBe('2')
    expect(trigger2.hasAttribute('data-popup-open')).toBe(true)
  })
})
