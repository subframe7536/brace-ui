import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SCROLL_TIMEOUT } from '../constants'
import { ScrollArea, ScrollAreaScrollbarCssVars, ScrollAreaThumbDataAttributes } from '../index'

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

function defineThumbPointerCapture(thumb: HTMLElement) {
  let capturedId: number | null = null
  const setPointerCapture = vi.fn<(pointerId: number) => void>((pointerId) => {
    capturedId = pointerId
  })
  const hasPointerCapture = vi.fn<(pointerId: number) => boolean>(
    (pointerId) => pointerId === capturedId,
  )
  const releasePointerCapture = vi.fn<(pointerId: number) => void>((pointerId) => {
    if (pointerId === capturedId) {
      capturedId = null
    }
  })
  Object.defineProperties(thumb, {
    setPointerCapture: { configurable: true, value: setPointerCapture },
    hasPointerCapture: { configurable: true, value: hasPointerCapture },
    releasePointerCapture: { configurable: true, value: releasePointerCapture },
  })
  return {
    setPointerCapture,
    hasPointerCapture,
    releasePointerCapture,
    dropCapture() {
      capturedId = null
    },
  }
}

describe('<ScrollArea.Thumb />', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('renders orientation attribute, CSS var dimension style, and forwards ref', () => {
    let capturedRef: HTMLDivElement | undefined

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted>
          <ScrollArea.Thumb
            data-testid="v-thumb"
            ref={(el) => {
              capturedRef = el
            }}
          />
        </ScrollArea.Scrollbar>
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted>
          <ScrollArea.Thumb data-testid="h-thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const vThumb = screen.getByTestId('v-thumb')
    const hThumb = screen.getByTestId('h-thumb')

    expect(vThumb.tagName).toBe('DIV')
    expect(capturedRef).toBe(vThumb)
    expect(vThumb.getAttribute(ScrollAreaThumbDataAttributes.orientation)).toBe('vertical')
    expect(vThumb.style.height).toBe(`var(${ScrollAreaScrollbarCssVars.scrollAreaThumbHeight})`)

    expect(hThumb.getAttribute(ScrollAreaThumbDataAttributes.orientation)).toBe('horizontal')
    expect(hThumb.style.width).toBe(`var(${ScrollAreaScrollbarCssVars.scrollAreaThumbWidth})`)
  })

  it('starts hidden before scrollbar measurement and becomes visible after measurement', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted>
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const thumb = screen.getByTestId('thumb')
    expect(thumb.style.visibility).toBe('hidden')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 600,
    })
    fireEvent.scroll(viewport)
    flush()

    expect(thumb.style.visibility).toBe('')
  })

  it('handles a thumb gesture safely when no viewport is mounted', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar keepMounted>
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const thumb = screen.getByTestId('thumb')
    defineThumbPointerCapture(thumb)

    fireEvent.pointerDown(thumb, { button: 0, clientY: 0, pointerId: 1 })
    fireEvent.pointerMove(thumb, { clientY: 20, pointerId: 1, buttons: 1 })

    expect(thumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)
    expect(thumb.style.transform).toBe('')

    fireEvent.pointerUp(thumb, { pointerId: 1 })
    expect(thumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)
  })

  it('handles the scrollbar or viewport unmounting during pointer callbacks without throwing', () => {
    const [showScrollbar, setShowScrollbar] = createSignal(true)
    const [showViewport, setShowViewport] = createSignal(true)

    render(() => (
      <ScrollArea.Root>
        <Show when={showViewport()}>
          <ScrollArea.Viewport
            data-testid="viewport"
            style={{ 'scroll-snap-type': 'y mandatory' }}
          />
        </Show>
        <Show when={showScrollbar()}>
          <ScrollArea.Scrollbar keepMounted data-testid="scrollbar">
            <ScrollArea.Thumb
              data-testid="thumb"
              onPointerMove={() => {
                setShowScrollbar(false)
                flush()
              }}
              onPointerUp={() => {
                setShowViewport(false)
                flush()
              }}
            />
          </ScrollArea.Scrollbar>
        </Show>
      </ScrollArea.Root>
    ))

    const thumb = screen.getByTestId('thumb')
    defineThumbPointerCapture(thumb)

    fireEvent.pointerDown(thumb, { button: 0, clientY: 0, pointerId: 1 })
    expect(() =>
      fireEvent.pointerMove(thumb, { clientY: 20, pointerId: 1, buttons: 1 }),
    ).not.toThrow()
    expect(screen.queryByTestId('scrollbar')).toBeNull()
  })

  it('disables viewport scroll snap while dragging and restores it on release or cancel', () => {
    render(() => (
      <ScrollArea.Root style={{ width: '200px', height: '200px' }}>
        <ScrollArea.Viewport
          data-testid="viewport"
          style={{ width: '100%', height: '100%', 'scroll-snap-type': 'y mandatory' }}
        >
          <div style={{ width: '200px', height: '1000px' }} />
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted>
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const thumb = screen.getByTestId('thumb')
    defineThumbPointerCapture(thumb)

    fireEvent.pointerDown(thumb, { button: 0, clientY: 0, pointerId: 1 })
    expect(viewport.style.getPropertyValue('scroll-snap-type')).toBe('none')

    fireEvent.pointerUp(thumb, { pointerId: 1 })
    expect(viewport.style.getPropertyValue('scroll-snap-type')).toBe('y mandatory')

    fireEvent.pointerDown(thumb, { button: 0, clientY: 0, pointerId: 1 })
    expect(viewport.style.getPropertyValue('scroll-snap-type')).toBe('none')

    fireEvent.pointerCancel(thumb, { pointerId: 1 })
    expect(viewport.style.getPropertyValue('scroll-snap-type')).toBe('y mandatory')
  })

  it('ignores non-primary pointer presses', () => {
    render(() => (
      <ScrollArea.Root style={{ width: '200px', height: '200px' }}>
        <ScrollArea.Viewport
          data-testid="viewport"
          style={{ width: '100%', height: '100%', 'scroll-snap-type': 'y mandatory' }}
        >
          <div style={{ width: '200px', height: '1000px' }} />
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted>
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const thumb = screen.getByTestId('thumb')
    const capture = defineThumbPointerCapture(thumb)

    fireEvent.pointerDown(thumb, { button: 2, clientY: 0, pointerId: 1 })
    expect(viewport.style.getPropertyValue('scroll-snap-type')).toBe('y mandatory')
    expect(capture.setPointerCapture).not.toHaveBeenCalled()
  })

  it('ignores pointerMove and pointerUp events from a different pointerId', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar">
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbar = screen.getByTestId('scrollbar')
    const thumb = screen.getByTestId('thumb')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })
    mockMetrics(scrollbar, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(thumb, { offsetWidth: 10, offsetHeight: 40 })
    const capture = defineThumbPointerCapture(thumb)

    fireEvent.pointerDown(thumb, { button: 0, pointerId: 1, clientY: 0 })
    fireEvent.pointerMove(thumb, { pointerId: 2, buttons: 1, clientY: 80 })
    expect(viewport.scrollTop).toBe(0)

    fireEvent.pointerUp(thumb, { pointerId: 2 })
    expect(capture.releasePointerCapture).not.toHaveBeenCalled()

    fireEvent.pointerMove(thumb, { pointerId: 1, buttons: 1, clientY: 80 })
    expect(viewport.scrollTop).toBe(400)
  })

  it('ignores a second pointerDown while another pointer still holds capture', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar">
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const thumb = screen.getByTestId('thumb')
    const capture = defineThumbPointerCapture(thumb)

    fireEvent.pointerDown(thumb, { button: 0, pointerId: 1, clientY: 0 })
    fireEvent.pointerDown(thumb, { button: 0, pointerId: 2, clientY: 50 })

    expect(capture.setPointerCapture).toHaveBeenCalledTimes(1)
    expect(capture.setPointerCapture).toHaveBeenCalledWith(1)
  })

  it('ends drag when pointerMove has buttons === 0', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar">
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbar = screen.getByTestId('scrollbar')
    const thumb = screen.getByTestId('thumb')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })
    mockMetrics(scrollbar, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(thumb, { offsetWidth: 10, offsetHeight: 40 })
    const capture = defineThumbPointerCapture(thumb)

    fireEvent.pointerDown(thumb, { button: 0, pointerId: 3, clientY: 0 })
    fireEvent.pointerMove(thumb, { pointerId: 3, buttons: 0, clientY: 80 })
    flush()

    expect(viewport.scrollTop).toBe(0)
    expect(capture.releasePointerCapture).toHaveBeenCalledWith(3)
    expect(thumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)
  })

  it('scrolls viewport horizontally when dragging horizontal thumb', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted data-testid="scrollbar">
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbar = screen.getByTestId('scrollbar')
    const thumb = screen.getByTestId('thumb')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 1000,
      scrollHeight: 200,
    })
    mockMetrics(scrollbar, { offsetWidth: 200, offsetHeight: 10 })
    mockMetrics(thumb, { offsetWidth: 40, offsetHeight: 10 })
    defineThumbPointerCapture(thumb)

    fireEvent.pointerDown(thumb, { button: 0, pointerId: 4, clientX: 10 })
    fireEvent.pointerMove(thumb, { pointerId: 4, buttons: 1, clientX: 90 })
    flush()

    // delta = 80, maxThumbOffset = 160 -> ratio = 0.5 -> scrollLeft = 400
    expect(viewport.scrollLeft).toBe(400)
    expect(thumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(true)

    fireEvent.pointerUp(thumb, { pointerId: 4 })
    flush()
    expect(thumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)
  })

  it('locks scrolling to the dragged axis during diagonal cross-axis thumb drag', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar-y">
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted data-testid="scrollbar-x">
          <ScrollArea.Thumb data-testid="thumb-x" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbarY = screen.getByTestId('scrollbar-y')
    const scrollbarX = screen.getByTestId('scrollbar-x')
    const thumbY = screen.getByTestId('thumb-y')
    const thumbX = screen.getByTestId('thumb-x')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 1000,
      scrollHeight: 1000,
    })
    mockMetrics(scrollbarY, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(scrollbarX, { offsetWidth: 200, offsetHeight: 10 })
    mockMetrics(thumbY, { offsetWidth: 10, offsetHeight: 40 })
    mockMetrics(thumbX, { offsetWidth: 40, offsetHeight: 10 })
    defineThumbPointerCapture(thumbY)
    defineThumbPointerCapture(thumbX)

    fireEvent.pointerDown(thumbY, { button: 0, pointerId: 10, clientX: 10, clientY: 10 })
    fireEvent.pointerMove(thumbY, { pointerId: 10, buttons: 1, clientX: 90, clientY: 90 })
    flush()

    expect(viewport.scrollTop).toBe(400)
    expect(viewport.scrollLeft).toBe(0)
    expect(thumbY.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(true)
    expect(thumbX.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)

    fireEvent.pointerUp(thumbY, { pointerId: 10 })
    flush()

    fireEvent.pointerDown(thumbX, { button: 0, pointerId: 11, clientX: 10, clientY: 10 })
    fireEvent.pointerMove(thumbX, { pointerId: 11, buttons: 1, clientX: 90, clientY: 150 })
    flush()

    expect(viewport.scrollLeft).toBe(400)
    expect(viewport.scrollTop).toBe(400)
    expect(thumbX.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(true)
    expect(thumbY.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)

    fireEvent.pointerUp(thumbX, { pointerId: 11 })
    flush()
  })

  it('adds data-scrolling per axis when scrolled and clears after SCROLL_TIMEOUT', () => {
    vi.useFakeTimers()

    render(() => (
      <ScrollArea.Root style={{ width: '200px', height: '200px' }}>
        <ScrollArea.Viewport data-testid="viewport" style={{ width: '100%', height: '100%' }}>
          <div style={{ width: '1000px', height: '1000px' }} />
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted>
          <ScrollArea.Thumb data-testid="vertical" />
        </ScrollArea.Scrollbar>
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted>
          <ScrollArea.Thumb data-testid="horizontal" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const verticalThumb = screen.getByTestId('vertical')
    const horizontalThumb = screen.getByTestId('horizontal')
    const viewport = screen.getByTestId('viewport')

    expect(verticalThumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)
    expect(horizontalThumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)

    fireEvent.pointerEnter(viewport)
    viewport.scrollTop = 10
    fireEvent.scroll(viewport)
    flush()
    expect(verticalThumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(true)
    expect(horizontalThumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)

    vi.advanceTimersByTime(SCROLL_TIMEOUT)
    flush()
    expect(verticalThumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)

    fireEvent.pointerEnter(viewport)
    viewport.scrollLeft = 10
    fireEvent.scroll(viewport)
    flush()
    expect(horizontalThumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(true)

    vi.advanceTimersByTime(SCROLL_TIMEOUT)
    flush()
    expect(horizontalThumb.hasAttribute(ScrollAreaThumbDataAttributes.scrolling)).toBe(false)
  })

  it('updates transform on vertical thumb as viewport scrolls', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="scrollbar">
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbar = screen.getByTestId('scrollbar')
    const thumb = screen.getByTestId('thumb')

    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })
    mockMetrics(scrollbar, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(thumb, { offsetWidth: 10, offsetHeight: 40 })

    viewport.scrollTop = 400
    fireEvent.scroll(viewport)
    flush()

    // clampedNextHeight = 40, maxThumbOffset = 160, scrollTop = 400 / 800 = 0.5 -> 80px
    expect(thumb.style.transform).toBe('translate3d(0px, 80px, 0px)')
  })

  it('composes user pointer handlers on Thumb', () => {
    const onPointerDown = vi.fn<(...args: Array<any>) => any>()
    const onPointerMove = vi.fn<(...args: Array<any>) => any>()
    const onPointerUp = vi.fn<(...args: Array<any>) => any>()
    const onPointerCancel = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar keepMounted>
          <ScrollArea.Thumb
            data-testid="thumb"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const thumb = screen.getByTestId('thumb')
    defineThumbPointerCapture(thumb)
    fireEvent.pointerDown(thumb, { button: 0, pointerId: 1 })
    fireEvent.pointerMove(thumb, { pointerId: 1, buttons: 1 })
    fireEvent.pointerUp(thumb, { pointerId: 1 })
    fireEvent.pointerCancel(thumb, { pointerId: 1 })

    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onPointerMove).toHaveBeenCalledTimes(1)
    expect(onPointerUp).toHaveBeenCalledTimes(1)
    expect(onPointerCancel).toHaveBeenCalledTimes(1)
  })

  it('merges string class and object style with base thumb style', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted>
          <ScrollArea.Thumb
            data-testid="thumb"
            class="my-thumb"
            style={{ 'background-color': 'rgb(1, 2, 3)' }}
          />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const thumb = screen.getByTestId('thumb')
    expect(thumb.className).toBe('my-thumb')
    expect(thumb.style.backgroundColor).toBe('rgb(1, 2, 3)')
    expect(thumb.style.height).toBe(`var(${ScrollAreaScrollbarCssVars.scrollAreaThumbHeight})`)
  })

  it('supports function render prop with functional class and style', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted>
          <ScrollArea.Thumb
            class={(state) => `thumb-${state.orientation}`}
            style={(state) => ({ opacity: state.scrolling ? '1' : '0.6' })}
            render={(props, state) => (
              <div {...props} data-testid="fn-thumb" data-state-orient={state.orientation} />
            )}
          />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const fnThumb = screen.getByTestId('fn-thumb')
    expect(fnThumb.className).toBe('thumb-vertical')
    expect(fnThumb.style.opacity).toBe('0.6')
    expect(fnThumb.getAttribute('data-state-orient')).toBe('vertical')
  })

  it('keeps active vertical thumb drag alive when horizontal scrollbar unmounts mid-drag, and releases when the active scrollbar unmounts', () => {
    render(() => (
      <ScrollArea.Root data-testid="root">
        <ScrollArea.Viewport data-testid="viewport" style={{ 'scroll-snap-type': 'y mandatory' }} />
        <ScrollArea.Scrollbar orientation="vertical" data-testid="scrollbar-y">
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
        <ScrollArea.Scrollbar orientation="horizontal" data-testid="scrollbar-x">
          <ScrollArea.Thumb data-testid="thumb-x" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const root = screen.getByTestId('root')
    const viewport = screen.getByTestId('viewport')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 600,
      scrollHeight: 1000,
    })
    fireEvent.scroll(viewport)
    flush()

    const scrollbarY = screen.getByTestId('scrollbar-y')
    const thumbY = screen.getByTestId('thumb-y')
    expect(screen.getByTestId('scrollbar-x')).toBeTruthy()

    mockMetrics(scrollbarY, { offsetWidth: 10, offsetHeight: 200 })
    mockMetrics(thumbY, { offsetWidth: 10, offsetHeight: 40 })
    const captureY = defineThumbPointerCapture(thumbY)

    fireEvent.pointerDown(thumbY, { button: 0, clientY: 0, pointerId: 1 })
    fireEvent.pointerMove(thumbY, { clientY: 19.8, pointerId: 1, buttons: 1 })
    expect(viewport.scrollTop).toBeCloseTo(99, 5)
    expect(captureY.hasPointerCapture(1)).toBe(true)
    expect(root.hasAttribute('data-dragging')).toBe(true)

    // Shrink horizontal content while Y thumb is still held so X scrollbar unmounts.
    mockMetrics(viewport, { scrollWidth: 200 })
    fireEvent.scroll(viewport)
    flush()
    expect(screen.queryByTestId('scrollbar-x')).toBeNull()
    expect(captureY.releasePointerCapture).not.toHaveBeenCalled()
    expect(captureY.hasPointerCapture(1)).toBe(true)
    expect(root.hasAttribute('data-dragging')).toBe(true)

    // Continued pointer move on Y thumb still scrolls past 99.
    fireEvent.pointerMove(thumbY, { clientY: 40, pointerId: 1, buttons: 1 })
    expect(viewport.scrollTop).toBeCloseTo(200, 5)

    // Unmounting the active vertical scrollbar itself still releases drag & capture.
    mockMetrics(viewport, { scrollHeight: 200 })
    fireEvent.scroll(viewport)
    flush()
    expect(screen.queryByTestId('scrollbar-y')).toBeNull()
    expect(captureY.releasePointerCapture).toHaveBeenCalledWith(1)
    expect(root.hasAttribute('data-dragging')).toBe(false)
    expect(viewport.style.getPropertyValue('scroll-snap-type')).toBe('y mandatory')
  })

  it('throws when rendered outside ScrollArea.Scrollbar or ScrollArea.Root', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(() => render(() => <ScrollArea.Thumb />)).toThrow(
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
