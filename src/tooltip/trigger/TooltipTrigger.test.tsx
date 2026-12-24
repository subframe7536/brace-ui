import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Tooltip } from '../index'

describe('<Tooltip.Trigger />', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('throws when rendered outside Tooltip.Root without a handle', () => {
    expect(() => render(() => <Tooltip.Trigger>Orphan</Tooltip.Trigger>)).toThrow(
      'Base UI: <Tooltip.Trigger> must be either used within a <Tooltip.Root> component or provided with a handle.',
    )
  })

  it('sets data-popup-open when open and data-trigger-disabled without HTML disabled', () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger disabled delay={0}>
          Disabled
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Disabled' })
    expect(trigger.hasAttribute('data-trigger-disabled')).toBe(true)
    expect(trigger.hasAttribute('disabled')).toBe(false)

    fireEvent.mouseEnter(trigger)
    expect(screen.queryByText('Content')).toBeNull()
  })

  it('closes on click by default (closeOnClick=true) and stays open when closeOnClick=false', () => {
    render(() => (
      <>
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Default click</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content A</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
        <Tooltip.Root>
          <Tooltip.Trigger delay={0} closeOnClick={false}>
            Keep open
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content B</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      </>
    ))

    const btnA = screen.getByRole('button', { name: 'Default click' })
    fireEvent.mouseEnter(btnA)
    expect(screen.getByText('Content A')).not.toBeNull()
    fireEvent.click(btnA)
    expect(screen.queryByText('Content A')).toBeNull()

    const btnB = screen.getByRole('button', { name: 'Keep open' })
    fireEvent.mouseEnter(btnB)
    expect(screen.getByText('Content B')).not.toBeNull()
    fireEvent.click(btnB)
    expect(screen.getByText('Content B')).not.toBeNull()
  })

  it('respects event.preventBaseUIHandler()', () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger
          delay={0}
          onMouseEnter={(e) => {
            e.preventBaseUIHandler()
          }}
        >
          Blocked
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Blocked' })
    fireEvent.mouseEnter(trigger)
    expect(screen.queryByText('Content')).toBeNull()
  })

  it('renders a native button with type="button" by default and omits type when render is specified', () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger data-testid="default-btn">Default</Tooltip.Trigger>
        <Tooltip.Trigger render={(p) => <span {...p} />} data-testid="span-trigger">
          Span
        </Tooltip.Trigger>
      </Tooltip.Root>
    ))

    const defaultBtn = screen.getByTestId('default-btn')
    expect(defaultBtn.tagName).toBe('BUTTON')
    expect(defaultBtn.getAttribute('type')).toBe('button')

    const spanTrigger = screen.getByTestId('span-trigger')
    expect(spanTrigger.tagName).toBe('SPAN')
    expect(spanTrigger.hasAttribute('type')).toBe(false)
  })

  it('respects per-trigger delay and closeDelay props', () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger delay={200} closeDelay={150}>
          Delayed
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>Delayed Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Delayed' })
    fireEvent.mouseEnter(trigger)
    vi.advanceTimersByTime(199)
    flush()
    expect(screen.queryByText('Delayed Content')).toBeNull()

    vi.advanceTimersByTime(1)
    flush()
    expect(screen.getByText('Delayed Content')).not.toBeNull()

    fireEvent.mouseLeave(trigger)
    vi.advanceTimersByTime(149)
    flush()
    expect(screen.getByText('Delayed Content')).not.toBeNull()

    vi.advanceTimersByTime(1)
    flush()
    expect(screen.queryByText('Delayed Content')).toBeNull()
  })

  it('supports function class, style, ref composition, and render prop', () => {
    let refEl: HTMLElement | undefined

    render(() => (
      <Tooltip.Root defaultOpen>
        <Tooltip.Trigger
          ref={(el) => {
            refEl = el
          }}
          class={(s) => (s.open ? 'open-cls' : 'closed-cls')}
          style={(s) => ({ opacity: s.open ? '1' : '0.5' })}
          render={(props, state) => (
            <span {...props} data-custom={state.open ? 'yes' : 'no'}>
              Custom Trigger
            </span>
          )}
        />
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const trigger = screen.getByText('Custom Trigger')
    expect(trigger.tagName).toBe('SPAN')
    expect(trigger.classList.contains('open-cls')).toBe(true)
    expect(trigger.getAttribute('data-custom')).toBe('yes')
    expect(refEl).toBe(trigger)
  })
})

describe('audit regression F15: Tooltip nested trigger hover and non-focus-visible pointer focus', () => {
  it('closes hover-opened parent tooltip when hovering nested child trigger, reopens on return, and preserves focus-opened parent', () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger
          delay={0}
          data-testid="outer-trigger"
          render={(p) => <div {...p} role="button" tabindex={0} />}
        >
          Outer Area
          <Tooltip.Root>
            <Tooltip.Trigger delay={0} data-testid="inner-trigger">
              Inner Button
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="inner-popup">Inner Tip</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup data-testid="outer-popup">Outer Tip</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const outerTrigger = screen.getByTestId('outer-trigger')
    const innerTrigger = screen.getByTestId('inner-trigger')

    fireEvent.pointerEnter(outerTrigger, { pointerType: 'mouse' })
    fireEvent.mouseEnter(outerTrigger)
    fireEvent.mouseOver(outerTrigger)
    expect(screen.queryByTestId('outer-popup')).not.toBeNull()

    fireEvent.mouseOver(innerTrigger)
    fireEvent.pointerEnter(innerTrigger, { pointerType: 'mouse' })
    fireEvent.mouseEnter(innerTrigger)
    expect(screen.queryByTestId('outer-popup')).toBeNull()
    expect(screen.queryByTestId('inner-popup')).not.toBeNull()

    fireEvent.mouseLeave(innerTrigger, { relatedTarget: outerTrigger })
    fireEvent.mouseOver(outerTrigger)
    expect(screen.queryByTestId('inner-popup')).toBeNull()
    expect(screen.queryByTestId('outer-popup')).not.toBeNull()

    fireEvent.mouseLeave(outerTrigger)
    expect(screen.queryByTestId('outer-popup')).toBeNull()

    // Focus-opened parent tooltip must NOT be clobbered when hovering nested child
    fireEvent.focus(outerTrigger)
    expect(screen.queryByTestId('outer-popup')).not.toBeNull()
    fireEvent.mouseOver(innerTrigger)
    expect(screen.queryByTestId('outer-popup')).not.toBeNull()

    // Focusing nested child must NOT open parent tooltip
    fireEvent.blur(outerTrigger)
    expect(screen.queryByTestId('outer-popup')).toBeNull()
    fireEvent.focus(innerTrigger)
    expect(screen.queryByTestId('outer-popup')).toBeNull()
    expect(screen.queryByTestId('inner-popup')).not.toBeNull()
  })

  it('does not open on mouse/pen pointer focus without :focus-visible, but opens on keyboard :focus-visible focus', () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger delay={0} data-testid="trigger">
          Info
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup data-testid="popup">Helpful tip</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const trigger = screen.getByTestId('trigger')
    const origMatches = trigger.matches.bind(trigger)
    let focusVisible = false
    vi.spyOn(trigger, 'matches').mockImplementation((selector: string) =>
      selector === ':focus-visible' ? focusVisible : origMatches(selector),
    )

    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.focus(trigger)
    expect(screen.queryByTestId('popup')).toBeNull()

    fireEvent.blur(trigger)
    focusVisible = true
    fireEvent.focus(trigger)
    expect(screen.queryByTestId('popup')).not.toBeNull()
  })

  it('f15a: does not open when an external button click calls focus() on trigger with :focus-visible=false', () => {
    const uaSpy = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue('Mozilla/5.0 Chrome/130.0.0.0')
    try {
      let triggerRef: HTMLButtonElement | undefined
      render(() => (
        <div>
          <button
            data-testid="external-btn"
            onClick={() => {
              triggerRef?.focus()
            }}
          >
            Focus trigger
          </button>
          <Tooltip.Root>
            <Tooltip.Trigger
              delay={0}
              data-testid="trigger"
              ref={(el) => {
                triggerRef = el as HTMLButtonElement
              }}
            >
              Info
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">Helpful tip</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </div>
      ))

      const externalBtn = screen.getByTestId('external-btn')
      const trigger = screen.getByTestId('trigger')
      const origMatches = trigger.matches.bind(trigger)
      let focusVisible = false
      vi.spyOn(trigger, 'matches').mockImplementation((selector: string) =>
        selector === ':focus-visible' ? focusVisible : origMatches(selector),
      )

      fireEvent.click(externalBtn)
      expect(document.activeElement).toBe(trigger)
      expect(screen.queryByTestId('popup')).toBeNull()

      fireEvent.blur(trigger)
      focusVisible = true
      fireEvent.focus(trigger)
      expect(screen.queryByTestId('popup')).not.toBeNull()
    } finally {
      uaSpy.mockRestore()
    }
  })

  it('f15b: entering directly into nested child with delay=0 only opens child without emitting parent open/close', () => {
    const events: Array<string> = []
    render(() => (
      <Tooltip.Root onOpenChange={(open) => events.push(`parent:${open}`)}>
        <Tooltip.Trigger
          delay={0}
          data-testid="outer-trigger"
          render={(p) => <div {...p} role="button" tabindex={0} />}
        >
          Outer
          <Tooltip.Root onOpenChange={(open) => events.push(`child:${open}`)}>
            <Tooltip.Trigger delay={0} data-testid="inner-trigger">
              Inner
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="inner-popup">Inner Tip</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup data-testid="outer-popup">Outer Tip</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const outerTrigger = screen.getByTestId('outer-trigger')
    const innerTrigger = screen.getByTestId('inner-trigger')

    // Real Chromium order when entering directly into nested child:
    // mouseover bubbles from child -> parent, then non-bubbling mouseenter fires on parent then child.
    fireEvent.mouseOver(innerTrigger)
    fireEvent.pointerEnter(outerTrigger, { pointerType: 'mouse' })
    fireEvent.mouseEnter(outerTrigger)
    fireEvent.pointerEnter(innerTrigger, { pointerType: 'mouse' })
    fireEvent.mouseEnter(innerTrigger)

    expect(events).toEqual(['child:true'])
    expect(screen.queryByTestId('outer-popup')).toBeNull()
    expect(screen.queryByTestId('inner-popup')).not.toBeNull()
  })

  it('f15c: cancels parent reopen timer on the same iframe ownerWindow when leaving after child->parent and on unmount, while preserving reopen delay', () => {
    vi.useFakeTimers()
    try {
      const iframe = document.createElement('iframe')
      document.body.append(iframe)
      const iframeDoc = iframe.contentDocument!
      const iframeWin = iframe.contentWindow!
      const iframeContainer = iframeDoc.createElement('div')
      iframeDoc.body.append(iframeContainer)

      // Track iframe window timers independently of parent window clearTimeout
      let nextId = 90_000
      const iframeTimers = new Map<number, ReturnType<typeof setTimeout>>()
      const setTimeoutSpy = vi.spyOn(iframeWin, 'setTimeout').mockImplementation(((
        fn: TimerHandler,
        ms?: number,
      ) => {
        const id = ++nextId
        const realId = globalThis.setTimeout(() => {
          iframeTimers.delete(id)
          if (typeof fn === 'function') {
            fn()
          }
        }, ms)
        iframeTimers.set(id, realId)
        return id
      }) as typeof iframeWin.setTimeout)
      const clearTimeoutSpy = vi.spyOn(iframeWin, 'clearTimeout').mockImplementation(((
        id?: number,
      ) => {
        if (id !== undefined && iframeTimers.has(id)) {
          globalThis.clearTimeout(iframeTimers.get(id)!)
          iframeTimers.delete(id)
        }
      }) as typeof iframeWin.clearTimeout)

      const parentEvents: Array<boolean> = []
      const { unmount } = render(
        () => (
          <Tooltip.Root onOpenChange={(open) => parentEvents.push(open)}>
            <Tooltip.Trigger
              delay={350}
              data-testid="outer-trigger"
              render={(p) => <div {...p} role="button" tabindex={0} />}
            >
              Outer
              <Tooltip.Root>
                <Tooltip.Trigger delay={0} data-testid="inner-trigger">
                  Inner
                </Tooltip.Trigger>
                <Tooltip.Portal container={iframeDoc.body}>
                  <Tooltip.Positioner>
                    <Tooltip.Popup data-testid="inner-popup">Inner Tip</Tooltip.Popup>
                  </Tooltip.Positioner>
                </Tooltip.Portal>
              </Tooltip.Root>
            </Tooltip.Trigger>
            <Tooltip.Portal container={iframeDoc.body}>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="outer-popup">Outer Tip</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        ),
        { container: iframeContainer },
      )

      const outerTrigger = iframeContainer.querySelector('[data-testid="outer-trigger"]')!
      const innerTrigger = iframeContainer.querySelector('[data-testid="inner-trigger"]')!

      // Hover child, then move child -> parent (schedules 350ms timer on iframeWin)
      fireEvent.mouseOver(innerTrigger)
      fireEvent.pointerEnter(innerTrigger, { pointerType: 'mouse' })
      fireEvent.mouseEnter(innerTrigger)
      fireEvent.mouseLeave(innerTrigger, { relatedTarget: outerTrigger })
      fireEvent.mouseOver(outerTrigger)

      // Leave parent after 40ms -> must cancel iframeWin's 350ms timer
      vi.advanceTimersByTime(40)
      fireEvent.mouseLeave(outerTrigger)
      vi.advanceTimersByTime(400)
      expect(parentEvents).toEqual([])
      expect(iframeDoc.querySelector('[data-testid="outer-popup"]')).toBeNull()

      // Staying on parent after child -> parent opens after 350ms
      fireEvent.mouseOver(innerTrigger)
      fireEvent.mouseLeave(innerTrigger, { relatedTarget: outerTrigger })
      fireEvent.mouseOver(outerTrigger)
      vi.advanceTimersByTime(140)
      expect(parentEvents).toEqual([])
      vi.advanceTimersByTime(220)
      flush()
      expect(parentEvents).toEqual([true])
      expect(iframeDoc.querySelector('[data-testid="outer-popup"]')).not.toBeNull()

      // Close, then child -> parent and unmount after 40ms -> must cancel cleanly
      fireEvent.mouseLeave(outerTrigger)
      parentEvents.length = 0
      fireEvent.mouseOver(innerTrigger)
      fireEvent.mouseLeave(innerTrigger, { relatedTarget: outerTrigger })
      fireEvent.mouseOver(outerTrigger)
      vi.advanceTimersByTime(40)
      unmount()
      vi.advanceTimersByTime(400)
      expect(parentEvents).toEqual([])

      setTimeoutSpy.mockRestore()
      clearTimeoutSpy.mockRestore()
      iframe.remove()
    } finally {
      vi.useRealTimers()
    }
  })

  it('removes `data-popup-open` as soon as `open` becomes false', () => {
    const [open, setOpen] = createSignal(false)
    render(() => (
      <Tooltip.Root
        open={open()}
        onOpenChange={(nextOpen, eventDetails) => {
          if (!nextOpen) {
            eventDetails.preventUnmountOnClose()
          }
          setOpen(nextOpen)
        }}
      >
        <Tooltip.Trigger data-testid="trigger" delay={0} closeDelay={0}>
          Trigger
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))
    const trigger = screen.getByTestId('trigger')

    fireEvent.mouseEnter(trigger)
    fireEvent.mouseMove(trigger)
    flush()
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(screen.getByText('Content')).not.toBeNull()

    fireEvent.mouseLeave(trigger)
    flush()
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(screen.getByText('Content')).not.toBeNull()
  })

  it('opens when the rendered trigger element has its own id', () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger
          delay={0}
          closeDelay={0}
          render={(props) => (
            <button {...props} id="custom-button" data-testid="trigger" type="button" />
          )}
        >
          Trigger
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))
    const trigger = screen.getByTestId('trigger')
    expect(trigger.id).toBe('custom-button')

    fireEvent.mouseEnter(trigger)
    fireEvent.mouseMove(trigger)
    flush()

    expect(screen.queryByText('Content')).not.toBeNull()
  })

  it('does not request an open when its previously active trigger is hovered while the tooltip is open without a trigger', () => {
    vi.useFakeTimers()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    const [open, setOpen] = createSignal(false)
    render(() => (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open externally
        </button>
        <Tooltip.Root
          open={open()}
          onOpenChange={(nextOpen, eventDetails) => {
            onOpenChange(nextOpen, eventDetails)
            setOpen(nextOpen)
          }}
        >
          <Tooltip.Trigger delay={50}>Trigger</Tooltip.Trigger>
          <Tooltip.Trigger delay={50}>Other trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      </>
    ))
    const trigger = screen.getByRole('button', { name: 'Trigger' })

    trigger.focus()
    vi.advanceTimersByTime(50)
    flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()

    trigger.blur()
    vi.advanceTimersByTime(1000)
    flush()
    expect(screen.queryByTestId('popup')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Open externally' }))
    flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()
    onOpenChange.mockClear()

    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    fireEvent.mouseEnter(trigger)
    fireEvent.mouseMove(trigger)
    vi.advanceTimersByTime(100)
    flush()

    expect(onOpenChange).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})
