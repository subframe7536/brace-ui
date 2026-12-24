import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Popover } from '../index'

afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('popover.Root detached triggers', () => {
  it('opens from detached triggers with distinct payloads', () => {
    const handle = Popover.createHandle<{ label: string }>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="trig-a" payload={{ label: 'Alpha' }}>
          Trigger A
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="trig-b" payload={{ label: 'Beta' }}>
          Trigger B
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Payload: {payload?.label ?? 'none'}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    const trigA = screen.getByRole('button', { name: 'Trigger A' })
    const trigB = screen.getByRole('button', { name: 'Trigger B' })

    expect(handle.isOpen).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(trigA)
    expect(handle.isOpen).toBe(true)
    expect(screen.getByRole('dialog').textContent).toBe('Payload: Alpha')
    expect(trigA.getAttribute('aria-expanded')).toBe('true')
    expect(trigB.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(trigB)
    expect(handle.isOpen).toBe(true)
    expect(screen.getByRole('dialog').textContent).toBe('Payload: Beta')
    expect(trigA.getAttribute('aria-expanded')).toBe('false')
    expect(trigB.getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(trigB)
    expect(handle.isOpen).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sets data-popup-open and aria-controls only on the active detached trigger', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="a" payload="A">
          A
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="b" payload="B">
          B
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    const a = screen.getByRole('button', { name: 'A' })
    const b = screen.getByRole('button', { name: 'B' })

    fireEvent.click(a)
    const popup = screen.getByRole('dialog')
    expect(a.hasAttribute('data-popup-open')).toBe(true)
    expect(a.getAttribute('aria-controls')).toBe(popup.id)
    expect(b.hasAttribute('data-popup-open')).toBe(false)
    expect(b.hasAttribute('aria-controls')).toBe(false)

    fireEvent.click(b)
    expect(a.hasAttribute('data-popup-open')).toBe(false)
    expect(a.hasAttribute('aria-controls')).toBe(false)
    expect(b.hasAttribute('data-popup-open')).toBe(true)
    expect(b.getAttribute('aria-controls')).toBe(popup.id)
  })

  it('supports imperative handle.open(), handle.openWithPayload(), and handle.close()', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="from-t1">
          T1
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Value: {payload ?? 'empty'}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    handle.open('t1')
    flush()
    expect(handle.isOpen).toBe(true)
    expect(screen.getByRole('dialog').textContent).toBe('Value: from-t1')

    handle.openWithPayload('imperative-value')
    flush()
    expect(screen.getByRole('dialog').textContent).toBe('Value: imperative-value')

    handle.close()
    flush()
    expect(handle.isOpen).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('supports handle.open(null) to open without associating any trigger', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="T1">
          T1
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Triggerless Open</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    handle.open(null)
    flush()
    expect(handle.isOpen).toBe(true)
    expect(screen.getByRole('dialog').textContent).toBe('Triggerless Open')
    expect(screen.getByRole('button', { name: 'T1' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('handles handle.open() with an unknown trigger id gracefully', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <Popover.Root handle={handle}>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Unknown Trigger</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    handle.open('does-not-exist')
    flush()
    expect(handle.isOpen).toBe(true)
    expect(screen.getByRole('dialog').textContent).toBe('Unknown Trigger')
  })

  it('reports imperative-action reason for handle.open and handle.close', () => {
    const handle = Popover.createHandle<string>()
    const reasons: Array<string> = []

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="A">
          T1
        </Popover.Trigger>
        <Popover.Root
          handle={handle}
          onOpenChange={(_open, details) => {
            reasons.push(details.reason)
          }}
        >
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    handle.open('t1')
    flush()
    handle.close()
    flush()

    expect(reasons).toEqual([REASONS.imperativeAction, REASONS.imperativeAction])
  })

  it('supports controlled triggerId with defaultOpen', () => {
    const handle = Popover.createHandle<string>()
    const [triggerId, setTriggerId] = createSignal<string | null>('first')

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="first" payload="One">
          First
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="second" payload="Two">
          Second
        </Popover.Trigger>
        <Popover.Root handle={handle} defaultOpen triggerId={triggerId()}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    expect(screen.getByRole('dialog').textContent).toBe('One')
    setTriggerId('second')
    flush()
    expect(screen.getByRole('dialog').textContent).toBe('Two')
  })

  it('supports defaultTriggerId with defaultOpen', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="First">
          First
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="t2" payload="Second">
          Second
        </Popover.Trigger>
        <Popover.Root handle={handle} defaultOpen defaultTriggerId="t2">
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    expect(screen.getByRole('dialog').textContent).toBe('Second')
    expect(screen.getByRole('button', { name: 'Second' }).getAttribute('aria-expanded')).toBe(
      'true',
    )
    expect(screen.getByRole('button', { name: 'First' }).getAttribute('aria-expanded')).toBe(
      'false',
    )
  })

  it('supports controlled open + triggerId together', () => {
    const handle = Popover.createHandle<string>()
    const [open, setOpen] = createSignal(false)
    const [triggerId, setTriggerId] = createSignal<string | null>(null)

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="One">
          One
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="t2" payload="Two">
          Two
        </Popover.Trigger>
        <Popover.Root
          handle={handle}
          open={open()}
          triggerId={triggerId()}
          onOpenChange={(nextOpen, details) => {
            setOpen(nextOpen)
            setTriggerId(nextOpen ? (details.trigger?.id ?? null) : null)
          }}
        >
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'One' }))
    flush()
    expect(screen.getByRole('dialog').textContent).toBe('One')

    fireEvent.click(screen.getByRole('button', { name: 'Two' }))
    flush()
    expect(screen.getByRole('dialog').textContent).toBe('Two')

    fireEvent.click(screen.getByRole('button', { name: 'Two' }))
    flush()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('updates payload reactively when the active detached trigger payload changes', () => {
    const handle = Popover.createHandle<string>()
    const [label, setLabel] = createSignal('Initial')

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="dyn" payload={label()}>
          Dynamic
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Dynamic' }))
    expect(screen.getByRole('dialog').textContent).toBe('Initial')

    setLabel('Updated')
    flush()
    expect(screen.getByRole('dialog').textContent).toBe('Updated')
  })

  it('does not update payload when an inactive trigger payload changes', () => {
    const handle = Popover.createHandle<string>()
    const [inactiveLabel, setInactiveLabel] = createSignal('B1')

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="a" payload="A">
          A
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="b" payload={inactiveLabel()}>
          B
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'A' }))
    expect(screen.getByRole('dialog').textContent).toBe('A')

    setInactiveLabel('B2')
    flush()
    expect(screen.getByRole('dialog').textContent).toBe('A')
  })

  it('supports hover opening and switching across detached triggers', () => {
    vi.useFakeTimers()
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="h1" payload="Hover 1" openOnHover delay={50}>
          H1
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="h2" payload="Hover 2" openOnHover delay={50}>
          H2
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'H1' }))
    vi.advanceTimersByTime(50)
    flush()
    expect(screen.getByRole('dialog').textContent).toBe('Hover 1')

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'H2' }))
    vi.advanceTimersByTime(50)
    flush()
    expect(screen.getByRole('dialog').textContent).toBe('Hover 2')
  })

  it('closes detached popover on Escape and returns focus to the active detached trigger', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="One">
          One
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="t2" payload="Two">
          Two
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>
                  <button>Inside {payload}</button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    const t2 = screen.getByRole('button', { name: 'Two' })
    fireEvent.click(t2)
    expect(screen.getByRole('dialog')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(t2)
  })

  it('closes detached popover on outside pointer press', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <button>Outside</button>
        <Popover.Trigger handle={handle} id="t1" payload="One">
          One
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'One' }))
    expect(screen.getByRole('dialog')).toBeTruthy()

    const outsideBtn = screen.getByRole('button', { name: 'Outside' })
    fireEvent.pointerDown(outsideBtn, {
      button: 0,
      pointerType: 'mouse',
    })
    fireEvent.pointerUp(outsideBtn, {
      button: 0,
      pointerType: 'mouse',
    })
    fireEvent.click(outsideBtn, { button: 0, detail: 1 })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not dismiss on a pointer press on another detached trigger of the same handle', () => {
    const handle = Popover.createHandle<string>()
    const onOpenChange = vi.fn<(open: boolean) => void>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="One">
          One
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="t2" payload="Two">
          Two
        </Popover.Trigger>
        <Popover.Root handle={handle} onOpenChange={onOpenChange}>
          {(ctx) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{ctx.payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'One' }))
    const popup = screen.getByRole('dialog')
    expect(popup.textContent).toBe('One')
    onOpenChange.mockClear()

    const two = screen.getByRole('button', { name: 'Two' })
    fireEvent.pointerDown(two, { button: 0, pointerType: 'mouse' })
    expect(screen.getByRole('dialog')).toBe(popup)
    expect(onOpenChange).not.toHaveBeenCalled()

    // The press then switches the open popover to the other trigger instead of reopening it.
    fireEvent.click(two)
    expect(screen.getByRole('dialog')).toBe(popup)
    expect(popup.textContent).toBe('Two')
    expect(onOpenChange.mock.calls.some(([open]) => open === false)).toBe(false)
  })

  it('closes detached popover via Popover.Close', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="One">
          One
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Close>Done</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'One' }))
    expect(handle.isOpen).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(handle.isOpen).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('ignores clicks on disabled detached triggers', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="disabled-t" payload="Nope" disabled>
          Disabled
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Disabled' }))
    expect(handle.isOpen).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('passes active detached trigger element in onOpenChange eventDetails.trigger', () => {
    const handle = Popover.createHandle<string>()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="One">
          One
        </Popover.Trigger>
        <Popover.Root handle={handle} onOpenChange={onOpenChange}>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    const btn = screen.getByRole('button', { name: 'One' })
    fireEvent.click(btn)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0]?.[1].trigger).toBe(btn)
  })

  it('unregisters a detached trigger cleanly when it unmounts', () => {
    const handle = Popover.createHandle<string>()
    const [showTrigger, setShowTrigger] = createSignal(true)

    render(() => (
      <div>
        <Show when={showTrigger()}>
          <Popover.Trigger handle={handle} id="temp" payload="Temp">
            Temp
          </Popover.Trigger>
        </Show>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{payload ?? 'none'}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    expect(handle.getTrigger('temp')).toBeDefined()
    setShowTrigger(false)
    flush()
    expect(handle.getTrigger('temp')).toBeUndefined()
  })

  it('renders detached trigger before Popover.Root mounts and connects once Root mounts', () => {
    const handle = Popover.createHandle<string>()
    const [showRoot, setShowRoot] = createSignal(false)

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="early" payload="Early">
          Early
        </Popover.Trigger>
        <Show when={showRoot()}>
          <Popover.Root handle={handle}>
            {({ payload }) => (
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup>{payload}</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            )}
          </Popover.Root>
        </Show>
      </div>
    ))

    const btn = screen.getByRole('button', { name: 'Early' })
    fireEvent.click(btn)
    expect(screen.queryByRole('dialog')).toBeNull()

    setShowRoot(true)
    flush()
    fireEvent.click(btn)
    expect(screen.getByRole('dialog').textContent).toBe('Early')
  })

  it('computes vertical and diagonal activationDirection on Viewport when switching triggers', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="top-left" payload="TL">
          TL
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="bottom-right" payload="BR">
          BR
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>
                  <Popover.Viewport data-testid="vp">{payload}</Popover.Viewport>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    const tl = screen.getByRole('button', { name: 'TL' })
    const br = screen.getByRole('button', { name: 'BR' })
    tl.getBoundingClientRect = () => ({
      left: 10,
      top: 10,
      right: 50,
      bottom: 30,
      width: 40,
      height: 20,
      x: 10,
      y: 10,
      toJSON: () => ({}),
    })
    br.getBoundingClientRect = () => ({
      left: 100,
      top: 100,
      right: 140,
      bottom: 120,
      width: 40,
      height: 20,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    })

    fireEvent.click(tl)
    fireEvent.click(br)
    expect(screen.getByTestId('vp').getAttribute('data-activation-direction')).toBe('right down')

    fireEvent.click(tl)
    expect(screen.getByTestId('vp').getAttribute('data-activation-direction')).toBe('left up')
  })

  it('supports non-native detached trigger with keyboard activation', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger
          handle={handle}
          id="span-t"
          render={(p) => <span {...p} />}
          nativeButton={false}
          payload="KB"
        >
          KB Trigger
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    const trig = screen.getByRole('button', { name: 'KB Trigger' })
    fireEvent.keyDown(trig, { key: 'Enter' })
    expect(screen.getByRole('dialog').textContent).toBe('KB')

    fireEvent.keyDown(trig, { key: ' ' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('supports cancelling open on detached trigger via onOpenChange details.cancel()', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="blocked" payload="Blocked">
          Blocked
        </Popover.Trigger>
        <Popover.Root
          handle={handle}
          onOpenChange={(nextOpen, details) => {
            if (nextOpen) {
              details.cancel()
            }
          }}
        >
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Never</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Blocked' }))
    expect(handle.isOpen).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('supports multiple independent handles on the same page without interference', () => {
    const handle1 = Popover.createHandle<string>()
    const handle2 = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle1} id="h1" payload="First Popover">
          Open 1
        </Popover.Trigger>
        <Popover.Trigger handle={handle2} id="h2" payload="Second Popover">
          Open 2
        </Popover.Trigger>
        <Popover.Root handle={handle1}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="p1">{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
        <Popover.Root handle={handle2}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="p2">{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open 1' }))
    expect(screen.getByTestId('p1').textContent).toBe('First Popover')
    expect(screen.queryByTestId('p2')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Open 2' }))
    expect(screen.getByTestId('p2').textContent).toBe('Second Popover')
  })
})

describe('audit regressions C7 & C8: Popover hover cancel and undefined payload clearing', () => {
  it('c7: actionsRef.close() and handle.close() cancel pending delayed hover open', () => {
    vi.useFakeTimers()
    try {
      const handle = Popover.createHandle()
      let actions: Popover.Root.Actions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Popover.Root
          handle={handle}
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={onOpenChange}
        >
          <Popover.Trigger openOnHover delay={100}>
            Hover Popover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="c7-popover-popup">Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))
      flush()

      const trigger = screen.getByRole('button', { name: 'Hover Popover' })
      fireEvent.mouseEnter(trigger)
      actions?.close()
      vi.advanceTimersByTime(200)
      flush()
      expect(screen.queryByTestId('c7-popover-popup')).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()

      fireEvent.mouseEnter(trigger)
      handle.close()
      vi.advanceTimersByTime(200)
      flush()
      expect(screen.queryByTestId('c7-popover-popup')).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('c8: clicking trigger B without payload clears previous trigger A payload', () => {
    const handle = Popover.createHandle<string>()
    render(() => (
      <div>
        <Popover.Trigger handle={handle} payload="payload-A">
          Trigger A
        </Popover.Trigger>
        <Popover.Trigger handle={handle}>Trigger B</Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="c8-popover-popup">
                  {payload ?? 'NO_PAYLOAD'}
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))
    flush()

    fireEvent.click(screen.getByRole('button', { name: 'Trigger A' }))
    flush()
    expect(screen.getByTestId('c8-popover-popup').textContent).toBe('payload-A')

    fireEvent.click(screen.getByRole('button', { name: 'Trigger B' }))
    flush()
    expect(screen.getByTestId('c8-popover-popup').textContent).toBe('NO_PAYLOAD')
  })
})

describe('<Popover.Root /> detached trigger press after a hover open', () => {
  it('keeps the popup open when the last hovered trigger is pressed', () => {
    vi.useFakeTimers()
    const handle = Popover.createHandle()
    const [open, setOpen] = createSignal(false)

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="trigger-1" openOnHover delay={0}>
          Trigger 1
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="trigger-2">
          Trigger 2
        </Popover.Trigger>
        <Popover.Root handle={handle} open={open()} onOpenChange={setOpen}>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))
    const trigger = screen.getByRole('button', { name: 'Trigger 1' })

    fireEvent.mouseEnter(trigger)
    fireEvent.mouseMove(trigger)
    flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()
    // End the hover's patient-click window so only the close-time reset keeps the click sticky.
    vi.advanceTimersByTime(500)

    setOpen(false)
    flush()
    expect(screen.queryByTestId('popup')).toBeNull()

    setOpen(true)
    flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()

    fireEvent.click(trigger)
    flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()
  })
})
