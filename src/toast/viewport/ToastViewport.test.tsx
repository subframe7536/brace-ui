import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { For, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Toast, ToastViewportCssVariables, ToastViewportDataAttributes } from '../index'

function mockFocusVisible(el: HTMLElement, matchesFocusVisible: boolean): void {
  const origMatches = el.matches.bind(el)
  vi.spyOn(el, 'matches').mockImplementation((selector: string) => {
    if (selector === ':focus-visible') {
      return matchesFocusVisible
    }
    return origMatches(selector)
  })
}

function renderViewport(options?: { timeout?: number; limit?: number }) {
  const manager = Toast.createToastManager()

  render(() => (
    <Toast.Provider toastManager={manager} timeout={options?.timeout ?? 0} limit={options?.limit}>
      <button type="button" data-testid="outside-btn">
        Outside
      </button>
      <Toast.Viewport data-testid="viewport">
        <For each={Toast.useToastManager().toasts}>
          {(toast) => (
            <Toast.Root toast={toast} data-testid={`root-${toast.id}`}>
              <Toast.Title data-testid={`title-${toast.id}`} />
              <Toast.Description data-testid={`desc-${toast.id}`} />
              <Toast.Close data-testid={`close-${toast.id}`}>Close</Toast.Close>
            </Toast.Root>
          )}
        </For>
      </Toast.Viewport>
    </Toast.Provider>
  ))

  return {
    manager,
    viewport: screen.getByTestId('viewport'),
    outsideBtn: screen.getByTestId('outside-btn'),
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('<Toast.Viewport />', () => {
  describe('closing with the pointer', () => {
    function setup() {
      const { manager, outsideBtn, viewport } = renderViewport()
      outsideBtn.focus()
      function press(id: string) {
        const button = screen.getByTestId(`close-${id}`)
        mockFocusVisible(button, false)
        fireEvent.pointerDown(button, { pointerType: 'mouse' })
        button.focus()
        flush()
        return button
      }
      function add() {
        const id = manager.add({ title: 'Saved' })
        flush()
        return id
      }
      return { manager, viewport, outsideBtn, press, add }
    }
    it('returns focus to the previous element', () => {
      const { add, press, outsideBtn } = setup()
      fireEvent.click(press(add()))
      expect(document.activeElement).toBe(outsideBtn)
    })
    it('captures a fresh origin on every visit', () => {
      const { add, press, outsideBtn } = setup()
      fireEvent.click(press(add()))
      outsideBtn.blur()
      fireEvent.click(press(add()))
      expect(document.activeElement).toBe(document.body)
    })
    it('remembers the origin before the first press', () => {
      const { add, press, outsideBtn } = setup()
      const id = add()
      press(id)
      fireEvent.click(press(id))
      expect(document.activeElement).toBe(outsideBtn)
    })
    it('keeps focus in a pressed toast when another closes', () => {
      const { add, press, manager } = setup()
      const other = add()
      const pressed = press(add())
      manager.close(other)
      flush()
      expect(document.activeElement).toBe(pressed)
    })
    it('restores the origin when all toasts close', () => {
      const { add, press, manager, outsideBtn } = setup()
      add()
      press(add())
      manager.close()
      flush()
      expect(document.activeElement).toBe(outsideBtn)
    })
    it('uses the F6 origin for a pointer close following keyboard entry', () => {
      const { add, press, viewport, outsideBtn } = setup()
      const id = add()
      fireEvent.keyDown(outsideBtn, { key: 'F6' })
      expect(document.activeElement).toBe(viewport)
      fireEvent.click(press(id))
      expect(document.activeElement).toBe(outsideBtn)
    })
  })
  describe('rendering, ARIA & styling', () => {
    it('throws when rendered outside Toast.Provider', () => {
      expect(() => render(() => <Toast.Viewport />)).toThrow(
        /brace-ui: ToastProviderContext is missing/,
      )
    })

    it('renders a div with default ARIA live region attributes', () => {
      const { viewport } = renderViewport()

      expect(viewport.tagName).toBe('DIV')
      expect(viewport.getAttribute('role')).toBe('region')
      expect(viewport.getAttribute('tabindex')).toBe('-1')
      expect(viewport.getAttribute('aria-live')).toBe('polite')
      expect(viewport.getAttribute('aria-atomic')).toBe('false')
      expect(viewport.getAttribute('aria-relevant')).toBe('additions text')
      expect(viewport.getAttribute('aria-label')).toBe('Notifications')
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)
    })

    it('allows overriding aria-label and forwarding arbitrary HTML attributes', () => {
      render(() => (
        <Toast.Provider timeout={0}>
          <Toast.Viewport data-testid="viewport" id="vp-id" aria-label="Alerts" />
        </Toast.Provider>
      ))

      const viewport = screen.getByTestId('viewport')
      expect(viewport.id).toBe('vp-id')
      expect(viewport.getAttribute('aria-label')).toBe('Alerts')
    })

    it('forwards ref to the viewport DOM element', () => {
      let capturedRef: HTMLDivElement | undefined

      render(() => (
        <Toast.Provider timeout={0}>
          <Toast.Viewport
            data-testid="viewport"
            ref={(el) => {
              capturedRef = el
            }}
          />
        </Toast.Provider>
      ))

      expect(capturedRef).toBe(screen.getByTestId('viewport'))
    })

    it('renders inside Toast.Portal into document.body', () => {
      const manager = Toast.createToastManager()

      render(() => (
        <Toast.Provider toastManager={manager} timeout={0}>
          <Toast.Portal>
            <Toast.Viewport data-testid="portal-vp">
              <For each={Toast.useToastManager().toasts}>
                {(toast) => (
                  <Toast.Root toast={toast}>
                    <Toast.Title />
                  </Toast.Root>
                )}
              </For>
            </Toast.Viewport>
          </Toast.Portal>
        </Toast.Provider>
      ))

      expect(screen.getByTestId('portal-vp')).toBeTruthy()
    })

    it('supports render prop as function receiving reactive ToastViewportState', () => {
      render(() => (
        <Toast.Provider timeout={0}>
          <Toast.Viewport
            render={(props, state) => (
              <aside
                {...props}
                data-testid="custom-vp"
                data-state-expanded={String(state.expanded)}
              />
            )}
          />
        </Toast.Provider>
      ))

      const vp = screen.getByTestId('custom-vp')
      expect(vp.tagName).toBe('ASIDE')
      expect(vp.getAttribute('data-state-expanded')).toBe('false')

      fireEvent.mouseEnter(vp)
      flush()
      expect(vp.getAttribute('data-state-expanded')).toBe('true')
    })

    it('supports functional class and style props reacting to expanded state', () => {
      render(() => (
        <Toast.Provider timeout={0}>
          <Toast.Viewport
            data-testid="viewport"
            class={(state) => (state.expanded ? 'vp-expanded' : 'vp-collapsed')}
            style={(state) => ({ 'z-index': state.expanded ? '100' : '50' })}
          />
        </Toast.Provider>
      ))

      const vp = screen.getByTestId('viewport')
      expect(vp.className).toBe('vp-collapsed')
      expect(vp.style.zIndex).toBe('50')

      fireEvent.mouseEnter(vp)
      flush()
      expect(vp.className).toBe('vp-expanded')
      expect(vp.style.zIndex).toBe('100')
    })
  })

  describe('frontmost height CSS variable', () => {
    it('omits --toast-frontmost-height when viewport has no toasts', () => {
      const { viewport } = renderViewport()
      expect(viewport.style.getPropertyValue(ToastViewportCssVariables.frontmostHeight)).toBe('')
    })

    it('sets --toast-frontmost-height from the frontmost toast offsetHeight', () => {
      const origDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get() {
          return this.getAttribute('data-testid') === 'root-t1' ? 64 : 0
        },
      })

      try {
        const { manager, viewport } = renderViewport()
        manager.add({ id: 't1', title: 'Tall' })
        flush()

        expect(viewport.style.getPropertyValue(ToastViewportCssVariables.frontmostHeight)).toBe(
          '64px',
        )
      } finally {
        if (origDesc) {
          Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origDesc)
        }
      }
    })

    it('updates --toast-frontmost-height when a newer toast is added and when it closes', () => {
      const origDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get() {
          const tid = this.getAttribute('data-testid')
          if (tid === 'root-t1') {
            return 50
          }
          if (tid === 'root-t2') {
            return 90
          }
          return 0
        },
      })

      try {
        const { manager, viewport } = renderViewport()
        manager.add({ id: 't1', title: 'First' })
        flush()
        expect(viewport.style.getPropertyValue(ToastViewportCssVariables.frontmostHeight)).toBe(
          '50px',
        )

        manager.add({ id: 't2', title: 'Second' })
        flush()
        expect(viewport.style.getPropertyValue(ToastViewportCssVariables.frontmostHeight)).toBe(
          '90px',
        )

        manager.close('t2')
        flush()
        expect(viewport.style.getPropertyValue(ToastViewportCssVariables.frontmostHeight)).toBe(
          '50px',
        )
      } finally {
        if (origDesc) {
          Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origDesc)
        }
      }
    })

    it('merges --toast-frontmost-height with string style prop', () => {
      const origDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get() {
          return this.getAttribute('data-testid') === 'root-t1' ? 48 : 0
        },
      })

      try {
        const manager = Toast.createToastManager()
        render(() => (
          <Toast.Provider toastManager={manager} timeout={0}>
            <Toast.Viewport data-testid="viewport" style="padding: 8px">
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

        manager.add({ id: 't1', title: 'One' })
        flush()

        const vp = screen.getByTestId('viewport')
        expect(vp.style.getPropertyValue(ToastViewportCssVariables.frontmostHeight)).toBe('48px')
        expect(vp.style.padding).toBe('8px')
      } finally {
        if (origDesc) {
          Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origDesc)
        }
      }
    })
  })

  describe('high-priority alert live region', () => {
    it('does not render alert region when only low-priority toasts exist', () => {
      const { manager } = renderViewport()
      manager.add({ id: 'low', title: 'Low', priority: 'low' })
      flush()

      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('renders visually hidden role="alert" with aria-atomic="true" for high-priority toast', () => {
      const { manager } = renderViewport()
      manager.add({
        id: 'urgent',
        title: 'Urgent Alert',
        description: 'Immediate action needed',
        priority: 'high',
      })
      flush()

      const alert = screen.getByRole('alert')
      expect(alert.getAttribute('aria-atomic')).toBe('true')
      expect(alert.textContent).toContain('Urgent Alert')
      expect(alert.textContent).toContain('Immediate action needed')
    })

    it('renders multiple alert elements when multiple high-priority toasts exist', () => {
      const { manager } = renderViewport()
      manager.add({ id: 'h1', title: 'High 1', priority: 'high' })
      manager.add({ id: 'h2', title: 'High 2', priority: 'high' })
      flush()

      expect(screen.getAllByRole('alert')).toHaveLength(2)
    })

    it('hides the alert live region when viewport becomes focused and restores it on blur', () => {
      const { manager, viewport, outsideBtn } = renderViewport()
      manager.add({ id: 'h1', title: 'High 1', priority: 'high' })
      flush()

      expect(screen.getByRole('alert')).toBeTruthy()
      const root = screen.getByTestId('root-h1')
      expect(root.getAttribute('aria-hidden')).toBe('true')

      mockFocusVisible(viewport, true)
      viewport.focus()
      fireEvent.focus(viewport)
      flush()

      expect(screen.queryByRole('alert')).toBeNull()
      expect(root.hasAttribute('aria-hidden')).toBe(false)

      fireEvent.blur(viewport, { relatedTarget: outsideBtn })
      flush()

      expect(screen.getByRole('alert')).toBeTruthy()
      expect(root.getAttribute('aria-hidden')).toBe('true')
    })

    it('removes the alert live region when the high-priority toast is closed', () => {
      const { manager } = renderViewport()
      manager.add({ id: 'h1', title: 'High 1', priority: 'high' })
      flush()
      expect(screen.getByRole('alert')).toBeTruthy()

      manager.close('h1')
      flush()
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })

  describe('hover, touch & expansion state', () => {
    it('expands on mouseEnter and collapses on mouseLeave', () => {
      const { manager, viewport } = renderViewport()
      manager.add({ id: 't1', title: 'One' })
      flush()

      fireEvent.mouseEnter(viewport)
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)

      fireEvent.mouseLeave(viewport)
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)
    })

    it('expands on mouseMove inside viewport', () => {
      const { manager, viewport } = renderViewport()
      manager.add({ id: 't1', title: 'One' })
      flush()

      fireEvent.mouseMove(viewport)
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)
    })

    it('pauses auto-dismiss timers on mouseEnter and resumes remaining time on mouseLeave', () => {
      const { manager, viewport } = renderViewport({ timeout: 2000 })
      manager.add({ id: 't1', title: 'Timed' })
      flush()

      vi.advanceTimersByTime(500)
      fireEvent.mouseEnter(viewport)
      vi.advanceTimersByTime(10_000)
      flush()
      expect(screen.getByTestId('root-t1')).toBeTruthy()

      fireEvent.mouseLeave(viewport)
      vi.advanceTimersByTime(1499)
      flush()
      expect(screen.getByTestId('root-t1')).toBeTruthy()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByTestId('root-t1')).toBeNull()
    })

    it('collapses and resumes timers when document mouseover moves to an element outside viewport', () => {
      const { manager, viewport, outsideBtn } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Timed' })
      flush()

      fireEvent.mouseEnter(viewport)
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)

      fireEvent.mouseOver(outsideBtn)
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)

      vi.advanceTimersByTime(1000)
      flush()
      expect(screen.queryByTestId('root-t1')).toBeNull()
    })

    it('stays expanded when document mouseover target is inside viewport', () => {
      const { manager, viewport } = renderViewport()
      manager.add({ id: 't1', title: 'One' })
      flush()

      fireEvent.mouseEnter(viewport)
      flush()
      fireEvent.mouseOver(screen.getByTestId('root-t1'))
      flush()

      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)
    })

    it('delays mouseLeave collapse during active touch and flushes on touch pointerUp', () => {
      const { manager, viewport } = renderViewport()
      manager.add({ id: 't1', title: 'Touch' })
      flush()

      fireEvent.mouseEnter(viewport)
      fireEvent.pointerDown(viewport, { pointerType: 'touch' })
      fireEvent.mouseLeave(viewport)
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)

      fireEvent.pointerUp(viewport, { pointerType: 'touch' })
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)
    })

    it('delays mouseLeave collapse during active touch and flushes on touch pointerCancel', () => {
      const { manager, viewport } = renderViewport()
      manager.add({ id: 't1', title: 'Touch Cancel' })
      flush()

      fireEvent.mouseEnter(viewport)
      fireEvent.pointerDown(viewport, { pointerType: 'touch' })
      fireEvent.mouseLeave(viewport)
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)

      fireEvent.pointerCancel(viewport, { pointerType: 'touch' })
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)
    })

    it('ignores non-touch pointerUp/pointerCancel for touchActive flushing', () => {
      const { manager, viewport } = renderViewport()
      manager.add({ id: 't1', title: 'Touch' })
      flush()

      fireEvent.mouseEnter(viewport)
      fireEvent.pointerDown(viewport, { pointerType: 'touch' })
      fireEvent.mouseLeave(viewport)
      fireEvent.pointerUp(viewport, { pointerType: 'mouse' })
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)

      fireEvent.pointerUp(viewport, { pointerType: 'touch' })
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)
    })

    it('waits for ending toast animation to finish before flushing mouseLeave collapse', async () => {
      const { manager, viewport } = renderViewport()
      let resolveAnim: (() => void) | undefined

      manager.add({ id: 't1', title: 'First' })
      manager.add({ id: 't2', title: 'Second' })
      flush()

      const root2 = screen.getByTestId('root-t2')
      const animFinished = new Promise<void>((resolve) => {
        resolveAnim = resolve
      })
      root2.getAnimations = () =>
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

      fireEvent.mouseEnter(viewport)
      flush()
      manager.close('t2')
      flush()
      fireEvent.mouseLeave(viewport)
      flush()

      // Still expanded because t2 is in ending state
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)

      resolveAnim?.()
      await Promise.resolve()
      await Promise.resolve()
      flush()

      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)
    })
  })

  describe('focus management & blur', () => {
    it('expands and pauses timers when viewport receives focus-visible focus', () => {
      const { manager, viewport } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Focus' })
      flush()

      mockFocusVisible(viewport, true)
      viewport.focus()
      fireEvent.focus(viewport)
      flush()

      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)
      vi.advanceTimersByTime(5000)
      flush()
      expect(screen.getByTestId('root-t1')).toBeTruthy()
    })

    it('does not expand when focused without focus-visible', () => {
      const { manager, viewport } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Not Focus Visible' })
      flush()

      mockFocusVisible(viewport, false)
      viewport.focus()
      fireEvent.focus(viewport)
      flush()

      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)
    })

    it('expands on click inside viewport when active element is focus-visible', () => {
      const { manager, viewport } = renderViewport()
      manager.add({ id: 't1', title: 'Click Focus' })
      flush()

      const root = screen.getByTestId('root-t1')
      mockFocusVisible(root, true)
      root.focus()
      fireEvent.click(viewport)
      flush()

      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)
    })

    it('keeps expanded state when focus moves between children inside viewport', () => {
      const { manager, viewport } = renderViewport()
      manager.add({ id: 't1', title: 'One' })
      manager.add({ id: 't2', title: 'Two' })
      flush()

      const root1 = screen.getByTestId('root-t1')
      const root2 = screen.getByTestId('root-t2')
      mockFocusVisible(root2, true)
      root2.focus()
      fireEvent.focus(viewport)
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)

      fireEvent.blur(viewport, { relatedTarget: root1 })
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)
    })

    it('collapses and resumes timers when focus leaves viewport', () => {
      const { manager, viewport, outsideBtn } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Blur' })
      flush()

      mockFocusVisible(viewport, true)
      viewport.focus()
      fireEvent.focus(viewport)
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)

      fireEvent.blur(viewport, { relatedTarget: outsideBtn })
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)

      vi.advanceTimersByTime(1000)
      flush()
      expect(screen.queryByTestId('root-t1')).toBeNull()
    })

    it('keeps timers paused after blur if mouse is still hovering viewport', () => {
      const { manager, viewport, outsideBtn } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Hover+Focus' })
      flush()

      fireEvent.mouseEnter(viewport)
      mockFocusVisible(viewport, true)
      viewport.focus()
      fireEvent.focus(viewport)
      flush()

      fireEvent.blur(viewport, { relatedTarget: outsideBtn })
      flush()

      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)
      vi.advanceTimersByTime(5000)
      flush()
      expect(screen.getByTestId('root-t1')).toBeTruthy()
    })

    it('is a no-op on blur when viewport was not focused', () => {
      const { manager, viewport, outsideBtn } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'NoFocus' })
      flush()

      fireEvent.blur(viewport, { relatedTarget: outsideBtn })
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)
    })

    it('moves focus to next toast when currently focused toast is closed', () => {
      const { manager } = renderViewport()
      manager.add({ id: 't1', title: 'First' })
      manager.add({ id: 't2', title: 'Second' })
      flush()

      const root2 = screen.getByTestId('root-t2')
      const root1 = screen.getByTestId('root-t1')
      mockFocusVisible(root2, true)
      root2.focus()

      manager.close('t2')
      flush()

      expect(document.activeElement).toBe(root1)
    })

    it('moves focus to previous toast when the last toast in DOM is closed while focused', () => {
      const { manager } = renderViewport()
      manager.add({ id: 't1', title: 'First' })
      manager.add({ id: 't2', title: 'Second' })
      flush()

      const root1 = screen.getByTestId('root-t1')
      const root2 = screen.getByTestId('root-t2')
      mockFocusVisible(root1, true)
      root1.focus()

      manager.close('t1')
      flush()

      expect(document.activeElement).toBe(root2)
    })

    it('restores focus to prevFocusElement when the only focused toast is closed', () => {
      const { manager, viewport, outsideBtn } = renderViewport()
      manager.add({ id: 't1', title: 'Only' })
      flush()

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()
      expect(document.activeElement).toBe(viewport)

      const root1 = screen.getByTestId('root-t1')
      mockFocusVisible(root1, true)
      root1.focus()

      manager.close('t1')
      flush()

      expect(document.activeElement).toBe(outsideBtn)
    })

    it('restores focus to prevFocusElement when close() closes all toasts while focused', () => {
      const { manager, outsideBtn } = renderViewport()
      manager.add({ id: 't1', title: 'One' })
      manager.add({ id: 't2', title: 'Two' })
      flush()

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()

      const root2 = screen.getByTestId('root-t2')
      mockFocusVisible(root2, true)
      root2.focus()

      manager.close()
      flush()

      expect(document.activeElement).toBe(outsideBtn)
    })

    it('skips limited (inert) toasts when moving focus after closing a focused toast', () => {
      const { manager, outsideBtn } = renderViewport({ limit: 1 })
      manager.add({ id: 't1', title: 'Limited' })
      manager.add({ id: 't2', title: 'Visible' })
      flush()

      const root1 = screen.getByTestId('root-t1')
      const root2 = screen.getByTestId('root-t2')
      expect(root1.inert).toBe(true)
      expect(root1.hasAttribute('inert')).toBe(true)
      expect(root2.inert).toBe(false)

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()

      mockFocusVisible(root2, true)
      root2.focus()
      expect(document.activeElement).toBe(root2)

      // Closing t2 scans remaining toasts while t1 is still inert; focus must skip inert t1
      // and restore to outsideBtn rather than focusing t1 or falling back to document.body.
      manager.close('t2')
      flush()
      expect(document.activeElement).toBe(outsideBtn)
      expect(document.activeElement).not.toBe(root1)
      expect(document.activeElement).not.toBe(document.body)
    })
  })

  describe('F6 hotkey & focus guards', () => {
    it('moves focus to viewport on F6 and restores previous focus on second F6', () => {
      const { manager, viewport, outsideBtn } = renderViewport()
      manager.add({ id: 'f6', title: 'Hotkey' })
      flush()

      outsideBtn.focus()
      expect(document.activeElement).toBe(outsideBtn)

      fireEvent.keyDown(window, { key: 'F6' })
      flush()
      expect(document.activeElement).toBe(viewport)

      fireEvent.keyDown(viewport, { key: 'F6' })
      flush()
      expect(document.activeElement).toBe(outsideBtn)
    })

    it('does not move focus on F6 when there are no toasts', () => {
      const { outsideBtn } = renderViewport()

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()

      expect(document.activeElement).toBe(outsideBtn)
    })

    it('ignores global F6 when event.defaultPrevented is true', () => {
      const { manager, outsideBtn } = renderViewport()
      manager.add({ id: 'f6', title: 'Hotkey' })
      flush()

      outsideBtn.focus()
      const ev = new KeyboardEvent('keydown', { key: 'F6', cancelable: true })
      ev.preventDefault()
      window.dispatchEvent(ev)
      flush()

      expect(document.activeElement).toBe(outsideBtn)
    })

    it('stops propagation of F6 keydown inside viewport', () => {
      const { manager, viewport, outsideBtn } = renderViewport()
      manager.add({ id: 'f6', title: 'Hotkey' })
      flush()

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()

      const windowSpy = vi.fn<(...args: Array<any>) => any>()
      window.addEventListener('keydown', windowSpy)
      try {
        fireEvent.keyDown(viewport, { key: 'F6' })
        expect(windowSpy).not.toHaveBeenCalled()
      } finally {
        window.removeEventListener('keydown', windowSpy)
      }
    })

    it('restores focus to previous element on Shift+Tab when viewport itself is focused', () => {
      const { manager, viewport, outsideBtn } = renderViewport()
      manager.add({ id: 't1', title: 'One' })
      flush()

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()
      expect(document.activeElement).toBe(viewport)

      fireEvent.keyDown(viewport, { key: 'Tab', shiftKey: true })
      flush()
      expect(document.activeElement).toBe(outsideBtn)
    })

    it('does not restore focus on Shift+Tab when a child toast is the event target', () => {
      const { manager, outsideBtn } = renderViewport()
      manager.add({ id: 't1', title: 'One' })
      flush()

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()

      const root1 = screen.getByTestId('root-t1')
      root1.focus()
      fireEvent.keyDown(root1, { key: 'Tab', shiftKey: true })
      flush()

      expect(document.activeElement).toBe(root1)
    })

    it('ignores viewport keydown when event.defaultPrevented is true', () => {
      const { manager, viewport, outsideBtn } = renderViewport()
      manager.add({ id: 't1', title: 'One' })
      flush()

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()
      expect(document.activeElement).toBe(viewport)

      const ev = new KeyboardEvent('keydown', { key: 'F6', bubbles: true, cancelable: true })
      ev.preventDefault()
      viewport.dispatchEvent(ev)
      flush()

      expect(document.activeElement).toBe(viewport)
    })

    it('renders focus guards only when toasts exist and prevFocusElement is set', () => {
      const { manager, outsideBtn } = renderViewport()
      expect(document.querySelectorAll('[data-base-ui-focus-guard]')).toHaveLength(0)

      manager.add({ id: 't1', title: 'One' })
      flush()
      expect(document.querySelectorAll('[data-base-ui-focus-guard]')).toHaveLength(0)

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()
      expect(document.querySelectorAll('[data-base-ui-focus-guard]').length).toBeGreaterThan(0)
    })

    it('focus guard moves focus to first non-ending, non-limited toast when relatedTarget is viewport', () => {
      const { manager, viewport, outsideBtn } = renderViewport()
      manager.add({ id: 't1', title: 'First' })
      manager.add({ id: 't2', title: 'Second' })
      flush()

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()

      const guard = document.querySelector('[data-base-ui-focus-guard]') as HTMLElement
      fireEvent.focus(guard, { relatedTarget: viewport })
      flush()

      expect(document.activeElement).toBe(screen.getByTestId('root-t2'))
    })

    it('focus guard restores focus to prevFocusElement when relatedTarget is not viewport', () => {
      const { manager, outsideBtn } = renderViewport()
      manager.add({ id: 't1', title: 'First' })
      flush()

      outsideBtn.focus()
      fireEvent.keyDown(window, { key: 'F6' })
      flush()

      const root1 = screen.getByTestId('root-t1')
      const guard = document.querySelector('[data-base-ui-focus-guard]') as HTMLElement
      fireEvent.focus(guard, { relatedTarget: root1 })
      flush()

      expect(document.activeElement).toBe(outsideBtn)
    })

    it('blurs active element when restoring focus to document.body', () => {
      const { manager, viewport } = renderViewport()
      manager.add({ id: 't1', title: 'Body Focus' })
      flush()

      // Ensure document.body is activeElement
      ;(document.activeElement as HTMLElement | null)?.blur()
      expect(document.activeElement).toBe(document.body)

      fireEvent.keyDown(window, { key: 'F6' })
      flush()
      expect(document.activeElement).toBe(viewport)

      fireEvent.keyDown(viewport, { key: 'F6' })
      flush()
      expect(document.activeElement).toBe(document.body)
    })

    it('passes focusVisible: true when focusing viewport via F6', () => {
      const { manager, viewport } = renderViewport()
      manager.add({ id: 't1', title: 'F6 Focus Visible' })
      flush()

      const focusSpy = vi.spyOn(viewport, 'focus')
      fireEvent.keyDown(window, { key: 'F6' })
      flush()

      expect(focusSpy).toHaveBeenCalledWith(
        expect.objectContaining({ preventScroll: true, focusVisible: true }),
      )
    })
  })

  describe('window blur/focus, visibilitychange & outside touch', () => {
    it('pauses timers when window blurs', () => {
      const { manager } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Blur Window' })
      flush()

      vi.advanceTimersByTime(400)
      fireEvent.blur(window)
      vi.advanceTimersByTime(5000)
      flush()

      expect(screen.getByTestId('root-t1')).toBeTruthy()
    })

    it('ignores blur events whose target is not window', () => {
      const { manager, outsideBtn } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Child Blur' })
      flush()

      outsideBtn.focus()
      fireEvent.blur(outsideBtn)
      vi.advanceTimersByTime(1000)
      flush()

      expect(screen.queryByTestId('root-t1')).toBeNull()
    })

    it('resumes timers on window focus when relatedTarget is null', () => {
      const { manager } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Refocus' })
      flush()

      vi.advanceTimersByTime(400)
      fireEvent.blur(window)
      vi.advanceTimersByTime(5000)
      flush()
      expect(screen.getByTestId('root-t1')).toBeTruthy()

      fireEvent.focus(window, { relatedTarget: null })
      vi.advanceTimersByTime(0)
      vi.advanceTimersByTime(600)
      flush()

      expect(screen.queryByTestId('root-t1')).toBeNull()
    })

    it('ignores window focus events when relatedTarget is non-null', () => {
      const { manager, outsideBtn } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'RelatedTarget' })
      flush()

      fireEvent.blur(window)
      fireEvent.focus(window, { relatedTarget: outsideBtn })
      vi.advanceTimersByTime(5000)
      flush()

      expect(screen.getByTestId('root-t1')).toBeTruthy()
    })

    it('does not resume timers on window focus while viewport is hovered', () => {
      const { manager, viewport } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Hover+Window' })
      flush()

      fireEvent.mouseEnter(viewport)
      fireEvent.blur(window)
      fireEvent.focus(window, { relatedTarget: null })
      vi.advanceTimersByTime(5000)
      flush()

      expect(screen.getByTestId('root-t1')).toBeTruthy()
    })

    it('pauses timers when document visibilityState becomes hidden', () => {
      const { manager } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Visibility' })
      flush()

      vi.advanceTimersByTime(300)
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'hidden',
      })
      document.dispatchEvent(new Event('visibilitychange'))

      vi.advanceTimersByTime(5000)
      flush()
      expect(screen.getByTestId('root-t1')).toBeTruthy()

      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      })
      document.dispatchEvent(new Event('visibilitychange'))
      vi.advanceTimersByTime(700)
      flush()
      expect(screen.queryByTestId('root-t1')).toBeNull()
    })

    it('does not resume timers on visibilityState visible while viewport is hovered', () => {
      const { manager, viewport } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Vis+Hover' })
      flush()

      fireEvent.mouseEnter(viewport)
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'hidden',
      })
      document.dispatchEvent(new Event('visibilitychange'))
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      })
      document.dispatchEvent(new Event('visibilitychange'))

      vi.advanceTimersByTime(5000)
      flush()
      expect(screen.getByTestId('root-t1')).toBeTruthy()
    })

    it('collapses and resumes timers on outside touch pointerDown', () => {
      const { manager, viewport, outsideBtn } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Outside Touch' })
      flush()

      fireEvent.mouseEnter(viewport)
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)

      fireEvent.pointerDown(outsideBtn, { pointerType: 'touch' })
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(false)

      vi.advanceTimersByTime(1000)
      flush()
      expect(screen.queryByTestId('root-t1')).toBeNull()
    })

    it('does not collapse on touch pointerDown inside viewport or mouse pointerDown outside', () => {
      const { manager, viewport, outsideBtn } = renderViewport({ timeout: 1000 })
      manager.add({ id: 't1', title: 'Inside Touch' })
      flush()

      fireEvent.mouseEnter(viewport)
      flush()

      fireEvent.pointerDown(screen.getByTestId('root-t1'), { pointerType: 'touch' })
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)

      fireEvent.pointerDown(outsideBtn, { pointerType: 'mouse' })
      flush()
      expect(viewport.hasAttribute(ToastViewportDataAttributes.expanded)).toBe(true)
    })
  })

  describe('user event handler composition', () => {
    it('composes user onMouseEnter, onMouseMove, and onMouseLeave handlers', () => {
      const onMouseEnter = vi.fn<(...args: Array<any>) => any>()
      const onMouseMove = vi.fn<(...args: Array<any>) => any>()
      const onMouseLeave = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Toast.Provider timeout={0}>
          <Toast.Viewport
            data-testid="viewport"
            onMouseEnter={onMouseEnter}
            onMouseMove={onMouseMove}
            onMouseLeave={onMouseLeave}
          />
        </Toast.Provider>
      ))

      const vp = screen.getByTestId('viewport')
      fireEvent.mouseEnter(vp)
      fireEvent.mouseMove(vp)
      fireEvent.mouseLeave(vp)

      expect(onMouseEnter).toHaveBeenCalledTimes(1)
      expect(onMouseMove).toHaveBeenCalledTimes(1)
      expect(onMouseLeave).toHaveBeenCalledTimes(1)
    })

    it('composes user onFocus, onBlur, onClick, and onKeyDown handlers', () => {
      const onFocus = vi.fn<(...args: Array<any>) => any>()
      const onBlur = vi.fn<(...args: Array<any>) => any>()
      const onClick = vi.fn<(...args: Array<any>) => any>()
      const onKeyDown = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Toast.Provider timeout={0}>
          <Toast.Viewport
            data-testid="viewport"
            onFocus={onFocus}
            onBlur={onBlur}
            onClick={onClick}
            onKeyDown={onKeyDown}
          />
        </Toast.Provider>
      ))

      const vp = screen.getByTestId('viewport')
      fireEvent.focus(vp)
      fireEvent.click(vp)
      fireEvent.keyDown(vp, { key: 'a' })
      fireEvent.blur(vp)

      expect(onFocus).toHaveBeenCalledTimes(1)
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(onBlur).toHaveBeenCalledTimes(1)
    })

    it('composes user onPointerDown, onPointerUp, and onPointerCancel handlers', () => {
      const onPointerDown = vi.fn<(...args: Array<any>) => any>()
      const onPointerUp = vi.fn<(...args: Array<any>) => any>()
      const onPointerCancel = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Toast.Provider timeout={0}>
          <Toast.Viewport
            data-testid="viewport"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          />
        </Toast.Provider>
      ))

      const vp = screen.getByTestId('viewport')
      fireEvent.pointerDown(vp, { pointerType: 'touch' })
      fireEvent.pointerUp(vp, { pointerType: 'touch' })
      fireEvent.pointerCancel(vp, { pointerType: 'touch' })

      expect(onPointerDown).toHaveBeenCalledTimes(1)
      expect(onPointerUp).toHaveBeenCalledTimes(1)
      expect(onPointerCancel).toHaveBeenCalledTimes(1)
    })
  })
})
