import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Drawer } from '../index'

import { useDrawerVirtualKeyboardContext } from './DrawerVirtualKeyboardContext'
import type { DrawerVirtualKeyboardContextValue } from './DrawerVirtualKeyboardContext'

// The provider schedules alignment on animation frames and probes the small viewport height
// through a hidden fixed element. jsdom has no layout, so frames are driven by hand and the
// probe reports a configurable `svh` height. By default frames run synchronously so tests that
// only care about the settled result can assert right after the triggering event; tests that
// care about frame timing call `useManualFrames()`.
let frameMode: 'sync' | 'manual' = 'sync'
let frameQueue = new Map<number, FrameRequestCallback>()
let nextFrameId = 1
let smallViewportHeight: number | null = null

function useManualFrames() {
  frameMode = 'manual'
}

function runFrames(count = 1) {
  for (let i = 0; i < count; i += 1) {
    const pending = [...frameQueue.entries()]
    frameQueue = new Map()
    for (const [, callback] of pending) {
      callback(0)
    }
    flush()
  }
}

function isSmallViewportProbe(element: HTMLElement) {
  return (
    element.parentElement === document.body &&
    element.style.position === 'fixed' &&
    element.style.visibility === 'hidden'
  )
}

beforeEach(() => {
  frameMode = 'sync'
  frameQueue = new Map()
  smallViewportHeight = null
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextFrameId++
    if (frameMode === 'sync') {
      callback(0)
    } else {
      frameQueue.set(id, callback)
    }
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frameQueue.delete(id)
  })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return isSmallViewportProbe(this) ? (smallViewportHeight ?? window.innerHeight) : 0
  })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mockVisualViewport(height: number, initialOffsetTop = 0, initialScale = 1) {
  const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'visualViewport')
  const listeners = new Map<string, Set<EventListener>>()

  const visualViewport = {
    height,
    offsetTop: initialOffsetTop,
    scale: initialScale,
    addEventListener(type: string, listener: EventListener) {
      let set = listeners.get(type)
      if (!set) {
        set = new Set()
        listeners.set(type, set)
      }
      set.add(listener)
    },
    removeEventListener(type: string, listener: EventListener) {
      listeners.get(type)?.delete(listener)
    },
  }

  Object.defineProperty(window, 'visualViewport', {
    configurable: true,
    value: visualViewport as unknown as VisualViewport,
  })

  function emit(type: string) {
    listeners.get(type)?.forEach((listener) => listener(new Event(type)))
  }

  return {
    listenerCount(type: string) {
      return listeners.get(type)?.size ?? 0
    },
    restore() {
      if (originalDescriptor) {
        Object.defineProperty(window, 'visualViewport', originalDescriptor)
      } else {
        Object.defineProperty(window, 'visualViewport', {
          configurable: true,
          value: undefined,
        })
      }
    },
    resize(nextHeight: number) {
      visualViewport.height = nextHeight
      emit('resize')
    },
    setScale(nextScale: number) {
      visualViewport.scale = nextScale
      emit('resize')
    },
    scroll(nextOffsetTop: number, nextHeight?: number) {
      visualViewport.offsetTop = nextOffsetTop
      if (nextHeight !== undefined) {
        visualViewport.height = nextHeight
      }
      emit('scroll')
    },
  }
}

function mockWindowInnerHeight(innerHeight: number) {
  const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight')

  const setHeight = (value: number) => {
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value,
    })
  }

  setHeight(innerHeight)

  return {
    set(nextHeight: number) {
      setHeight(nextHeight)
      window.dispatchEvent(new Event('resize'))
    },
    restore() {
      if (originalDescriptor) {
        Object.defineProperty(window, 'innerHeight', originalDescriptor)
      }
    },
  }
}

function createTouchEvent(
  type: string,
  touches: Array<{ clientX: number; clientY: number }>,
  changedTouches = touches,
): TouchEvent {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', { value: touches })
  Object.defineProperty(event, 'changedTouches', { value: changedTouches })
  return event as unknown as TouchEvent
}

describe('<Drawer.VirtualKeyboardProvider />', () => {
  describe('keyboard input classification', () => {
    function measureSupportedInputInset(inputType: string) {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="field" type={inputType} />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('field').focus()
        return screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset')
      } finally {
        vv.restore()
        inner.restore()
      }
    }

    it('tracks keyboard inset for <input type="text">', () => {
      expect(measureSupportedInputInset('text')).toBe('300px')
    })

    it('tracks keyboard inset for <input type="email">', () => {
      expect(measureSupportedInputInset('email')).toBe('300px')
    })

    it('tracks keyboard inset for <input type="number">', () => {
      expect(measureSupportedInputInset('number')).toBe('300px')
    })

    it('tracks keyboard inset for <input type="password">', () => {
      expect(measureSupportedInputInset('password')).toBe('300px')
    })

    it('tracks keyboard inset for <input type="search">', () => {
      expect(measureSupportedInputInset('search')).toBe('300px')
    })

    it('tracks keyboard inset for <input type="tel">', () => {
      expect(measureSupportedInputInset('tel')).toBe('300px')
    })

    it('tracks keyboard inset for <input type="url">', () => {
      expect(measureSupportedInputInset('url')).toBe('300px')
    })

    it('tracks keyboard inset for <input> without explicit type attribute', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="field" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('field').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('tracks keyboard inset for editable <textarea>', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <textarea data-testid="field" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('field').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('tracks keyboard inset for contenteditable elements', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <div data-testid="editable" contenteditable="true" tabindex={0}>
                      Editable
                    </div>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const editable = screen.getByTestId('editable')
        Object.defineProperty(editable, 'isContentEditable', { configurable: true, value: true })
        editable.focus()

        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    function measureUnsupportedInputInset(inputType: string) {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="field" type={inputType} />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const field = screen.getByTestId('field')
        field.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        return screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset')
      } finally {
        vv.restore()
        inner.restore()
      }
    }

    it('ignores non-keyboard <input type="date">', () => {
      expect(measureUnsupportedInputInset('date')).toBe('0px')
    })

    it('ignores non-keyboard <input type="checkbox">', () => {
      expect(measureUnsupportedInputInset('checkbox')).toBe('0px')
    })

    it('ignores non-keyboard <input type="radio">', () => {
      expect(measureUnsupportedInputInset('radio')).toBe('0px')
    })

    it('ignores non-keyboard <input type="button">', () => {
      expect(measureUnsupportedInputInset('button')).toBe('0px')
    })

    it('ignores non-keyboard <input type="submit">', () => {
      expect(measureUnsupportedInputInset('submit')).toBe('0px')
    })

    it('ignores non-keyboard <input type="reset">', () => {
      expect(measureUnsupportedInputInset('reset')).toBe('0px')
    })

    it('ignores non-keyboard <input type="range">', () => {
      expect(measureUnsupportedInputInset('range')).toBe('0px')
    })

    it('ignores non-keyboard <input type="color">', () => {
      expect(measureUnsupportedInputInset('color')).toBe('0px')
    })

    it('ignores non-keyboard <input type="file">', () => {
      expect(measureUnsupportedInputInset('file')).toBe('0px')
    })

    it('ignores non-keyboard <input type="time">', () => {
      expect(measureUnsupportedInputInset('time')).toBe('0px')
    })

    it('ignores non-keyboard <input type="month">', () => {
      expect(measureUnsupportedInputInset('month')).toBe('0px')
    })

    it('ignores non-keyboard <input type="week">', () => {
      expect(measureUnsupportedInputInset('week')).toBe('0px')
    })

    it('ignores non-keyboard <input type="hidden">', () => {
      expect(measureUnsupportedInputInset('hidden')).toBe('0px')
    })

    it('ignores disabled <input type="text">', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="field" type="text" disabled />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('field').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('tracks keyboard inset for readonly <input type="text">', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="field" type="text" readonly />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('field').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('ignores disabled <textarea>', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <textarea data-testid="field" disabled />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('field').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('tracks keyboard inset for readonly <textarea>', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <textarea data-testid="field" readonly />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('field').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('ignores <button> focus inside viewport', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <button type="button" data-testid="btn">
                      Action
                    </button>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('btn').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('ignores <select> focus inside viewport', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <select data-testid="sel">
                      <option value="1">One</option>
                    </select>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('sel').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('ignores non-editable focusable <div> inside viewport', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <div data-testid="box" tabindex={0}>
                      Box
                    </div>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('box').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('ignores keyboard input located outside the drawer viewport', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <>
            <input data-testid="outside-input" type="text" />
            <Drawer.Root open modal={false}>
              <Drawer.VirtualKeyboardProvider>
                <Drawer.Portal>
                  <Drawer.Viewport data-testid="viewport">
                    <Drawer.Popup>Drawer</Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.VirtualKeyboardProvider>
            </Drawer.Root>
          </>
        ))

        screen.getByTestId('outside-input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })
  })

  describe('visualViewport inset calculation', () => {
    it('sets --drawer-keyboard-inset when a keyboard input is focused and visualViewport shrinks', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const viewport = screen.getByTestId('viewport')
        const input = screen.getByTestId('input')

        input.focus()
        vv.resize(500)

        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')

        input.blur()
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('treats exact 60px overlap as below threshold and sets 0px', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        vv.resize(740)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('sets 61px inset when overlap is 61px (just above 60px threshold)', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        vv.resize(739)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('61px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('ceils fractional overlap values', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        vv.resize(679.8)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('121px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('computes --drawer-keyboard-inset accounting for non-zero visualViewport.offsetTop', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="email" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        vv.scroll(40, 500)

        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('260px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('keeps the overlap left below the scrolled visual viewport when offsetTop reduces it', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')

        // The keyboard is still detected from the height drop, so the inset follows the
        // visible band: 800 - (250 + 500).
        vv.scroll(250, 500)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('50px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('removes the inset variable instead of setting 0px when a scrolled visual viewport has no focused input', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const viewport = screen.getByTestId('viewport')
        vv.scroll(250, 500)
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('')
        expect(viewport.style.cssText).not.toContain('--drawer-keyboard-inset')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('resets inset to 0px when visualViewport expands back to full window height', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')

        vv.resize(800)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('clamps negative overlap to 0px when visualViewport.height exceeds window.innerHeight', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(900)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('recalculates inset on window resize event', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')

        inner.set(900)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('400px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('ignores pinch-zoomed viewports (scale > 1) and sets 0px', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        vv.setScale(1.5)
        vv.resize(500)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('ignores zoomed-out viewports (scale < 1) and sets 0px', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500, 0, 0.8)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('restores inset when visualViewport.scale returns to 1', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500, 0, 2)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')

        vv.setScale(1)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('handles missing window.visualViewport gracefully by setting 0px', () => {
      const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'visualViewport')
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined })

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        if (originalDescriptor) {
          Object.defineProperty(window, 'visualViewport', originalDescriptor)
        }
      }
    })

    it('updates inset across multiple consecutive visualViewport resizes', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const viewport = screen.getByTestId('viewport')
        screen.getByTestId('input').focus()

        vv.resize(650)
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('150px')

        vv.resize(520)
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('280px')

        vv.resize(460)
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('340px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('does not apply inset when visualViewport shrinks without a focused keyboard input', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        vv.resize(450)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('handles visualViewport scroll events with unchanged height', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        vv.scroll(100)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('200px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })
  })

  describe('focus transitions', () => {
    it('applies inset immediately on focusin when visualViewport is already shrunk', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(480)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('320px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('keeps inset when focus moves directly to another keyboard input', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input-a" type="text" />
                    <input data-testid="input-b" type="email" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const viewport = screen.getByTestId('viewport')
        const inputA = screen.getByTestId('input-a')
        const inputB = screen.getByTestId('input-b')

        inputA.focus()
        vv.resize(500)
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')

        inputA.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: inputB }))
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('keeps inset when focus moves directly from input to textarea', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input-a" type="text" />
                    <textarea data-testid="input-b" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const viewport = screen.getByTestId('viewport')
        const inputA = screen.getByTestId('input-a')
        const inputB = screen.getByTestId('input-b')

        inputA.focus()
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')

        inputA.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: inputB }))
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('keeps inset when focus moves directly to a contenteditable element inside viewport', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input-a" type="text" />
                    <div data-testid="editable" contenteditable="true" tabindex={0} />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const viewport = screen.getByTestId('viewport')
        const inputA = screen.getByTestId('input-a')
        const editable = screen.getByTestId('editable')
        Object.defineProperty(editable, 'isContentEditable', { configurable: true, value: true })

        inputA.focus()
        inputA.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: editable }))
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('resets inset to 0px when focusout moves to null relatedTarget', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const input = screen.getByTestId('input')
        input.focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')

        input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('resets inset to 0px when focusout moves to a button inside viewport', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                    <button type="button" data-testid="btn">
                      Submit
                    </button>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const input = screen.getByTestId('input')
        const btn = screen.getByTestId('btn')

        input.focus()
        input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: btn }))
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('resets inset to 0px when focusout moves to a disabled input', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                    <input data-testid="disabled-input" type="text" disabled />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const input = screen.getByTestId('input')
        const disabledInput = screen.getByTestId('disabled-input')

        input.focus()
        input.dispatchEvent(
          new FocusEvent('focusout', { bubbles: true, relatedTarget: disabledInput }),
        )
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('keeps the inset when focusout moves to a readonly input', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                    <input data-testid="ro-input" type="text" readonly />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const input = screen.getByTestId('input')
        const roInput = screen.getByTestId('ro-input')

        input.focus()
        input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: roInput }))
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('resets inset to 0px when focusout moves to a keyboard input outside the viewport', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <>
            <input data-testid="outside" type="text" />
            <Drawer.Root open modal={false}>
              <Drawer.VirtualKeyboardProvider>
                <Drawer.Portal>
                  <Drawer.Viewport data-testid="viewport">
                    <Drawer.Popup>
                      <input data-testid="inside" type="text" />
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.VirtualKeyboardProvider>
            </Drawer.Root>
          </>
        ))

        const inside = screen.getByTestId('inside')
        const outside = screen.getByTestId('outside')

        inside.focus()
        inside.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }))
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('resets inset to 0px on focusin to a non-keyboard input after focusing a text input', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="text-input" type="text" />
                    <input data-testid="date-input" type="date" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('text-input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')

        screen.getByTestId('date-input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('resets inset to 0px on focusin to an input outside the viewport', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <>
            <input data-testid="outside" type="text" />
            <Drawer.Root open modal={false}>
              <Drawer.VirtualKeyboardProvider>
                <Drawer.Portal>
                  <Drawer.Viewport data-testid="viewport">
                    <Drawer.Popup>
                      <input data-testid="inside" type="text" />
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.VirtualKeyboardProvider>
            </Drawer.Root>
          </>
        ))

        screen.getByTestId('inside').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')

        screen.getByTestId('outside').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('detects an input that is already focused via initialFocus when drawer opens', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      let inputRef: HTMLInputElement | undefined

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup initialFocus={() => inputRef}>
                    <input ref={(el) => (inputRef = el)} data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        expect(document.activeElement).toBe(screen.getByTestId('input'))
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('clears tracked target after blur so subsequent visualViewport resizes stay at 0px', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const input = screen.getByTestId('input')
        input.focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')

        input.blur()
        vv.resize(400)
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })
  })

  describe('drawer lifecycle, nested drawers, and cleanup', () => {
    it('removes --drawer-keyboard-inset when drawer closes', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      const [open, setOpen] = createSignal(true)

      try {
        render(() => (
          <Drawer.Root open={open()} modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal keepMounted>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const viewport = screen.getByTestId('viewport')
        screen.getByTestId('input').focus()
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')

        setOpen(false)
        flush()
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('re-applies --drawer-keyboard-inset when drawer re-opens and input is focused', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      const [open, setOpen] = createSignal(true)

      try {
        render(() => (
          <Drawer.Root open={open()} modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal keepMounted>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const viewport = screen.getByTestId('viewport')
        const input = screen.getByTestId('input')

        input.focus()
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')

        setOpen(false)
        flush()
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('')

        setOpen(true)
        flush()
        input.focus()
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('detaches visualViewport listeners on unmount', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)

      try {
        const { unmount } = render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        expect(vv.listenerCount('resize')).toBeGreaterThanOrEqual(1)
        expect(vv.listenerCount('scroll')).toBeGreaterThanOrEqual(1)

        unmount()
        expect(vv.listenerCount('resize')).toBe(0)
        expect(vv.listenerCount('scroll')).toBe(0)
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('renders safely without a Drawer.Viewport mounted', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        expect(() =>
          render(() => (
            <Drawer.Root open={false}>
              <Drawer.VirtualKeyboardProvider>
                <div data-testid="child">No Viewport Yet</div>
              </Drawer.VirtualKeyboardProvider>
            </Drawer.Root>
          )),
        ).not.toThrow()
        expect(screen.getByTestId('child')).toBeTruthy()
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('sets inset to 0px on parent drawer when a nested drawer opens', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root defaultOpen modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="parent-viewport">
                  <Drawer.Popup>
                    <input data-testid="parent-input" type="text" />
                    <Drawer.Root modal={false}>
                      <Drawer.Trigger>Open Nested</Drawer.Trigger>
                      <Drawer.Portal>
                        <Drawer.Viewport data-testid="child-viewport">
                          <Drawer.Popup>
                            Child
                            <Drawer.Close>Close Nested</Drawer.Close>
                          </Drawer.Popup>
                        </Drawer.Viewport>
                      </Drawer.Portal>
                    </Drawer.Root>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const parentViewport = screen.getByTestId('parent-viewport')
        const parentInput = screen.getByTestId('parent-input')

        parentInput.focus()
        expect(parentViewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')

        fireEvent.click(screen.getByRole('button', { name: 'Open Nested' }))
        // The parent provider disables itself and removes the variable entirely.
        expect(parentViewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('restores inset on parent drawer after nested drawer closes and parent input is refocused', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root defaultOpen modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="parent-viewport">
                  <Drawer.Popup>
                    <input data-testid="parent-input" type="text" />
                    <Drawer.Root modal={false}>
                      <Drawer.Trigger>Open Nested</Drawer.Trigger>
                      <Drawer.Portal>
                        <Drawer.Viewport>
                          <Drawer.Popup>
                            <Drawer.Close>Close Nested</Drawer.Close>
                          </Drawer.Popup>
                        </Drawer.Viewport>
                      </Drawer.Portal>
                    </Drawer.Root>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const parentViewport = screen.getByTestId('parent-viewport')
        const parentInput = screen.getByTestId('parent-input')

        fireEvent.click(screen.getByRole('button', { name: 'Open Nested' }))
        fireEvent.click(screen.getByRole('button', { name: 'Close Nested' }))

        parentInput.focus()
        expect(parentViewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('supports nested drawer having its own VirtualKeyboardProvider', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root defaultOpen modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="parent-viewport">
                  <Drawer.Popup>
                    <Drawer.Root defaultOpen modal={false}>
                      <Drawer.VirtualKeyboardProvider>
                        <Drawer.Portal>
                          <Drawer.Viewport data-testid="child-viewport">
                            <Drawer.Popup>
                              <input data-testid="child-input" type="text" />
                            </Drawer.Popup>
                          </Drawer.Viewport>
                        </Drawer.Portal>
                      </Drawer.VirtualKeyboardProvider>
                    </Drawer.Root>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('child-input').focus()
        expect(
          screen.getByTestId('child-viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('works identically with modal={true} drawers', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup>
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        screen.getByTestId('input').focus()
        expect(
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
        ).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })
  })

  describe('context and touch tracking', () => {
    it('exposes touch handlers via useDrawerVirtualKeyboardContext', () => {
      let ctx: DrawerVirtualKeyboardContextValue | undefined

      function Probe() {
        ctx = useDrawerVirtualKeyboardContext()
        return null
      }

      render(() => (
        <Drawer.Root open modal={false}>
          <Drawer.VirtualKeyboardProvider>
            <Probe />
          </Drawer.VirtualKeyboardProvider>
        </Drawer.Root>
      ))

      expect(typeof ctx?.onTouchStart).toBe('function')
      expect(typeof ctx?.onTouchMove).toBe('function')
      expect(typeof ctx?.onTouchEnd).toBe('function')
      expect(typeof ctx?.onTouchCancel).toBe('function')
    })

    it('returns undefined from useDrawerVirtualKeyboardContext outside provider', () => {
      let ctx: DrawerVirtualKeyboardContextValue | undefined =
        {} as DrawerVirtualKeyboardContextValue

      function Probe() {
        ctx = useDrawerVirtualKeyboardContext()
        return null
      }

      render(() => <Probe />)
      expect(ctx).toBeUndefined()
    })

    it('handles onTouchStart with empty touches safely', () => {
      let ctx: DrawerVirtualKeyboardContextValue | undefined

      function Probe() {
        ctx = useDrawerVirtualKeyboardContext()
        return null
      }

      render(() => (
        <Drawer.Root open modal={false}>
          <Drawer.VirtualKeyboardProvider>
            <Probe />
          </Drawer.VirtualKeyboardProvider>
        </Drawer.Root>
      ))

      expect(() => ctx!.onTouchStart(createTouchEvent('touchstart', []))).not.toThrow()
    })

    it('handles onTouchMove before onTouchStart safely', () => {
      let ctx: DrawerVirtualKeyboardContextValue | undefined

      function Probe() {
        ctx = useDrawerVirtualKeyboardContext()
        return null
      }

      render(() => (
        <Drawer.Root open modal={false}>
          <Drawer.VirtualKeyboardProvider>
            <Probe />
          </Drawer.VirtualKeyboardProvider>
        </Drawer.Root>
      ))

      expect(() =>
        ctx!.onTouchMove(createTouchEvent('touchmove', [{ clientX: 50, clientY: 50 }])),
      ).not.toThrow()
    })

    it('handles touchmove below and above tap move threshold on X and Y axes', () => {
      let ctx: DrawerVirtualKeyboardContextValue | undefined

      function Probe() {
        ctx = useDrawerVirtualKeyboardContext()
        return null
      }

      render(() => (
        <Drawer.Root open modal={false}>
          <Drawer.VirtualKeyboardProvider>
            <Probe />
          </Drawer.VirtualKeyboardProvider>
        </Drawer.Root>
      ))

      expect(() => {
        ctx!.onTouchStart(createTouchEvent('touchstart', [{ clientX: 100, clientY: 100 }]))
        ctx!.onTouchMove(createTouchEvent('touchmove', [{ clientX: 105, clientY: 105 }]))
        ctx!.onTouchMove(createTouchEvent('touchmove', [{ clientX: 120, clientY: 105 }]))
        ctx!.onTouchMove(createTouchEvent('touchmove', [{ clientX: 125, clientY: 125 }]))
        ctx!.onTouchEnd(createTouchEvent('touchend', []))
      }).not.toThrow()
    })

    it('handles onTouchCancel resetting touch tracking cleanly', () => {
      let ctx: DrawerVirtualKeyboardContextValue | undefined

      function Probe() {
        ctx = useDrawerVirtualKeyboardContext()
        return null
      }

      render(() => (
        <Drawer.Root open modal={false}>
          <Drawer.VirtualKeyboardProvider>
            <Probe />
          </Drawer.VirtualKeyboardProvider>
        </Drawer.Root>
      ))

      expect(() => {
        ctx!.onTouchStart(createTouchEvent('touchstart', [{ clientX: 100, clientY: 100 }]))
        ctx!.onTouchMove(createTouchEvent('touchmove', [{ clientX: 100, clientY: 130 }]))
        ctx!.onTouchCancel()
        ctx!.onTouchMove(createTouchEvent('touchmove', [{ clientX: 100, clientY: 150 }]))
      }).not.toThrow()
    })

    it('integrates with Drawer.Viewport touch lifecycle without breaking touch events', () => {
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)

      try {
        render(() => (
          <Drawer.Root open modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport data-testid="viewport">
                  <Drawer.Popup data-testid="popup">
                    <input data-testid="input" type="text" />
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))

        const viewport = screen.getByTestId('viewport')
        const input = screen.getByTestId('input')

        viewport.dispatchEvent(createTouchEvent('touchstart', [{ clientX: 100, clientY: 100 }]))
        document.dispatchEvent(createTouchEvent('touchmove', [{ clientX: 100, clientY: 104 }]))
        viewport.dispatchEvent(createTouchEvent('touchend', []))

        input.focus()
        expect(viewport.style.getPropertyValue('--drawer-keyboard-inset')).toBe('300px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('renders children directly without adding an extra wrapper element', () => {
      const { container } = render(() => (
        <Drawer.Root open={false}>
          <Drawer.VirtualKeyboardProvider>
            <section data-testid="direct-child">Direct</section>
          </Drawer.VirtualKeyboardProvider>
        </Drawer.Root>
      ))

      expect(container.firstElementChild).toBe(screen.getByTestId('direct-child'))
    })
  })

  describe('alignment, slack, and tap focus', () => {
    interface Rect {
      top: number
      bottom: number
    }

    function setRect(element: Element, rect: Rect | (() => Rect)) {
      element.getBoundingClientRect = () => {
        const value = typeof rect === 'function' ? rect() : rect
        return {
          ...value,
          x: 0,
          y: value.top,
          left: 0,
          right: 100,
          width: 100,
          height: value.bottom - value.top,
          toJSON() {},
        }
      }
    }

    function setScrollMetrics(element: HTMLElement, scrollHeight: number, clientHeight: number) {
      Object.defineProperty(element, 'scrollHeight', { configurable: true, value: scrollHeight })
      Object.defineProperty(element, 'clientHeight', { configurable: true, value: clientHeight })
    }

    function renderDrawer(
      options: { modal?: boolean | 'trap-focus'; open?: boolean; extra?: () => unknown } = {},
    ) {
      const [open, setOpen] = createSignal(options.open ?? true)
      render(() => (
        <Drawer.Root open={open()} modal={options.modal ?? false}>
          <Drawer.VirtualKeyboardProvider>
            <Drawer.Portal>
              <Drawer.Viewport data-testid="viewport">
                <Drawer.Popup>
                  <div data-testid="scroller" style={{ 'overflow-y': 'auto' }}>
                    <input data-testid="a" type="text" />
                    <input data-testid="b" type="text" />
                    <button data-testid="button" type="button">
                      Button
                    </button>
                    <input data-testid="checkbox" type="checkbox" />
                    <input data-testid="disabled" type="text" disabled />
                    <input data-testid="readonly" type="text" readonly />
                    <textarea data-testid="readonly-textarea" readonly />
                    <label data-testid="label" for="labelled">
                      Label
                    </label>
                    <input id="labelled" data-testid="labelled" type="text" />
                  </div>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.VirtualKeyboardProvider>
        </Drawer.Root>
      ))

      const scroller = screen.getByTestId('scroller')
      const scrollTo = vi.fn<(options: ScrollToOptions) => void>()
      scroller.scrollTo = scrollTo as unknown as typeof scroller.scrollTo
      Object.defineProperty(scroller, 'scrollTop', { configurable: true, writable: true, value: 0 })
      setScrollMetrics(scroller, 1000, 400)
      setRect(scroller, { top: 0, bottom: 400 })
      setRect(screen.getByTestId('a'), { top: 350, bottom: 380 })
      setRect(screen.getByTestId('b'), { top: 100, bottom: 130 })

      return {
        viewport: screen.getByTestId('viewport'),
        scroller,
        scrollTo,
        setOpen,
        inset: () =>
          screen.getByTestId('viewport').style.getPropertyValue('--drawer-keyboard-inset'),
      }
    }

    function mockUserAgent(userAgent: string) {
      vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent)
    }

    function tap(target: Element, touch = { clientX: 10, clientY: 10 }) {
      const start = createTouchEvent('touchstart', [touch])
      const end = createTouchEvent('touchend', [], [touch])
      target.dispatchEvent(start)
      target.dispatchEvent(end)
      flush()
      return end
    }

    it('centers a covered field in the band above the keyboard on iOS', () => {
      useManualFrames()
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      try {
        const { scrollTo, inset } = renderDrawer()
        screen.getByTestId('a').focus()
        runFrames(1)
        expect(inset()).toBe('300px')
        // The destination must hold across two checks before the scroll is issued.
        expect(scrollTo).not.toHaveBeenCalled()
        runFrames(1)
        // (350 + 380 - 16 - 384) / 2 = 165
        expect(scrollTo).toHaveBeenCalledTimes(1)
        expect(scrollTo).toHaveBeenCalledWith({ top: 165, behavior: 'smooth' })
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('uses an instant scroll when reduced motion is preferred', () => {
      useManualFrames()
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      window.matchMedia = ((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
      })) as unknown as typeof window.matchMedia
      try {
        const { scrollTo } = renderDrawer()
        screen.getByTestId('a').focus()
        runFrames(2)
        expect(scrollTo).toHaveBeenCalledWith({ top: 165, behavior: 'auto' })
      } finally {
        // @ts-expect-error jsdom has no matchMedia by default
        delete window.matchMedia
        vv.restore()
        inner.restore()
      }
    })

    it('does not scroll when the keyboard is not shown', () => {
      useManualFrames()
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(800)
      try {
        const { scrollTo, inset } = renderDrawer()
        screen.getByTestId('a').focus()
        runFrames(5)
        expect(scrollTo).not.toHaveBeenCalled()
        expect(inset()).toBe('0px')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('defers the alignment scroll until the destination stops moving', () => {
      useManualFrames()
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      try {
        const { scrollTo } = renderDrawer()
        let top = 350
        setRect(screen.getByTestId('a'), () => ({ top, bottom: top + 30 }))
        screen.getByTestId('a').focus()
        runFrames(1)
        top = 330
        runFrames(1)
        top = 310
        runFrames(1)
        expect(scrollTo).not.toHaveBeenCalled()
        // Layout settles: two consecutive checks agree.
        runFrames(2)
        expect(scrollTo).toHaveBeenCalledTimes(1)
        expect(scrollTo).toHaveBeenCalledWith({ top: 125, behavior: 'smooth' })
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('eventually aligns when geometry never settles', () => {
      useManualFrames()
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      try {
        const { scrollTo } = renderDrawer()
        let top = 350
        setRect(screen.getByTestId('a'), () => {
          top += 3
          return { top, bottom: top + 30 }
        })
        screen.getByTestId('a').focus()
        // `getBoundingClientRect` is read once per measurement of the field, so the
        // destination keeps moving every frame until the settle frame cap is hit.
        runFrames(59)
        expect(scrollTo).not.toHaveBeenCalled()
        runFrames(5)
        expect(scrollTo).toHaveBeenCalled()
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('adds scroll slack under the keyboard and restores it on blur', () => {
      useManualFrames()
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      try {
        const { scroller } = renderDrawer()
        scroller.style.paddingBottom = '4px'
        scroller.style.scrollPaddingBottom = '2px'
        scroller.style.overflowAnchor = 'auto'
        setRect(scroller, { top: 0, bottom: 700 })
        screen.getByTestId('a').focus()
        runFrames(1)
        // 200px of the container sits under the keyboard; baseline padding is at least 16px.
        expect(scroller.style.paddingBottom).toBe('216px')
        expect(scroller.style.scrollPaddingBottom).toBe('18px')
        expect(scroller.style.overflowAnchor).toBe('none')

        screen.getByTestId('a').blur()
        runFrames(1)
        expect(scroller.style.paddingBottom).toBe('4px')
        expect(scroller.style.scrollPaddingBottom).toBe('2px')
        expect(scroller.style.overflowAnchor).toBe('auto')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('ignores sub-pixel overlap when applying slack', () => {
      useManualFrames()
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      try {
        const { scroller } = renderDrawer()
        setRect(scroller, { top: 0, bottom: 500.5 })
        screen.getByTestId('a').focus()
        runFrames(1)
        expect(scroller.style.paddingBottom).toBe('')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('restores every inline style, listener and the inset when the drawer closes', () => {
      useManualFrames()
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      try {
        const { viewport, scroller, setOpen } = renderDrawer()
        const inset = () => viewport.style.getPropertyValue('--drawer-keyboard-inset')
        setRect(scroller, { top: 0, bottom: 700 })
        screen.getByTestId('a').focus()
        runFrames(1)
        expect(vv.listenerCount('resize')).toBe(1)
        expect(
          [...document.body.children].some(
            (el) => (el as HTMLElement).style.visibility === 'hidden',
          ),
        ).toBe(true)

        setOpen(false)
        flush()
        expect(scroller.style.paddingBottom).toBe('')
        expect(scroller.style.overflowAnchor).toBe('')
        expect(inset()).toBe('')
        expect(vv.listenerCount('resize')).toBe(0)
        expect(vv.listenerCount('scroll')).toBe(0)
        expect(
          [...document.body.children].some(
            (el) =>
              (el as HTMLElement).style.visibility === 'hidden' && !el.hasAttribute('data-testid'),
          ),
        ).toBe(false)
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('clears inset and slack when the focused field is removed', () => {
      useManualFrames()
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      try {
        const { scroller, inset } = renderDrawer()
        setRect(scroller, { top: 0, bottom: 700 })
        const field = screen.getByTestId('a')
        field.focus()
        runFrames(1)
        expect(inset()).toBe('300px')

        field.remove()
        vv.resize(500)
        runFrames(1)
        expect(inset()).toBe('0px')
        expect(scroller.style.paddingBottom).toBe('')
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    it('stops pending alignment once the user touches the screen', () => {
      useManualFrames()
      const inner = mockWindowInnerHeight(800)
      const vv = mockVisualViewport(500)
      try {
        const { scrollTo } = renderDrawer()
        screen.getByTestId('a').focus()
        runFrames(1)
        document.dispatchEvent(new Event('pointerdown', { bubbles: true }))
        runFrames(5)
        expect(scrollTo).not.toHaveBeenCalled()
      } finally {
        vv.restore()
        inner.restore()
      }
    })

    describe('realigning after focus moves with the keyboard open', () => {
      it('runs bounded delayed passes that re-issue a canceled scroll', () => {
        useManualFrames()
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          const { scrollTo } = renderDrawer()
          screen.getByTestId('b').focus()
          runFrames(1)
          // Field B is already visible, so nothing scrolls until focus moves to A.
          screen.getByTestId('a').focus()
          runFrames(3)
          expect(scrollTo).toHaveBeenCalledTimes(1)

          // The scroll never progresses (canceled by the native reveal); every delayed pass
          // re-issues it, up to the pass limit.
          vi.advanceTimersByTime(150)
          expect(scrollTo).toHaveBeenCalledTimes(2)
          vi.advanceTimersByTime(150)
          expect(scrollTo).toHaveBeenCalledTimes(3)
          vi.advanceTimersByTime(150)
          vi.advanceTimersByTime(150)
          const afterPasses = scrollTo.mock.calls.length
          vi.advanceTimersByTime(2000)
          runFrames(3)
          expect(scrollTo.mock.calls.length).toBe(afterPasses)
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('leaves a scroll that is still progressing alone', () => {
        useManualFrames()
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          const { scroller, scrollTo } = renderDrawer()
          // The field moves with the container's scroll position, as in a real layout.
          setRect(screen.getByTestId('a'), () => ({
            top: 350 - scroller.scrollTop,
            bottom: 380 - scroller.scrollTop,
          }))
          screen.getByTestId('b').focus()
          runFrames(1)
          screen.getByTestId('a').focus()
          runFrames(3)
          expect(scrollTo).toHaveBeenCalledTimes(1)

          scroller.scrollTop = 40
          vi.advanceTimersByTime(150)
          scroller.scrollTop = 80
          vi.advanceTimersByTime(150)
          expect(scrollTo).toHaveBeenCalledTimes(1)

          scroller.scrollTop = 165
          vi.advanceTimersByTime(600)
          expect(scrollTo).toHaveBeenCalledTimes(1)
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('presents the incoming field as centered while native focus moves, then restores it', () => {
        useManualFrames()
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          renderDrawer()
          const a = screen.getByTestId('a')
          const b = screen.getByTestId('b')
          a.focus()
          runFrames(1)

          b.style.opacity = '0.5'
          fireEvent.focusOut(a, { relatedTarget: b })
          // Visible band is 0..500: (0 + 500 - 100 - 130) / 2 = 135.
          expect(b.style.opacity).toBe('0')
          expect(b.style.transform).toBe('translateY(135px)')
          expect(b.style.transition).toBe('none')

          b.focus()
          expect(b.style.opacity).toBe('0.5')
          expect(b.style.transform).toBe('')
          expect(b.style.transition).toBe('')
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('restores a preempted field on the next frame when focus never lands', () => {
        useManualFrames()
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          renderDrawer()
          const a = screen.getByTestId('a')
          const b = screen.getByTestId('b')
          a.focus()
          runFrames(1)
          fireEvent.focusOut(a, { relatedTarget: b })
          expect(b.style.opacity).toBe('0')
          runFrames(1)
          expect(b.style.opacity).toBe('')
        } finally {
          vv.restore()
          inner.restore()
        }
      })
    })

    describe('window scroll pinning', () => {
      it('jumps back instantly when a modal drawer sees the page scroll', () => {
        useManualFrames()
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
        try {
          renderDrawer({ modal: true })
          screen.getByTestId('a').focus()
          runFrames(1)
          Object.defineProperty(window, 'scrollY', { configurable: true, value: 120 })
          window.dispatchEvent(new Event('scroll'))
          expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 0, behavior: 'instant' })
        } finally {
          Reflect.deleteProperty(window, 'scrollY')
          vv.restore()
          inner.restore()
        }
      })

      it('leaves the page scroll alone for non-modal drawers', () => {
        useManualFrames()
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
        try {
          renderDrawer({ modal: false })
          screen.getByTestId('a').focus()
          runFrames(1)
          Object.defineProperty(window, 'scrollY', { configurable: true, value: 120 })
          window.dispatchEvent(new Event('scroll'))
          expect(scrollTo).not.toHaveBeenCalled()
        } finally {
          Reflect.deleteProperty(window, 'scrollY')
          vv.restore()
          inner.restore()
        }
      })
    })

    describe('layout viewport resized for the keyboard (Chrome on iOS)', () => {
      it('keeps detecting the keyboard after the layout viewport follows it', () => {
        useManualFrames()
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          const { scrollTo, inset } = renderDrawer()
          screen.getByTestId('a').focus()
          runFrames(2)
          expect(inset()).toBe('300px')
          scrollTo.mockClear()

          // `svh` and the layout viewport now both match the visual viewport: no overlap is
          // visible any more, and an inset would lift the already-moved fixed content twice.
          smallViewportHeight = 500
          inner.set(500)
          runFrames(1)
          expect(inset()).toBe('0px')
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('does not detect a keyboard that never overlapped the layout viewport', () => {
        useManualFrames()
        const inner = mockWindowInnerHeight(500)
        const vv = mockVisualViewport(500)
        try {
          const { scrollTo } = renderDrawer()
          smallViewportHeight = 500
          screen.getByTestId('a').focus()
          runFrames(5)
          expect(scrollTo).not.toHaveBeenCalled()
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('forgets the keyboard after a substantial visual height change', () => {
        useManualFrames()
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          const { inset } = renderDrawer()
          screen.getByTestId('a').focus()
          runFrames(2)
          expect(inset()).toBe('300px')

          smallViewportHeight = 700
          inner.set(700)
          vv.resize(700)
          runFrames(1)
          expect(inset()).toBe('0px')
        } finally {
          vv.restore()
          inner.restore()
        }
      })
    })

    describe('alignment on Android', () => {
      const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0'

      it('does not center a field that is already visible', () => {
        useManualFrames()
        mockUserAgent(ANDROID)
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          const { scrollTo } = renderDrawer()
          screen.getByTestId('b').focus()
          runFrames(5)
          expect(scrollTo).not.toHaveBeenCalled()
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('reveals a covered field by the minimum distance', () => {
        useManualFrames()
        mockUserAgent(ANDROID)
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          const { scroller, scrollTo } = renderDrawer()
          setRect(screen.getByTestId('a'), { top: 380, bottom: 420 })
          setRect(scroller, { top: 0, bottom: 700 })
          screen.getByTestId('a').focus()
          runFrames(3)
          // Container is clipped to the keyboard top (500); field fits, nothing to reveal.
          expect(scrollTo).not.toHaveBeenCalled()

          setRect(scroller, { top: 0, bottom: 400 })
          vv.resize(500)
          runFrames(3)
          // Field bottom 420 vs clipped bottom 400: 20 + margin 16 = 36.
          expect(scrollTo).toHaveBeenCalledWith({ top: 36, behavior: 'smooth' })
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('re-issues a canceled alignment scroll within a few frames, up to a limit', () => {
        useManualFrames()
        mockUserAgent(ANDROID)
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          const { scrollTo } = renderDrawer()
          setRect(screen.getByTestId('a'), { top: 380, bottom: 420 })
          setRect(screen.getByTestId('scroller'), { top: 0, bottom: 400 })
          screen.getByTestId('a').focus()
          runFrames(2)
          expect(scrollTo).toHaveBeenCalledTimes(1)

          // The scroll never moves scrollTop: 3 stalled frames trigger each re-issue.
          runFrames(3)
          expect(scrollTo).toHaveBeenCalledTimes(2)
          runFrames(3)
          expect(scrollTo).toHaveBeenCalledTimes(3)
          runFrames(3)
          expect(scrollTo).toHaveBeenCalledTimes(4)
          runFrames(20)
          expect(scrollTo).toHaveBeenCalledTimes(4)
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('detects a keyboard that resizes the layout viewport', () => {
        useManualFrames()
        mockUserAgent(ANDROID)
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(800)
        try {
          const { inset } = renderDrawer()
          screen.getByTestId('a').focus()
          runFrames(1)
          expect(inset()).toBe('0px')

          // Layout and visual viewport shrink together, so only the drop from the tallest
          // layout height reveals the keyboard.
          smallViewportHeight = 500
          inner.set(500)
          vv.resize(500)
          runFrames(1)
          expect(inset()).toBe('0px')
          vv.resize(520)
          runFrames(1)
          // Still tracked: the visual height moved by less than the threshold.
          expect(inset()).toBe('0px')
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('does not treat a rotation as the keyboard', () => {
        useManualFrames()
        mockUserAgent(ANDROID)
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(800)
        try {
          const { scrollTo } = renderDrawer()
          screen.getByTestId('a').focus()
          runFrames(2)
          Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 })
          inner.set(500)
          vv.resize(500)
          smallViewportHeight = 500
          setRect(screen.getByTestId('a'), { top: 380, bottom: 420 })
          setRect(screen.getByTestId('scroller'), { top: 0, bottom: 400 })
          runFrames(5)
          expect(scrollTo).not.toHaveBeenCalled()
        } finally {
          Reflect.deleteProperty(window, 'innerWidth')
          vv.restore()
          inner.restore()
        }
      })
    })

    describe('tap to focus', () => {
      it('focuses the tapped keyboard input synchronously and redispatches the click', () => {
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(800)
        try {
          renderDrawer()
          const a = screen.getByTestId('a') as HTMLInputElement
          const onClick = vi.fn<(event: Event) => void>()
          a.addEventListener('click', onClick)
          const focusSpy = vi.spyOn(a, 'focus')

          const end = tap(a)

          expect(end.defaultPrevented).toBe(true)
          expect(document.activeElement).toBe(a)
          expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true })
          expect(onClick).toHaveBeenCalledTimes(1)
          const click = onClick.mock.calls[0]![0] as MouseEvent
          expect(click.clientX).toBe(10)
          expect(click.clientY).toBe(10)
          expect(click.detail).toBe(1)
          // The off-screen geometry override never leaks past the focus call.
          expect(a.style.opacity).toBe('')
          expect(a.style.transform).toBe('')
          expect(a.style.transition).toBe('')
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('overrides the field geometry off-screen only while focus is applied', () => {
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(800)
        try {
          renderDrawer()
          const a = screen.getByTestId('a') as HTMLInputElement
          const seen: Array<{ opacity: string; transform: string; transition: string }> = []
          a.addEventListener('focusin', () => {
            seen.push({
              opacity: a.style.opacity,
              transform: a.style.transform,
              transition: a.style.transition,
            })
          })
          a.style.opacity = '0.9'
          tap(a)
          expect(seen[0]).toEqual({
            opacity: '0',
            transform: 'translateY(-2000px)',
            transition: 'none',
          })
          expect(a.style.opacity).toBe('0.9')
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('does not focus after the finger moved past the tap threshold', () => {
        renderDrawer()
        const a = screen.getByTestId('a')
        a.dispatchEvent(createTouchEvent('touchstart', [{ clientX: 10, clientY: 10 }]))
        document.dispatchEvent(createTouchEvent('touchmove', [{ clientX: 10, clientY: 40 }]))
        const end = createTouchEvent('touchend', [], [{ clientX: 10, clientY: 40 }])
        a.dispatchEvent(end)
        expect(end.defaultPrevented).toBe(false)
        expect(document.activeElement).not.toBe(a)
      })

      it('does not focus on touchend without touchstart or after touchcancel', () => {
        renderDrawer()
        const a = screen.getByTestId('a')
        const end = createTouchEvent('touchend', [], [{ clientX: 10, clientY: 10 }])
        a.dispatchEvent(end)
        expect(document.activeElement).not.toBe(a)

        a.dispatchEvent(createTouchEvent('touchstart', [{ clientX: 10, clientY: 10 }]))
        a.dispatchEvent(createTouchEvent('touchcancel', []))
        const end2 = createTouchEvent('touchend', [], [{ clientX: 10, clientY: 10 }])
        a.dispatchEvent(end2)
        expect(end2.defaultPrevented).toBe(false)
        expect(document.activeElement).not.toBe(a)
      })

      it('ignores a touchend without a lift coordinate', () => {
        renderDrawer()
        const a = screen.getByTestId('a')
        a.dispatchEvent(createTouchEvent('touchstart', [{ clientX: 10, clientY: 10 }]))
        const end = createTouchEvent('touchend', [])
        a.dispatchEvent(end)
        expect(end.defaultPrevented).toBe(false)
        expect(document.activeElement).not.toBe(a)
      })

      it('preserves native taps on non-keyboard inputs, disabled inputs and buttons', () => {
        renderDrawer()
        for (const id of ['checkbox', 'disabled', 'button']) {
          const end = tap(screen.getByTestId(id))
          expect(end.defaultPrevented).toBe(false)
        }
      })

      it('focuses a tapped readonly input and textarea like upstream', () => {
        renderDrawer()
        for (const id of ['readonly', 'readonly-textarea']) {
          const field = screen.getByTestId(id)
          const end = tap(field)
          expect(end.defaultPrevented).toBe(true)
          expect(document.activeElement).toBe(field)
        }
      })

      it('focuses the control of a tapped label', () => {
        renderDrawer()
        const label = screen.getByTestId('label')
        const end = tap(label)
        expect(end.defaultPrevented).toBe(true)
        expect(document.activeElement).toBe(screen.getByTestId('labelled'))
      })

      it('preserves native taps while pinch-zoomed', () => {
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(800, 0, 2)
        try {
          renderDrawer()
          const end = tap(screen.getByTestId('a'))
          expect(end.defaultPrevented).toBe(false)
          expect(document.activeElement).not.toBe(screen.getByTestId('a'))
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('preserves native taps on an already-focused input while the keyboard is up', () => {
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          renderDrawer()
          const a = screen.getByTestId('a')
          a.focus()
          const end = tap(a)
          expect(end.defaultPrevented).toBe(false)
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('re-focuses an already-focused input when the keyboard is down', () => {
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(800)
        try {
          renderDrawer()
          const a = screen.getByTestId('a')
          a.focus()
          const end = tap(a)
          expect(end.defaultPrevented).toBe(true)
          expect(document.activeElement).toBe(a)
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('always lets the native tap through on an already-focused input on Android', () => {
        mockUserAgent('Mozilla/5.0 (Linux; Android 14) Chrome/126.0')
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(800)
        try {
          renderDrawer()
          const a = screen.getByTestId('a')
          a.focus()
          const end = tap(a)
          expect(end.defaultPrevented).toBe(false)
        } finally {
          vv.restore()
          inner.restore()
        }
      })

      it('does not focus while a nested drawer is open', () => {
        render(() => (
          <Drawer.Root defaultOpen modal={false}>
            <Drawer.VirtualKeyboardProvider>
              <Drawer.Portal>
                <Drawer.Viewport>
                  <Drawer.Popup>
                    <input data-testid="parent-input" type="text" />
                    <Drawer.Root modal={false}>
                      <Drawer.Trigger>Open Nested</Drawer.Trigger>
                      <Drawer.Portal>
                        <Drawer.Viewport>
                          <Drawer.Popup>Child</Drawer.Popup>
                        </Drawer.Viewport>
                      </Drawer.Portal>
                    </Drawer.Root>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.VirtualKeyboardProvider>
          </Drawer.Root>
        ))
        fireEvent.click(screen.getByRole('button', { name: 'Open Nested' }))
        const input = screen.getByTestId('parent-input')
        const end = tap(input)
        expect(end.defaultPrevented).toBe(false)
        expect(document.activeElement).not.toBe(input)
      })

      describe('lift point resolution', () => {
        let elementFromPoint: ReturnType<typeof vi.fn<(x: number, y: number) => Element | null>>

        beforeEach(() => {
          elementFromPoint = vi.fn<(x: number, y: number) => Element | null>()
          Object.defineProperty(document, 'elementFromPoint', {
            configurable: true,
            value: elementFromPoint,
          })
        })

        afterEach(() => {
          Reflect.deleteProperty(document, 'elementFromPoint')
        })

        it('focuses the input under the lift point instead of the touchstart target', () => {
          renderDrawer()
          const a = screen.getByTestId('a')
          const b = screen.getByTestId('b')
          elementFromPoint.mockReturnValue(b)
          const end = tap(a)
          expect(end.defaultPrevented).toBe(true)
          expect(document.activeElement).toBe(b)
        })

        it('does not steal a tap that lifts over another interactive element', () => {
          renderDrawer()
          elementFromPoint.mockReturnValue(screen.getByTestId('button'))
          const end = tap(screen.getByTestId('a'))
          expect(end.defaultPrevented).toBe(false)
          expect(document.activeElement).not.toBe(screen.getByTestId('a'))
        })

        it('does not steal a tap that lifts over a label of a non-keyboard control', () => {
          renderDrawer()
          const label = document.createElement('label')
          const text = document.createElement('span')
          label.append(text)
          screen.getByTestId('scroller').append(label)
          elementFromPoint.mockReturnValue(text)
          const end = tap(screen.getByTestId('a'))
          expect(end.defaultPrevented).toBe(false)
        })

        it('probes nearby points to compensate for retargeted taps', () => {
          renderDrawer()
          const b = screen.getByTestId('b')
          const filler = document.createElement('div')
          screen.getByTestId('scroller').append(filler)
          elementFromPoint.mockImplementation((x: number, y: number) =>
            x === 10 && y === 26 ? b : filler,
          )
          const end = tap(screen.getByTestId('a'))
          expect(end.defaultPrevented).toBe(true)
          expect(document.activeElement).toBe(b)
        })

        it('falls back to the touch target when point lookup misses', () => {
          renderDrawer()
          elementFromPoint.mockReturnValue(null)
          const a = screen.getByTestId('a')
          const end = tap(a)
          expect(end.defaultPrevented).toBe(true)
          expect(document.activeElement).toBe(a)
        })

        it('does not focus a lift-point target outside the drawer', () => {
          renderDrawer()
          const outside = document.createElement('input')
          outside.type = 'text'
          document.body.append(outside)
          elementFromPoint.mockReturnValue(outside)
          const end = tap(screen.getByTestId('a'))
          expect(end.defaultPrevented).toBe(false)
          expect(document.activeElement).not.toBe(outside)
          outside.remove()
        })
      })

      it('clears keyboard state when a tapped input redirects focus away', () => {
        useManualFrames()
        const inner = mockWindowInnerHeight(800)
        const vv = mockVisualViewport(500)
        try {
          const { inset } = renderDrawer()
          const a = screen.getByTestId('a') as HTMLInputElement
          const button = screen.getByTestId('button')
          a.addEventListener('focusin', () => button.focus())
          tap(a)
          runFrames(2)
          expect(document.activeElement).toBe(button)
          expect(inset()).toBe('0px')
        } finally {
          vv.restore()
          inner.restore()
        }
      })
    })
  })
})
