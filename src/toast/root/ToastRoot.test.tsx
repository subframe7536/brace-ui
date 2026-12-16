import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { For, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { SwipeDirection } from '../../internals/overlay/swipe-math'
import { Toast, ToastRootCssVariables, ToastRootDataAttributes } from '../index'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function renderSwipeToast(options?: {
  swipeDirection?: SwipeDirection | Array<SwipeDirection>
  onClose?: () => void
  onRemove?: () => void
  anchored?: boolean
}) {
  const manager = Toast.createToastManager()
  let anchorEl: HTMLButtonElement | undefined

  render(() => (
    <Toast.Provider toastManager={manager} timeout={0}>
      <button
        type="button"
        ref={(el) => {
          anchorEl = el
        }}
      >
        Anchor
      </button>
      <Toast.Viewport data-testid="viewport">
        <For each={Toast.useToastManager().toasts}>
          {(toast) => (
            <Toast.Root
              toast={toast}
              swipeDirection={options?.swipeDirection}
              data-testid={`root-${toast.id}`}
            >
              <Toast.Title data-testid="title" />
              <button type="button" data-testid="child-btn">
                Btn
              </button>
              <a href="#test" data-testid="child-link">
                Link
              </a>
              <input data-testid="child-input" />
              <textarea data-testid="child-textarea" />
              <div role="button" tabindex={0} data-testid="child-role-btn">
                RoleBtn
              </div>
              <span data-base-ui-swipe-ignore="" data-testid="ignore-base">
                Ignored 1
              </span>
              <span data-swipe-ignore="" data-testid="ignore-short">
                Ignored 2
              </span>
            </Toast.Root>
          )}
        </For>
      </Toast.Viewport>
    </Toast.Provider>
  ))

  manager.add({
    id: 't1',
    title: 'Swipe Toast',
    onClose: options?.onClose,
    onRemove: options?.onRemove,
    positionerProps: options?.anchored ? { anchor: anchorEl } : undefined,
  })
  flush()

  return { manager, root: screen.getByTestId('root-t1') }
}

function performSwipe(
  el: HTMLElement,
  deltaX: number,
  deltaY: number,
  pointerId = 1,
  endType: 'pointerUp' | 'pointerCancel' = 'pointerUp',
) {
  fireEvent.pointerDown(el, { button: 0, pointerId, clientX: 100, clientY: 100 })
  fireEvent.pointerMove(el, { pointerId, clientX: 100, clientY: 100 })
  fireEvent.pointerMove(el, {
    pointerId,
    clientX: 100 + deltaX,
    clientY: 100 + deltaY,
    movementX: deltaX,
    movementY: deltaY,
  })
  fireEvent[endType](el, { pointerId, clientX: 100 + deltaX, clientY: 100 + deltaY })
  flush()
}

describe('<Toast.Root />', () => {
  it('throws when rendered outside Toast.Provider', () => {
    expect(() => render(() => <Toast.Root toast={{ id: 'orphan' }} />)).toThrow(
      /brace-ui: ToastProviderContext is missing/,
    )
  })

  it('sets dialog role, aria-modal="false", tabindex=0, and wires aria-labelledby/describedby for low priority', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast} data-testid="root">
                <Toast.Title data-testid="title" />
                <Toast.Description data-testid="desc" />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 'low', title: 'Low', description: 'Details', priority: 'low' })
    flush()

    const root = screen.getByTestId('root')
    expect(root.getAttribute('role')).toBe('dialog')
    expect(root.getAttribute('aria-modal')).toBe('false')
    expect(root.tabIndex).toBe(0)
    expect(root.getAttribute('aria-labelledby')).toBe(screen.getByTestId('title').id)
    expect(root.getAttribute('aria-describedby')).toBe(screen.getByTestId('desc').id)
    expect(root.hasAttribute('aria-hidden')).toBe(false)
  })

  it('sets alertdialog role and aria-hidden="true" for high priority toast when viewport is unfocused', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast} data-testid="root">
                <Toast.Title />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 'high', title: 'Urgent', priority: 'high' })
    flush()

    const root = screen.getByTestId('root')
    expect(root.getAttribute('role')).toBe('alertdialog')
    expect(root.getAttribute('aria-hidden')).toBe('true')
  })

  it('omits empty Toast.Description and Toast.Action parts when toast fields are absent', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast} data-testid="root">
                <Toast.Title data-testid="title" />
                <Toast.Description data-testid="desc" />
                <Toast.Action data-testid="action" />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 'minimal', title: 'Only Title' })
    flush()

    expect(screen.getByTestId('title')).toBeTruthy()
    expect(screen.queryByTestId('desc')).toBeNull()
    expect(screen.queryByTestId('action')).toBeNull()
  })

  it('sets data-type from toast.type and omits it when undefined', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast} data-testid={`root-${toast.id}`}>
                <Toast.Title />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 'typed', title: 'Typed', type: 'success' })
    manager.add({ id: 'untyped', title: 'Untyped' })
    flush()

    expect(screen.getByTestId('root-typed').getAttribute(ToastRootDataAttributes.type)).toBe(
      'success',
    )
    expect(screen.getByTestId('root-untyped').hasAttribute(ToastRootDataAttributes.type)).toBe(
      false,
    )
  })

  it('sets data-expanded when viewport is hovered and removes it on mouseLeave', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport data-testid="viewport">
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast} data-testid="root">
                <Toast.Title />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 't1', title: 'Hover me' })
    flush()

    const root = screen.getByTestId('root')
    const viewport = screen.getByTestId('viewport')
    expect(root.hasAttribute(ToastRootDataAttributes.expanded)).toBe(false)

    fireEvent.mouseEnter(viewport)
    flush()
    expect(root.hasAttribute(ToastRootDataAttributes.expanded)).toBe(true)

    fireEvent.mouseLeave(viewport)
    flush()
    expect(root.hasAttribute(ToastRootDataAttributes.expanded)).toBe(false)
  })

  it('sets data-limited and inert when toast exceeds limit and clears them when frontmost closes', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} limit={1} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast} data-testid={`root-${toast.id}`}>
                <Toast.Title />
                <Toast.Close data-testid={`close-${toast.id}`} />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 'first', title: 'First' })
    manager.add({ id: 'second', title: 'Second' })
    flush()

    const first = screen.getByTestId('root-first')
    const second = screen.getByTestId('root-second')
    expect(second.hasAttribute(ToastRootDataAttributes.limited)).toBe(false)
    expect(second.inert).toBe(false)
    expect(first.hasAttribute(ToastRootDataAttributes.limited)).toBe(true)
    expect(first.hasAttribute('inert')).toBe(true)
    expect(first.inert).toBe(true)

    fireEvent.click(screen.getByTestId('close-second'))
    flush()

    expect(first.hasAttribute(ToastRootDataAttributes.limited)).toBe(false)
    expect(first.hasAttribute('inert')).toBe(false)
    expect(first.inert).toBe(false)
  })

  it('sets --toast-index, --toast-offset-y, --toast-swipe-movement-x, and --toast-swipe-movement-y CSS vars', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast} data-testid={`root-${toast.id}`}>
                <Toast.Title />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 'a', title: 'A' })
    manager.add({ id: 'b', title: 'B' })
    flush()

    const rootB = screen.getByTestId('root-b')
    const rootA = screen.getByTestId('root-a')
    expect(rootB.style.getPropertyValue(ToastRootCssVariables.index)).toBe('0')
    expect(rootA.style.getPropertyValue(ToastRootCssVariables.index)).toBe('1')
    expect(rootB.style.getPropertyValue(ToastRootCssVariables.offsetY)).toBe('0px')
    expect(rootB.style.getPropertyValue(ToastRootCssVariables.swipeMovementX)).toBe('0px')
    expect(rootB.style.getPropertyValue(ToastRootCssVariables.swipeMovementY)).toBe('0px')
  })

  it('updates Toast.Content data-behind as toasts are stacked and dismissed', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast}>
                <Toast.Content data-testid={`content-${toast.id}`}>
                  <Toast.Title />
                  <Toast.Close data-testid={`close-${toast.id}`} />
                </Toast.Content>
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 'older', title: 'Older' })
    manager.add({ id: 'newer', title: 'Newer' })
    flush()

    expect(screen.getByTestId('content-newer').hasAttribute('data-behind')).toBe(false)
    expect(screen.getByTestId('content-older').getAttribute('data-behind')).toBe('')

    fireEvent.click(screen.getByTestId('close-newer'))
    flush()
    expect(screen.getByTestId('content-older').hasAttribute('data-behind')).toBe(false)
  })

  it('dismisses toast on right swipe exceeding threshold with default swipeDirection', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ onClose })

    performSwipe(root, 80, 0)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('root-t1')).toBeNull()
  })

  it('dismisses toast on down swipe exceeding threshold with default swipeDirection', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ onClose })

    performSwipe(root, 0, 80)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('root-t1')).toBeNull()
  })

  it('does not dismiss on left swipe with default swipeDirection ["down", "right"]', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ onClose })

    performSwipe(root, -80, 0)
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByTestId('root-t1')).toBeTruthy()
  })

  it('does not dismiss on up swipe with default swipeDirection ["down", "right"]', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ onClose })

    performSwipe(root, 0, -80)
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByTestId('root-t1')).toBeTruthy()
  })

  it('dismisses on left swipe when swipeDirection="left"', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ swipeDirection: 'left', onClose })

    performSwipe(root, -60, 0)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('root-t1')).toBeNull()
  })

  it('dismisses on up swipe when swipeDirection="up"', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ swipeDirection: 'up', onClose })

    performSwipe(root, 0, -60)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('root-t1')).toBeNull()
  })

  it('supports array swipeDirection=["left", "up"]', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ swipeDirection: ['left', 'up'], onClose })

    performSwipe(root, 80, 0, 1)
    expect(onClose).not.toHaveBeenCalled()

    performSwipe(root, 0, -80, 2)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('snaps back and clears data-swiping and data-swipe-direction when swipe is below threshold', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ swipeDirection: 'right', onClose })

    fireEvent.pointerDown(root, { button: 0, pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 25, clientY: 0, movementX: 25 })
    flush()

    expect(root.getAttribute(ToastRootDataAttributes.swiping)).toBe('')
    expect(root.getAttribute(ToastRootDataAttributes.swipeDirection)).toBe('right')
    expect(root.style.getPropertyValue(ToastRootCssVariables.swipeMovementX)).toBe('25px')

    fireEvent.pointerUp(root, { pointerId: 1, clientX: 25, clientY: 0 })
    flush()

    expect(onClose).not.toHaveBeenCalled()
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
    expect(root.hasAttribute(ToastRootDataAttributes.swipeDirection)).toBe(false)
    expect(root.style.getPropertyValue(ToastRootCssVariables.swipeMovementX)).toBe('0px')
  })

  it('does not dismiss on pointerCancel even when displacement exceeds threshold', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ swipeDirection: 'right', onClose })

    performSwipe(root, 100, 0, 1, 'pointerCancel')
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByTestId('root-t1')).toBeTruthy()
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
  })

  it('ignores non-primary button pointerDown events (button !== 0)', () => {
    const { root } = renderSwipeToast({ swipeDirection: 'right' })

    fireEvent.pointerDown(root, { button: 2, pointerId: 1, clientX: 0, clientY: 0 })
    flush()
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
  })

  it('ignores swipe starting on button child', () => {
    const { root } = renderSwipeToast({ swipeDirection: 'right' })

    fireEvent.pointerDown(screen.getByTestId('child-btn'), {
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    })
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
  })

  it('ignores swipe starting on link child', () => {
    const { root } = renderSwipeToast({ swipeDirection: 'right' })

    fireEvent.pointerDown(screen.getByTestId('child-link'), {
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    })
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
  })

  it('ignores swipe starting on input or textarea child', () => {
    const { root } = renderSwipeToast({ swipeDirection: 'right' })

    fireEvent.pointerDown(screen.getByTestId('child-input'), {
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    })
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)

    fireEvent.pointerDown(screen.getByTestId('child-textarea'), {
      button: 0,
      pointerId: 2,
      clientX: 0,
      clientY: 0,
    })
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
  })

  it('ignores swipe starting on role="button" child', () => {
    const { root } = renderSwipeToast({ swipeDirection: 'right' })

    fireEvent.pointerDown(screen.getByTestId('child-role-btn'), {
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    })
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
  })

  it('ignores swipe starting on data-base-ui-swipe-ignore and data-swipe-ignore elements', () => {
    const { root } = renderSwipeToast({ swipeDirection: 'right' })

    fireEvent.pointerDown(screen.getByTestId('ignore-base'), {
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    })
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)

    fireEvent.pointerDown(screen.getByTestId('ignore-short'), {
      button: 0,
      pointerId: 2,
      clientX: 0,
      clientY: 0,
    })
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
  })

  it('disables swiping when swipeDirection is empty array', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ swipeDirection: [], onClose })

    fireEvent.pointerDown(root, { button: 0, pointerId: 1, clientX: 0, clientY: 0 })
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
    performSwipe(root, 100, 0)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('disables swiping automatically for anchored toasts', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ swipeDirection: 'right', onClose, anchored: true })

    fireEvent.pointerDown(root, { button: 0, pointerId: 1, clientX: 0, clientY: 0 })
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
    performSwipe(root, 100, 0)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('applies inline transition: none and transform while actively swiping', () => {
    const { root } = renderSwipeToast({ swipeDirection: 'right' })

    fireEvent.pointerDown(root, { button: 0, pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 30, clientY: 0 })
    flush()

    expect(root.style.transition).toBe('none')
    expect(root.style.transform).toContain('translateX(30px)')

    fireEvent.pointerUp(root, { pointerId: 1, clientX: 30, clientY: 0 })
    flush()
    expect(root.style.transition).toBe('')
  })

  it('ignores pointerMove and pointerUp events with mismatched pointerId', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ swipeDirection: 'right', onClose })

    fireEvent.pointerDown(root, { button: 0, pointerId: 10, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(root, { pointerId: 99, clientX: 100, clientY: 0 })
    fireEvent.pointerUp(root, { pointerId: 99, clientX: 100, clientY: 0 })
    flush()

    expect(root.getAttribute(ToastRootDataAttributes.swiping)).toBe('')
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.pointerUp(root, { pointerId: 10, clientX: 0, clientY: 0 })
    flush()
    expect(root.hasAttribute(ToastRootDataAttributes.swiping)).toBe(false)
  })

  it('cancels swipe dismissal when user reverses swipe direction significantly', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const { root } = renderSwipeToast({ swipeDirection: 'right', onClose })

    fireEvent.pointerDown(root, { button: 0, pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 0, clientY: 0 })
    // Move right by 60px
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 60, clientY: 0, movementX: 60 })
    // Reverse left back to 10px
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 10, clientY: 0, movementX: -50 })
    fireEvent.pointerUp(root, { pointerId: 1, clientX: 10, clientY: 0 })
    flush()

    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByTestId('root-t1')).toBeTruthy()
  })

  it('locks swipe axis when both horizontal and vertical directions are allowed', () => {
    const { root } = renderSwipeToast({ swipeDirection: ['right', 'down'] })

    fireEvent.pointerDown(root, { button: 0, pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 0, clientY: 0 })
    // Strong horizontal move locks to horizontal axis
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 25, clientY: 2 })
    // Subsequent vertical movement should not move Y while locked to horizontal
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 30, clientY: 50 })
    flush()

    expect(root.style.getPropertyValue(ToastRootCssVariables.swipeMovementX)).toBe('30px')
    expect(root.style.getPropertyValue(ToastRootCssVariables.swipeMovementY)).toBe('0px')

    fireEvent.pointerUp(root, { pointerId: 1, clientX: 30, clientY: 50 })
    flush()
  })

  it('applies directional damping when dragging opposite to the allowed swipe direction', () => {
    const { root } = renderSwipeToast({ swipeDirection: 'right' })

    fireEvent.pointerDown(root, { button: 0, pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 50, clientY: 100 })
    flush()

    const movementX = Number.parseFloat(
      root.style.getPropertyValue(ToastRootCssVariables.swipeMovementX),
    )
    expect(movementX).toBeLessThan(0)
    expect(movementX).toBeGreaterThan(-50)

    fireEvent.pointerUp(root, { pointerId: 1, clientX: 50, clientY: 100 })
    flush()
  })

  it('prevents default on touchmove while actively swiping', () => {
    const { root } = renderSwipeToast({ swipeDirection: 'right' })

    fireEvent.pointerDown(root, {
      button: 0,
      pointerId: 1,
      pointerType: 'touch',
      clientX: 0,
      clientY: 0,
    })

    const touchEvent = new Event('touchmove', { bubbles: true, cancelable: true })
    root.dispatchEvent(touchEvent)
    expect(touchEvent.defaultPrevented).toBe(true)

    fireEvent.pointerUp(root, { pointerId: 1, pointerType: 'touch', clientX: 0, clientY: 0 })
  })

  it('does not prevent default on touchmove when not actively swiping', () => {
    const { root } = renderSwipeToast({ swipeDirection: 'right' })

    const touchEvent = new Event('touchmove', { bubbles: true, cancelable: true })
    root.dispatchEvent(touchEvent)
    expect(touchEvent.defaultPrevented).toBe(false)
  })

  it('closes focused toast on Escape key', () => {
    const { root } = renderSwipeToast()

    root.focus()
    fireEvent.keyDown(root, { key: 'Escape' })
    flush()
    expect(screen.queryByTestId('root-t1')).toBeNull()
  })

  it('closes toast on Escape when focus is on a child element inside the toast', () => {
    renderSwipeToast()

    const childBtn = screen.getByTestId('child-btn')
    childBtn.focus()
    fireEvent.keyDown(childBtn, { key: 'Escape' })
    flush()
    expect(screen.queryByTestId('root-t1')).toBeNull()
  })

  it('does not close toast on Escape when focus is outside the toast', () => {
    const { root } = renderSwipeToast()

    const anchorBtn = screen.getByRole('button', { name: 'Anchor' })
    anchorBtn.focus()
    fireEvent.keyDown(root, { key: 'Escape' })
    flush()
    expect(screen.getByTestId('root-t1')).toBeTruthy()
  })

  it('does not close toast on non-Escape key presses', () => {
    const { root } = renderSwipeToast()

    root.focus()
    fireEvent.keyDown(root, { key: 'Enter' })
    fireEvent.keyDown(root, { key: ' ' })
    flush()
    expect(screen.getByTestId('root-t1')).toBeTruthy()
  })

  it('waits for finite exit animations before removing an ending toast', async () => {
    const manager = Toast.createToastManager()
    const onRemove = vi.fn<(...args: Array<any>) => any>()
    let resolveAnim: (() => void) | undefined

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast} data-testid="anim-toast">
                <Toast.Title />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 'anim', title: 'Animated', onRemove })
    flush()

    const root = screen.getByTestId('anim-toast')
    const animFinished = new Promise<void>((resolve) => {
      resolveAnim = resolve
    })
    root.getAnimations = () =>
      [
        {
          effect: { getComputedTiming: () => ({ duration: 200 }) },
          finished: animFinished,
        },
      ] as unknown as Array<Animation>

    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0)
      return 1
    })

    manager.close('anim')
    flush()

    expect(screen.getByTestId('anim-toast').hasAttribute(ToastRootDataAttributes.endingStyle)).toBe(
      true,
    )
    expect(onRemove).not.toHaveBeenCalled()

    resolveAnim?.()
    await Promise.resolve()
    await Promise.resolve()
    flush()

    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('anim-toast')).toBeNull()
  })

  it('removes an ending toast immediately when getAnimations returns no finite animations', () => {
    const manager = Toast.createToastManager()
    const onRemove = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast} data-testid="no-anim-toast">
                <Toast.Title />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 'no-anim', title: 'No Anim', onRemove })
    flush()

    const root = screen.getByTestId('no-anim-toast')
    root.getAnimations = () => []
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0)
      return 1
    })

    manager.close('no-anim')
    flush()

    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('no-anim-toast')).toBeNull()
  })

  it('supports function render prop, functional class/style, string style, and ref forwarding', () => {
    const manager = Toast.createToastManager()
    let capturedRef: HTMLElement | undefined

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport data-testid="vp">
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root
                toast={toast}
                ref={(el) => {
                  capturedRef = el
                }}
                class={(state) => (state.expanded ? 'is-expanded' : 'is-collapsed')}
                style="opacity: 0.9"
                render={(props, state) => (
                  <section
                    {...props}
                    data-testid="custom-root"
                    data-custom-type={state.type ?? 'none'}
                  />
                )}
              >
                <Toast.Title render={(p) => <h3 {...p} />} data-testid="custom-title" />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 'r1', title: 'Rendered', type: 'warning' })
    flush()

    const root = screen.getByTestId('custom-root')
    expect(root.tagName).toBe('SECTION')
    expect(capturedRef).toBe(root)
    expect(root.getAttribute('data-custom-type')).toBe('warning')
    expect(root.classList.contains('is-collapsed')).toBe(true)
    expect(root.style.opacity).toBe('0.9')
    expect(screen.getByTestId('custom-title').tagName).toBe('H3')

    fireEvent.mouseEnter(screen.getByTestId('vp'))
    flush()
    expect(root.classList.contains('is-expanded')).toBe(true)
  })

  it('supports render prop and composes user event handlers', () => {
    const onPointerDown = vi.fn<(...args: Array<any>) => any>()
    const onKeyDown = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Toast.Provider timeout={0}>
        <Toast.Viewport>
          <Toast.Root
            toast={{ id: 'str', title: 'String Tag' }}
            render={(p) => <article {...p} />}
            data-testid="article-root"
            onPointerDown={onPointerDown}
            onKeyDown={onKeyDown}
          >
            <Toast.Title />
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    const root = screen.getByTestId('article-root')
    expect(root.tagName).toBe('ARTICLE')

    fireEvent.pointerDown(root, { button: 0, pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.keyDown(root, { key: 'a' })
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })
})
