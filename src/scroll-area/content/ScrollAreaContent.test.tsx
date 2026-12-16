import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SCROLL_AREA_CONTENT_CLASS_NAME, SCROLL_TIMEOUT } from '../constants'
import { ScrollArea, ScrollAreaContentDataAttributes } from '../index'

function mockMetrics(
  el: HTMLElement,
  metrics: {
    clientWidth?: number
    clientHeight?: number
    scrollWidth?: number
    scrollHeight?: number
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

describe('<ScrollArea.Content />', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('renders a div with role="presentation", default content class, table layout styles, and forwards ref', () => {
    let capturedRef: HTMLDivElement | undefined

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport>
          <ScrollArea.Content
            data-testid="content"
            ref={(el) => {
              capturedRef = el
            }}
          >
            Body
          </ScrollArea.Content>
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ))

    const content = screen.getByTestId('content')
    expect(content.tagName).toBe('DIV')
    expect(capturedRef).toBe(content)
    expect(content.getAttribute('role')).toBe('presentation')
    expect(content.classList.contains(SCROLL_AREA_CONTENT_CLASS_NAME)).toBe(true)
    expect(content.style.minWidth).toBe('100%')
    expect(content.style.display).toBe('table')
  })

  it('reflects overflow and scrolling data attributes from ScrollArea.Root', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport">
          <ScrollArea.Content data-testid="content">
            <div />
          </ScrollArea.Content>
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const content = screen.getByTestId('content')

    mockMetrics(viewport, {
      clientWidth: 100,
      clientHeight: 100,
      scrollWidth: 400,
      scrollHeight: 500,
    })

    fireEvent.pointerEnter(viewport)
    viewport.scrollTop = 40
    viewport.scrollLeft = 20
    fireEvent.scroll(viewport)
    flush()

    expect(content.hasAttribute(ScrollAreaContentDataAttributes.scrolling)).toBe(true)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.hasOverflowX)).toBe(true)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.hasOverflowY)).toBe(true)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.overflowXStart)).toBe(true)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.overflowXEnd)).toBe(true)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.overflowYStart)).toBe(true)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.overflowYEnd)).toBe(true)
  })

  it('clears data-scrolling after SCROLL_TIMEOUT elapses', () => {
    vi.useFakeTimers()

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport">
          <ScrollArea.Content data-testid="content">
            <div />
          </ScrollArea.Content>
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const content = screen.getByTestId('content')
    mockMetrics(viewport, {
      clientWidth: 100,
      clientHeight: 100,
      scrollWidth: 100,
      scrollHeight: 500,
    })

    fireEvent.pointerEnter(viewport)
    viewport.scrollTop = 50
    fireEvent.scroll(viewport)
    flush()
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.scrolling)).toBe(true)

    vi.advanceTimersByTime(SCROLL_TIMEOUT)
    flush()
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.scrolling)).toBe(false)
  })

  it('omits overflow attributes when content fits within the viewport', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport">
          <ScrollArea.Content data-testid="content">Short content</ScrollArea.Content>
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const content = screen.getByTestId('content')
    mockMetrics(viewport, {
      clientWidth: 200,
      clientHeight: 200,
      scrollWidth: 200,
      scrollHeight: 200,
    })
    fireEvent.scroll(viewport)
    flush()

    expect(content.hasAttribute(ScrollAreaContentDataAttributes.hasOverflowX)).toBe(false)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.hasOverflowY)).toBe(false)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.overflowXStart)).toBe(false)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.overflowXEnd)).toBe(false)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.overflowYStart)).toBe(false)
    expect(content.hasAttribute(ScrollAreaContentDataAttributes.overflowYEnd)).toBe(false)
  })

  it('merges custom string class with default content class', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport>
          <ScrollArea.Content data-testid="content" class="extra-cls" />
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ))

    const content = screen.getByTestId('content')
    expect(content.classList.contains(SCROLL_AREA_CONTENT_CLASS_NAME)).toBe(true)
    expect(content.classList.contains('extra-cls')).toBe(true)
  })

  it('supports function class and style props receiving ScrollAreaContentState', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport">
          <ScrollArea.Content
            data-testid="content"
            class={(state) => (state.hasOverflowY ? 'overflowing' : 'idle')}
            style={(state) => ({ padding: state.hasOverflowY ? '8px' : '4px' })}
          />
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    const content = screen.getByTestId('content')
    expect(content.classList.contains('idle')).toBe(true)
    expect(content.style.padding).toBe('4px')
    expect(content.style.display).toBe('table')

    mockMetrics(viewport, {
      clientWidth: 100,
      clientHeight: 100,
      scrollWidth: 100,
      scrollHeight: 400,
    })
    fireEvent.scroll(viewport)
    flush()

    expect(content.classList.contains('overflowing')).toBe(true)
    expect(content.style.padding).toBe('8px')
  })

  it('supports function render prop', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport>
          <ScrollArea.Content
            render={(props, state) => (
              <article
                {...props}
                data-testid="fn-content"
                data-scrolling-flag={String(state.scrolling)}
              />
            )}
          />
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ))

    const fnContent = screen.getByTestId('fn-content')
    expect(fnContent.tagName).toBe('ARTICLE')
    expect(fnContent.getAttribute('data-scrolling-flag')).toBe('false')
  })

  it('recomputes viewport overflow state when ResizeObserver fires on content resize', () => {
    const callbacks: Array<{ cb: ResizeObserverCallback; instance: ResizeObserver }> = []
    const originalRO = window.ResizeObserver

    /* oxlint-disable class-methods-use-this -- mock observer ignores instance state */
    class MockResizeObserver implements ResizeObserver {
      callback: ResizeObserverCallback
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback
      }
      observe(): void {
        callbacks.push({ cb: this.callback, instance: this })
      }
      unobserve = (): void => {}
      disconnect(): void {}
      takeRecords = (): Array<ResizeObserverEntry> => []
    }
    /* oxlint-enable class-methods-use-this */

    window.ResizeObserver = MockResizeObserver

    try {
      render(() => (
        <ScrollArea.Root>
          <ScrollArea.Viewport data-testid="viewport">
            <ScrollArea.Content data-testid="content">Resizable</ScrollArea.Content>
          </ScrollArea.Viewport>
        </ScrollArea.Root>
      ))

      const viewport = screen.getByTestId('viewport')
      const content = screen.getByTestId('content')

      // Trigger initial observer callback (ignored on first call before measurement)
      for (const entry of callbacks) {
        entry.cb([], entry.instance)
      }

      mockMetrics(viewport, {
        clientWidth: 100,
        clientHeight: 100,
        scrollWidth: 100,
        scrollHeight: 400,
      })

      // Trigger subsequent resize callback
      for (const entry of callbacks) {
        entry.cb([], entry.instance)
      }
      flush()

      expect(content.hasAttribute(ScrollAreaContentDataAttributes.hasOverflowY)).toBe(true)
      expect(content.hasAttribute(ScrollAreaContentDataAttributes.overflowYEnd)).toBe(true)
    } finally {
      window.ResizeObserver = originalRO
    }
  })

  it('forwards arbitrary HTML attributes and allows overriding role', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport>
          <ScrollArea.Content data-testid="content" role="region" aria-label="Scrollable region" />
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ))

    const content = screen.getByTestId('content')
    expect(content.getAttribute('role')).toBe('region')
    expect(content.getAttribute('aria-label')).toBe('Scrollable region')
  })

  it('throws when rendered outside ScrollArea.Viewport or ScrollArea.Root', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(() => render(() => <ScrollArea.Content />)).toThrow(
      /brace-ui: ScrollAreaViewportContext is missing/,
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
