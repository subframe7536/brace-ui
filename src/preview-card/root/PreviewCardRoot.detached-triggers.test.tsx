import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { PreviewCard } from '../index'

afterEach(() => {
  vi.useRealTimers()
})

describe('<PreviewCard.Root /> detached triggers', () => {
  it('opens and closes imperatively via PreviewCard.createHandle()', () => {
    const handle = PreviewCard.createHandle<string>()
    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="trigger-1" href="#" payload="Alpha">
          Trigger 1
        </PreviewCard.Trigger>
        <PreviewCard.Trigger handle={handle} id="trigger-2" href="#" payload="Beta">
          Trigger 2
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    const trigger1 = screen.getByRole('link', { name: 'Trigger 1' })
    const trigger2 = screen.getByRole('link', { name: 'Trigger 2' })
    expect(handle.isOpen).toBe(false)

    handle.open('trigger-1')
    flush()
    expect(handle.isOpen).toBe(true)
    expect(screen.getByTestId('popup').textContent).toBe('Alpha')
    expect(trigger1.hasAttribute('data-popup-open')).toBe(true)
    expect(trigger2.hasAttribute('data-popup-open')).toBe(false)

    handle.close()
    flush()
    expect(handle.isOpen).toBe(false)
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('moves popup to another trigger imperatively and updates data-popup-open', () => {
    const handle = PreviewCard.createHandle<string>()
    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="t1" href="#" payload="One">
          T1
        </PreviewCard.Trigger>
        <PreviewCard.Trigger handle={handle} id="t2" href="#" payload="Two">
          T2
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    handle.open('t1')
    flush()
    expect(screen.getByTestId('popup').textContent).toBe('One')
    handle.open('t2')
    flush()
    expect(screen.getByTestId('popup').textContent).toBe('Two')
    expect(screen.getByRole('link', { name: 'T1' }).hasAttribute('data-popup-open')).toBe(false)
    expect(screen.getByRole('link', { name: 'T2' }).hasAttribute('data-popup-open')).toBe(true)
  })

  it('opens immediately when hovering another trigger while open', () => {
    const handle = PreviewCard.createHandle<number>()
    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="t1" href="#" payload={1} delay={0}>
          Trigger 1
        </PreviewCard.Trigger>
        <PreviewCard.Trigger handle={handle} id="t2" href="#" payload={2} delay={2000}>
          Trigger 2
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">Content: {ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    const trigger1 = screen.getByRole('link', { name: 'Trigger 1' })
    const trigger2 = screen.getByRole('link', { name: 'Trigger 2' })
    fireEvent.mouseEnter(trigger1)
    expect(screen.getByTestId('popup').textContent).toBe('Content: 1')

    fireEvent.mouseLeave(trigger1, { relatedTarget: trigger2 })
    fireEvent.mouseEnter(trigger2)
    expect(screen.getByTestId('popup').textContent).toBe('Content: 2')
  })

  it('switches immediately when focusing another trigger while open', () => {
    const handle = PreviewCard.createHandle<number>()
    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="t1" href="#" payload={1} delay={0}>
          Trigger 1
        </PreviewCard.Trigger>
        <PreviewCard.Trigger handle={handle} id="t2" href="#" payload={2} delay={2000}>
          Trigger 2
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    fireEvent.focus(screen.getByRole('link', { name: 'Trigger 1' }))
    expect(screen.getByTestId('popup').textContent).toBe('1')

    fireEvent.focus(screen.getByRole('link', { name: 'Trigger 2' }))
    expect(screen.getByTestId('popup').textContent).toBe('2')
  })

  it('opens again after Escape when focusing another trigger', () => {
    const handle = PreviewCard.createHandle<string>()
    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="t1" href="#" payload="A" delay={0}>
          Trigger 1
        </PreviewCard.Trigger>
        <PreviewCard.Trigger handle={handle} id="t2" href="#" payload="B" delay={0}>
          Trigger 2
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    fireEvent.focus(screen.getByRole('link', { name: 'Trigger 1' }))
    expect(screen.getByTestId('popup').textContent).toBe('A')

    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByTestId('popup')).toBeNull()

    fireEvent.focus(screen.getByRole('link', { name: 'Trigger 2' }))
    expect(screen.getByTestId('popup').textContent).toBe('B')
  })

  it('closes when the active detached trigger unmounts', () => {
    const handle = PreviewCard.createHandle<number>()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    const [showFirst, setShowFirst] = createSignal(true)

    render(() => (
      <div>
        <Show when={showFirst()}>
          <PreviewCard.Trigger handle={handle} id="trigger-1" href="#" payload={1} delay={0}>
            Trigger 1
          </PreviewCard.Trigger>
        </Show>
        <PreviewCard.Trigger handle={handle} id="trigger-2" href="#" payload={2} delay={0}>
          Trigger 2
        </PreviewCard.Trigger>
        <PreviewCard.Root
          handle={handle}
          defaultOpen
          defaultTriggerId="trigger-1"
          onOpenChange={onOpenChange}
        >
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    expect(screen.getByTestId('popup').textContent).toBe('1')
    setShowFirst(false)
    flush()
    expect(screen.queryByTestId('popup')).toBeNull()
    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: REASONS.none }),
    )
  })

  it('remains open when the active trigger unmount close is canceled', () => {
    const handle = PreviewCard.createHandle<number>()
    const [showFirst, setShowFirst] = createSignal(true)

    render(() => (
      <div>
        <Show when={showFirst()}>
          <PreviewCard.Trigger handle={handle} id="trigger-1" href="#" payload={1} delay={0}>
            Trigger 1
          </PreviewCard.Trigger>
        </Show>
        <PreviewCard.Root
          handle={handle}
          defaultOpen
          defaultTriggerId="trigger-1"
          onOpenChange={(next, details) => {
            if (!next) {
              details.cancel()
            }
          }}
        >
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    setShowFirst(false)
    flush()
    expect(screen.getByTestId('popup')).toBeTruthy()
  })

  it('does not close when an inactive detached trigger unmounts', () => {
    const handle = PreviewCard.createHandle<number>()
    const [showSecond, setShowSecond] = createSignal(true)

    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="t1" href="#" payload={1} delay={0}>
          Trigger 1
        </PreviewCard.Trigger>
        <Show when={showSecond()}>
          <PreviewCard.Trigger handle={handle} id="t2" href="#" payload={2} delay={0}>
            Trigger 2
          </PreviewCard.Trigger>
        </Show>
        <PreviewCard.Root handle={handle} defaultOpen defaultTriggerId="t1">
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    setShowSecond(false)
    flush()
    expect(screen.getByTestId('popup').textContent).toBe('1')
  })

  it('repositions to a different trigger when reopened with keepMounted=true', () => {
    const handle = PreviewCard.createHandle<string>()
    render(() => (
      <div>
        <PreviewCard.Trigger
          handle={handle}
          id="t1"
          href="#"
          payload="First"
          delay={0}
          closeDelay={0}
        >
          T1
        </PreviewCard.Trigger>
        <PreviewCard.Trigger
          handle={handle}
          id="t2"
          href="#"
          payload="Second"
          delay={0}
          closeDelay={0}
        >
          T2
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(ctx) => (
            <PreviewCard.Portal keepMounted>
              <PreviewCard.Positioner data-testid="pos">
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    const t1 = screen.getByRole('link', { name: 'T1' })
    const t2 = screen.getByRole('link', { name: 'T2' })
    fireEvent.mouseEnter(t1)
    expect(screen.getByTestId('popup').textContent).toBe('First')
    fireEvent.mouseLeave(t1)
    expect(screen.getByTestId('pos').hasAttribute('data-closed')).toBe(true)

    fireEvent.mouseEnter(t2)
    expect(screen.getByTestId('pos').hasAttribute('data-open')).toBe(true)
    expect(screen.getByTestId('popup').textContent).toBe('Second')
  })

  it('supports controlled triggerId switching', () => {
    const handle = PreviewCard.createHandle<string>()
    const [triggerId, setTriggerId] = createSignal<string | null>('t1')
    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="t1" href="#" payload="Alpha">
          T1
        </PreviewCard.Trigger>
        <PreviewCard.Trigger handle={handle} id="t2" href="#" payload="Beta">
          T2
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle} open triggerId={triggerId()}>
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    expect(screen.getByTestId('popup').textContent).toBe('Alpha')
    setTriggerId('t2')
    flush()
    expect(screen.getByTestId('popup').textContent).toBe('Beta')
  })

  it('updates reactive payload on the active detached trigger', () => {
    const handle = PreviewCard.createHandle<string>()
    const [label, setLabel] = createSignal('Initial')
    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="t1" href="#" payload={label()}>
          T1
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle} defaultOpen defaultTriggerId="t1">
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    expect(screen.getByTestId('popup').textContent).toBe('Initial')
    setLabel('Updated')
    flush()
    expect(screen.getByTestId('popup').textContent).toBe('Updated')
  })

  it('respects trigger B open delay after trigger A closes completely', () => {
    vi.useFakeTimers()
    const handle = PreviewCard.createHandle<string>()
    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="t1" href="#" payload="A" delay={0} closeDelay={0}>
          T1
        </PreviewCard.Trigger>
        <PreviewCard.Trigger
          handle={handle}
          id="t2"
          href="#"
          payload="B"
          delay={200}
          closeDelay={0}
        >
          T2
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    const t1 = screen.getByRole('link', { name: 'T1' })
    const t2 = screen.getByRole('link', { name: 'T2' })
    fireEvent.mouseEnter(t1)
    fireEvent.mouseLeave(t1)
    expect(screen.queryByTestId('popup')).toBeNull()

    fireEvent.mouseEnter(t2)
    vi.advanceTimersByTime(150)
    flush()
    expect(screen.queryByTestId('popup')).toBeNull()

    vi.advanceTimersByTime(50)
    flush()
    expect(screen.getByTestId('popup').textContent).toBe('B')
  })

  it('reopens immediately when re-hovering trigger A during closeDelay', () => {
    vi.useFakeTimers()
    const handle = PreviewCard.createHandle<string>()
    render(() => (
      <div>
        <PreviewCard.Trigger
          handle={handle}
          id="t1"
          href="#"
          payload="A"
          delay={100}
          closeDelay={200}
        >
          T1
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    const t1 = screen.getByRole('link', { name: 'T1' })
    fireEvent.mouseEnter(t1)
    vi.advanceTimersByTime(100)
    flush()
    expect(screen.getByTestId('popup')).toBeTruthy()

    fireEvent.mouseLeave(t1)
    vi.advanceTimersByTime(100)
    fireEvent.mouseEnter(t1)
    vi.advanceTimersByTime(200)
    flush()
    expect(screen.getByTestId('popup')).toBeTruthy()
  })

  it('respects open delay on later same-trigger hovers after close finishes', () => {
    vi.useFakeTimers()
    const handle = PreviewCard.createHandle<string>()
    render(() => (
      <div>
        <PreviewCard.Trigger
          handle={handle}
          id="t1"
          href="#"
          payload="A"
          delay={100}
          closeDelay={50}
        >
          T1
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    const t1 = screen.getByRole('link', { name: 'T1' })
    fireEvent.mouseEnter(t1)
    vi.advanceTimersByTime(100)
    flush()
    fireEvent.mouseLeave(t1)
    vi.advanceTimersByTime(50)
    flush()
    expect(screen.queryByTestId('popup')).toBeNull()

    fireEvent.mouseEnter(t1)
    vi.advanceTimersByTime(50)
    flush()
    expect(screen.queryByTestId('popup')).toBeNull()

    vi.advanceTimersByTime(50)
    flush()
    expect(screen.getByTestId('popup')).toBeTruthy()
  })

  it('supports handle.openWithPayload() without a paired trigger', () => {
    const handle = PreviewCard.createHandle<string>()
    render(() => (
      <PreviewCard.Root handle={handle}>
        {(ctx) => (
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        )}
      </PreviewCard.Root>
    ))

    handle.openWithPayload('Direct')
    flush()
    expect(handle.isOpen).toBe(true)
    expect(screen.getByTestId('popup').textContent).toBe('Direct')
  })

  it('closes on blur when opened via focus on a detached trigger', () => {
    const handle = PreviewCard.createHandle<string>()
    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="t1" href="#" payload="A" delay={0} closeDelay={0}>
          T1
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {(ctx) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="popup">{ctx.payload}</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))

    const t1 = screen.getByRole('link', { name: 'T1' })
    fireEvent.focus(t1)
    expect(screen.getByTestId('popup').textContent).toBe('A')
    fireEvent.blur(t1)
    expect(screen.queryByTestId('popup')).toBeNull()
  })
})

describe('audit regressions C7 & C8: PreviewCard hover cancel, canceled switch, and openWithPayload', () => {
  it('c7: actionsRef.close() and handle.close() cancel pending delayed hover open', () => {
    vi.useFakeTimers()
    try {
      const handle = PreviewCard.createHandle()
      let actions: PreviewCard.Root.Actions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <PreviewCard.Root
          handle={handle}
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={onOpenChange}
        >
          <PreviewCard.Trigger href="#a" delay={100}>
            Hover Card
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-testid="c7-preview-popup">Card</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))
      flush()

      const trigger = screen.getByRole('link', { name: 'Hover Card' })
      fireEvent.mouseEnter(trigger)
      actions?.close()
      vi.advanceTimersByTime(200)
      flush()
      expect(screen.queryByTestId('c7-preview-popup')).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()

      fireEvent.mouseEnter(trigger)
      handle.close()
      vi.advanceTimersByTime(200)
      flush()
      expect(screen.queryByTestId('c7-preview-popup')).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('c8: canceling trigger B switch preserves trigger A payload, and openWithPayload clears previous trigger association', () => {
    const handle = PreviewCard.createHandle<string>()
    render(() => (
      <div>
        <PreviewCard.Trigger id="A" href="#a" handle={handle} payload="payload-A" delay={0}>
          Trigger A
        </PreviewCard.Trigger>
        <PreviewCard.Trigger id="B" href="#b" handle={handle} payload="payload-B" delay={0}>
          Trigger B
        </PreviewCard.Trigger>
        <PreviewCard.Root
          handle={handle}
          onOpenChange={(nextOpen, details) => {
            if (nextOpen && details.trigger?.id === 'B') {
              details.cancel()
            }
          }}
        >
          {({ payload }) => (
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="c8-preview-popup">
                  {payload ?? 'NONE'}
                </PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          )}
        </PreviewCard.Root>
      </div>
    ))
    flush()

    handle.open('A')
    flush()
    expect(screen.getByTestId('c8-preview-popup').textContent).toBe('payload-A')

    fireEvent.mouseEnter(screen.getByRole('link', { name: 'Trigger B' }))
    flush()
    expect(screen.getByTestId('c8-preview-popup').textContent).toBe('payload-A')

    handle.close()
    flush()
    handle.openWithPayload('direct')
    flush()
    expect(screen.getByTestId('c8-preview-popup').textContent).toBe('direct')
  })
})
