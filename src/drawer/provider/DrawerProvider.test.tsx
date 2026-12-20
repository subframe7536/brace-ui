import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Drawer } from '../index'

import { useDrawerProviderContext } from './DrawerProviderContext'

afterEach(cleanup)

function mockSize(el: HTMLElement, width: number, height: number) {
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: width })
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: height })
}

describe('drawer.Provider, Drawer.Indent, and Drawer.IndentBackground', () => {
  it('sets data-active on Indent and IndentBackground while any drawer is open', () => {
    render(() => (
      <Drawer.Provider>
        <Drawer.IndentBackground data-testid="indent-bg" />
        <Drawer.Indent data-testid="indent">
          <Drawer.Root disablePointerDismissal>
            <Drawer.Trigger>Open One</Drawer.Trigger>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup>
                  Drawer One
                  <Drawer.Close>Close One</Drawer.Close>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
          <Drawer.Root>
            <Drawer.Trigger>Open Two</Drawer.Trigger>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup>
                  Drawer Two
                  <Drawer.Close>Close Two</Drawer.Close>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        </Drawer.Indent>
      </Drawer.Provider>
    ))

    const indent = screen.getByTestId('indent')
    const indentBg = screen.getByTestId('indent-bg')

    expect(indent.hasAttribute('data-inactive')).toBe(true)
    expect(indent.hasAttribute('data-active')).toBe(false)
    expect(indentBg.hasAttribute('data-inactive')).toBe(true)
    expect(indentBg.hasAttribute('data-active')).toBe(false)
    expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')

    fireEvent.click(screen.getByRole('button', { name: 'Open One' }))
    expect(indent.hasAttribute('data-active')).toBe(true)
    expect(indent.hasAttribute('data-inactive')).toBe(false)
    expect(indentBg.hasAttribute('data-active')).toBe(true)
    expect(indentBg.hasAttribute('data-inactive')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Open Two', hidden: true }))
    expect(indent.hasAttribute('data-active')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Close Two' }))
    expect(indent.hasAttribute('data-active')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Close One' }))
    expect(indent.hasAttribute('data-active')).toBe(false)
    expect(indent.hasAttribute('data-inactive')).toBe(true)
    expect(indentBg.hasAttribute('data-active')).toBe(false)
    expect(indentBg.hasAttribute('data-inactive')).toBe(true)
  })

  it('allows Indent and IndentBackground to render without a Provider', () => {
    render(() => (
      <>
        <Drawer.IndentBackground data-testid="indent-bg" />
        <Drawer.Indent data-testid="indent">Main UI</Drawer.Indent>
      </>
    ))

    const indent = screen.getByTestId('indent')
    const indentBg = screen.getByTestId('indent-bg')
    expect(indent.hasAttribute('data-inactive')).toBe(true)
    expect(indentBg.hasAttribute('data-inactive')).toBe(true)
  })

  it('deactivates Indent and IndentBackground when an open drawer unmounts', () => {
    const [mounted, setMounted] = createSignal(true)

    render(() => (
      <Drawer.Provider>
        <Drawer.IndentBackground data-testid="indent-bg" />
        <Drawer.Indent data-testid="indent">
          <Show when={mounted()}>
            <Drawer.Root defaultOpen>
              <Drawer.Portal>
                <Drawer.Viewport>
                  <Drawer.Popup>Open Drawer</Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.Root>
          </Show>
        </Drawer.Indent>
      </Drawer.Provider>
    ))

    const indent = screen.getByTestId('indent')
    const indentBg = screen.getByTestId('indent-bg')
    expect(indent.hasAttribute('data-active')).toBe(true)
    expect(indentBg.hasAttribute('data-active')).toBe(true)

    setMounted(false)
    flush()

    expect(indent.hasAttribute('data-active')).toBe(false)
    expect(indent.hasAttribute('data-inactive')).toBe(true)
    expect(indentBg.hasAttribute('data-active')).toBe(false)
    expect(indentBg.hasAttribute('data-inactive')).toBe(true)
  })

  it('stays active across nested drawers until the root drawer also closes', () => {
    render(() => (
      <Drawer.Provider>
        <Drawer.Indent data-testid="indent">
          <Drawer.Root>
            <Drawer.Trigger>Open Root</Drawer.Trigger>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup>
                  <Drawer.Close>Close Root</Drawer.Close>
                  <Drawer.Root>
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
          </Drawer.Root>
        </Drawer.Indent>
      </Drawer.Provider>
    ))

    const indent = screen.getByTestId('indent')
    expect(indent.hasAttribute('data-inactive')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Open Root' }))
    expect(indent.hasAttribute('data-active')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Open Nested' }))
    expect(indent.hasAttribute('data-active')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Close Nested' }))
    expect(indent.hasAttribute('data-active')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Close Root' }))
    expect(indent.hasAttribute('data-active')).toBe(false)
    expect(indent.hasAttribute('data-inactive')).toBe(true)
  })

  it('propagates swipe progress to Indent via visualStateStore during drag and resets on release', () => {
    render(() => (
      <Drawer.Provider>
        <Drawer.Indent data-testid="indent">
          <Drawer.Root defaultOpen swipeDirection="down">
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">Swipeable</Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        </Drawer.Indent>
      </Drawer.Provider>
    ))

    const indent = screen.getByTestId('indent')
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
      clientY: 150,
      pointerId: 1,
      pointerType: 'mouse',
    })

    const progressDuringDrag = Number.parseFloat(
      indent.style.getPropertyValue('--drawer-swipe-progress'),
    )
    expect(progressDuringDrag).toBeGreaterThan(0)

    fireEvent.pointerUp(popup, {
      buttons: 0,
      clientX: 100,
      clientY: 150,
      pointerId: 1,
      pointerType: 'mouse',
    })

    expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
  })

  it('normalizes non-finite visualStateStore values to 0 and skips redundant notifications', () => {
    let notifications = 0
    let snapshot: { swipeProgress: number; frontmostHeight: number } | undefined

    function Probe() {
      const ctx = useDrawerProviderContext()
      if (ctx) {
        const unsub = ctx.visualStateStore.subscribe(() => {
          notifications += 1
        })
        ctx.visualStateStore.set({
          swipeProgress: Number.NaN,
          frontmostHeight: Number.POSITIVE_INFINITY,
        })
        snapshot = ctx.visualStateStore.getSnapshot()
        ctx.visualStateStore.set({ swipeProgress: 0.5, frontmostHeight: 240 })
        ctx.visualStateStore.set({ swipeProgress: 0.5, frontmostHeight: 240 })
        snapshot = ctx.visualStateStore.getSnapshot()
        unsub()
      }
      return null
    }

    render(() => (
      <Drawer.Provider>
        <Probe />
      </Drawer.Provider>
    ))

    expect(notifications).toBe(1)
    expect(snapshot).toEqual({ swipeProgress: 0.5, frontmostHeight: 240 })
  })

  it('renders children directly without adding an extra wrapper DOM element', () => {
    const { container } = render(() => (
      <Drawer.Provider>
        <main data-testid="main-content">Hello</main>
      </Drawer.Provider>
    ))

    expect(container.firstElementChild).toBe(screen.getByTestId('main-content'))
  })
})
