import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Drawer } from '../index'

afterEach(cleanup)

function mockSize(el: HTMLElement, width: number, height: number) {
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: width })
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: height })
}

function mockScrollable(
  el: HTMLElement,
  opts: {
    overflowY?: string
    overflowX?: string
    scrollHeight?: number
    clientHeight?: number
    scrollTop?: number
    scrollWidth?: number
    clientWidth?: number
    scrollLeft?: number
  },
) {
  if (opts.overflowY) {
    el.style.overflowY = opts.overflowY
  }
  if (opts.overflowX) {
    el.style.overflowX = opts.overflowX
  }
  if (opts.scrollHeight !== undefined) {
    Object.defineProperty(el, 'scrollHeight', { configurable: true, value: opts.scrollHeight })
  }
  if (opts.clientHeight !== undefined) {
    Object.defineProperty(el, 'clientHeight', { configurable: true, value: opts.clientHeight })
  }
  if (opts.scrollTop !== undefined) {
    Object.defineProperty(el, 'scrollTop', {
      configurable: true,
      writable: true,
      value: opts.scrollTop,
    })
  }
  if (opts.scrollWidth !== undefined) {
    Object.defineProperty(el, 'scrollWidth', { configurable: true, value: opts.scrollWidth })
  }
  if (opts.clientWidth !== undefined) {
    Object.defineProperty(el, 'clientWidth', { configurable: true, value: opts.clientWidth })
  }
  if (opts.scrollLeft !== undefined) {
    Object.defineProperty(el, 'scrollLeft', {
      configurable: true,
      writable: true,
      value: opts.scrollLeft,
    })
  }
}

function pointerSwipe(
  el: HTMLElement,
  start: { x: number; y: number },
  end: { x: number; y: number },
  options?: {
    pointerType?: string
    button?: number
    release?: boolean
    cancel?: boolean
    slow?: boolean
    fast?: boolean
    mid?: { x: number; y: number }
  },
) {
  const pointerType = options?.pointerType ?? 'mouse'
  const button = options?.button ?? 0
  const buttons = button === 0 ? 1 : 2

  if (options?.slow || options?.fast) {
    vi.useFakeTimers()
  }

  try {
    fireEvent.pointerDown(el, {
      button,
      buttons,
      clientX: start.x,
      clientY: start.y,
      pointerId: 1,
      pointerType,
    })
    fireEvent.pointerMove(el, {
      buttons,
      clientX: start.x,
      clientY: start.y,
      pointerId: 1,
      pointerType,
    })
    if (options?.mid) {
      if (options.slow) {
        vi.advanceTimersByTime(500)
      }
      fireEvent.pointerMove(el, {
        buttons,
        clientX: options.mid.x,
        clientY: options.mid.y,
        pointerId: 1,
        pointerType,
      })
    }
    if (options?.slow) {
      vi.advanceTimersByTime(500)
    } else if (options?.fast) {
      vi.advanceTimersByTime(10)
    }
    fireEvent.pointerMove(el, {
      buttons,
      clientX: end.x,
      clientY: end.y,
      pointerId: 1,
      pointerType,
    })
    if (options?.slow) {
      vi.advanceTimersByTime(500)
      fireEvent.pointerMove(el, {
        buttons,
        clientX: end.x,
        clientY: end.y,
        pointerId: 1,
        pointerType,
      })
      vi.advanceTimersByTime(500)
    }

    if (options?.cancel) {
      fireEvent.pointerCancel(el, {
        buttons: 0,
        clientX: end.x,
        clientY: end.y,
        pointerId: 1,
        pointerType,
      })
    } else if (options?.release !== false) {
      fireEvent.pointerUp(el, {
        buttons: 0,
        clientX: end.x,
        clientY: end.y,
        pointerId: 1,
        pointerType,
      })
    }
  } finally {
    if (options?.slow || options?.fast) {
      vi.useRealTimers()
    }
  }
}

function createTouchEvent(
  type: string,
  touches: Array<{ clientX: number; clientY: number; identifier?: number }>,
) {
  const touchList = touches.map((t, idx) => ({
    clientX: t.clientX,
    clientY: t.clientY,
    identifier: t.identifier ?? idx,
  }))
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', { value: touchList })
  Object.defineProperty(event, 'changedTouches', { value: touchList })
  return event
}

function touchSwipe(
  el: HTMLElement,
  start: { x: number; y: number },
  end: { x: number; y: number },
  options?: { release?: boolean; cancel?: boolean; mid?: { x: number; y: number } },
) {
  el.dispatchEvent(createTouchEvent('touchstart', [{ clientX: start.x, clientY: start.y }]))
  flush()
  document.dispatchEvent(createTouchEvent('touchmove', [{ clientX: start.x, clientY: start.y }]))
  flush()
  if (options?.mid) {
    document.dispatchEvent(
      createTouchEvent('touchmove', [{ clientX: options.mid.x, clientY: options.mid.y }]),
    )
    flush()
  }
  document.dispatchEvent(createTouchEvent('touchmove', [{ clientX: end.x, clientY: end.y }]))
  flush()
  if (options?.cancel) {
    el.dispatchEvent(createTouchEvent('touchcancel', []))
    flush()
  } else if (options?.release !== false) {
    el.dispatchEvent(createTouchEvent('touchend', [{ clientX: end.x, clientY: end.y }]))
    flush()
  }
}

describe('Drawer.Viewport', () => {
  describe('rendering, attributes, and props', () => {
    it('renders role="presentation" and data-open when open', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport data-testid="viewport">
              <Drawer.Popup>Body</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const viewport = screen.getByTestId('viewport')
      expect(viewport.getAttribute('role')).toBe('presentation')
      expect(viewport.hasAttribute('data-open')).toBe(true)
      expect(viewport.hasAttribute('hidden')).toBe(false)
    })

    it('renders hidden attribute when closed with Portal keepMounted', () => {
      render(() => (
        <Drawer.Root>
          <Drawer.Portal keepMounted>
            <Drawer.Viewport data-testid="viewport">
              <Drawer.Popup>Body</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('viewport').hasAttribute('hidden')).toBe(true)
    })

    it('sets data-nested when inside a nested Drawer.Root', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport data-testid="parent-viewport">
              <Drawer.Popup>
                <Drawer.Root defaultOpen>
                  <Drawer.Portal>
                    <Drawer.Viewport data-testid="child-viewport">
                      <Drawer.Popup>Child</Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('parent-viewport').hasAttribute('data-nested')).toBe(false)
      expect(screen.getByTestId('child-viewport').hasAttribute('data-nested')).toBe(true)
    })

    it('supports functional class receiving viewport state', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport
              data-testid="viewport"
              class={(state) => `open-${String(state.open)} nested-${String(state.nested)}`}
            >
              <Drawer.Popup>Body</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('viewport').className).toBe('open-true nested-false')
    })

    it('supports functional style and object style', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport
              data-testid="viewport"
              style={(state) => ({ 'z-index': state.open ? '99' : '1' })}
            >
              <Drawer.Popup>Body</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId('viewport').style.zIndex).toBe('99')
    })

    it('supports render function receiving props and state', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport
              data-testid="viewport"
              render={(props, state) => <section {...props} data-state-open={String(state.open)} />}
            >
              <Drawer.Popup>Body</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const viewport = screen.getByTestId('viewport')
      expect(viewport.tagName).toBe('SECTION')
      expect(viewport.getAttribute('data-state-open')).toBe('true')
    })

    it('composes ref callback with internal viewport ref', () => {
      let refNode: HTMLDivElement | undefined

      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport data-testid="viewport" ref={(el) => (refNode = el)}>
              <Drawer.Popup>Body</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(refNode).toBe(screen.getByTestId('viewport'))
    })

    it('forwards arbitrary HTML attributes', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport id="vp-1" data-testid="viewport" data-custom="hello">
              <Drawer.Popup>Body</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const vp = screen.getByTestId('viewport')
      expect(vp.id).toBe('vp-1')
      expect(vp.getAttribute('data-custom')).toBe('hello')
    })

    it('invokes custom pointer and touch handlers alongside internal handlers', () => {
      const onPointerDown = vi.fn<(...args: Array<any>) => any>()
      const onPointerMove = vi.fn<(...args: Array<any>) => any>()
      const onPointerUp = vi.fn<(...args: Array<any>) => any>()
      const onTouchStart = vi.fn<(...args: Array<any>) => any>()
      const onTouchEnd = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport
              data-testid="viewport"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
            >
              <Drawer.Popup data-testid="popup">Body</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)
      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 110 }, { slow: true })

      popup.dispatchEvent(createTouchEvent('touchstart', [{ clientX: 100, clientY: 100 }]))
      popup.dispatchEvent(createTouchEvent('touchend', [{ clientX: 100, clientY: 100 }]))

      expect(onPointerDown).toHaveBeenCalledTimes(1)
      expect(onPointerMove).toHaveBeenCalled()
      expect(onPointerUp).toHaveBeenCalledTimes(1)
      expect(onTouchStart).toHaveBeenCalledTimes(1)
      expect(onTouchEnd).toHaveBeenCalledTimes(1)
    })
  })

  describe('pointer swipe dismissal in all four directions', () => {
    it('dismisses on downward swipe exceeding threshold and emits reason="swipe"', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport data-testid="viewport">
              <Drawer.Popup data-testid="popup">Swipe me</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const backdrop = screen.getByTestId('backdrop')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 220 }, { release: false })
      expect(popup.hasAttribute('data-swiping')).toBe(true)
      expect(backdrop.hasAttribute('data-swiping')).toBe(true)

      fireEvent.pointerUp(popup, {
        buttons: 0,
        clientX: 100,
        clientY: 220,
        pointerId: 1,
        pointerType: 'mouse',
      })

      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('stays open when downward swipe distance is below threshold with low velocity', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Swipe me</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 120 }, { slow: true })

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('popup')).toBeTruthy()
    })

    it('dismisses on fast downward velocity flick even when distance is below threshold', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Swipe me fast</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 145 }, { fast: true })

      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('dismisses on upward swipe exceeding threshold when swipeDirection="up"', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="up" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Top Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 200 }, { x: 100, y: 60 })

      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('stays open when upward swipe is below threshold with low velocity', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="up" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Top Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 200 }, { x: 100, y: 170 }, { slow: true })

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('popup')).toBeTruthy()
    })

    it('dismisses on fast upward velocity flick', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="up" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Top Fast</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 200 }, { x: 100, y: 155 }, { fast: true })

      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('dismisses horizontal drawer on right swipe exceeding threshold', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="right" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Right Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      pointerSwipe(popup, { x: 50, y: 100 }, { x: 180, y: 100 })

      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('stays open when right swipe is below threshold with low velocity', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="right" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Right Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      pointerSwipe(popup, { x: 50, y: 100 }, { x: 80, y: 100 }, { slow: true })

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('popup')).toBeTruthy()
    })

    it('dismisses on fast right velocity flick', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="right" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Right Fast</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      pointerSwipe(popup, { x: 50, y: 100 }, { x: 95, y: 100 }, { fast: true })

      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('dismisses horizontal drawer on left swipe exceeding threshold', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="left" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Left Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      pointerSwipe(popup, { x: 200, y: 100 }, { x: 60, y: 100 })

      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('stays open when left swipe is below threshold with low velocity', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="left" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Left Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      pointerSwipe(popup, { x: 200, y: 100 }, { x: 170, y: 100 }, { slow: true })

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('popup')).toBeTruthy()
    })

    it('dismisses on fast left velocity flick', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="left" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Left Fast</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      vi.useFakeTimers()
      try {
        fireEvent.pointerDown(popup, {
          button: 0,
          buttons: 1,
          clientX: 200,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 185,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 150,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerUp(popup, {
          buttons: 0,
          clientX: 150,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
      } finally {
        vi.useRealTimers()
      }

      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('does not dismiss swipeDirection="down" when swiping up', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Down Only</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)
      pointerSwipe(popup, { x: 100, y: 200 }, { x: 100, y: 20 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('does not dismiss swipeDirection="up" when swiping down', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="up" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Up Only</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)
      pointerSwipe(popup, { x: 100, y: 50 }, { x: 100, y: 240 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('does not dismiss swipeDirection="right" when swiping left', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="right" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Right Only</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)
      pointerSwipe(popup, { x: 200, y: 100 }, { x: 20, y: 100 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('does not dismiss swipeDirection="left" when swiping right', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="left" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Left Only</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)
      pointerSwipe(popup, { x: 20, y: 100 }, { x: 220, y: 100 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('swipe visual state, CSS variables, and release', () => {
    it('removes data-swiping from popup and backdrop when swipe settles without dismissing', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const backdrop = screen.getByTestId('backdrop')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 130 }, { slow: true })

      expect(popup.hasAttribute('data-swiping')).toBe(false)
      expect(backdrop.hasAttribute('data-swiping')).toBe(false)
    })

    it('updates --drawer-swipe-movement-y during vertical drag and resets to 0px on settle', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 160 }, { release: false })
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('60px')

      fireEvent.pointerCancel(popup, { pointerId: 1, pointerType: 'mouse' })
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('0px')
    })

    it('updates --drawer-swipe-movement-x during horizontal drag and resets on cancel', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="right">
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      pointerSwipe(popup, { x: 50, y: 100 }, { x: 110, y: 100 }, { release: false })
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-x')).toBe('60px')

      fireEvent.pointerCancel(popup, { pointerId: 1, pointerType: 'mouse' })
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-x')).toBe('0px')
    })

    it('updates backdrop --drawer-swipe-progress during drag and resets to 0 on settle', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const backdrop = screen.getByTestId('backdrop')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 150 }, { release: false })
      const progress = Number.parseFloat(backdrop.style.getPropertyValue('--drawer-swipe-progress'))
      expect(progress).toBeGreaterThan(0)

      fireEvent.pointerCancel(popup, { pointerId: 1, pointerType: 'mouse' })
      expect(backdrop.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    })

    it('sets --drawer-height on backdrop while dragging and removes it on release', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const backdrop = screen.getByTestId('backdrop')
      mockSize(popup, 300, 200)

      // Trigger resize observer / measure or drag
      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 150 }, { release: false })
      fireEvent.pointerCancel(popup, { pointerId: 1, pointerType: 'mouse' })
      expect(backdrop.style.getPropertyValue('--drawer-height')).toBe('')
    })

    it('applies rubber-band damping when dragging opposite to swipeDirection', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Damped</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      // Dragging up by 100px on a downward drawer should damp to -sqrt(100) = -10px
      pointerSwipe(popup, { x: 100, y: 200 }, { x: 100, y: 100 }, { release: false })
      const moveY = Number.parseFloat(popup.style.getPropertyValue('--drawer-swipe-movement-y'))
      expect(moveY).toBeCloseTo(-10, 0)

      fireEvent.pointerCancel(popup, { pointerId: 1, pointerType: 'mouse' })
    })

    it('sets data-swipe-dismiss on popup and backdrop when swipe dismisses with keepMounted', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal keepMounted>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Dismissed</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const backdrop = screen.getByTestId('backdrop')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 240 })

      expect(popup.hasAttribute('data-swipe-dismiss')).toBe(true)
      expect(backdrop.hasAttribute('data-swipe-dismiss')).toBe(true)
    })

    it('computes --drawer-swipe-strength scalar on fast flick dismissal', () => {
      vi.useFakeTimers()
      try {
        render(() => (
          <Drawer.Root defaultOpen swipeDirection="down">
            <Drawer.Portal keepMounted>
              <Drawer.Backdrop data-testid="backdrop" />
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">Fast Flick</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ))

        const popup = screen.getByTestId('popup')
        mockSize(popup, 300, 400)

        fireEvent.pointerDown(popup, {
          button: 0,
          buttons: 1,
          clientX: 100,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 120,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 160,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerUp(popup, {
          buttons: 0,
          clientX: 100,
          clientY: 160,
          pointerId: 1,
          pointerType: 'mouse',
        })

        const strength = Number.parseFloat(popup.style.getPropertyValue('--drawer-swipe-strength'))
        expect(strength).toBeGreaterThanOrEqual(0.1)
        expect(strength).toBeLessThanOrEqual(1)
      } finally {
        vi.useRealTimers()
      }
    })

    it('keeps --drawer-swipe-strength at 1 on slow threshold dismissal', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Slow Drag</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 230 }, { slow: true })
      expect(popup.style.getPropertyValue('--drawer-swipe-strength')).toBe('1')
    })

    it('clears data-swiping and resets movement on pointercancel', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const backdrop = screen.getByTestId('backdrop')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 180 }, { cancel: true })

      expect(popup.hasAttribute('data-swiping')).toBe(false)
      expect(backdrop.hasAttribute('data-swiping')).toBe(false)
      expect(screen.getByTestId('popup')).toBeTruthy()
    })

    it('ignores secondary mouse button (right click) pointer swipes', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 260 }, { button: 2 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('ignores pointer events with pointerType="touch" so touch handlers own touch gestures', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 260 }, { pointerType: 'touch' })
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('ignore targets, Drawer.Content, and text selection', () => {
    it('does not start non-touch pointer swipes from Drawer.Content', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <Drawer.Content data-testid="content">Selectable text</Drawer.Content>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const content = screen.getByTestId('content')
      mockSize(popup, 300, 200)

      pointerSwipe(content, { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('does not start non-touch pointer swipes from data-base-ui-swipe-ignore', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <div data-testid="ignored" data-base-ui-swipe-ignore="">
                  Ignored
                </div>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(screen.getByTestId('ignored'), { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    function runInteractiveSwipe(renderTarget: () => any) {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">{renderTarget()}</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(screen.getByTestId('target'), { x: 100, y: 100 }, { x: 100, y: 260 })
      return onOpenChange
    }

    it('does not start non-touch pointer swipe from interactive <button>', () => {
      expect(
        runInteractiveSwipe(() => (
          <button type="button" data-testid="target">
            Btn
          </button>
        )),
      ).not.toHaveBeenCalled()
    })

    it('does not start non-touch pointer swipe from interactive <a>', () => {
      expect(
        runInteractiveSwipe(() => (
          <a href="#test" data-testid="target">
            Link
          </a>
        )),
      ).not.toHaveBeenCalled()
    })

    it('does not start non-touch pointer swipe from interactive <input>', () => {
      expect(
        runInteractiveSwipe(() => <input type="text" data-testid="target" />),
      ).not.toHaveBeenCalled()
    })

    it('does not start non-touch pointer swipe from interactive <textarea>', () => {
      expect(runInteractiveSwipe(() => <textarea data-testid="target" />)).not.toHaveBeenCalled()
    })

    it('does not start non-touch pointer swipe from interactive <select>', () => {
      expect(
        runInteractiveSwipe(() => (
          <select data-testid="target">
            <option value="a">A</option>
          </select>
        )),
      ).not.toHaveBeenCalled()
    })

    it('does not start non-touch pointer swipe from interactive <label>', () => {
      expect(
        runInteractiveSwipe(() => <label data-testid="target">Label</label>),
      ).not.toHaveBeenCalled()
    })

    it('does not start non-touch pointer swipe from interactive [role="button"]', () => {
      expect(
        runInteractiveSwipe(() => (
          <div role="button" data-testid="target">
            RoleBtn
          </div>
        )),
      ).not.toHaveBeenCalled()
    })

    it('clears expanded text selection inside popup on non-touch pointer swipe start', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <p data-testid="text">Some selectable text</p>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const textNode = screen.getByTestId('text').firstChild!
      mockSize(popup, 300, 200)

      const range = document.createRange()
      range.setStart(textNode, 0)
      range.setEnd(textNode, 4)
      const selection = document.getSelection()!
      selection.removeAllRanges()
      selection.addRange(range)
      expect(selection.isCollapsed).toBe(false)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 120 }, { slow: true })
      expect(selection.isCollapsed).toBe(true)
    })

    it('blocks touch swipe when an input inside popup has expanded text selection', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <input data-testid="input" type="text" value="hello world" />
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const input = screen.getByTestId<HTMLInputElement>('input')
      mockSize(popup, 300, 200)
      input.focus()
      input.setSelectionRange(0, 5)

      touchSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('blocks touch swipe starting on <input type="range">', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <input data-testid="range" type="range" min={0} max={100} />
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const range = screen.getByTestId('range')
      mockSize(popup, 300, 200)

      touchSwipe(range, { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('touch swipe dismissal, scroll arbitration, and cross-axis locking', () => {
    it('claims a vertical swipe over a horizontal scroller only after passing the slop', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <div data-testid="scroller" />
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))
      const scroller = screen.getByTestId('scroller')
      mockSize(screen.getByTestId('popup'), 300, 200)
      mockScrollable(scroller, { overflowX: 'auto', clientWidth: 200, scrollWidth: 600 })
      const touch = (y: number) => [{ clientX: 100, clientY: y }]
      scroller.dispatchEvent(createTouchEvent('touchstart', touch(100)))
      expect(document.dispatchEvent(createTouchEvent('touchmove', touch(102)))).toBe(true)
      expect(document.dispatchEvent(createTouchEvent('touchmove', touch(110)))).toBe(false)
      document.dispatchEvent(createTouchEvent('touchmove', touch(260)))
      scroller.dispatchEvent(createTouchEvent('touchend', touch(260)))
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })
    it('dismisses on downward touch swipe', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Touch Down</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      touchSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 240 })
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('dismisses on upward touch swipe', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="up" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Touch Up</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      touchSwipe(popup, { x: 100, y: 240 }, { x: 100, y: 80 })
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('dismisses on right touch swipe', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="right" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Touch Right</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      touchSwipe(popup, { x: 50, y: 100 }, { x: 200, y: 100 })
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('dismisses on left touch swipe', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="left" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Touch Left</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      touchSwipe(popup, { x: 200, y: 100 }, { x: 40, y: 100 })
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('cancels touch swipe cleanly on touchcancel', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Touch Cancel</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      touchSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 240 }, { cancel: true })
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(popup.hasAttribute('data-swiping')).toBe(false)
    })

    it('ignores multi-touch (2-finger) touchmove gestures', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Pinch</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      popup.dispatchEvent(createTouchEvent('touchstart', [{ clientX: 100, clientY: 100 }]))
      document.dispatchEvent(
        createTouchEvent('touchmove', [
          { clientX: 100, clientY: 250, identifier: 0 },
          { clientX: 150, clientY: 250, identifier: 1 },
        ]),
      )
      popup.dispatchEvent(createTouchEvent('touchend', [{ clientX: 100, clientY: 250 }]))

      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('blocks touch swipe starting on data-base-ui-swipe-ignore', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <div data-testid="ignored" data-base-ui-swipe-ignore="">
                  Ignored
                </div>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      touchSwipe(screen.getByTestId('ignored'), { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('allows vertical drawer touch swipe when starting on data-base-ui-swipe-ignore="x"', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <div data-testid="ignore-x" data-base-ui-swipe-ignore="x">
                  Carousel
                </div>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      touchSwipe(
        screen.getByTestId('ignore-x'),
        { x: 100, y: 100 },
        { x: 100, y: 260 },
        { mid: { x: 100, y: 120 } },
      )
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('blocks vertical drawer touch swipe when starting on data-base-ui-swipe-ignore="y"', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <div data-testid="ignore-y" data-base-ui-swipe-ignore="y">
                  Vertical Area
                </div>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      touchSwipe(screen.getByTestId('ignore-y'), { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('allows horizontal drawer touch swipe when starting on data-base-ui-swipe-ignore="y"', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="right" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <div data-testid="ignore-y" data-base-ui-swipe-ignore="y">
                  Vertical List
                </div>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      touchSwipe(
        screen.getByTestId('ignore-y'),
        { x: 50, y: 100 },
        { x: 200, y: 100 },
        { mid: { x: 80, y: 100 } },
      )
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('allows downward touch swipe when scrollable container is at scrollTop === 0', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <div data-testid="scroller">Long scrollable content</div>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const scroller = screen.getByTestId('scroller')
      mockSize(popup, 300, 200)
      mockScrollable(scroller, {
        overflowY: 'auto',
        scrollHeight: 600,
        clientHeight: 200,
        scrollTop: 0,
      })

      touchSwipe(scroller, { x: 100, y: 100 }, { x: 100, y: 260 }, { mid: { x: 100, y: 140 } })
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('blocks downward touch swipe when scrollable container is scrolled down (scrollTop > 0)', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <div data-testid="scroller">Long scrollable content</div>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const scroller = screen.getByTestId('scroller')
      mockSize(popup, 300, 200)
      mockScrollable(scroller, {
        overflowY: 'auto',
        scrollHeight: 600,
        clientHeight: 200,
        scrollTop: 150,
      })

      touchSwipe(scroller, { x: 100, y: 100 }, { x: 100, y: 260 }, { mid: { x: 100, y: 140 } })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('allows upward touch swipe when scrollable container is at bottom edge (scrollTop === max)', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="up" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <div data-testid="scroller">Long scrollable content</div>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const scroller = screen.getByTestId('scroller')
      mockSize(popup, 300, 200)
      mockScrollable(scroller, {
        overflowY: 'auto',
        scrollHeight: 600,
        clientHeight: 200,
        scrollTop: 400,
      })

      touchSwipe(scroller, { x: 100, y: 260 }, { x: 100, y: 80 }, { mid: { x: 100, y: 200 } })
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('yields to cross-axis horizontal scroll inside a horizontally scrollable child', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">
                <div data-testid="h-scroller">Horizontal scroller</div>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const hScroller = screen.getByTestId('h-scroller')
      mockSize(popup, 300, 200)
      mockScrollable(hScroller, {
        overflowX: 'auto',
        scrollWidth: 600,
        clientWidth: 200,
        scrollLeft: 0,
      })

      // Move strongly horizontally first to lock cross-axis, then downward
      touchSwipe(hScroller, { x: 100, y: 100 }, { x: 180, y: 260 }, { mid: { x: 140, y: 102 } })
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('snap points swipe interactions', () => {
    function renderSnapDrawer(props: {
      swipeDirection?: 'down' | 'up'
      snapPoints: Array<number | string>
      defaultSnapPoint?: number | string | null
      snapPoint?: () => number | string | null
      snapToSequentialPoints?: boolean
      controlledOpen?: () => boolean
      onOpenChange?: (...args: Array<any>) => any
      onSnapPointChange?: (...args: Array<any>) => any
    }) {
      const [open, setOpen] = createSignal(false)
      render(() => (
        <Drawer.Root
          open={props.controlledOpen ? props.controlledOpen() : open()}
          onOpenChange={(next, details) => {
            props.onOpenChange?.(next, details)
            if (!details.isCanceled && !props.controlledOpen) {
              setOpen(next)
            }
          }}
          swipeDirection={props.swipeDirection ?? 'down'}
          snapPoints={props.snapPoints}
          defaultSnapPoint={props.defaultSnapPoint}
          snapPoint={props.snapPoint ? props.snapPoint() : undefined}
          snapToSequentialPoints={props.snapToSequentialPoints}
          onSnapPointChange={props.onSnapPointChange}
        >
          <Drawer.Portal keepMounted>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport data-testid="viewport">
              <Drawer.Popup data-testid="popup">Snappable</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const viewport = screen.getByTestId('viewport')
      const popup = screen.getByTestId('popup')
      const backdrop = screen.getByTestId('backdrop')
      mockSize(viewport, 300, 400)
      mockSize(popup, 300, 400)

      if (!props.controlledOpen) {
        setOpen(true)
        flush()
      }

      return { viewport, popup, backdrop, setOpen }
    }

    it('snaps upward from partial snap point to expanded snap point', () => {
      const onSnapPointChange = vi.fn<(...args: Array<any>) => any>()
      const { popup } = renderSnapDrawer({
        snapPoints: [0.5, 1],
        defaultSnapPoint: 0.5,
        onSnapPointChange,
      })

      pointerSwipe(popup, { x: 100, y: 300 }, { x: 100, y: 120 }, { slow: true })

      expect(onSnapPointChange).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ reason: 'swipe' }),
      )
      expect(popup.hasAttribute('data-expanded')).toBe(true)
    })

    it('snaps downward from expanded snap point to partial snap point', () => {
      const onSnapPointChange = vi.fn<(...args: Array<any>) => any>()
      const { popup } = renderSnapDrawer({
        snapPoints: [0.5, 1],
        defaultSnapPoint: 1,
        onSnapPointChange,
      })

      expect(popup.hasAttribute('data-expanded')).toBe(true)
      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 280 }, { slow: true })

      expect(onSnapPointChange).toHaveBeenCalledWith(
        0.5,
        expect.objectContaining({ reason: 'swipe' }),
      )
      expect(popup.hasAttribute('data-expanded')).toBe(false)
    })

    it('dismisses drawer when dragging past lowest snap point toward bottom', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const onSnapPointChange = vi.fn<(...args: Array<any>) => any>()
      const { popup } = renderSnapDrawer({
        snapPoints: [0.5, 1],
        defaultSnapPoint: 0.5,
        onOpenChange,
        onSnapPointChange,
      })

      // From 0.5 (offset 200) drag down 160px -> offset 360 -> closer to 400 (close) than 200
      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 260 }, { slow: true })

      expect(onSnapPointChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: 'swipe' }),
      )
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('emits reason="swipe" in onSnapPointChange when snapping', () => {
      const onSnapPointChange = vi.fn<(...args: Array<any>) => any>()
      const { popup } = renderSnapDrawer({
        snapPoints: [0.4, 1],
        defaultSnapPoint: 0.4,
        onSnapPointChange,
      })

      pointerSwipe(popup, { x: 100, y: 300 }, { x: 100, y: 80 }, { slow: true })
      expect(onSnapPointChange).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ reason: 'swipe' }),
      )
    })

    it('respects eventDetails.cancel() in onSnapPointChange when snapping between points', () => {
      const { popup } = renderSnapDrawer({
        snapPoints: [0.5, 1],
        defaultSnapPoint: 0.5,
        onSnapPointChange: (_snap, details) => {
          details.cancel()
        },
      })

      pointerSwipe(popup, { x: 100, y: 300 }, { x: 100, y: 100 }, { slow: true })
      expect(popup.hasAttribute('data-expanded')).toBe(false)
    })

    it('prevents closing from snap points when onSnapPointChange cancels null snapPoint', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const { popup } = renderSnapDrawer({
        snapPoints: [0.5, 1],
        defaultSnapPoint: 0.5,
        onOpenChange,
        onSnapPointChange: (snap, details) => {
          if (snap === null) {
            details.cancel()
          }
        },
      })

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 280 }, { slow: true })
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(popup.hasAttribute('data-open')).toBe(true)
    })

    it('restores previous snap point when onOpenChange cancels swipe dismissal', () => {
      const snaps: Array<unknown> = []
      const { popup } = renderSnapDrawer({
        snapPoints: [0.5, 1],
        defaultSnapPoint: 0.5,
        onSnapPointChange: (snap) => snaps.push(snap),
        onOpenChange: (nextOpen, details) => {
          if (!nextOpen) {
            details.cancel()
          }
        },
      })

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 280 }, { slow: true })
      expect(popup.hasAttribute('data-open')).toBe(true)
      expect(snaps[0]).toBeNull()
      expect(snaps.length).toBeGreaterThanOrEqual(2)
    })

    it('restores snap point on next animation frame when controlled open remains true after swipe dismiss', () => {
      vi.useFakeTimers()
      const onSnapPointChange = vi.fn<(...args: Array<any>) => any>()
      const [controlledOpen, setControlledOpen] = createSignal(false)

      try {
        const { popup } = renderSnapDrawer({
          controlledOpen,
          snapPoints: [0.5, 1],
          defaultSnapPoint: 0.5,
          onSnapPointChange,
        })
        setControlledOpen(true)
        flush()

        fireEvent.pointerDown(popup, {
          button: 0,
          buttons: 1,
          clientX: 100,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 280,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerUp(popup, {
          buttons: 0,
          clientX: 100,
          clientY: 280,
          pointerId: 1,
          pointerType: 'mouse',
        })

        vi.runAllTimers()
        expect(onSnapPointChange.mock.calls.length).toBeGreaterThanOrEqual(2)
        expect(popup.hasAttribute('data-open')).toBe(true)
      } finally {
        vi.useRealTimers()
      }
    })

    it('closes directly on fast downward flick from expanded snap point when snapToSequentialPoints is false', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const { popup } = renderSnapDrawer({
        snapPoints: [0.3, 0.7, 1],
        defaultSnapPoint: 1,
        snapToSequentialPoints: false,
        onOpenChange,
      })

      vi.useFakeTimers()
      try {
        fireEvent.pointerDown(popup, {
          button: 0,
          buttons: 1,
          clientX: 100,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 120,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 160,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerUp(popup, {
          buttons: 0,
          clientX: 100,
          clientY: 160,
          pointerId: 1,
          pointerType: 'mouse',
        })
      } finally {
        vi.useRealTimers()
      }

      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('advances only one snap point at a time on fast flick when snapToSequentialPoints is true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const onSnapPointChange = vi.fn<(...args: Array<any>) => any>()
      const { popup } = renderSnapDrawer({
        snapPoints: [0.3, 0.7, 1],
        defaultSnapPoint: 1,
        snapToSequentialPoints: true,
        onOpenChange,
        onSnapPointChange,
      })

      vi.useFakeTimers()
      try {
        fireEvent.pointerDown(popup, {
          button: 0,
          buttons: 1,
          clientX: 100,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 120,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 150,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerUp(popup, {
          buttons: 0,
          clientX: 100,
          clientY: 150,
          pointerId: 1,
          pointerType: 'mouse',
        })
      } finally {
        vi.useRealTimers()
      }

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(onSnapPointChange).toHaveBeenCalledWith(
        0.7,
        expect.objectContaining({ reason: 'swipe' }),
      )
    })

    it('closes from lowest snap point on fast downward flick when snapToSequentialPoints is true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const { popup } = renderSnapDrawer({
        snapPoints: [0.3, 0.7, 1],
        defaultSnapPoint: 0.3,
        snapToSequentialPoints: true,
        onOpenChange,
      })

      vi.useFakeTimers()
      try {
        fireEvent.pointerDown(popup, {
          button: 0,
          buttons: 1,
          clientX: 100,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 120,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 160,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerUp(popup, {
          buttons: 0,
          clientX: 100,
          clientY: 160,
          pointerId: 1,
          pointerType: 'mouse',
        })
      } finally {
        vi.useRealTimers()
      }

      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('applies snap point drag resistance when dragging above expanded snap point', () => {
      const { popup } = renderSnapDrawer({
        snapPoints: [0.5, 1],
        defaultSnapPoint: 1,
      })

      pointerSwipe(popup, { x: 100, y: 200 }, { x: 100, y: 100 }, { release: false })
      const moveY = Number.parseFloat(popup.style.getPropertyValue('--drawer-swipe-movement-y'))
      expect(moveY).toBeLessThan(0)
      expect(Math.abs(moveY)).toBeLessThan(100)

      fireEvent.pointerCancel(popup, { pointerId: 1, pointerType: 'mouse' })
    })

    it('syncs backdrop --drawer-swipe-progress with snapPointProgress when not swiping', () => {
      const [snap, setSnap] = createSignal<number | string | null>(0.5)
      const { backdrop } = renderSnapDrawer({
        snapPoints: [0.5, 1],
        snapPoint: snap,
      })

      expect(backdrop.style.getPropertyValue('--drawer-swipe-progress')).toBe('1')

      setSnap(1)
      flush()
      expect(backdrop.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    })

    it('supports snap points on swipeDirection="up" drawers', () => {
      const onSnapPointChange = vi.fn<(...args: Array<any>) => any>()
      const { popup } = renderSnapDrawer({
        swipeDirection: 'up',
        snapPoints: [0.5, 1],
        defaultSnapPoint: 0.5,
        onSnapPointChange,
      })

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 280 }, { slow: true })
      expect(onSnapPointChange).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ reason: 'swipe' }),
      )
    })

    it('stays at current snap point when drag distance is very small', () => {
      const onSnapPointChange = vi.fn<(...args: Array<any>) => any>()
      const { popup } = renderSnapDrawer({
        snapPoints: [0.5, 1],
        defaultSnapPoint: 0.5,
        onSnapPointChange,
      })

      pointerSwipe(popup, { x: 100, y: 200 }, { x: 100, y: 215 }, { slow: true })
      expect(onSnapPointChange).toHaveBeenCalledWith(
        0.5,
        expect.objectContaining({ reason: 'swipe' }),
      )
    })

    it('steps sequentially through 3 snap points (1 -> 0.6 -> 0.25)', () => {
      const snaps: Array<unknown> = []
      const { popup } = renderSnapDrawer({
        snapPoints: [0.25, 0.6, 1],
        defaultSnapPoint: 1,
        snapToSequentialPoints: true,
        onSnapPointChange: (snap) => snaps.push(snap),
      })

      vi.useFakeTimers()
      try {
        for (let i = 0; i < 2; i += 1) {
          fireEvent.pointerDown(popup, {
            button: 0,
            buttons: 1,
            clientX: 100,
            clientY: 100,
            pointerId: 1,
            pointerType: 'mouse',
          })
          vi.advanceTimersByTime(10)
          fireEvent.pointerMove(popup, {
            buttons: 1,
            clientX: 100,
            clientY: 120,
            pointerId: 1,
            pointerType: 'mouse',
          })
          vi.advanceTimersByTime(10)
          fireEvent.pointerMove(popup, {
            buttons: 1,
            clientX: 100,
            clientY: 150,
            pointerId: 1,
            pointerType: 'mouse',
          })
          fireEvent.pointerUp(popup, {
            buttons: 0,
            clientX: 100,
            clientY: 150,
            pointerId: 1,
            pointerType: 'mouse',
          })
        }
      } finally {
        vi.useRealTimers()
      }

      expect(snaps).toEqual([0.6, 0.25])
    })
  })

  describe('nested drawers, controlled dismissal, pen input, and edge cases', () => {
    it('disables swipe on parent drawer while a nested drawer is open', () => {
      const onParentOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onParentOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="parent-popup">
                Parent
                <Drawer.Root defaultOpen swipeDirection="down">
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup data-testid="child-popup">Child</Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      mockSize(parentPopup, 300, 200)

      pointerSwipe(parentPopup, { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(onParentOpenChange).not.toHaveBeenCalled()
    })

    it('re-enables swipe on parent drawer after nested drawer closes', () => {
      const onParentOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onParentOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="parent-popup">
                Parent
                <Drawer.Root defaultOpen swipeDirection="down">
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup data-testid="child-popup">
                        <Drawer.Close>Close Child</Drawer.Close>
                      </Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Close Child', hidden: true }))

      const parentPopup = screen.getByTestId('parent-popup')
      mockSize(parentPopup, 300, 200)

      pointerSwipe(parentPopup, { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(onParentOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'swipe' }),
      )
    })

    it('updates parent popup data-nested-drawer-swiping when nested drawer drags past threshold', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="parent-popup">
                <Drawer.Root defaultOpen swipeDirection="down">
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup data-testid="child-popup">Child</Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      const childPopup = screen.getByTestId('child-popup')
      mockSize(childPopup, 300, 200)

      pointerSwipe(childPopup, { x: 100, y: 100 }, { x: 100, y: 140 }, { release: false })
      expect(parentPopup.hasAttribute('data-nested-drawer-swiping')).toBe(true)

      fireEvent.pointerCancel(childPopup, { pointerId: 1, pointerType: 'mouse' })
      expect(parentPopup.hasAttribute('data-nested-drawer-swiping')).toBe(false)
    })

    it('updates parent popup --drawer-swipe-progress during nested drawer drag and resets on release', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="parent-popup">
                <Drawer.Root defaultOpen swipeDirection="down">
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup data-testid="child-popup">Child</Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      const childPopup = screen.getByTestId('child-popup')
      mockSize(childPopup, 300, 200)

      pointerSwipe(childPopup, { x: 100, y: 100 }, { x: 100, y: 160 }, { release: false })
      const progress = Number.parseFloat(
        parentPopup.style.getPropertyValue('--drawer-swipe-progress'),
      )
      expect(progress).toBeGreaterThan(0)

      fireEvent.pointerCancel(childPopup, { pointerId: 1, pointerType: 'mouse' })
      expect(parentPopup.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    })

    it('preserves parent popup --drawer-swipe-progress when style is a string', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="parent-popup" style="background: red;">
                <Drawer.Root defaultOpen swipeDirection="down">
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup data-testid="child-popup">Child</Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      const childPopup = screen.getByTestId('child-popup')
      mockSize(childPopup, 300, 200)

      pointerSwipe(childPopup, { x: 100, y: 100 }, { x: 100, y: 160 }, { release: false })
      const progress = Number.parseFloat(
        parentPopup.style.getPropertyValue('--drawer-swipe-progress'),
      )
      expect(progress).toBeGreaterThan(0)
      expect(parentPopup.style.background).toBe('red')

      fireEvent.pointerCancel(childPopup, { pointerId: 1, pointerType: 'mouse' })
      expect(parentPopup.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    })

    it('resets parent nested swipe progress to 0 when nested drawer dismisses by swipe', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="parent-popup">
                <Drawer.Root defaultOpen swipeDirection="down">
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup data-testid="child-popup">Child</Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      const childPopup = screen.getByTestId('child-popup')
      mockSize(childPopup, 300, 200)

      pointerSwipe(childPopup, { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(screen.queryByTestId('child-popup')).toBeNull()
      expect(parentPopup.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
      expect(parentPopup.hasAttribute('data-nested-drawer-swiping')).toBe(false)
    })

    it('cancels swipe dismissal and resets state when onOpenChange calls eventDetails.cancel()', () => {
      render(() => (
        <Drawer.Root
          defaultOpen
          swipeDirection="down"
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              details.cancel()
            }
          }}
        >
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Stay</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(screen.getByTestId('popup')).toBeTruthy()
      expect(popup.hasAttribute('data-swipe-dismiss')).toBe(false)
    })

    it('resets swipe state on next animation frame when controlled open remains true', () => {
      vi.useFakeTimers()

      try {
        render(() => (
          <Drawer.Root open swipeDirection="down">
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">Controlled</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ))

        const popup = screen.getByTestId('popup')
        mockSize(popup, 300, 200)

        fireEvent.pointerDown(popup, {
          button: 0,
          buttons: 1,
          clientX: 100,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 100,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerMove(popup, {
          buttons: 1,
          clientX: 100,
          clientY: 260,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerUp(popup, {
          buttons: 0,
          clientX: 100,
          clientY: 260,
          pointerId: 1,
          pointerType: 'mouse',
        })

        vi.runAllTimers()
        expect(screen.getByTestId('popup')).toBeTruthy()
        expect(popup.hasAttribute('data-swipe-dismiss')).toBe(false)
      } finally {
        vi.useRealTimers()
      }
    })

    it('ignores synthetic touchstart immediately following a pen pointerdown', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Pen</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      fireEvent.pointerDown(popup, {
        button: 0,
        buttons: 1,
        clientX: 100,
        clientY: 100,
        pointerId: 1,
        pointerType: 'pen',
      })
      // Synthetic touchstart right after pen pointerdown should be ignored
      popup.dispatchEvent(createTouchEvent('touchstart', [{ clientX: 100, clientY: 100 }]))
      document.dispatchEvent(createTouchEvent('touchmove', [{ clientX: 100, clientY: 260 }]))
      popup.dispatchEvent(createTouchEvent('touchend', [{ clientX: 100, clientY: 260 }]))

      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('allows pen pointer swipe dismissal via pointer events', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Pen Swipe</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 260 }, { pointerType: 'pen' })
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('does not start swipe when pointerdown starts outside popup (on viewport backdrop area)', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root
          defaultOpen
          disablePointerDismissal
          swipeDirection="down"
          onOpenChange={onOpenChange}
        >
          <Drawer.Portal>
            <Drawer.Viewport data-testid="viewport">
              <Drawer.Popup data-testid="popup">Popup</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const viewport = screen.getByTestId('viewport')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      const origElementFromPoint = document.elementFromPoint
      document.elementFromPoint = () => viewport

      try {
        pointerSwipe(viewport, { x: 10, y: 10 }, { x: 10, y: 260 })
        expect(onOpenChange).not.toHaveBeenCalled()
      } finally {
        document.elementFromPoint = origElementFromPoint
      }
    })

    it('resets data-swipe-dismiss cleanly when drawer re-opens after swipe dismissal', () => {
      const [open, setOpen] = createSignal(true)

      render(() => (
        <Drawer.Root open={open()} onOpenChange={setOpen} swipeDirection="down">
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Reopen</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(open()).toBe(false)
      expect(popup.hasAttribute('data-swipe-dismiss')).toBe(true)

      setOpen(true)
      flush()
      expect(popup.hasAttribute('data-swipe-dismiss')).toBe(false)
    })

    it('cleans up Drawer.Provider visualStateStore when unmounted mid-swipe', () => {
      const [mounted, setMounted] = createSignal(true)

      render(() => (
        <Drawer.Provider>
          <Drawer.Indent data-testid="indent">
            <Show when={mounted()}>
              <Drawer.Root defaultOpen swipeDirection="down">
                <Drawer.Portal>
                  <Drawer.Backdrop data-testid="backdrop" />
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="popup">Unmount</Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Show>
          </Drawer.Indent>
        </Drawer.Provider>
      ))

      const indent = screen.getByTestId('indent')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 160 }, { release: false })
      expect(
        Number.parseFloat(indent.style.getPropertyValue('--drawer-swipe-progress')),
      ).toBeGreaterThan(0)

      setMounted(false)
      flush()
      expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    })

    it('cancels swipe dismissal when user reverses direction by >= 10px before release', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Reverse</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      // Drag down 150px, then pull back up 80px -> reverse cancel prevents dismissal
      pointerSwipe(
        popup,
        { x: 100, y: 100 },
        { x: 100, y: 170 },
        { mid: { x: 100, y: 250 }, slow: true },
      )
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('supports swipe dismissal in non-modal mode (modal={false})', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root defaultOpen modal={false} swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Non-modal</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('still allows swipe dismissal when disablePointerDismissal is true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root
          defaultOpen
          disablePointerDismissal
          swipeDirection="down"
          onOpenChange={onOpenChange}
        >
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Swipe Allowed</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 260 })
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'swipe' }))
    })

    it('handles zero-size popup gracefully on swipe release without throwing', () => {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection="down" snapPoints={[0.5, 1]}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Zero</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      mockSize(popup, 0, 0)

      expect(() => pointerSwipe(popup, { x: 100, y: 100 }, { x: 100, y: 220 })).not.toThrow()
    })
  })
})
