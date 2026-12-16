import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Carousel } from '../index'

function mockCarouselGeometry(viewport: HTMLDivElement, slides: Array<HTMLElement>, width = 400) {
  let scrollLeft = 0
  const scrollToSpy = vi.fn<(...args: Array<any>) => void>((options?: ScrollToOptions | number) => {
    if (typeof options === 'number') {
      scrollLeft = options
    } else if (options && typeof options.left === 'number') {
      scrollLeft = options.left
    }
  })

  Object.defineProperty(viewport, 'clientWidth', { value: width, configurable: true })
  Object.defineProperty(viewport, 'scrollWidth', {
    value: width * slides.length,
    configurable: true,
  })
  Object.defineProperty(viewport, 'scrollLeft', {
    get: () => scrollLeft,
    set: (v: number) => {
      scrollLeft = v
    },
    configurable: true,
  })
  viewport.scrollTo = scrollToSpy as unknown as typeof viewport.scrollTo
  viewport.getBoundingClientRect = () =>
    ({
      left: 0,
      right: width,
      top: 0,
      bottom: 200,
      width,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect

  slides.forEach((slide, idx) => {
    Object.defineProperty(slide, 'offsetLeft', { value: idx * width, configurable: true })
    Object.defineProperty(slide, 'offsetWidth', { value: width, configurable: true })
    slide.getBoundingClientRect = () =>
      ({
        left: idx * width - scrollLeft,
        right: (idx + 1) * width - scrollLeft,
        top: 0,
        bottom: 200,
        width,
        height: 200,
        x: idx * width - scrollLeft,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect
  })

  return {
    scrollToSpy,
    getScrollLeft: () => scrollLeft,
    setScrollLeft: (v: number) => {
      scrollLeft = v
    },
  }
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  flush()
}

describe('carousel controlled index reconciliation (F6)', () => {
  it('reconciles viewport back to committed controlled index when parent ignores onIndexChange via scrollend and drag', async () => {
    const onIndexChange = vi.fn<(...args: Array<any>) => void>()
    render(() => (
      <Carousel.Root index={0} onIndexChange={onIndexChange} draggable>
        <Carousel.Viewport data-testid="vp">
          <Carousel.Track>
            <Carousel.Item data-testid="s0">Slide 0</Carousel.Item>
            <Carousel.Item data-testid="s1">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="s2">Slide 2</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))
    flush()

    const viewport = screen.getByTestId('vp') as HTMLDivElement
    const slides = [screen.getByTestId('s0'), screen.getByTestId('s1'), screen.getByTestId('s2')]
    const geo = mockCarouselGeometry(viewport, slides)

    // 1. User scrolls to slide 1 and scrollend fires; parent ignores onIndexChange
    geo.setScrollLeft(400)
    fireEvent(viewport, new Event('scrollend'))
    await flushMicrotasks()

    expect(onIndexChange).toHaveBeenCalledTimes(1)
    expect(onIndexChange.mock.calls[0]?.[0]).toBe(1)
    expect(geo.getScrollLeft()).toBe(0)
    expect(slides[0]!.hasAttribute('data-in-view')).toBe(true)
    expect(slides[1]!.hasAttribute('data-in-view')).toBe(false)

    // Programmatic snap-back scrollend does not emit duplicate onIndexChange
    fireEvent(viewport, new Event('scrollend'))
    await flushMicrotasks()
    expect(onIndexChange).toHaveBeenCalledTimes(1)

    // 2. User drags to slide 1; parent ignores onIndexChange -> snaps back to 0
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 1, pointerType: 'mouse', clientX: 300 })
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 100 })
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 100 })
    await flushMicrotasks()

    expect(onIndexChange).toHaveBeenCalledTimes(2)
    expect(onIndexChange.mock.calls[1]?.[0]).toBe(1)
    expect(geo.getScrollLeft()).toBe(0)
  })

  it('preserves accepted synchronous updates, explicit cancellation, and delayed parent updates', async () => {
    const [index, setIndex] = createSignal(0)
    let mode: 'accept' | 'cancel' | 'delay' = 'accept'
    const onIndexChange = vi.fn<(...args: Array<any>) => void>(
      (next: number, details: { cancel: () => void }) => {
        if (mode === 'accept') {
          setIndex(next)
        } else if (mode === 'cancel') {
          details.cancel()
        } else {
          setTimeout(() => setIndex(next), 10)
        }
      },
    )

    render(() => (
      <Carousel.Root index={index()} onIndexChange={onIndexChange}>
        <Carousel.Viewport data-testid="vp">
          <Carousel.Track>
            <Carousel.Item data-testid="s0">Slide 0</Carousel.Item>
            <Carousel.Item data-testid="s1">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="s2">Slide 2</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))
    flush()

    const viewport = screen.getByTestId('vp') as HTMLDivElement
    const slides = [screen.getByTestId('s0'), screen.getByTestId('s1'), screen.getByTestId('s2')]
    const geo = mockCarouselGeometry(viewport, slides)

    // Accepted synchronous update stays at slide 1
    geo.setScrollLeft(400)
    fireEvent(viewport, new Event('scrollend'))
    await flushMicrotasks()
    expect(index()).toBe(1)
    expect(geo.getScrollLeft()).toBe(400)

    // Explicit cancel snaps back to slide 1
    mode = 'cancel'
    geo.setScrollLeft(800)
    fireEvent(viewport, new Event('scrollend'))
    await flushMicrotasks()
    expect(index()).toBe(1)
    expect(geo.getScrollLeft()).toBe(400)
    fireEvent(viewport, new Event('scrollend'))

    // Delayed parent update reconciles to 1 first, then scrolls to 2 once parent commits
    mode = 'delay'
    geo.setScrollLeft(800)
    fireEvent(viewport, new Event('scrollend'))
    await flushMicrotasks()
    expect(index()).toBe(1)
    expect(geo.getScrollLeft()).toBe(400)

    await new Promise<void>((resolve) => {
      setTimeout(resolve, 25)
    })
    flush()
    expect(index()).toBe(2)
    expect(geo.getScrollLeft()).toBe(800)
  })

  it('aborts queued smooth scroll on same-task 0->1->0 controlled round-trip without false onIndexChange', async () => {
    const [index, setIndex] = createSignal(0)
    let acceptUpdates = true
    const onIndexChange = vi.fn<(...args: Array<any>) => void>((next: number) => {
      if (acceptUpdates) {
        setIndex(next)
      }
    })

    render(() => (
      <Carousel.Root index={index()} onIndexChange={onIndexChange}>
        <Carousel.Viewport data-testid="vp">
          <Carousel.Track>
            <Carousel.Item data-testid="s0">Slide 0</Carousel.Item>
            <Carousel.Item data-testid="s1">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="s2">Slide 2</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))
    flush()

    const viewport = screen.getByTestId('vp') as HTMLDivElement
    const slides = [screen.getByTestId('s0'), screen.getByTestId('s1'), screen.getByTestId('s2')]
    const geo = mockCarouselGeometry(viewport, slides)

    // Simulate Chromium async smooth scroll: scrollTo queues a target offset rather than moving immediately.
    let queuedTarget: number | null = null
    const asyncScrollTo = vi.fn<(...args: Array<any>) => void>(
      (options?: ScrollToOptions | number) => {
        const target =
          typeof options === 'number'
            ? options
            : options && typeof options.left === 'number'
              ? options.left
              : 0
        queuedTarget = target
      },
    )
    viewport.scrollTo = asyncScrollTo as unknown as typeof viewport.scrollTo

    // Same-task 0 -> 1 -> 0 while physical scrollLeft is still 0 (parent accepts onIndexChange)
    setIndex(1)
    flush()
    expect(asyncScrollTo).toHaveBeenCalledTimes(1)
    expect(queuedTarget).toBe(400)
    expect(geo.getScrollLeft()).toBe(0)

    setIndex(0)
    flush()
    // Must not take the early offset shortcut while a programmatic smooth scroll is active
    expect(asyncScrollTo).toHaveBeenCalledTimes(2)
    expect(queuedTarget).toBe(0)

    // Settle the latest queued scroll target
    geo.setScrollLeft(queuedTarget ?? 0)
    fireEvent(viewport, new Event('scroll'))
    fireEvent(viewport, new Event('scrollend'))
    await flushMicrotasks()

    expect(index()).toBe(0)
    expect(geo.getScrollLeft()).toBe(0)
    expect(onIndexChange).not.toHaveBeenCalled()

    // Repeat with parent ignoring onIndexChange
    acceptUpdates = false
    setIndex(1)
    flush()
    expect(queuedTarget).toBe(400)
    setIndex(0)
    flush()
    expect(queuedTarget).toBe(0)

    geo.setScrollLeft(queuedTarget ?? 0)
    fireEvent(viewport, new Event('scroll'))
    fireEvent(viewport, new Event('scrollend'))
    await flushMicrotasks()

    expect(index()).toBe(0)
    expect(geo.getScrollLeft()).toBe(0)
    expect(onIndexChange).not.toHaveBeenCalled()
  })
})
