import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, For } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Carousel } from '..'
import type { CarouselRootChangeEventDetails } from '..'

type OnIndexChange = (index: number, eventDetails: CarouselRootChangeEventDetails) => void

function mockHorizontalLayout(
  viewport: HTMLElement,
  slides: ReadonlyArray<HTMLElement>,
  slideWidth = 300,
) {
  Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: slideWidth })
  Object.defineProperty(viewport, 'scrollWidth', {
    configurable: true,
    value: slideWidth * slides.length,
  })
  Object.defineProperty(viewport, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      left: 0,
      right: slideWidth,
      top: 0,
      bottom: 200,
      width: slideWidth,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => {},
    }),
  })

  slides.forEach((slide, i) => {
    Object.defineProperty(slide, 'getBoundingClientRect', {
      configurable: true,
      value: () => {
        const left = i * slideWidth - viewport.scrollLeft
        return {
          left,
          right: left + slideWidth,
          top: 0,
          bottom: 200,
          width: slideWidth,
          height: 200,
          x: left,
          y: 0,
          toJSON: () => {},
        }
      },
    })
  })
}

function mockOrderedHorizontalLayout(
  viewport: HTMLElement,
  slides: ReadonlyArray<HTMLElement>,
  slideWidth = 300,
) {
  Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: slideWidth })
  Object.defineProperty(viewport, 'scrollWidth', {
    configurable: true,
    value: slideWidth * slides.length,
  })
  Object.defineProperty(viewport, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      left: 0,
      right: slideWidth,
      top: 0,
      bottom: 200,
      width: slideWidth,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => {},
    }),
  })

  const getVisualSlot = (target: HTMLElement): number => {
    const ordered = slides
      .map((el, domIndex) => ({
        el,
        domIndex,
        order: el.style.order === '' ? 0 : Number(el.style.order),
      }))
      .sort((a, b) => a.order - b.order || a.domIndex - b.domIndex)
    return ordered.findIndex((entry) => entry.el === target)
  }

  slides.forEach((slide) => {
    Object.defineProperty(slide, 'getBoundingClientRect', {
      configurable: true,
      value: () => {
        const visualSlot = getVisualSlot(slide)
        const left = visualSlot * slideWidth - viewport.scrollLeft
        return {
          left,
          right: left + slideWidth,
          top: 0,
          bottom: 200,
          width: slideWidth,
          height: 200,
          x: left,
          y: 0,
          toJSON: () => {},
        }
      },
    })
  })
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('<Carousel.Viewport />', () => {
  it('applies functional scroll-snap styles and updates active index on scrollend', () => {
    const onIndexChange = vi.fn<OnIndexChange>()
    render(() => (
      <Carousel.Root aria-label="Scrollable" onIndexChange={onIndexChange}>
        <Carousel.Viewport data-testid="viewport">
          <Carousel.Track>
            <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
            <Carousel.Item data-testid="slide-2">Slide 3</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const slides = [
      screen.getByTestId('slide-0'),
      screen.getByTestId('slide-1'),
      screen.getByTestId('slide-2'),
    ]

    expect(viewport.style.overflowX).toBe('auto')
    expect(viewport.style.overflowY).toBe('hidden')
    expect(viewport.style.scrollSnapType).toBe('x mandatory')

    mockHorizontalLayout(viewport, slides, 300)

    viewport.scrollLeft = 300
    viewport.dispatchEvent(new Event('scrollend'))
    flush()

    expect(slides[1]!.getAttribute('data-active')).toBe('')
    expect(slides[1]!.getAttribute('data-in-view')).toBe('')
    expect(slides[0]!.getAttribute('data-in-view')).toBeNull()
    expect(slides[0]!.getAttribute('aria-hidden')).toBe('true')
    expect(slides[1]!.getAttribute('aria-hidden')).toBeNull()
    expect(slides[0]!.style.getPropertyValue('--carousel-item-progress')).toBe('-1')
    expect(slides[1]!.style.getPropertyValue('--carousel-item-progress')).toBe('0')
    expect(slides[2]!.style.getPropertyValue('--carousel-item-progress')).toBe('1')
    expect(onIndexChange).toHaveBeenLastCalledWith(1, expect.objectContaining({ reason: 'scroll' }))
  })

  it('falls back to timeout-manager when scrollend is not dispatched', () => {
    vi.useFakeTimers()
    const onIndexChange = vi.fn<OnIndexChange>()
    render(() => (
      <Carousel.Root aria-label="Fallback scroll" onIndexChange={onIndexChange}>
        <Carousel.Viewport data-testid="viewport">
          <Carousel.Track>
            <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
            <Carousel.Item data-testid="slide-2">Slide 3</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const slides = [
      screen.getByTestId('slide-0'),
      screen.getByTestId('slide-1'),
      screen.getByTestId('slide-2'),
    ]
    mockHorizontalLayout(viewport, slides, 300)

    viewport.scrollLeft = 600
    fireEvent.scroll(viewport)
    vi.advanceTimersByTime(200)
    flush()

    expect(slides[2]!.getAttribute('data-active')).toBe('')
    expect(onIndexChange).toHaveBeenLastCalledWith(2, expect.objectContaining({ reason: 'scroll' }))
  })

  it('supports pointer-drag scrolling by default and advances on short swipe drags', () => {
    const onIndexChange = vi.fn<OnIndexChange>()
    render(() => (
      <Carousel.Root aria-label="Draggable" onIndexChange={onIndexChange}>
        <Carousel.Viewport data-testid="viewport">
          <Carousel.Track data-testid="track">
            <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
            <Carousel.Item data-testid="slide-2">Slide 3</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const track = screen.getByTestId('track')
    const slides = [
      screen.getByTestId('slide-0'),
      screen.getByTestId('slide-1'),
      screen.getByTestId('slide-2'),
    ]
    mockHorizontalLayout(viewport, slides, 300)

    // Drag 80px (< 50% of 300px slide width) — should still advance via swipe threshold
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 1, pointerType: 'mouse', clientX: 200 })
    fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'mouse', clientX: 120 })
    flush()

    expect(viewport.getAttribute('data-dragging')).toBe('')
    expect(track.getAttribute('data-dragging')).toBe('')
    expect(viewport.style.scrollSnapType).toBe('none')
    expect(viewport.scrollLeft).toBe(80)

    fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'mouse', clientX: 120 })
    flush()

    expect(viewport.getAttribute('data-dragging')).toBeNull()
    expect(slides[1]!.getAttribute('data-active')).toBe('')
    expect(onIndexChange).toHaveBeenLastCalledWith(
      1,
      expect.objectContaining({ reason: 'pointer' }),
    )
  })

  it('disables pointer dragging when draggable={false} or disabled={true}', () => {
    const onIndexChange = vi.fn<OnIndexChange>()
    const { unmount } = render(() => (
      <Carousel.Root aria-label="No drag" draggable={false} onIndexChange={onIndexChange}>
        <Carousel.Viewport data-testid="viewport">
          <Carousel.Track>
            <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const slides = [screen.getByTestId('slide-0'), screen.getByTestId('slide-1')]
    mockHorizontalLayout(viewport, slides, 300)

    fireEvent.pointerDown(viewport, { button: 0, pointerId: 1, pointerType: 'mouse', clientX: 250 })
    fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'mouse', clientX: 0 })
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'mouse', clientX: 0 })
    flush()

    expect(viewport.getAttribute('data-draggable')).toBeNull()
    expect(viewport.getAttribute('data-dragging')).toBeNull()
    expect(viewport.scrollLeft).toBe(0)
    expect(onIndexChange).not.toHaveBeenCalled()
    unmount()

    render(() => (
      <Carousel.Root aria-label="Disabled viewport" disabled onIndexChange={onIndexChange}>
        <Carousel.Viewport data-testid="disabled-viewport">
          <Carousel.Track>
            <Carousel.Item data-testid="d-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="d-1">Slide 2</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))

    const disabledViewport = screen.getByTestId('disabled-viewport')
    expect(disabledViewport.style.overflowX).toBe('hidden')
    expect(disabledViewport.style.overflowY).toBe('hidden')

    fireEvent.pointerDown(disabledViewport, {
      button: 0,
      pointerId: 2,
      pointerType: 'mouse',
      clientX: 250,
    })
    fireEvent.pointerMove(window, { pointerId: 2, pointerType: 'mouse', clientX: 0 })
    fireEvent.pointerUp(window, { pointerId: 2, pointerType: 'mouse', clientX: 0 })
    flush()

    expect(disabledViewport.getAttribute('data-dragging')).toBeNull()
    expect(onIndexChange).not.toHaveBeenCalled()
  })

  it('moves by multiples of step when dragging', () => {
    const onIndexChange = vi.fn<OnIndexChange>()
    render(() => (
      <Carousel.Root aria-label="Multi-step drag" step={2} onIndexChange={onIndexChange}>
        <Carousel.Viewport data-testid="viewport">
          <Carousel.Track>
            <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
            <Carousel.Item data-testid="slide-2">Slide 3</Carousel.Item>
            <Carousel.Item data-testid="slide-3">Slide 4</Carousel.Item>
            <Carousel.Item data-testid="slide-4">Slide 5</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const slides = [
      screen.getByTestId('slide-0'),
      screen.getByTestId('slide-1'),
      screen.getByTestId('slide-2'),
      screen.getByTestId('slide-3'),
      screen.getByTestId('slide-4'),
    ]
    mockHorizontalLayout(viewport, slides, 300)

    expect(viewport.getAttribute('data-draggable')).toBe('')

    // Drag 200px (> 50% of 1 slide width, closestIndex = 1) — should snap to step=2 (index 2)
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 1, pointerType: 'mouse', clientX: 250 })
    fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'mouse', clientX: 50 })
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'mouse', clientX: 50 })
    flush()

    expect(onIndexChange).toHaveBeenLastCalledWith(
      2,
      expect.objectContaining({ reason: 'pointer' }),
    )
  })

  it('scrolls smoothly on uncontrolled threshold drag and snaps back on short drag', () => {
    const onIndexChange = vi.fn<OnIndexChange>()
    render(() => (
      <Carousel.Root aria-label="Uncontrolled smooth drag" onIndexChange={onIndexChange}>
        <Carousel.Viewport data-testid="viewport">
          <Carousel.Track>
            <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
            <Carousel.Item data-testid="slide-2">Slide 3</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const slides = [
      screen.getByTestId('slide-0'),
      screen.getByTestId('slide-1'),
      screen.getByTestId('slide-2'),
    ]
    mockHorizontalLayout(viewport, slides, 400)

    // A visible viewport should follow pointer input without waiting for a frame.
    Object.defineProperty(viewport, 'getClientRects', {
      value: () => [viewport.getBoundingClientRect()],
    })

    const scrollToCalls: Array<{ options: ScrollToOptions; snapType: string }> = []
    viewport.scrollTo = vi.fn<(options?: ScrollToOptions | number) => void>((options) => {
      if (typeof options === 'object' && options !== null) {
        scrollToCalls.push({ options, snapType: viewport.style.scrollSnapType })
        if (typeof options.left === 'number') {
          viewport.scrollLeft = options.left
        }
      }
    })

    // 1. Short drag (15px < 20px fast min and < 50px threshold) snaps back smoothly to 0
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 1, pointerType: 'mouse', clientX: 200 })
    fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'mouse', clientX: 185 })
    flush()
    expect(viewport.scrollLeft).toBe(15)
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'mouse', clientX: 185 })
    flush()

    expect(onIndexChange).not.toHaveBeenCalled()
    expect(scrollToCalls).toEqual([{ options: { left: 0, behavior: 'smooth' }, snapType: 'none' }])
    expect(viewport.scrollLeft).toBe(0)
    expect(viewport.style.scrollSnapType).toBe('x mandatory')

    // 2. Threshold drag (65px >= 50px, < 50% of 400px) advances smoothly to slide 1
    scrollToCalls.length = 0
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 2, pointerType: 'mouse', clientX: 200 })
    fireEvent.pointerMove(window, { pointerId: 2, pointerType: 'mouse', clientX: 135 })
    flush()
    expect(viewport.scrollLeft).toBe(65)
    fireEvent.pointerUp(window, { pointerId: 2, pointerType: 'mouse', clientX: 135 })
    flush()

    expect(onIndexChange).toHaveBeenCalledTimes(1)
    expect(onIndexChange).toHaveBeenLastCalledWith(
      1,
      expect.objectContaining({ reason: 'pointer' }),
    )
    expect(scrollToCalls).toEqual([
      { options: { left: 400, behavior: 'smooth' }, snapType: 'none' },
    ])
    expect(viewport.scrollLeft).toBe(400)
    expect(viewport.style.scrollSnapType).toBe('x mandatory')
  })

  it('keeps scroll-snap off until controlled drag scrolls smoothly for sync, microtask, and canceled updates', async () => {
    const [index, setIndex] = createSignal(0)
    let mode: 'sync' | 'microtask' | 'cancel' | 'ignore' = 'sync'
    const onIndexChange = vi.fn<OnIndexChange>((next, details) => {
      if (mode === 'sync') {
        setIndex(next)
      } else if (mode === 'microtask') {
        queueMicrotask(() => setIndex(next))
      } else if (mode === 'cancel') {
        details.cancel()
      }
    })

    render(() => (
      <Carousel.Root
        aria-label="Controlled smooth drag"
        index={index()}
        onIndexChange={onIndexChange}
      >
        <Carousel.Viewport data-testid="viewport">
          <Carousel.Track>
            <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
            <Carousel.Item data-testid="slide-2">Slide 3</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))
    flush()

    const viewport = screen.getByTestId('viewport')
    const slides = [
      screen.getByTestId('slide-0'),
      screen.getByTestId('slide-1'),
      screen.getByTestId('slide-2'),
    ]
    mockHorizontalLayout(viewport, slides, 400)
    await Promise.resolve()
    flush()

    const scrollToCalls: Array<{ options: ScrollToOptions; snapType: string }> = []
    viewport.scrollTo = vi.fn<(options?: ScrollToOptions | number) => void>((options) => {
      if (typeof options === 'object' && options !== null) {
        scrollToCalls.push({ options, snapType: viewport.style.scrollSnapType })
        if (typeof options.left === 'number') {
          viewport.scrollLeft = options.left
        }
      }
    })

    // 1. Synchronous controlled update: scroll-snap stays 'none' when scrollTo runs, then restores
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 1, pointerType: 'mouse', clientX: 200 })
    fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'mouse', clientX: 135 })
    flush()
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'mouse', clientX: 135 })
    await Promise.resolve()
    await Promise.resolve()
    flush()

    expect(index()).toBe(1)
    expect(scrollToCalls).toEqual([
      { options: { left: 400, behavior: 'smooth' }, snapType: 'none' },
    ])
    expect(viewport.scrollLeft).toBe(400)
    expect(viewport.style.scrollSnapType).toBe('x mandatory')

    // 2. Microtask-deferred controlled update: still scrolls smoothly to slide 2
    mode = 'microtask'
    scrollToCalls.length = 0
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 2, pointerType: 'mouse', clientX: 200 })
    fireEvent.pointerMove(window, { pointerId: 2, pointerType: 'mouse', clientX: 135 })
    flush()
    fireEvent.pointerUp(window, { pointerId: 2, pointerType: 'mouse', clientX: 135 })
    await Promise.resolve()
    await Promise.resolve()
    flush()

    expect(index()).toBe(2)
    expect(
      scrollToCalls.some((c) => c.options.left === 800 && c.options.behavior === 'smooth'),
    ).toBe(true)
    expect(viewport.scrollLeft).toBe(800)
    expect(viewport.style.scrollSnapType).toBe('x mandatory')

    // 3. Canceled controlled drag: reverts smoothly to slide 2 and restores scroll-snap
    mode = 'cancel'
    scrollToCalls.length = 0
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 3, pointerType: 'mouse', clientX: 100 })
    fireEvent.pointerMove(window, { pointerId: 3, pointerType: 'mouse', clientX: 165 })
    flush()
    fireEvent.pointerUp(window, { pointerId: 3, pointerType: 'mouse', clientX: 165 })
    await Promise.resolve()
    flush()

    expect(index()).toBe(2)
    expect(scrollToCalls).toEqual([
      { options: { left: 800, behavior: 'smooth' }, snapType: 'none' },
    ])
    expect(viewport.style.scrollSnapType).toBe('x mandatory')

    // 4. Ignored controlled drag: reconciles back to slide 2 with scroll-snap off until scrollTo runs
    mode = 'ignore'
    scrollToCalls.length = 0
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 4, pointerType: 'mouse', clientX: 100 })
    fireEvent.pointerMove(window, { pointerId: 4, pointerType: 'mouse', clientX: 165 })
    flush()
    fireEvent.pointerUp(window, { pointerId: 4, pointerType: 'mouse', clientX: 165 })
    await Promise.resolve()
    await Promise.resolve()
    flush()

    expect(index()).toBe(2)
    expect(scrollToCalls).toEqual([
      { options: { left: 800, behavior: 'smooth' }, snapType: 'none' },
    ])
    expect(viewport.scrollLeft).toBe(800)
    expect(viewport.style.scrollSnapType).toBe('x mandatory')
  })

  it('uses instant scroll under prefers-reduced-motion and ignores native touch pointerdown', () => {
    const origMatchMedia = window.matchMedia
    window.matchMedia = vi.fn<typeof window.matchMedia>().mockReturnValue({
      matches: true,
      addEventListener: vi.fn<() => void>(),
      removeEventListener: vi.fn<() => void>(),
    } as unknown as MediaQueryList)

    try {
      const onIndexChange = vi.fn<OnIndexChange>()
      render(() => (
        <Carousel.Root aria-label="Reduced motion drag" onIndexChange={onIndexChange}>
          <Carousel.Viewport data-testid="viewport">
            <Carousel.Track>
              <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
              <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
            </Carousel.Track>
          </Carousel.Viewport>
        </Carousel.Root>
      ))
      flush()

      const viewport = screen.getByTestId('viewport')
      const slides = [screen.getByTestId('slide-0'), screen.getByTestId('slide-1')]
      mockHorizontalLayout(viewport, slides, 400)

      const scrollToSpy = vi.fn<(options?: ScrollToOptions | number) => void>((options) => {
        if (typeof options === 'object' && options !== null && typeof options.left === 'number') {
          viewport.scrollLeft = options.left
        }
      })
      viewport.scrollTo = scrollToSpy

      // Native touch pointerdown is ignored by mouse drag handlers
      fireEvent.pointerDown(viewport, {
        button: 0,
        pointerId: 10,
        pointerType: 'touch',
        clientX: 200,
      })
      fireEvent.pointerMove(window, { pointerId: 10, pointerType: 'touch', clientX: 100 })
      flush()
      expect(viewport.getAttribute('data-dragging')).toBeNull()
      expect(viewport.scrollLeft).toBe(0)

      // Mouse threshold drag uses instant behavior under reduced motion
      fireEvent.pointerDown(viewport, {
        button: 0,
        pointerId: 11,
        pointerType: 'mouse',
        clientX: 200,
      })
      fireEvent.pointerMove(window, { pointerId: 11, pointerType: 'mouse', clientX: 135 })
      fireEvent.pointerUp(window, { pointerId: 11, pointerType: 'mouse', clientX: 135 })
      flush()

      expect(scrollToSpy).toHaveBeenCalledWith({ left: 400, behavior: 'instant' })
      expect(onIndexChange).toHaveBeenCalledTimes(1)
    } finally {
      window.matchMedia = origMatchMedia
    }
  })

  it('loops seamlessly in the same scroll direction via CSS order without rewinding', async () => {
    const [loopEnabled, setLoopEnabled] = createSignal(true)
    render(() => (
      <Carousel.Root aria-label="Looping" loop={loopEnabled()}>
        <Carousel.Viewport data-testid="viewport">
          <Carousel.Track>
            <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
            <Carousel.Item data-testid="slide-2">Slide 3</Carousel.Item>
            <Carousel.Item data-testid="slide-3">Slide 4</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
        <Carousel.Previous>Prev</Carousel.Previous>
        <Carousel.Next>Next</Carousel.Next>
      </Carousel.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const slides = [
      screen.getByTestId('slide-0'),
      screen.getByTestId('slide-1'),
      screen.getByTestId('slide-2'),
      screen.getByTestId('slide-3'),
    ]
    mockOrderedHorizontalLayout(viewport, slides, 400)

    const scrollDirections: Array<'forward' | 'backward'> = []
    viewport.scrollTo = vi.fn<(options?: ScrollToOptions | number) => void>((options) => {
      if (typeof options === 'object' && options !== null && typeof options.left === 'number') {
        scrollDirections.push(options.left > viewport.scrollLeft ? 'forward' : 'backward')
        viewport.scrollLeft = options.left
      }
    })

    await Promise.resolve()
    flush()

    // On mount with loop=true, slide 0 is recentered with slides on both sides
    expect(viewport.scrollLeft).toBeGreaterThanOrEqual(400)
    expect(slides[0]!.getAttribute('data-active')).toBe('')

    const nextBtn = screen.getByRole('button', { name: 'Next' })
    const prevBtn = screen.getByRole('button', { name: 'Prev' })

    // Step forward through all 4 slides and wrap from Slide 4 -> Slide 1 in the SAME forward direction
    for (let step = 0; step < 4; step += 1) {
      fireEvent.click(nextBtn)
      viewport.dispatchEvent(new Event('scrollend'))
      flush()
    }

    expect(slides[0]!.getAttribute('data-active')).toBe('')
    expect(scrollDirections).toEqual(['forward', 'forward', 'forward', 'forward'])

    // Step backward from Slide 1 -> Slide 4 in the SAME backward direction
    scrollDirections.length = 0
    fireEvent.click(prevBtn)
    viewport.dispatchEvent(new Event('scrollend'))
    flush()

    expect(slides[3]!.getAttribute('data-active')).toBe('')
    expect(scrollDirections).toEqual(['backward'])

    // Disabling loop clears CSS order and keeps Slide 4 aligned
    setLoopEnabled(false)
    flush()
    await Promise.resolve()
    flush()
    expect(slides.every((slide) => slide.style.order === '')).toBe(true)
    expect(slides[3]!.getAttribute('data-active')).toBe('')
  })

  async function setupLoopDrag() {
    const [step, setStep] = createSignal(1)
    const onIndexChange = vi.fn<OnIndexChange>()
    render(() => (
      <Carousel.Root aria-label="Loop drag" step={step()} loop onIndexChange={onIndexChange}>
        <Carousel.Viewport data-testid="viewport">
          <Carousel.Track>
            <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
            <Carousel.Item data-testid="slide-2">Slide 3</Carousel.Item>
            <Carousel.Item data-testid="slide-3">Slide 4</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
        <Carousel.IndicatorGroup>
          <For each={[0, 1, 2, 3]}>
            {(i) => <Carousel.Indicator index={i} data-testid={`dot-${i}`} />}
          </For>
        </Carousel.IndicatorGroup>
        <Carousel.Next>Forward</Carousel.Next>
        <Carousel.Previous>Back</Carousel.Previous>
      </Carousel.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const slides = [
      screen.getByTestId('slide-0'),
      screen.getByTestId('slide-1'),
      screen.getByTestId('slide-2'),
      screen.getByTestId('slide-3'),
    ]
    mockOrderedHorizontalLayout(viewport, slides, 400)

    const scrollTargets: Array<{ from: number; to: number }> = []
    viewport.scrollTo = vi.fn<(options?: ScrollToOptions | number) => void>((options) => {
      if (typeof options === 'object' && options !== null && typeof options.left === 'number') {
        scrollTargets.push({ from: viewport.scrollLeft, to: options.left })
        viewport.scrollLeft = options.left
      }
    })

    await Promise.resolve()
    flush()

    return { viewport, slides, onIndexChange, scrollTargets, setStep }
  }

  it.each(['Forward', 'Back'])(
    'preserves every step across laps on repeated %s clicks',
    async (label) => {
      const { viewport, slides } = await setupLoopDrag()
      Object.defineProperty(viewport, 'getClientRects', {
        value: () => [viewport.getBoundingClientRect()],
      })
      const button = screen.getByText(label)
      const sign = label === 'Forward' ? 1 : -1
      let frame: FrameRequestCallback | undefined
      vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
        frame = callback
        return 1
      })
      // Simulate the browser applying each scroll position synchronously.
      viewport.scrollTo = ((options: ScrollToOptions) => {
        if (options.behavior === 'instant') {
          viewport.scrollLeft = options.left ?? 0
        }
      }) as typeof viewport.scrollTo
      let now = performance.now()
      let distance = 0
      const advance = () => {
        const before = slides[0]!.getBoundingClientRect().left
        const tick = frame
        frame = undefined
        now += 16
        tick?.(now)
        viewport.dispatchEvent(new Event('scrollend'))
        const delta = sign * (before - slides[0]!.getBoundingClientRect().left)
        const travel = delta - Math.round(delta / 1600) * 1600
        expect(travel).toBeGreaterThanOrEqual(-0.01)
        distance += travel
      }
      for (let i = 0; i < 11; i++) {
        fireEvent.click(button)
        if (i > 0) {
          advance()
        }
      }
      for (let i = 0; i < 150; i++) {
        if (!frame) {
          break
        }
        advance()
      }
      flush()
      expect(frame).toBeUndefined()
      expect(distance).toBeCloseTo(11 * 400)
      expect(slides[sign === 1 ? 3 : 1]!.getBoundingClientRect().left).toBe(0)
      expect(viewport.style.scrollSnapType).toBe('x mandatory')
    },
  )

  it('discards queued arrow destinations when a pointer takes over', async () => {
    const { viewport, slides } = await setupLoopDrag()
    Object.defineProperty(viewport, 'getClientRects', {
      value: () => [viewport.getBoundingClientRect()],
    })
    const cancel = vi.spyOn(window, 'cancelAnimationFrame')
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42)
    viewport.scrollTo = ((options: ScrollToOptions) => {
      if (options.behavior === 'instant') {
        viewport.scrollLeft = options.left ?? 0
      }
    }) as typeof viewport.scrollTo
    fireEvent.click(screen.getByText('Forward'))
    fireEvent.click(screen.getByText('Forward'))
    fireEvent.click(screen.getByText('Forward'))
    expect(slides[3]!.hasAttribute('data-active')).toBe(true)
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
    fireEvent.pointerDown(viewport, { ...pointer, clientX: 200 })
    expect(cancel).toHaveBeenCalledWith(42)
    fireEvent.pointerMove(window, { ...pointer, clientX: 110 })
    fireEvent.pointerUp(window, { ...pointer, clientX: 110 })
    flush()
    expect(slides[1]!.hasAttribute('data-active')).toBe(true)
  })

  it('moves a loop immediately without reordering slides while the drag fits', async () => {
    const { viewport, slides } = await setupLoopDrag()
    Object.defineProperty(viewport, 'getClientRects', {
      value: () => [viewport.getBoundingClientRect()],
    })
    const position = viewport.scrollLeft
    const order = slides.map((slide) => slide.style.order)
    const reads = slides.map((slide) => vi.spyOn(slide, 'getBoundingClientRect'))
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
    fireEvent.pointerDown(viewport, { ...pointer, clientX: 150 })
    for (const x of [144, 135, 116, 151, 165]) {
      fireEvent.pointerMove(window, { ...pointer, clientX: x })
      fireEvent.scroll(viewport)
      expect(viewport.scrollLeft).toBe(position + 150 - x)
      for (const read of reads) {
        expect(read).not.toHaveBeenCalled()
      }
      expect(slides.map((slide) => slide.style.order)).toEqual(order)
    }
    fireEvent.pointerCancel(window, pointer)
  })

  it.each(['mouse', 'pen'])(
    'preserves overshoot and snaps to the nearest slide after a lap with %s',
    async (pointerType) => {
      const { viewport, slides, scrollTargets, onIndexChange } = await setupLoopDrag()
      let position = viewport.scrollLeft
      Object.defineProperty(viewport, 'scrollLeft', {
        configurable: true,
        get: () => position,
        set: (value: number) => {
          position = Math.max(0, Math.min(value, 1200))
        },
      })
      const pointer = { pointerId: 1, pointerType, isPrimary: true }
      fireEvent.pointerDown(viewport, { ...pointer, button: 0, clientX: 100 })
      fireEvent.pointerMove(window, { ...pointer, clientX: -350 })
      expect(slides[1]!.getBoundingClientRect().left).toBe(-50)
      for (let distance = 500; distance <= 1550; distance += 50) {
        fireEvent.pointerMove(window, { ...pointer, clientX: 100 - distance })
        const index = Math.round(distance / 400) % 4
        expect(slides[index]!.getBoundingClientRect().left).toBe(
          Math.round(distance / 400) * 400 - distance,
        )
      }
      fireEvent.pointerUp(window, { ...pointer, clientX: -1450 })
      flush()
      expect(scrollTargets[0]!.to - scrollTargets[0]!.from).toBe(50)
      expect(onIndexChange).not.toHaveBeenCalled()
    },
  )

  it('rotates CSS order during continuous pointer drag across the loop boundary', async () => {
    const { viewport, slides, scrollTargets, onIndexChange } = await setupLoopDrag()
    // Drag backward (right) from Slide 1 (index 0) -> wraps to Slide 4 (index 3) in backward direction
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 1, pointerType: 'mouse', clientX: 100 })
    fireEvent.pointerMove(window, { pointerId: 1, pointerType: 'mouse', clientX: 200 })
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'mouse', clientX: 200 })
    viewport.dispatchEvent(new Event('scrollend'))
    flush()

    expect(slides[3]!.getAttribute('data-active')).toBe('')
    expect(onIndexChange).toHaveBeenLastCalledWith(
      3,
      expect.objectContaining({ reason: 'pointer' }),
    )
    expect(scrollTargets[0]!.to).toBeLessThan(scrollTargets[0]!.from)

    // Now on Slide 4 (index 3), drag forward (left) -> wraps to Slide 1 (index 0) in forward direction
    scrollTargets.length = 0
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 2, pointerType: 'mouse', clientX: 300 })
    fireEvent.pointerMove(window, { pointerId: 2, pointerType: 'mouse', clientX: 180 })
    fireEvent.pointerUp(window, { pointerId: 2, pointerType: 'mouse', clientX: 180 })
    viewport.dispatchEvent(new Event('scrollend'))
    flush()

    expect(slides[0]!.getAttribute('data-active')).toBe('')
    expect(onIndexChange).toHaveBeenLastCalledWith(
      0,
      expect.objectContaining({ reason: 'pointer' }),
    )
    expect(scrollTargets[0]!.to).toBeGreaterThan(scrollTargets[0]!.from)
  })

  it('keeps the active slide aligned when a larger step disables seamless rotation', async () => {
    const { slides, setStep, onIndexChange } = await setupLoopDrag()
    setStep(2)
    flush()
    await Promise.resolve()
    flush()
    expect(slides[0]!.getBoundingClientRect().left).toBe(0)
    expect(slides.every((slide) => !slide.style.order)).toBe(true)
    expect(onIndexChange).not.toHaveBeenCalled()
  })

  it('leaves modified keys and nested composite navigation alone', async () => {
    const { viewport, slides, onIndexChange } = await setupLoopDrag()
    expect(fireEvent.keyDown(viewport, { key: 'ArrowLeft', altKey: true })).toBe(true)
    const slider = document.createElement('div')
    slider.setAttribute('role', 'slider')
    slides[0]!.append(slider)
    expect(fireEvent.keyDown(slider, { key: 'End' })).toBe(true)
    expect(onIndexChange).not.toHaveBeenCalled()
  })

  it.each(['touchend', 'touchcancel'])(
    'previews native loop scrolling before %s and makes room for another swipe',
    async (end) => {
      const { viewport, slides, onIndexChange, scrollTargets } = await setupLoopDrag()
      const first = screen.getByTestId('dot-0')
      const second = screen.getByTestId('dot-1')
      const start = viewport.scrollLeft
      fireEvent.touchStart(viewport)
      viewport.scrollLeft = start + 260
      fireEvent.scroll(viewport)
      flush()
      expect(first.hasAttribute('data-active')).toBe(false)
      expect(second.getAttribute('aria-current')).toBe('true')
      expect(slides[0]!.hasAttribute('data-active')).toBe(true)
      fireEvent.touchEnd(viewport, { touches: [] })
      scrollTargets.length = 0
      const left = slides[1]!.getBoundingClientRect().left
      fireEvent.touchStart(viewport)
      flush()
      expect(scrollTargets).toEqual([])
      expect(viewport.style.scrollSnapType).toBe('x mandatory')
      expect(viewport.scrollLeft).toBeLessThan(start + 260)
      expect(slides[1]!.getBoundingClientRect().left).toBe(left)
      viewport.scrollLeft += left
      viewport.dispatchEvent(new Event('scrollend'))
      expect(onIndexChange).not.toHaveBeenCalled()
      fireEvent(viewport, new TouchEvent(end, { touches: [] }))
      viewport.dispatchEvent(new Event('scrollend'))
      flush()
      expect(onIndexChange).toHaveBeenCalledTimes(1)
      expect(onIndexChange).toHaveBeenCalledWith(1, expect.objectContaining({ reason: 'scroll' }))
      expect(second.hasAttribute('data-active')).toBe(true)
    },
  )

  it('updates indicators while dragging and restores selection on cancellation', async () => {
    const { viewport, onIndexChange } = await setupLoopDrag()
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
    fireEvent.pointerDown(viewport, { ...pointer, clientX: 320 })
    fireEvent.pointerMove(window, { ...pointer, clientX: 60 })
    fireEvent.scroll(viewport)
    flush()
    expect(screen.getByTestId('dot-1').hasAttribute('data-active')).toBe(true)
    fireEvent.pointerCancel(window, pointer)
    flush()
    expect(screen.getByTestId('dot-0').hasAttribute('data-active')).toBe(true)
    expect(onIndexChange).not.toHaveBeenCalled()
  })

  it.each(['a', 'button'])('leaves touch scrolling from <%s> to the browser', async (tag) => {
    const { viewport, slides, onIndexChange } = await setupLoopDrag()
    const target = document.createElement(tag)
    if (tag === 'a') {
      target.setAttribute('href', '#')
    }
    slides[0]!.append(target)
    const click = vi.fn<(event: Event) => void>((event) => event.preventDefault())
    target.addEventListener('click', click)
    const pointer = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 }
    fireEvent.pointerDown(target, { ...pointer, clientX: 200 })
    fireEvent.pointerUp(window, { ...pointer, clientX: 200 })
    fireEvent.click(target)
    expect(click).toHaveBeenCalledTimes(1)
    fireEvent.pointerDown(target, { ...pointer, clientX: 200 })
    fireEvent.pointerMove(window, { ...pointer, clientX: 40 })
    expect(viewport.style.touchAction).toBeFalsy()
    expect(viewport.hasAttribute('data-dragging')).toBe(false)
    expect(onIndexChange).not.toHaveBeenCalled()
    fireEvent.pointerCancel(window, pointer)
    viewport.scrollLeft += 400
    fireEvent.scroll(viewport)
    viewport.dispatchEvent(new Event('scrollend'))
    expect(onIndexChange).toHaveBeenCalledWith(1, expect.objectContaining({ reason: 'scroll' }))
  })

  it.each(['mouse', 'pen'])(
    'returns to the committed slide after %s cancellation',
    async (pointerType) => {
      const { viewport, slides, onIndexChange } = await setupLoopDrag()
      const pointer = { pointerId: 1, pointerType, isPrimary: true }
      fireEvent.pointerDown(viewport, { ...pointer, button: 0, clientX: 200 })
      fireEvent.pointerMove(window, { ...pointer, clientX: 100 })
      fireEvent.pointerCancel(window, { ...pointer, clientX: 100 })
      expect(onIndexChange).not.toHaveBeenCalled()
      expect(viewport.hasAttribute('data-dragging')).toBe(false)
      expect(slides[0]!.getBoundingClientRect().left).toBe(0)
    },
  )

  it.each(['hidden', 'display'])('skips and restores slides toggled by %s', async (mode) => {
    const { viewport, slides } = await setupLoopDrag()
    const slide = slides[1]!
    if (mode === 'hidden') {
      slide.hidden = true
    } else {
      slide.style.display = 'none'
    }
    await Promise.resolve()
    flush()
    await Promise.resolve()
    flush()
    expect(slide.hasAttribute('data-index')).toBe(false)
    fireEvent.keyDown(viewport, { key: 'ArrowRight' })
    expect(slides[2]!.hasAttribute('data-active')).toBe(true)
    slide.hidden = false
    slide.style.display = ''
    await Promise.resolve()
    flush()
    expect(slide.getAttribute('data-index')).toBe('1')
  })
})

it.each(['mouse', 'touch'])(
  'keeps consecutive %s loop flicks advancing before the previous snap completes',
  async (device) => {
    const complete = vi.fn<(index: number) => void>()
    render(() => (
      <Carousel.Root loop onIndexChangeComplete={complete}>
        <Carousel.Viewport data-testid="fast">
          <Carousel.Track>
            <For each={[0, 1, 2, 3]}>
              {(i) => <Carousel.Item data-testid={`fast-${i}`}>{i}</Carousel.Item>}
            </For>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))
    const viewport = screen.getByTestId('fast')
    const slides = [0, 1, 2, 3].map((i) => screen.getByTestId(`fast-${i}`))
    mockOrderedHorizontalLayout(viewport, slides, 400)
    await Promise.resolve()
    flush()
    Object.defineProperty(viewport, 'getClientRects', {
      value: () => [viewport.getBoundingClientRect()],
    })
    let frame: FrameRequestCallback | undefined
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frame = cb
      return 1
    })
    const calls: Array<ScrollToOptions> = []
    viewport.scrollTo = ((options: ScrollToOptions) => {
      calls.push(options)
      viewport.scrollLeft = options.left ?? 0
    }) as typeof viewport.scrollTo
    const down = (pointerId: number) => {
      if (device === 'touch') {
        fireEvent.touchStart(viewport, { touches: [{ clientX: 300, clientY: 50 }] })
        return () => {
          viewport.scrollLeft += 70
          fireEvent.scroll(viewport)
          fireEvent.touchEnd(viewport, {
            touches: [],
            changedTouches: [{ clientX: 230, clientY: 50 }],
          })
          viewport.dispatchEvent(new Event('scrollend'))
          flush()
        }
      }
      const pointer = { pointerId, pointerType: 'mouse', button: 0, isPrimary: true }
      fireEvent.pointerDown(viewport, { ...pointer, clientX: 300 })
      return () => {
        fireEvent.pointerMove(window, { ...pointer, clientX: 230 })
        fireEvent.pointerUp(window, { ...pointer, clientX: 230 })
        viewport.dispatchEvent(new Event('scrollend'))
        flush()
      }
    }
    const firstRelease = down(1)
    firstRelease()
    expect(slides[1]!.hasAttribute('data-active')).toBe(true)

    const left = slides[0]!.getBoundingClientRect().left
    const secondRelease = down(2)
    expect(calls).toEqual([])
    expect(slides[0]!.getBoundingClientRect().left).toBe(left)
    expect(viewport.style.scrollSnapType).toBe('none')
    viewport.dispatchEvent(new Event('scrollend'))
    expect(complete).not.toHaveBeenCalled()
    secondRelease()
    expect(slides[2]!.hasAttribute('data-active')).toBe(true)
    expect(complete).not.toHaveBeenCalled()
    // Queue a full extra lap without letting any animation frame run.
    for (let id = 3; id <= 6; id++) {
      down(id)()
    }
    let now = performance.now()
    // The compositor can finish panning after touchend, before the first frame.
    const latePan = device === 'touch' ? 120 : 0
    viewport.scrollLeft += latePan
    let distance = 6 * 70 + latePan
    for (let i = 0; i < 120; i++) {
      if (!frame) {
        break
      }
      const before = slides[0]!.getBoundingClientRect().left
      const tick: FrameRequestCallback = frame
      frame = undefined
      now += 16
      tick(now)
      const delta = before - slides[0]!.getBoundingClientRect().left
      const travel = delta - Math.round(delta / 1600) * 1600
      expect(travel).toBeGreaterThanOrEqual(-0.01)
      distance += travel
    }
    expect(distance).toBeCloseTo(6 * 400)
    viewport.dispatchEvent(new Event('scrollend'))
    flush()
    await Promise.resolve()
    expect(complete).toHaveBeenCalledTimes(1)
    expect(complete).toHaveBeenCalledWith(2)
    expect(slides[2]!.getBoundingClientRect().left).toBe(0)
  },
)

it('preserves scroll-snap-type when disabled toggles during a pointer press below the drag threshold', () => {
  const [disabled, setDisabled] = createSignal(false)
  render(() => (
    <Carousel.Root disabled={disabled()}>
      <Carousel.Viewport data-testid="viewport">
        <Carousel.Item>Slide 1</Carousel.Item>
        <Carousel.Item>Slide 2</Carousel.Item>
      </Carousel.Viewport>
    </Carousel.Root>
  ))
  flush()

  const viewport = screen.getByTestId('viewport')
  expect(viewport.style.scrollSnapType).toBe('x mandatory')

  fireEvent.pointerDown(viewport, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 100 })
  setDisabled(true)
  flush()

  expect(viewport.style.scrollSnapType).toBe('x mandatory')
})
