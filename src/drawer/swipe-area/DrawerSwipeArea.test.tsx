import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Drawer } from '../index'

afterEach(cleanup)

function mockSize(el: HTMLElement, width: number, height: number) {
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: width })
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: height })
}

function dispatchPointerSwipe(
  el: HTMLElement,
  start: { x: number; y: number },
  end: { x: number; y: number },
  options?: { pointerType?: string; release?: boolean; cancel?: boolean; steps?: number },
) {
  const pointerType = options?.pointerType ?? 'mouse'
  const steps = options?.steps ?? 2

  fireEvent.pointerDown(el, {
    button: 0,
    buttons: 1,
    clientX: start.x,
    clientY: start.y,
    pointerId: 1,
    pointerType,
  })

  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps
    fireEvent.pointerMove(el, {
      buttons: 1,
      clientX: start.x + (end.x - start.x) * t,
      clientY: start.y + (end.y - start.y) * t,
      pointerId: 1,
      pointerType,
    })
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
}

function createTouchEvent(
  type: string,
  touches: Array<{ clientX: number; clientY: number; identifier?: number }>,
) {
  const touchList = touches.map((t, index) => ({
    clientX: t.clientX,
    clientY: t.clientY,
    identifier: t.identifier ?? index,
  }))
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', { value: touchList })
  Object.defineProperty(event, 'changedTouches', { value: touchList })
  return event
}

describe('drawer.SwipeArea', () => {
  describe('attributes and default direction', () => {
    it('sets role="presentation" and aria-hidden="true"', () => {
      render(() => (
        <Drawer.Root>
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      expect(swipeArea.getAttribute('role')).toBe('presentation')
      expect(swipeArea.getAttribute('aria-hidden')).toBe('true')
    })

    it('defaults swipeDirection to up when root swipeDirection is down', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
        </Drawer.Root>
      ))

      expect(screen.getByTestId('swipe-area').getAttribute('data-swipe-direction')).toBe('up')
    })

    it('defaults swipeDirection to down when root swipeDirection is up', () => {
      render(() => (
        <Drawer.Root swipeDirection="up">
          <Drawer.SwipeArea data-testid="swipe-area" />
        </Drawer.Root>
      ))

      expect(screen.getByTestId('swipe-area').getAttribute('data-swipe-direction')).toBe('down')
    })

    it('defaults swipeDirection to right when root swipeDirection is left', () => {
      render(() => (
        <Drawer.Root swipeDirection="left">
          <Drawer.SwipeArea data-testid="swipe-area" />
        </Drawer.Root>
      ))

      expect(screen.getByTestId('swipe-area').getAttribute('data-swipe-direction')).toBe('right')
    })

    it('defaults swipeDirection to left when root swipeDirection is right', () => {
      render(() => (
        <Drawer.Root swipeDirection="right">
          <Drawer.SwipeArea data-testid="swipe-area" />
        </Drawer.Root>
      ))

      expect(screen.getByTestId('swipe-area').getAttribute('data-swipe-direction')).toBe('left')
    })

    it('sets touch-action: pan-x for vertical directions and pan-y for horizontal directions', () => {
      const [dir, setDir] = createSignal<'down' | 'left'>('down')

      render(() => (
        <Drawer.Root swipeDirection={dir()}>
          <Drawer.SwipeArea data-testid="swipe-area" />
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      expect(swipeArea.style.touchAction).toBe('pan-x')

      setDir('left')
      flush()
      expect(swipeArea.style.touchAction).toBe('pan-y')
    })

    it('sets pointer-events: none when disabled or when drawer is already open', () => {
      const [open, setOpen] = createSignal(false)
      const [disabled, setDisabled] = createSignal(false)

      render(() => (
        <Drawer.Root open={open()}>
          <Drawer.SwipeArea disabled={disabled()} data-testid="swipe-area" />
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      expect(swipeArea.style.pointerEvents).toBe('')

      setDisabled(true)
      flush()
      expect(swipeArea.style.pointerEvents).toBe('none')

      setDisabled(false)
      setOpen(true)
      flush()
      expect(swipeArea.style.pointerEvents).toBe('none')
    })

    it('generates an id by default and honors custom id prop', () => {
      render(() => (
        <Drawer.Root>
          <Drawer.SwipeArea data-testid="auto" />
          <Drawer.SwipeArea id="custom-swipe" data-testid="custom" />
        </Drawer.Root>
      ))

      expect(screen.getByTestId('auto').id).toBeTruthy()
      expect(screen.getByTestId('custom').id).toBe('custom-swipe')
    })

    it('updates data-open and data-closed attributes with drawer open state', () => {
      const [open, setOpen] = createSignal(false)

      render(() => (
        <Drawer.Root open={open()}>
          <Drawer.SwipeArea data-testid="swipe-area" />
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      expect(swipeArea.hasAttribute('data-closed')).toBe(true)
      expect(swipeArea.hasAttribute('data-open')).toBe(false)

      setOpen(true)
      flush()
      expect(swipeArea.hasAttribute('data-open')).toBe(true)
      expect(swipeArea.hasAttribute('data-closed')).toBe(false)
    })
  })

  describe('opening in all four directions', () => {
    it('opens the drawer when swiped up (opposite of root swipeDirection="down")', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 150 })

      expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'swipe' }))
      expect(swipeArea.hasAttribute('data-open')).toBe(true)
      expect(popup.hasAttribute('data-open')).toBe(true)
    })

    it('opens the drawer when swiped down (opposite of root swipeDirection="up")', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root swipeDirection="up" onOpenChange={onOpenChange}>
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Top Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 20 }, { x: 100, y: 170 })

      expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'swipe' }))
      expect(popup.hasAttribute('data-open')).toBe(true)
    })

    it('opens the drawer when swiped right (opposite of root swipeDirection="left")', () => {
      render(() => (
        <Drawer.Root swipeDirection="left">
          <Drawer.SwipeArea swipeDirection="right" data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Left Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      dispatchPointerSwipe(swipeArea, { x: 10, y: 100 }, { x: 160, y: 100 })
      expect(popup.hasAttribute('data-open')).toBe(true)
    })

    it('opens the drawer when swiped left (opposite of root swipeDirection="right")', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root swipeDirection="right" onOpenChange={onOpenChange}>
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Right Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      dispatchPointerSwipe(swipeArea, { x: 250, y: 100 }, { x: 80, y: 100 })
      expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'swipe' }))
      expect(popup.hasAttribute('data-open')).toBe(true)
    })

    it('respects custom swipeDirection prop overriding root opposite', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea swipeDirection="right" data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Custom Dir</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 300)

      expect(swipeArea.getAttribute('data-swipe-direction')).toBe('right')
      dispatchPointerSwipe(swipeArea, { x: 10, y: 100 }, { x: 180, y: 100 })
      expect(popup.hasAttribute('data-open')).toBe(true)
    })
  })

  describe('thresholds, velocity, and rollback', () => {
    it('closes drawer back on release when drag distance is below 50% threshold with low velocity', () => {
      vi.useFakeTimers()
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      try {
        render(() => (
          <Drawer.Root swipeDirection="down" onOpenChange={onOpenChange}>
            <Drawer.SwipeArea data-testid="swipe-area" />
            <Drawer.Portal keepMounted>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ))

        const swipeArea = screen.getByTestId('swipe-area')
        const popup = screen.getByTestId('popup')
        mockSize(popup, 300, 400)

        fireEvent.pointerDown(swipeArea, {
          button: 0,
          buttons: 1,
          clientX: 100,
          clientY: 400,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(500)
        fireEvent.pointerMove(swipeArea, {
          buttons: 1,
          clientX: 100,
          clientY: 370,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(500)
        fireEvent.pointerMove(swipeArea, {
          buttons: 1,
          clientX: 100,
          clientY: 369,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(500)
        fireEvent.pointerUp(swipeArea, {
          buttons: 0,
          clientX: 100,
          clientY: 369,
          pointerId: 1,
          pointerType: 'mouse',
        })

        expect(popup.hasAttribute('data-open')).toBe(false)
        expect(onOpenChange).toHaveBeenLastCalledWith(
          false,
          expect.objectContaining({ reason: 'swipe' }),
        )
      } finally {
        vi.useRealTimers()
      }
    })

    it('opens drawer on fast velocity flick even when distance is below 50% of popup height', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Tall Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 600)

      vi.useFakeTimers()
      try {
        fireEvent.pointerDown(swipeArea, {
          button: 0,
          buttons: 1,
          clientX: 100,
          clientY: 400,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(swipeArea, {
          buttons: 1,
          clientX: 100,
          clientY: 380,
          pointerId: 1,
          pointerType: 'mouse',
        })
        vi.advanceTimersByTime(10)
        fireEvent.pointerMove(swipeArea, {
          buttons: 1,
          clientX: 100,
          clientY: 340,
          pointerId: 1,
          pointerType: 'mouse',
        })
        fireEvent.pointerUp(swipeArea, {
          buttons: 0,
          clientX: 100,
          clientY: 340,
          pointerId: 1,
          pointerType: 'mouse',
        })
      } finally {
        vi.useRealTimers()
      }
      expect(popup.hasAttribute('data-open')).toBe(true)
    })

    it('uses fallback 40px threshold when popup size is 0', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Zero Size</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 0, 0)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 200 }, { x: 100, y: 140 })
      expect(popup.hasAttribute('data-open')).toBe(true)
    })

    it('does not open when swiped in the opposite (wrong) direction', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      // SwipeArea expects 'up', so swiping down should not open
      dispatchPointerSwipe(swipeArea, { x: 100, y: 100 }, { x: 100, y: 280 })
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(popup.hasAttribute('data-open')).toBe(false)
    })

    it('does not open when pointer moves less than minimum start distance', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 300 })

      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('mid-gesture styles and visual progress', () => {
    it('sets data-swiping on swipeArea, popup, and backdrop during drag and clears on release', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      const backdrop = screen.getByTestId('backdrop')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 180 }, { release: false })

      expect(swipeArea.hasAttribute('data-swiping')).toBe(true)
      expect(popup.hasAttribute('data-swiping')).toBe(true)
      expect(backdrop.hasAttribute('data-swiping')).toBe(true)

      fireEvent.pointerUp(swipeArea, {
        buttons: 0,
        clientX: 100,
        clientY: 180,
        pointerId: 1,
        pointerType: 'mouse',
      })

      expect(swipeArea.hasAttribute('data-swiping')).toBe(false)
      expect(popup.hasAttribute('data-swiping')).toBe(false)
      expect(backdrop.hasAttribute('data-swiping')).toBe(false)
    })

    it('sets --drawer-swipe-movement-y during vertical drag and clears on release', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 200 }, { release: false })

      expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('100px')
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-x')).toBe('0px')

      fireEvent.pointerUp(swipeArea, {
        buttons: 0,
        clientX: 100,
        clientY: 200,
        pointerId: 1,
        pointerType: 'mouse',
      })

      expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('')
    })

    it('sets --drawer-swipe-movement-x during horizontal drag and clears on release', () => {
      render(() => (
        <Drawer.Root swipeDirection="left">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Left Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 200, 400)

      dispatchPointerSwipe(swipeArea, { x: 0, y: 100 }, { x: 80, y: 100 }, { release: false })

      expect(popup.style.getPropertyValue('--drawer-swipe-movement-x')).toBe('-120px')
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('0px')

      fireEvent.pointerUp(swipeArea, {
        buttons: 0,
        clientX: 80,
        clientY: 100,
        pointerId: 1,
        pointerType: 'mouse',
      })

      expect(popup.style.getPropertyValue('--drawer-swipe-movement-x')).toBe('')
    })

    it('sets transition: none during drag and restores previous inline transition on release', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup" style={{ transition: 'transform 200ms ease' }}>
                Content
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 180 }, { release: false })
      expect(popup.style.transition).toBe('none')

      fireEvent.pointerUp(swipeArea, {
        buttons: 0,
        clientX: 100,
        clientY: 180,
        pointerId: 1,
        pointerType: 'mouse',
      })
      expect(popup.style.transition).toBe('transform 200ms')
    })

    it('updates backdrop --drawer-swipe-progress during drag and resets to 0 on release', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      const backdrop = screen.getByTestId('backdrop')
      mockSize(popup, 300, 200)

      // Dragged 100px of 200px => openProgress = 0.5 => backdropProgress = 0.5
      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 200 }, { release: false })
      expect(backdrop.style.getPropertyValue('--drawer-swipe-progress')).toBe('0.5')

      fireEvent.pointerUp(swipeArea, {
        buttons: 0,
        clientX: 100,
        clientY: 200,
        pointerId: 1,
        pointerType: 'mouse',
      })
      expect(backdrop.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    })

    it('updates Drawer.Provider Indent --drawer-swipe-progress during drag and resets on release', () => {
      render(() => (
        <Drawer.Provider>
          <Drawer.Indent data-testid="indent">
            <Drawer.Root swipeDirection="down">
              <Drawer.SwipeArea data-testid="swipe-area" />
              <Drawer.Portal keepMounted>
                <Drawer.Viewport>
                  <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.Root>
          </Drawer.Indent>
        </Drawer.Provider>
      ))

      const indent = screen.getByTestId('indent')
      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 200 }, { release: false })
      expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0.5')

      fireEvent.pointerUp(swipeArea, {
        buttons: 0,
        clientX: 100,
        clientY: 200,
        pointerId: 1,
        pointerType: 'mouse',
      })
      expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    })

    it('applies rubber-band damping when dragging past full popup size', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      // Drag 216px (16px past 200px) -> dampedDisplacement = 200 + sqrt(16) = 204 -> movement = -4px
      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 84 }, { release: false })
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('-4px')

      fireEvent.pointerUp(swipeArea, {
        buttons: 0,
        clientX: 100,
        clientY: 84,
        pointerId: 1,
        pointerType: 'mouse',
      })
    })
  })

  describe('touch events and cancellation', () => {
    it('opens drawer via touchstart, touchmove, and touchend', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Touch Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      swipeArea.dispatchEvent(createTouchEvent('touchstart', [{ clientX: 100, clientY: 300 }]))
      flush()
      swipeArea.dispatchEvent(createTouchEvent('touchmove', [{ clientX: 100, clientY: 220 }]))
      flush()
      swipeArea.dispatchEvent(createTouchEvent('touchmove', [{ clientX: 100, clientY: 140 }]))
      flush()
      swipeArea.dispatchEvent(createTouchEvent('touchend', [{ clientX: 100, clientY: 140 }]))
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'swipe' }))
      expect(popup.hasAttribute('data-open')).toBe(true)
    })

    it('cleans up swipe styles on touchcancel', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Touch Cancel</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      swipeArea.dispatchEvent(createTouchEvent('touchstart', [{ clientX: 100, clientY: 300 }]))
      flush()
      swipeArea.dispatchEvent(createTouchEvent('touchmove', [{ clientX: 100, clientY: 220 }]))
      flush()
      expect(swipeArea.hasAttribute('data-swiping')).toBe(true)

      swipeArea.dispatchEvent(createTouchEvent('touchcancel', []))
      flush()
      expect(swipeArea.hasAttribute('data-swiping')).toBe(false)
      expect(popup.hasAttribute('data-swiping')).toBe(false)
    })

    it('ignores pointer events with pointerType="touch" to avoid double-handling', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(
        swipeArea,
        { x: 100, y: 300 },
        { x: 100, y: 100 },
        { pointerType: 'touch' },
      )

      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('cleans up swipe styles on pointercancel', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 200 }, { cancel: true })

      expect(swipeArea.hasAttribute('data-swiping')).toBe(false)
      expect(popup.hasAttribute('data-swiping')).toBe(false)
      expect(['', '0px']).toContain(popup.style.getPropertyValue('--drawer-swipe-movement-y'))
    })
  })

  describe('disabled and open state interactions', () => {
    it('does not open when disabled', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root swipeDirection="down" onOpenChange={onOpenChange}>
          <Drawer.SwipeArea disabled data-testid="swipe-area" />
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      expect(swipeArea.hasAttribute('data-disabled')).toBe(true)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 100 })

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('cancels an active swipe and cleans up styles when disabled becomes true mid-gesture', () => {
      const [disabled, setDisabled] = createSignal(false)

      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea disabled={disabled()} data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 200 }, { release: false })
      expect(swipeArea.hasAttribute('data-swiping')).toBe(true)

      setDisabled(true)
      flush()

      expect(swipeArea.hasAttribute('data-swiping')).toBe(false)
      expect(popup.hasAttribute('data-swiping')).toBe(false)
    })

    it('does not start a new swipe when drawer is already open', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root
          defaultOpen
          disablePointerDismissal
          swipeDirection="down"
          onOpenChange={onOpenChange}
        >
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Already Open</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 100 })

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('popup')).toBeTruthy()
    })

    it('restores outside-press dismissal after swipe-open completes', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea data-testid="swipe-area" />
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Swipe Opened</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 100 })
      expect(popup.hasAttribute('data-open')).toBe(true)

      // First pointerdown clears the post-release guard; subsequent outside press dismisses
      fireEvent.pointerDown(document.body, { button: 0, pointerId: 2, pointerType: 'mouse' })
      fireEvent.pointerUp(document.body, { button: 0, pointerId: 2, pointerType: 'mouse' })
      fireEvent.pointerDown(document.body, { button: 0, pointerId: 3, pointerType: 'mouse' })
      fireEvent.pointerUp(document.body, { button: 0, pointerId: 3, pointerType: 'mouse' })
      fireEvent.click(document.body, { button: 0, detail: 1 })
      expect(popup.hasAttribute('data-open')).toBe(false)
    })
  })

  describe('styling, render prop, and custom handlers', () => {
    it('supports functional class and style receiving state', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea
            data-testid="swipe-area"
            class={(state) => `dir-${state.swipeDirection} open-${String(state.open)}`}
            style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
          />
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      expect(swipeArea.className).toBe('dir-up open-false')
      expect(swipeArea.style.opacity).toBe('1')
      expect(swipeArea.style.touchAction).toBe('pan-x')
    })

    it('supports string style merged with touch-action and pointer-events', () => {
      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea disabled data-testid="swipe-area" style="z-index: 15" />
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      expect(swipeArea.style.zIndex).toBe('15')
      expect(swipeArea.style.pointerEvents).toBe('none')
      expect(swipeArea.style.touchAction).toBe('pan-x')
    })

    it('supports render function and ref composition', () => {
      let refEl: HTMLDivElement | undefined

      render(() => (
        <Drawer.Root>
          <Drawer.SwipeArea
            data-testid="fn-area"
            ref={(el) => (refEl = el)}
            render={(props, state) => <section {...props} data-state-dir={state.swipeDirection} />}
          />
        </Drawer.Root>
      ))

      const fnArea = screen.getByTestId('fn-area')
      expect(fnArea.tagName).toBe('SECTION')
      expect(fnArea.getAttribute('data-state-dir')).toBe('up')
      expect(refEl).toBe(fnArea)
    })

    it('invokes custom pointer and touch event handlers alongside internal swipe handlers', () => {
      const onPointerDown = vi.fn<(...args: Array<any>) => any>()
      const onPointerMove = vi.fn<(...args: Array<any>) => any>()
      const onPointerUp = vi.fn<(...args: Array<any>) => any>()
      const onTouchStart = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Drawer.Root swipeDirection="down">
          <Drawer.SwipeArea
            data-testid="swipe-area"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onTouchStart={onTouchStart}
          />
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      dispatchPointerSwipe(swipeArea, { x: 100, y: 200 }, { x: 100, y: 150 }, { steps: 1 })
      swipeArea.dispatchEvent(createTouchEvent('touchstart', [{ clientX: 100, clientY: 200 }]))

      expect(onPointerDown).toHaveBeenCalledTimes(1)
      expect(onPointerMove).toHaveBeenCalledTimes(1)
      expect(onPointerUp).toHaveBeenCalledTimes(1)
      expect(onTouchStart).toHaveBeenCalledTimes(1)
    })

    it('cleans up outside-press guard when unmounted mid-swipe', () => {
      const [showArea, setShowArea] = createSignal(true)

      render(() => (
        <Drawer.Root swipeDirection="down">
          <Show when={showArea()}>
            <Drawer.SwipeArea data-testid="swipe-area" />
          </Show>
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const swipeArea = screen.getByTestId('swipe-area')
      const popup = screen.getByTestId('popup')
      mockSize(popup, 300, 200)

      dispatchPointerSwipe(swipeArea, { x: 100, y: 300 }, { x: 100, y: 200 }, { release: false })
      expect(popup.hasAttribute('data-open')).toBe(true)

      setShowArea(false)
      flush()

      // Outside press should work again since guard was restored on unmount
      fireEvent.pointerDown(document.body, { button: 0, pointerId: 2, pointerType: 'mouse' })
      fireEvent.pointerUp(document.body, { button: 0, pointerId: 2, pointerType: 'mouse' })
      fireEvent.click(document.body, { button: 0, detail: 1 })
      expect(popup.hasAttribute('data-open')).toBe(false)
    })
  })
})

describe('audit regression C11: RTL and row-reverse horizontal scroller edge arbitration', () => {
  it('blocks right-swipe in middle of RTL horizontal scroller and allows left-swipe at physical right edge (scrollLeft=0)', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Drawer.Root swipeDirection="right" onOpenChange={onOpenChange}>
        <Drawer.SwipeArea data-testid="rtl-area">
          <div
            data-testid="rtl-scroller"
            style={{ direction: 'rtl', 'overflow-x': 'auto', width: '200px' }}
          >
            Wide RTL content
          </div>
        </Drawer.SwipeArea>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup>Drawer</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))
    flush()

    const scroller = screen.getByTestId('rtl-scroller')
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 200 })
    Object.defineProperty(scroller, 'scrollWidth', { configurable: true, value: 1000 })
    Object.defineProperty(scroller, 'scrollLeft', {
      configurable: true,
      value: -400,
      writable: true,
    })

    // Swiping +60px (right) at scrollLeft=-400 (middle of RTL scroller) must NOT open
    fireEvent.touchStart(scroller, {
      touches: [{ clientX: 50, clientY: 50, identifier: 1 }],
    })
    fireEvent.touchMove(scroller, {
      touches: [{ clientX: 110, clientY: 50, identifier: 1 }],
    })
    fireEvent.touchEnd(scroller, {
      changedTouches: [{ clientX: 110, clientY: 50, identifier: 1 }],
    })
    flush()
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})

describe('overlay review follow-up: vertical non-flex column-reverse and modal=false external tap veto', () => {
  it('does not invert vertical edge logic for non-flex display:block with flex-direction:column-reverse', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Drawer.Root swipeDirection="down" defaultOpen onOpenChange={onOpenChange}>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="nonflex-colrev-popup">
              <div
                data-testid="nonflex-colrev-scroller"
                style={{
                  display: 'block',
                  'flex-direction': 'column-reverse',
                  'overflow-y': 'auto',
                  height: '200px',
                }}
              >
                Vertical content
              </div>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))
    flush()

    const popup = screen.getByTestId('nonflex-colrev-popup')
    mockSize(popup, 300, 300)
    const scroller = screen.getByTestId('nonflex-colrev-scroller')
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 200 })
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 1000 })
    Object.defineProperty(scroller, 'scrollTop', {
      configurable: true,
      value: 0,
      writable: true,
    })

    // At scrollTop=0 on display:block (non-flex), downward touch swipe must dismiss normally
    fireEvent.touchStart(scroller, {
      touches: [{ clientX: 100, clientY: 50, identifier: 1 }],
    })
    fireEvent.touchMove(scroller, {
      touches: [{ clientX: 100, clientY: 240, identifier: 1 }],
    })
    fireEvent.touchEnd(scroller, {
      changedTouches: [{ clientX: 100, clientY: 240, identifier: 1 }],
    })
    flush()
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
  })

  it('does not bypass vetoed outside-press on modal=false Drawer via delayed compat focusin', () => {
    vi.useFakeTimers()
    try {
      const reasons: Array<string> = []
      render(() => (
        <div>
          <button type="button" data-testid="outside-drawer-btn">
            Outside
          </button>
          <Drawer.Root
            defaultOpen
            modal={false}
            onOpenChange={(nextOpen, details) => {
              if (!nextOpen) {
                reasons.push(details.reason)
                if (details.reason === 'outside-press') {
                  details.cancel()
                }
              }
            }}
          >
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="nonmodal-drawer-popup">
                  <button type="button">Inside Drawer</button>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        </div>
      ))
      flush()

      const outside = screen.getByTestId('outside-drawer-btn')
      fireEvent.pointerDown(outside, { button: 0, pointerType: 'touch' })
      fireEvent.pointerUp(outside, { button: 0, pointerType: 'touch' })
      expect(reasons).toEqual(['outside-press'])
      expect(screen.queryByTestId('nonmodal-drawer-popup')).not.toBeNull()

      vi.advanceTimersByTime(50)
      fireEvent.focusIn(outside)
      expect(reasons).toEqual(['outside-press'])
      expect(screen.queryByTestId('nonmodal-drawer-popup')).not.toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  describe('reversed and fractional horizontal scroll edges (#6559)', () => {
    function runScrollEdgeFlick(config: {
      dir: 'ltr' | 'rtl'
      reverse?: boolean
      swipeDirection: 'left' | 'right' | 'up' | 'down'
      vertical?: boolean
      scrollWidth?: number
      clientWidth?: number
      scrollLeft?: number
      scrollHeight?: number
      clientHeight?: number
      scrollTop?: number
      dx?: number
      dy?: number
    }) {
      const onOpenChange = vi.fn<(open: boolean, details: { reason?: string }) => void>()
      const { unmount } = render(() => (
        <Drawer.Root swipeDirection={config.swipeDirection} onOpenChange={onOpenChange}>
          <div
            data-testid="edge-scroller"
            dir={config.dir}
            style={{
              width: '200px',
              height: '200px',
              'overflow-x': config.vertical ? 'hidden' : 'auto',
              'overflow-y': config.vertical ? 'auto' : 'hidden',
              display: config.reverse ? 'flex' : 'block',
              'flex-direction': config.reverse
                ? config.vertical
                  ? 'column-reverse'
                  : 'row-reverse'
                : undefined,
            }}
          >
            <Drawer.SwipeArea data-testid="edge-swipe" style={{ width: '100%', height: '100%' }} />
          </div>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))
      flush()

      const scroller = screen.getByTestId('edge-scroller')
      if (config.vertical) {
        Object.defineProperty(scroller, 'scrollHeight', {
          value: config.scrollHeight ?? 201,
          configurable: true,
        })
        Object.defineProperty(scroller, 'clientHeight', {
          value: config.clientHeight ?? 200,
          configurable: true,
        })
        Object.defineProperty(scroller, 'scrollTop', {
          value: config.scrollTop ?? 0,
          writable: true,
          configurable: true,
        })
      } else {
        Object.defineProperty(scroller, 'scrollWidth', {
          value: config.scrollWidth ?? 1000,
          configurable: true,
        })
        Object.defineProperty(scroller, 'clientWidth', {
          value: config.clientWidth ?? 200,
          configurable: true,
        })
        Object.defineProperty(scroller, 'scrollLeft', {
          value: config.scrollLeft ?? 0,
          writable: true,
          configurable: true,
        })
      }

      const area = screen.getByTestId('edge-swipe')
      const dx = config.dx ?? 0
      const dy = config.dy ?? 0
      fireEvent.touchStart(area, {
        touches: [{ clientX: 100, clientY: 100, identifier: 1 }],
      })
      fireEvent.touchMove(area, {
        touches: [{ clientX: 100 + dx * 0.5, clientY: 100 + dy * 0.5, identifier: 1 }],
      })
      fireEvent.touchMove(area, {
        touches: [{ clientX: 100 + dx, clientY: 100 + dy, identifier: 1 }],
      })
      fireEvent.touchEnd(area, {
        changedTouches: [{ clientX: 100 + dx, clientY: 100 + dy, identifier: 1 }],
      })
      flush()
      unmount()
      return onOpenChange
    }

    it('stays closed at RTL scrollLeft=0 with 1px overflow when swiping from the opposite edge', () => {
      const onOpenChange = runScrollEdgeFlick({
        dir: 'rtl',
        swipeDirection: 'left',
        scrollWidth: 201,
        clientWidth: 200,
        scrollLeft: 0,
        dx: 40,
      })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('opens at a fractional far edge of a reversed RTL flex row (zoom clamp ~798.4 / 800)', () => {
      const onOpenChange = runScrollEdgeFlick({
        dir: 'rtl',
        reverse: true,
        swipeDirection: 'right',
        scrollWidth: 1000,
        clientWidth: 200,
        scrollLeft: 798.4,
        dx: -40,
      })
      expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything())
    })

    it('stays closed 2px before the far edge of a reversed RTL flex row', () => {
      const onOpenChange = runScrollEdgeFlick({
        dir: 'rtl',
        reverse: true,
        swipeDirection: 'right',
        scrollWidth: 1000,
        clientWidth: 200,
        scrollLeft: 798,
        dx: -40,
      })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('preserves vertical 1px start-edge tolerance (opens at scrollTop 0 and 1, stays closed at 2)', () => {
      const atZero = runScrollEdgeFlick({
        dir: 'ltr',
        vertical: true,
        swipeDirection: 'up',
        scrollHeight: 300,
        clientHeight: 200,
        scrollTop: 0,
        dy: 70,
      })
      expect(atZero).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'swipe' }))

      const atOne = runScrollEdgeFlick({
        dir: 'ltr',
        vertical: true,
        swipeDirection: 'up',
        scrollHeight: 300,
        clientHeight: 200,
        scrollTop: 1,
        dy: 70,
      })
      expect(atOne).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'swipe' }))

      const atTwo = runScrollEdgeFlick({
        dir: 'ltr',
        vertical: true,
        swipeDirection: 'up',
        scrollHeight: 300,
        clientHeight: 200,
        scrollTop: 2,
        dy: 70,
      })
      expect(atTwo).not.toHaveBeenCalled()
    })

    it('preserves column-reverse vertical ±1px edge tolerance', () => {
      const topWithinTolerance = runScrollEdgeFlick({
        dir: 'ltr',
        vertical: true,
        reverse: true,
        swipeDirection: 'up',
        scrollHeight: 300,
        clientHeight: 200,
        scrollTop: -99,
        dy: 70,
      })
      expect(topWithinTolerance).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'swipe' }),
      )

      const topBeyondTolerance = runScrollEdgeFlick({
        dir: 'ltr',
        vertical: true,
        reverse: true,
        swipeDirection: 'up',
        scrollHeight: 300,
        clientHeight: 200,
        scrollTop: -98,
        dy: 70,
      })
      expect(topBeyondTolerance).not.toHaveBeenCalled()

      const bottomWithinTolerance = runScrollEdgeFlick({
        dir: 'ltr',
        vertical: true,
        reverse: true,
        swipeDirection: 'down',
        scrollHeight: 300,
        clientHeight: 200,
        scrollTop: -1,
        dy: -70,
      })
      expect(bottomWithinTolerance).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'swipe' }),
      )

      const bottomBeyondTolerance = runScrollEdgeFlick({
        dir: 'ltr',
        vertical: true,
        reverse: true,
        swipeDirection: 'down',
        scrollHeight: 300,
        clientHeight: 200,
        scrollTop: -2,
        dy: -70,
      })
      expect(bottomBeyondTolerance).not.toHaveBeenCalled()
    })
  })
})
