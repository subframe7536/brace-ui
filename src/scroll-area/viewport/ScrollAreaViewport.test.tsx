import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { SCROLL_TIMEOUT } from '../constants'
import {
  ScrollArea,
  ScrollAreaContentDataAttributes,
  ScrollAreaScrollbarCssVars,
  ScrollAreaViewportCssVars,
  ScrollAreaViewportDataAttributes,
} from '../index'

function mockScrollMetrics(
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

describe('<ScrollArea.Viewport />', () => {
  it('defers viewport layout reads until a hidden ancestor is revealed', async () => {
    let visible = false
    const height = vi.fn<() => number>(() => 400)
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport
          data-testid="viewport"
          ref={(el) => {
            Object.defineProperty(el, 'checkVisibility', { value: () => visible })
            Object.defineProperty(el, 'scrollHeight', { get: height })
          }}
        />
      </ScrollArea.Root>
    ))
    await Promise.resolve()
    flush()
    expect(height).not.toHaveBeenCalled()
    visible = true
    fireEvent.scroll(screen.getByTestId('viewport'))
    expect(height).toHaveBeenCalled()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('renders without role="presentation", applies disable-scrollbar class, and sets overflow: scroll', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" class="custom-vp" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    expect(viewport.tagName).toBe('DIV')
    expect(viewport.hasAttribute('role')).toBe(false)
    expect(viewport.classList.contains('base-ui-disable-scrollbar')).toBe(true)
    expect(viewport.classList.contains('custom-vp')).toBe(true)
    expect(viewport.style.overflow).toBe('scroll')
  })

  it('sets tabindex="-1" when not scrollable and switches to "0" when vertical overflow exists', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    expect(viewport.getAttribute('tabindex')).toBe('-1')

    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 600,
    })
    fireEvent.scroll(viewport)
    flush()

    expect(viewport.getAttribute('tabindex')).toBe('0')
  })

  it('sets tabindex="0" when only horizontal overflow exists', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 500,
      scrollHeight: 200,
    })
    fireEvent.scroll(viewport)
    flush()

    expect(viewport.getAttribute('tabindex')).toBe('0')
  })

  it('allows overriding tabindex via props', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport tabindex={0} data-testid="viewport" />
      </ScrollArea.Root>
    ))

    expect(screen.getByTestId('viewport').getAttribute('tabindex')).toBe('0')
  })

  it('forwards ref callback to the viewport DOM element', () => {
    let capturedRef: HTMLDivElement | undefined
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport
          data-testid="viewport"
          ref={(el) => {
            capturedRef = el
          }}
        />
      </ScrollArea.Root>
    ))

    expect(capturedRef).toBe(screen.getByTestId('viewport'))
  })

  it('assigns unique data-id values ending in -viewport across simultaneous instances', () => {
    render(() => (
      <>
        <ScrollArea.Root>
          <ScrollArea.Viewport data-testid="viewport-1" />
        </ScrollArea.Root>
        <ScrollArea.Root>
          <ScrollArea.Viewport data-testid="viewport-2" />
        </ScrollArea.Root>
      </>
    ))

    const dataId1 = screen.getByTestId('viewport-1').getAttribute('data-id')
    const dataId2 = screen.getByTestId('viewport-2').getAttribute('data-id')
    expect(dataId1).toBeTruthy()
    expect(dataId2).toBeTruthy()
    expect(dataId1?.endsWith('-viewport')).toBe(true)
    expect(dataId2?.endsWith('-viewport')).toBe(true)
    expect(dataId1).not.toBe(dataId2)
  })

  it('updates overflow CSS variables and data attributes on scroll and ResizeObserver', () => {
    const observers = new Set<{ callback: ResizeObserverCallback; instance: ResizeObserver }>()
    const originalRO = window.ResizeObserver

    /* oxlint-disable class-methods-use-this -- mock observer ignores instance state */
    class MockResizeObserver implements ResizeObserver {
      callback: ResizeObserverCallback
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback
      }
      observe(): void {
        observers.add({ callback: this.callback, instance: this })
      }
      unobserve = (): void => {}
      disconnect(): void {
        for (const entry of observers) {
          if (entry.instance === this) {
            observers.delete(entry)
          }
        }
      }
      takeRecords = (): Array<ResizeObserverEntry> => []
    }
    /* oxlint-enable class-methods-use-this */

    window.ResizeObserver = MockResizeObserver

    try {
      render(() => (
        <ScrollArea.Root>
          <ScrollArea.Viewport data-testid="viewport">
            <ScrollArea.Content data-testid="content">Body</ScrollArea.Content>
          </ScrollArea.Viewport>
        </ScrollArea.Root>
      ))

      const viewport = screen.getByTestId('viewport')
      const content = screen.getByTestId('content')

      mockScrollMetrics(viewport, {
        clientWidth: 200,
        clientHeight: 200,
        scrollWidth: 500,
        scrollHeight: 800,
      })

      viewport.scrollTop = 100
      viewport.scrollLeft = 50
      for (const entry of observers) {
        entry.callback([], entry.instance)
      }
      flush()

      expect(
        viewport.style.getPropertyValue(ScrollAreaViewportCssVars.scrollAreaOverflowXStart),
      ).toBe('50px')
      expect(
        viewport.style.getPropertyValue(ScrollAreaViewportCssVars.scrollAreaOverflowXEnd),
      ).toBe('250px')
      expect(
        viewport.style.getPropertyValue(ScrollAreaViewportCssVars.scrollAreaOverflowYStart),
      ).toBe('100px')
      expect(
        viewport.style.getPropertyValue(ScrollAreaViewportCssVars.scrollAreaOverflowYEnd),
      ).toBe('500px')

      expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.hasOverflowX)).toBe(true)
      expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.hasOverflowY)).toBe(true)
      expect(content.hasAttribute(ScrollAreaContentDataAttributes.hasOverflowX)).toBe(true)
      expect(content.hasAttribute(ScrollAreaContentDataAttributes.overflowYStart)).toBe(true)
    } finally {
      window.ResizeObserver = originalRO
    }
  })

  it('computes overflow CSS variables as 0px when content does not overflow', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 200,
    })
    fireEvent.scroll(viewport)
    flush()

    expect(
      viewport.style.getPropertyValue(ScrollAreaViewportCssVars.scrollAreaOverflowXStart),
    ).toBe('0px')
    expect(viewport.style.getPropertyValue(ScrollAreaViewportCssVars.scrollAreaOverflowXEnd)).toBe(
      '0px',
    )
    expect(
      viewport.style.getPropertyValue(ScrollAreaViewportCssVars.scrollAreaOverflowYStart),
    ).toBe('0px')
    expect(viewport.style.getPropertyValue(ScrollAreaViewportCssVars.scrollAreaOverflowYEnd)).toBe(
      '0px',
    )
  })

  it('computes horizontal overflow edges correctly in RTL via DirectionProvider', () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <ScrollArea.Root>
          <ScrollArea.Viewport data-testid="viewport" />
        </ScrollArea.Root>
      </DirectionProvider>
    ))

    const viewport = screen.getByTestId('viewport')
    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 500,
      scrollHeight: 200,
    })

    // In RTL, scrolling toward the inline end uses negative scrollLeft (0 to -300)
    viewport.scrollLeft = -80
    fireEvent.scroll(viewport)
    flush()

    expect(
      viewport.style.getPropertyValue(ScrollAreaViewportCssVars.scrollAreaOverflowXStart),
    ).toBe('80px')
    expect(viewport.style.getPropertyValue(ScrollAreaViewportCssVars.scrollAreaOverflowXEnd)).toBe(
      '220px',
    )
    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.overflowXStart)).toBe(true)
    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.overflowXEnd)).toBe(true)
  })

  it('positions horizontal thumb negatively in RTL when scrolled', () => {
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

    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 1000,
      scrollHeight: 200,
    })
    mockScrollMetrics(scrollbarX, { offsetWidth: 200, offsetHeight: 10 })
    mockScrollMetrics(thumbX, { offsetWidth: 40, offsetHeight: 10 })

    viewport.scrollLeft = -400
    fireEvent.scroll(viewport)
    flush()

    // maxScrollLeft = 800, scrollFromStart = 400 -> ratio 0.5 -> offsetX = 80 -> RTL: -80px
    expect(thumbX.style.transform).toBe('translate3d(-80px, 0px, 0px)')
  })

  it('shrinks thumb during overscroll and resets inline size var when back in bounds', () => {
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

    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 1000,
    })
    mockScrollMetrics(scrollbarY, { offsetWidth: 10, offsetHeight: 200 })
    mockScrollMetrics(thumbY, { offsetWidth: 10, offsetHeight: 40 })

    // Overscroll past top (negative scrollTop)
    viewport.scrollTop = -100
    fireEvent.scroll(viewport)
    flush()

    const overscrollHeight = thumbY.style.getPropertyValue(
      ScrollAreaScrollbarCssVars.scrollAreaThumbHeight,
    )
    expect(overscrollHeight).not.toBe('')
    expect(Number.parseFloat(overscrollHeight)).toBeLessThan(40)

    // Back within bounds
    viewport.scrollTop = 0
    fireEvent.scroll(viewport)
    flush()
    expect(thumbY.style.getPropertyValue(ScrollAreaScrollbarCssVars.scrollAreaThumbHeight)).toBe('')
  })

  it('does not set data-scrolling on programmatic scroll without prior user interaction', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 800,
    })

    viewport.scrollTop = 100
    fireEvent.scroll(viewport)
    flush()

    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.scrolling)).toBe(false)
  })

  it('sets data-scrolling after wheel interaction and clears after SCROLL_TIMEOUT', () => {
    vi.useFakeTimers()

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 800,
    })

    fireEvent.wheel(viewport)
    viewport.scrollTop = 50
    fireEvent.scroll(viewport)
    flush()

    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.scrolling)).toBe(true)

    vi.advanceTimersByTime(SCROLL_TIMEOUT)
    flush()
    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.scrolling)).toBe(false)
  })

  it('sets data-scrolling after keyDown interaction on viewport', () => {
    vi.useFakeTimers()

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 800,
    })

    fireEvent.keyDown(viewport, { key: 'ArrowDown' })
    viewport.scrollTop = 40
    fireEvent.scroll(viewport)
    flush()

    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.scrolling)).toBe(true)
  })

  it('sets data-scrolling after pointerMove interaction on viewport', () => {
    vi.useFakeTimers()

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 800,
    })

    fireEvent.pointerMove(viewport)
    viewport.scrollTop = 60
    fireEvent.scroll(viewport)
    flush()

    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.scrolling)).toBe(true)
  })

  it('resets programmaticScroll flag 100ms after scrolling stops', () => {
    vi.useFakeTimers()

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 800,
    })

    fireEvent.wheel(viewport)
    viewport.scrollTop = 40
    fireEvent.scroll(viewport)
    flush()
    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.scrolling)).toBe(true)

    vi.advanceTimersByTime(SCROLL_TIMEOUT)
    flush()
    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.scrolling)).toBe(false)

    // Subsequent programmatic scroll without interaction should not set data-scrolling
    viewport.scrollTop = 120
    fireEvent.scroll(viewport)
    flush()
    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.scrolling)).toBe(false)
  })

  it('composes user onScroll, onWheel, onPointerMove, onPointerEnter, and onKeyDown handlers', () => {
    const onScroll = vi.fn<(...args: Array<any>) => any>()
    const onWheel = vi.fn<(...args: Array<any>) => any>()
    const onPointerMove = vi.fn<(...args: Array<any>) => any>()
    const onPointerEnter = vi.fn<(...args: Array<any>) => any>()
    const onKeyDown = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport
          data-testid="viewport"
          onScroll={onScroll}
          onWheel={onWheel}
          onPointerMove={onPointerMove}
          onPointerEnter={onPointerEnter}
          onKeyDown={onKeyDown}
        />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    fireEvent.scroll(viewport)
    fireEvent.wheel(viewport)
    fireEvent.pointerMove(viewport)
    fireEvent.pointerEnter(viewport)
    fireEvent.keyDown(viewport, { key: 'PageDown' })

    expect(onScroll).toHaveBeenCalledTimes(1)
    expect(onWheel).toHaveBeenCalledTimes(1)
    expect(onPointerMove).toHaveBeenCalledTimes(1)
    expect(onPointerEnter).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('supports function class and style props receiving ScrollAreaViewportState', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport
          data-testid="viewport"
          class={(state) => (state.hasOverflowY ? 'vp-overflow' : 'vp-fit')}
          style={(state) => ({ padding: state.hasOverflowY ? '10px' : '2px' })}
        />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    expect(viewport.classList.contains('vp-fit')).toBe(true)
    expect(viewport.classList.contains('base-ui-disable-scrollbar')).toBe(true)
    expect(viewport.style.padding).toBe('2px')
    expect(viewport.style.overflow).toBe('scroll')

    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 600,
    })
    fireEvent.scroll(viewport)
    flush()

    expect(viewport.classList.contains('vp-overflow')).toBe(true)
    expect(viewport.style.padding).toBe('10px')
  })

  it('supports function render prop', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport
          render={(props, state) => (
            <main {...props} data-testid="fn-vp" data-overflow-y={String(state.hasOverflowY)} />
          )}
        />
      </ScrollArea.Root>
    ))

    const fnVp = screen.getByTestId('fn-vp')
    expect(fnVp.tagName).toBe('MAIN')
    expect(fnVp.getAttribute('data-overflow-y')).toBe('false')
  })

  it('skips thumb calculation safely when scrollHeight or scrollWidth is 0', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    mockScrollMetrics(viewport, {
      clientWidth: 0,
      clientHeight: 0,
      scrollWidth: 0,
      scrollHeight: 0,
    })
    expect(() => fireEvent.scroll(viewport)).not.toThrow()
    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.hasOverflowY)).toBe(false)
  })

  it('handles user onScroll callback unmounting the viewport without throwing', () => {
    const [mounted, setMounted] = createSignal(true)

    render(() => (
      <ScrollArea.Root>
        <Show when={mounted()}>
          <ScrollArea.Viewport
            data-testid="viewport"
            onScroll={() => {
              setMounted(false)
              flush()
            }}
          />
        </Show>
      </ScrollArea.Root>
    ))

    expect(() => fireEvent.scroll(screen.getByTestId('viewport'))).not.toThrow()
    expect(screen.queryByTestId('viewport')).toBeNull()
  })

  it('handles finite animations finishing inside viewport by recomputing thumb size and position', async () => {
    vi.useFakeTimers()

    let resolveAnimation!: () => void
    const finished = new Promise<void>((resolve) => {
      resolveAnimation = resolve
    })

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" />
        <ScrollArea.Scrollbar data-testid="scrollbar-y" orientation="vertical" keepMounted>
          <ScrollArea.Thumb data-testid="thumb-y" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const scrollbar = screen.getByTestId('scrollbar-y')
    const thumb = screen.getByTestId('thumb-y')

    mockScrollMetrics(scrollbar, { offsetHeight: 200, clientHeight: 200 })
    mockScrollMetrics(thumb, { offsetHeight: 50, clientHeight: 50 })

    viewport.getAnimations = vi.fn<() => Array<Animation>>(() => [
      {
        effect: {
          getTiming: () => ({ duration: 200, iterations: 1 }),
        },
        finished,
      } as unknown as Animation,
    ])

    // Drain initial mount microtasks while viewport has no overflow so only animation completion triggers recomputation.
    await Promise.resolve()
    await Promise.resolve()
    flush()

    const initialThumbHeight = scrollbar.style.getPropertyValue(
      ScrollAreaScrollbarCssVars.scrollAreaThumbHeight,
    )
    const initialThumbTransform = thumb.style.transform
    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.hasOverflowY)).toBe(false)

    mockScrollMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 800,
    })
    Object.defineProperty(viewport, 'scrollTop', {
      configurable: true,
      writable: true,
      value: 300,
    })

    // Before the finite animation finishes, thumb metrics have not been recomputed yet.
    vi.advanceTimersByTime(10)
    await Promise.resolve()
    expect(scrollbar.style.getPropertyValue(ScrollAreaScrollbarCssVars.scrollAreaThumbHeight)).toBe(
      initialThumbHeight,
    )
    expect(thumb.style.transform).toBe(initialThumbTransform)

    resolveAnimation()
    await finished
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
    flush()

    expect(viewport.hasAttribute(ScrollAreaViewportDataAttributes.hasOverflowY)).toBe(true)
    expect(scrollbar.style.getPropertyValue(ScrollAreaScrollbarCssVars.scrollAreaThumbHeight)).toBe(
      '50px',
    )
    expect(thumb.style.transform).toBe('translate3d(0px, 75px, 0px)')
  })

  it('throws when Viewport or Content is rendered outside its required context', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => render(() => <ScrollArea.Viewport />)).toThrow(
      /brace-ui: ScrollAreaRootContext is missing/,
    )
    expect(() =>
      render(() => (
        <ScrollArea.Root>
          <ScrollArea.Content />
        </ScrollArea.Root>
      )),
    ).toThrow(/brace-ui: ScrollAreaViewportContext is missing/)
  })
})
