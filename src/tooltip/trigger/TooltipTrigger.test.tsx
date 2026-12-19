import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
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
})
