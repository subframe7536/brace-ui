import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { MIN_THUMB_SIZE, SCROLL_TIMEOUT } from '../constants'
import {
  ScrollArea,
  ScrollAreaRootCssVars,
  ScrollAreaScrollbarCssVars,
  ScrollAreaScrollbarDataAttributes,
  ScrollAreaThumbDataAttributes,
} from '../index'

function mockMetrics(
  el: HTMLElement,
  metrics: {
    clientWidth?: number
    clientHeight?: number
    scrollWidth?: number
    scrollHeight?: number
    offsetWidth?: number
    offsetHeight?: number
  },
): void {
  for (const [key, value] of Object.entries(metrics)) {
    if (value !== undefined) {
      Object.defineProperty(el, key, {
        configurable: true,
        value,
      })
    }
  }
}

function mockRect(el: HTMLElement, rect: Partial<DOMRect>): void {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    x: rect.left ?? 0,
    y: rect.top ?? 0,
    left: rect.left ?? 0,
    top: rect.top ?? 0,
    right: (rect.left ?? 0) + (rect.width ?? 0),
    bottom: (rect.top ?? 0) + (rect.height ?? 0),
    width: rect.width ?? 0,
    height: rect.height ?? 0,
    toJSON() {
      return this
    },
  } as DOMRect)
}

describe('<ScrollArea.Scrollbar /> & <ScrollArea.Thumb />', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('is unmounted when there is no overflow unless keepMounted is true', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar data-testid="default-sb" />
        <ScrollArea.Scrollbar keepMounted data-testid="kept-sb" />
      </ScrollArea.Root>
    ))

    expect(screen.queryByTestId('default-sb')).toBeNull()
    const kept = screen.getByTestId('kept-sb')
    expect(kept.getAttribute('aria-hidden')).toBe('true')
    expect(kept.getAttribute(ScrollAreaScrollbarDataAttributes.orientation)).toBe('vertical')
  })

  it('mounts automatically when vertical overflow appears', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" data-testid="scrollbar-y">
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    expect(screen.queryByTestId('scrollbar-y')).toBeNull()

    const viewport = screen.getByTestId('viewport')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 600,
    })
    fireEvent.scroll(viewport)
    flush()

    expect(screen.getByTestId('scrollbar-y')).toBeTruthy()
  })

  it('mounts automatically when horizontal overflow appears', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="horizontal" data-testid="scrollbar-x">
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    expect(screen.queryByTestId('scrollbar-x')).toBeNull()

    const viewport = screen.getByTestId('viewport')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 600,
      scrollHeight: 200,
    })
    fireEvent.scroll(viewport)
    flush()

    expect(screen.getByTestId('scrollbar-x')).toBeTruthy()
  })

  it('unmounts again when overflow disappears and keepMounted is false', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" data-testid="scrollbar-y">
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 600,
    })
    fireEvent.scroll(viewport)
    flush()
    expect(screen.getByTestId('scrollbar-y')).toBeTruthy()

    mockMetrics(viewport, { scrollHeight: 200 })
    fireEvent.scroll(viewport)
    flush()
    expect(screen.queryByTestId('scrollbar-y')).toBeNull()
  })

  it('defaults orientation to vertical when omitted', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar keepMounted data-testid="scrollbar">
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    expect(
      screen.getByTestId('scrollbar').getAttribute(ScrollAreaScrollbarDataAttributes.orientation),
    ).toBe('vertical')
    expect(
      screen.getByTestId('thumb').getAttribute(ScrollAreaThumbDataAttributes.orientation),
    ).toBe('vertical')
  })

  it('allows overriding aria-hidden and sets horizontal orientation attribute', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar
          keepMounted
          orientation="horizontal"
          aria-hidden={undefined}
          data-testid="scrollbar"
        >
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const scrollbar = screen.getByTestId('scrollbar')
    const thumb = screen.getByTestId('thumb')
    expect(scrollbar.hasAttribute('aria-hidden')).toBe(false)
    expect(scrollbar.getAttribute(ScrollAreaScrollbarDataAttributes.orientation)).toBe('horizontal')
    expect(thumb.getAttribute(ScrollAreaThumbDataAttributes.orientation)).toBe('horizontal')
  })

  it('applies positioning and interaction styles for vertical scrollbar', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar keepMounted orientation="vertical" data-testid="scrollbar" />
      </ScrollArea.Root>
    ))

    const scrollbar = screen.getByTestId('scrollbar')
    expect(scrollbar.style.position).toBe('absolute')
    expect(scrollbar.style.touchAction).toBe('none')
    expect(scrollbar.style.userSelect).toBe('none')
    expect(scrollbar.style.top).toBe('0px')
    expect(scrollbar.style.bottom).toBe(`var(${ScrollAreaRootCssVars.scrollAreaCornerHeight})`)
  })

  it('applies positioning and interaction styles for horizontal scrollbar', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar keepMounted orientation="horizontal" data-testid="scrollbar" />
      </ScrollArea.Root>
    ))

    const scrollbar = screen.getByTestId('scrollbar')
    expect(scrollbar.style.position).toBe('absolute')
    expect(scrollbar.style.touchAction).toBe('none')
    expect(scrollbar.style.bottom).toBe('0px')
  })

  it('sets data-hovering when root is hovered by mouse and clears on leave', () => {
    render(() => (
      <ScrollArea.Root data-testid="root">
        <ScrollArea.Viewport />
        <ScrollArea.Scrollbar keepMounted data-testid="scrollbar" />
      </ScrollArea.Root>
    ))

    const root = screen.getByTestId('root')
    const scrollbar = screen.getByTestId('scrollbar')
    expect(scrollbar.hasAttribute(ScrollAreaScrollbarDataAttributes.hovering)).toBe(false)

    fireEvent.pointerEnter(root, { pointerType: 'mouse' })
    flush()
    expect(scrollbar.hasAttribute(ScrollAreaScrollbarDataAttributes.hovering)).toBe(true)

    fireEvent.pointerLeave(root, { pointerType: 'mouse' })
    flush()
    expect(scrollbar.hasAttribute(ScrollAreaScrollbarDataAttributes.hovering)).toBe(false)
  })

  it('sets data-scrolling per axis and clears after SCROLL_TIMEOUT', () => {
    vi.useFakeTimers()

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport">
          <div />
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="vertical">
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted data-testid="horizontal">
          <ScrollArea.Thumb data-testid="thumb-x" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const vertical = screen.getByTestId('vertical')
    const horizontal = screen.getByTestId('horizontal')
    const thumbY = screen.getByTestId('thumb-y')
    const thumbX = screen.getByTestId('thumb-x')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 1000,
      scrollHeight: 1000,
    })

    fireEvent.pointerEnter(viewport)
    viewport.scrollTop = 10
    fireEvent.scroll(viewport)
    flush()

    expect(vertical.hasAttribute(ScrollAreaScrollbarDataAttributes.scrolling)).toBe(true)
    expect(thumbY.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(true)
    expect(horizontal.hasAttribute(ScrollAreaScrollbarDataAttributes.scrolling)).toBe(false)
    expect(thumbX.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)

    vi.advanceTimersByTime(SCROLL_TIMEOUT - 1)
    flush()
    expect(vertical.hasAttribute(ScrollAreaScrollbarDataAttributes.scrolling)).toBe(true)

    fireEvent.pointerEnter(viewport)
    viewport.scrollLeft = 10
    fireEvent.scroll(viewport)
    flush()

    vi.advanceTimersByTime(1)
    flush()
    expect(vertical.hasAttribute(ScrollAreaScrollbarDataAttributes.scrolling)).toBe(false)
    expect(horizontal.hasAttribute(ScrollAreaScrollbarDataAttributes.scrolling)).toBe(true)

    vi.advanceTimersByTime(SCROLL_TIMEOUT)
    flush()
    expect(horizontal.hasAttribute(ScrollAreaScrollbarDataAttributes.scrolling)).toBe(false)
  })

  it('reflects overflow edge data attributes on scrollbar', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbar = screen.getByTestId('scrollbar-y')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 500,
      scrollHeight: 600,
    })

    viewport.scrollTop = 100
    viewport.scrollLeft = 50
    fireEvent.scroll(viewport)
    flush()

    expect(scrollbar.hasAttribute(ScrollAreaScrollbarDataAttributes.hasOverflowX)).toBe(true)
    expect(scrollbar.hasAttribute(ScrollAreaScrollbarDataAttributes.hasOverflowY)).toBe(true)
    expect(scrollbar.hasAttribute(ScrollAreaScrollbarDataAttributes.overflowXStart)).toBe(true)
    expect(scrollbar.hasAttribute(ScrollAreaScrollbarDataAttributes.overflowXEnd)).toBe(true)
    expect(scrollbar.hasAttribute(ScrollAreaScrollbarDataAttributes.overflowYStart)).toBe(true)
    expect(scrollbar.hasAttribute(ScrollAreaScrollbarDataAttributes.overflowYEnd)).toBe(true)
  })

  it('computes vertical thumb height CSS variable proportionally to viewport/content ratio', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y">
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    const thumbY = screen.getByTestId('thumb-y')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })
    mockMetrics(scrollbarY, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(thumbY, { offsetWidth: 10, offsetHeight: 40 })

    fireEvent.scroll(viewport)
    flush()

    expect(
      scrollbarY.style.getPropertyValue(ScrollAreaScrollbarCssVars.scrollAreaThumbHeight),
    ).toBe('40px')
  })

  it('computes horizontal thumb width CSS variable proportionally to viewport/content ratio', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted data-testid="scrollbar-x">
          <ScrollArea.Thumb data-testid="thumb-x" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarX = screen.getByTestId('scrollbar-x')
    const thumbX = screen.getByTestId('thumb-x')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 800,
      scrollHeight: 200,
    })
    mockMetrics(scrollbarX, { offsetWidth: 200, offsetHeight: 10 })
    mockMetrics(thumbX, { offsetWidth: 50, offsetHeight: 10 })

    fireEvent.scroll(viewport)
    flush()

    expect(scrollbarX.style.getPropertyValue(ScrollAreaScrollbarCssVars.scrollAreaThumbWidth)).toBe(
      '50px',
    )
  })

  it('clamps thumb size to MIN_THUMB_SIZE for very large scrollable content', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y">
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    const thumbY = screen.getByTestId('thumb-y')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 50_000,
    })
    mockMetrics(scrollbarY, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(thumbY, { offsetWidth: 10, offsetHeight: MIN_THUMB_SIZE })

    fireEvent.scroll(viewport)
    flush()

    expect(
      scrollbarY.style.getPropertyValue(ScrollAreaScrollbarCssVars.scrollAreaThumbHeight),
    ).toBe(`${MIN_THUMB_SIZE}px`)
  })

  it('jumps vertical scroll position on track pointerDown', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport">
          <div />
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y">
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    const thumbY = screen.getByTestId('thumb-y')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })
    mockMetrics(scrollbarY, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(thumbY, { offsetWidth: 10, offsetHeight: 40 })
    mockRect(scrollbarY, { left: 190, top: 0, width: 10, height: 200 })

    // clientY = 100 -> clickPosition = 80, maxThumbOffset = 160 -> ratio = 0.5 -> scrollTop = 400
    fireEvent.pointerDown(scrollbarY, { button: 0, pointerId: 1, clientY: 100 })
    flush()

    expect(viewport.scrollTop).toBe(400)
  })

  it('jumps horizontal scroll position on track pointerDown in LTR', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted data-testid="scrollbar-x">
          <ScrollArea.Thumb data-testid="thumb-x" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarX = screen.getByTestId('scrollbar-x')
    const thumbX = screen.getByTestId('thumb-x')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 1000,
      scrollHeight: 200,
    })
    mockMetrics(scrollbarX, { offsetWidth: 200, offsetHeight: 10 })
    mockMetrics(thumbX, { offsetWidth: 40, offsetHeight: 10 })
    mockRect(scrollbarX, { left: 0, top: 190, width: 200, height: 10 })

    // clientX = 100 -> clickPosition = 80, maxThumbOffset = 160 -> ratio = 0.5 -> scrollLeft = 400
    fireEvent.pointerDown(scrollbarX, { button: 0, pointerId: 1, clientX: 100 })
    flush()

    expect(viewport.scrollLeft).toBe(400)
  })

  it('jumps horizontal scroll position on track pointerDown in RTL', () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <ScrollArea.Root>
          <ScrollArea.Viewport data-testid="viewport" />
          <ScrollArea.Scrollbar orientation="horizontal" keepMounted data-testid="scrollbar-x">
            <ScrollArea.Thumb data-testid="thumb-x" />
          </ScrollArea.Scrollbar>
        </ScrollArea.Root>
      </DirectionProvider>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarX = screen.getByTestId('scrollbar-x')
    const thumbX = screen.getByTestId('thumb-x')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 1000,
      scrollHeight: 200,
    })
    mockMetrics(scrollbarX, { offsetWidth: 200, offsetHeight: 10 })
    mockMetrics(thumbX, { offsetWidth: 40, offsetHeight: 10 })
    mockRect(scrollbarX, { left: 0, top: 190, width: 200, height: 10 })

    fireEvent.pointerDown(scrollbarX, { button: 0, pointerId: 1, clientX: 20 })
    flush()

    // clickPosition = 20 - 0 - 20 = 0 -> scrollRatio = 0 -> RTL scrollLeft = -(1 - 0) * 800 = -800
    expect(viewport.scrollLeft).toBe(-800)
  })

  it('ignores non-primary button pointerDown on track', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y">
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    const thumbY = screen.getByTestId('thumb-y')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })
    mockMetrics(scrollbarY, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(thumbY, { offsetWidth: 10, offsetHeight: 40 })
    mockRect(scrollbarY, { left: 190, top: 0, width: 10, height: 200 })

    fireEvent.pointerDown(scrollbarY, { button: 2, pointerId: 1, clientY: 100 })
    expect(viewport.scrollTop).toBe(0)
  })

  it('does not jump track scroll when pointerDown originates inside thumb', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y">
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    const thumbY = screen.getByTestId('thumb-y')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })
    mockMetrics(scrollbarY, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(thumbY, { offsetWidth: 10, offsetHeight: 40 })
    mockRect(scrollbarY, { left: 190, top: 0, width: 10, height: 200 })

    fireEvent.pointerDown(thumbY, { button: 0, pointerId: 1, clientY: 150 })
    expect(viewport.scrollTop).toBe(0)
  })

  it('does not jump scroll when maxThumbOffset is zero or negative', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y">
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    const thumbY = screen.getByTestId('thumb-y')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })
    mockMetrics(scrollbarY, { offsetWidth: 10, offsetHeight: 40 })
    mockMetrics(thumbY, { offsetWidth: 10, offsetHeight: 40 })
    mockRect(scrollbarY, { left: 190, top: 0, width: 10, height: 40 })

    fireEvent.pointerDown(scrollbarY, { button: 0, pointerId: 1, clientY: 20 })
    expect(viewport.scrollTop).toBe(0)
  })

  it('handles track pointerDown safely when no thumb is rendered', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y" />
      </ScrollArea.Root>
    ))

    const scrollbarY = screen.getByTestId('scrollbar-y')
    expect(() =>
      fireEvent.pointerDown(scrollbarY, { button: 0, pointerId: 1, clientY: 50 }),
    ).not.toThrow()
  })

  it('prevents default on mouseDown to avoid text selection', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar keepMounted data-testid="scrollbar" />
      </ScrollArea.Root>
    ))

    const scrollbar = screen.getByTestId('scrollbar')
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    scrollbar.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  it('supports thumb pointer drag with pointer capture and release', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y">
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    const thumbY = screen.getByTestId('thumb-y')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })
    mockMetrics(scrollbarY, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(thumbY, { offsetWidth: 10, offsetHeight: 40 })

    let capturedId: number | null = null
    thumbY.setPointerCapture = vi.fn<(id: number) => void>((id) => {
      capturedId = id
    })
    thumbY.hasPointerCapture = vi.fn<(id: number) => boolean>((id) => capturedId === id)
    thumbY.releasePointerCapture = vi.fn<(id: number) => void>((id) => {
      if (capturedId === id) {
        capturedId = null
      }
    })

    fireEvent.pointerDown(thumbY, { button: 0, pointerId: 7, clientY: 20 })
    expect(thumbY.setPointerCapture).toHaveBeenCalledWith(7)

    // Drag down by 80px (maxThumbOffset = 160 -> ratio = 0.5 -> scrollTop = 400)
    fireEvent.pointerMove(thumbY, { pointerId: 7, buttons: 1, clientY: 100 })
    flush()

    expect(viewport.scrollTop).toBe(400)
    expect(thumbY.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(true)

    fireEvent.pointerUp(thumbY, { pointerId: 7 })
    flush()

    expect(thumbY.releasePointerCapture).toHaveBeenCalledWith(7)
    expect(thumbY.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)
  })

  it('forwards vertical wheel events on the scrollbar track to the viewport', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y">
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })

    const wheelEvent = new WheelEvent('wheel', { deltaY: 120, cancelable: true })
    scrollbarY.dispatchEvent(wheelEvent)
    flush()

    expect(wheelEvent.defaultPrevented).toBe(true)
    expect(viewport.scrollTop).toBe(120)
  })

  it('forwards horizontal wheel events on the horizontal scrollbar track to the viewport', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted data-testid="scrollbar-x">
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarX = screen.getByTestId('scrollbar-x')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 1000,
      scrollHeight: 200,
    })

    const wheelEvent = new WheelEvent('wheel', { deltaX: 90, cancelable: true })
    scrollbarX.dispatchEvent(wheelEvent)
    flush()

    expect(wheelEvent.defaultPrevented).toBe(true)
    expect(viewport.scrollLeft).toBe(90)
  })

  it('forwards horizontal wheel events in RTL and clamps within [-maxScroll, 0]', () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <ScrollArea.Root>
          <ScrollArea.Viewport data-testid="viewport" />
          <ScrollArea.Scrollbar orientation="horizontal" keepMounted data-testid="scrollbar-x">
            <ScrollArea.Thumb />
          </ScrollArea.Scrollbar>
        </ScrollArea.Root>
      </DirectionProvider>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarX = screen.getByTestId('scrollbar-x')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 600,
      scrollHeight: 200,
    })

    const wheelEvent = new WheelEvent('wheel', { deltaX: -100, cancelable: true })
    scrollbarX.dispatchEvent(wheelEvent)
    flush()

    expect(wheelEvent.defaultPrevented).toBe(true)
    expect(viewport.scrollLeft).toBe(-100)
  })

  it('ignores wheel events with ctrlKey pressed (pinch zoom)', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })

    const wheelEvent = new WheelEvent('wheel', { deltaY: 120, ctrlKey: true, cancelable: true })
    scrollbarY.dispatchEvent(wheelEvent)
    expect(wheelEvent.defaultPrevented).toBe(false)
    expect(viewport.scrollTop).toBe(0)
  })

  it('ignores wheel events with zero delta on the scrollbar axis', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 1000,
      scrollHeight: 1000,
    })

    const wheelEvent = new WheelEvent('wheel', { deltaY: 0, deltaX: 50, cancelable: true })
    scrollbarY.dispatchEvent(wheelEvent)
    expect(wheelEvent.defaultPrevented).toBe(false)
    expect(viewport.scrollTop).toBe(0)
  })

  it('does not preventDefault on wheel when already at top boundary scrolling up', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })

    viewport.scrollTop = 0
    const wheelEvent = new WheelEvent('wheel', { deltaY: -50, cancelable: true })
    scrollbarY.dispatchEvent(wheelEvent)
    expect(wheelEvent.defaultPrevented).toBe(false)
  })

  it('does not preventDefault on wheel when already at bottom boundary scrolling down', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })

    viewport.scrollTop = 800
    const wheelEvent = new WheelEvent('wheel', { deltaY: 50, cancelable: true })
    scrollbarY.dispatchEvent(wheelEvent)
    expect(wheelEvent.defaultPrevented).toBe(false)
  })

  it('clamps wheel scroll delta to maxScroll boundary', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })

    viewport.scrollTop = 750
    const wheelEvent = new WheelEvent('wheel', { deltaY: 200, cancelable: true })
    scrollbarY.dispatchEvent(wheelEvent)
    expect(viewport.scrollTop).toBe(800)
  })

  it('forwards ref callback to the scrollbar DOM element', () => {
    let capturedRef: HTMLDivElement | undefined
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar
          keepMounted
          data-testid="scrollbar"
          ref={(el) => {
            capturedRef = el
          }}
        />
      </ScrollArea.Root>
    ))

    expect(capturedRef).toBe(screen.getByTestId('scrollbar'))
  })

  it('supports function class and style props receiving ScrollAreaScrollbarState', () => {
    render(() => (
      <ScrollArea.Root data-testid="root">
        <ScrollArea.Scrollbar
          keepMounted
          orientation="horizontal"
          data-testid="scrollbar"
          class={(state) => `${state.orientation}-${state.hovering ? 'hover' : 'idle'}`}
          style={(state) => ({ opacity: state.hovering ? '1' : '0.4' })}
        />
      </ScrollArea.Root>
    ))

    const root = screen.getByTestId('root')
    const scrollbar = screen.getByTestId('scrollbar')
    expect(scrollbar.className).toBe('horizontal-idle')
    expect(scrollbar.style.opacity).toBe('0.4')

    fireEvent.pointerEnter(root, { pointerType: 'mouse' })
    flush()
    expect(scrollbar.className).toBe('horizontal-hover')
    expect(scrollbar.style.opacity).toBe('1')
  })

  it('supports function render prop', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar
          keepMounted
          orientation="horizontal"
          render={(props, state) => (
            <section {...props} data-testid="fn-sb" data-orient-state={state.orientation} />
          )}
        />
      </ScrollArea.Root>
    ))

    const fnSb = screen.getByTestId('fn-sb')
    expect(fnSb.tagName).toBe('SECTION')
    expect(fnSb.getAttribute('data-orient-state')).toBe('horizontal')
  })

  it('composes user pointer and mouse handlers on Scrollbar', () => {
    const onPointerDown = vi.fn<(...args: Array<any>) => any>()
    const onPointerUp = vi.fn<(...args: Array<any>) => any>()
    const onPointerCancel = vi.fn<(...args: Array<any>) => any>()
    const onMouseDown = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar
          keepMounted
          data-testid="scrollbar"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onMouseDown={onMouseDown}
        />
      </ScrollArea.Root>
    ))

    const scrollbar = screen.getByTestId('scrollbar')
    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 1 })
    fireEvent.mouseDown(scrollbar)
    fireEvent.pointerUp(scrollbar, { pointerId: 1 })
    fireEvent.pointerCancel(scrollbar, { pointerId: 1 })

    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onMouseDown).toHaveBeenCalledTimes(1)
    expect(onPointerUp).toHaveBeenCalledTimes(1)
    expect(onPointerCancel).toHaveBeenCalledTimes(1)
  })

  it('reactively updates orientation when orientation prop changes', () => {
    const [orient, setOrient] = createSignal<'vertical' | 'horizontal'>('vertical')
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar keepMounted orientation={orient()} data-testid="scrollbar">
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const scrollbar = screen.getByTestId('scrollbar')
    const thumb = screen.getByTestId('thumb')
    expect(scrollbar.getAttribute(ScrollAreaScrollbarDataAttributes.orientation)).toBe('vertical')
    expect(thumb.getAttribute(ScrollAreaThumbDataAttributes.orientation)).toBe('vertical')

    setOrient('horizontal')
    flush()
    expect(scrollbar.getAttribute(ScrollAreaScrollbarDataAttributes.orientation)).toBe('horizontal')
    expect(thumb.getAttribute(ScrollAreaThumbDataAttributes.orientation)).toBe('horizontal')
  })

  it('throws when Scrollbar or Thumb is rendered outside its required context', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => render(() => <ScrollArea.Scrollbar />)).toThrow(
      /brace-ui: ScrollAreaRootContext is missing/,
    )
    expect(() =>
      render(() => (
        <ScrollArea.Root>
          <ScrollArea.Thumb />
        </ScrollArea.Root>
      )),
    ).toThrow(/brace-ui: ScrollAreaScrollbarContext is missing/)
  })
})
