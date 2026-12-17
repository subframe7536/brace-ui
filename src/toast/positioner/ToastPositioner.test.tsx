import { cleanup, render, screen } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Toast, ToastRootCssVariables } from '../index'

afterEach(cleanup)

describe('<Toast.Positioner />', () => {
  it('renders anchored toast positioner and arrow with side/align data attributes', () => {
    const manager = Toast.createToastManager()
    let anchorEl!: HTMLButtonElement

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <button type="button" ref={(el) => (anchorEl = el)}>
          Copy
        </button>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Positioner toast={toast} data-testid="positioner">
                <Toast.Root toast={toast} data-testid="anchored-root">
                  <Toast.Arrow data-testid="arrow" />
                  <Toast.Content>
                    <Toast.Title />
                  </Toast.Content>
                </Toast.Root>
              </Toast.Positioner>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({
      id: 'copied',
      title: 'Copied',
      positionerProps: {
        anchor: anchorEl,
        side: 'bottom',
        align: 'start',
        sideOffset: 8,
      },
    })
    flush()

    const positioner = screen.getByTestId('positioner')
    const arrow = screen.getByTestId('arrow')

    expect(positioner.getAttribute('role')).toBe('presentation')
    expect(positioner.getAttribute('data-side')).toBe('bottom')
    expect(positioner.getAttribute('data-align')).toBe('start')

    expect(arrow.getAttribute('aria-hidden')).toBe('true')
    expect(arrow.getAttribute('data-side')).toBe('bottom')
    expect(arrow.getAttribute('data-align')).toBe('start')
  })

  it('defaults to side="top", align="center", position="absolute", and sets --toast-index', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Positioner toast={toast} data-testid={`pos-${toast.id}`}>
                <Toast.Root toast={toast}>
                  <Toast.Title />
                </Toast.Root>
              </Toast.Positioner>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({ id: 't1', title: 'First' })
    manager.add({ id: 't2', title: 'Second' })
    flush()

    const pos2 = screen.getByTestId('pos-t2')
    const pos1 = screen.getByTestId('pos-t1')
    expect(pos2.getAttribute('data-side')).toBe('top')
    expect(pos2.getAttribute('data-align')).toBe('center')
    expect(pos2.style.position).toBe('absolute')
    expect(pos2.style.getPropertyValue(ToastRootCssVariables.index)).toBe('0')
    expect(pos1.style.getPropertyValue(ToastRootCssVariables.index)).toBe('1')
  })

  it('allows direct props to override toast.positionerProps', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={0}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Positioner
                toast={toast}
                side="right"
                align="end"
                positionMethod="fixed"
                collisionPadding={{ top: 10, left: 10 }}
                sticky
                disableAnchorTracking
                data-testid="positioner"
              >
                <Toast.Root toast={toast}>
                  <Toast.Title />
                </Toast.Root>
              </Toast.Positioner>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    manager.add({
      id: 'override',
      title: 'Overridden',
      positionerProps: {
        side: 'bottom',
        align: 'start',
        positionMethod: 'absolute',
      },
    })
    flush()

    const positioner = screen.getByTestId('positioner')
    expect(positioner.getAttribute('data-side')).toBe('right')
    expect(positioner.getAttribute('data-align')).toBe('end')
    expect(positioner.style.position).toBe('fixed')
  })

  it('updates data-side and data-align reactively when props change', () => {
    const [side, setSide] = createSignal<'top' | 'bottom'>('top')
    const [align, setAlign] = createSignal<'start' | 'end'>('start')
    const toast: Toast.Root.ToastObject = { id: 'reactive', title: 'Reactive' }

    render(() => (
      <Toast.Provider timeout={0}>
        <Toast.Viewport>
          <Toast.Positioner toast={toast} side={side()} align={align()} data-testid="positioner">
            <Toast.Root toast={toast}>
              <Toast.Title />
            </Toast.Root>
          </Toast.Positioner>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner.getAttribute('data-side')).toBe('top')
    expect(positioner.getAttribute('data-align')).toBe('start')

    setSide('bottom')
    setAlign('end')
    flush()
    expect(positioner.getAttribute('data-side')).toBe('bottom')
    expect(positioner.getAttribute('data-align')).toBe('end')
  })

  it('merges string, object, and function style props and supports render prop and ref forwarding', () => {
    let capturedRef: HTMLElement | undefined
    const toast: Toast.Root.ToastObject = { id: 'styled', title: 'Styled' }

    render(() => (
      <Toast.Provider timeout={0}>
        <Toast.Viewport>
          <Toast.Positioner
            toast={toast}
            side="left"
            align="center"
            ref={(el) => {
              capturedRef = el
            }}
            class={(state) => `pos-${state.side}-${state.align}`}
            style="z-index: 99"
            render={(props, state) => (
              <section {...props} data-testid="fn-pos" data-state-side={state.side} />
            )}
          />
          <Toast.Positioner
            toast={toast}
            style={(state) => ({ 'z-index': state.side === 'top' ? '10' : '20' })}
            data-testid="style-fn-pos"
          />
        </Toast.Viewport>
      </Toast.Provider>
    ))

    const fnPos = screen.getByTestId('fn-pos')
    expect(fnPos.tagName).toBe('SECTION')
    expect(capturedRef).toBe(fnPos)
    expect(fnPos.className).toBe('pos-left-center')
    expect(fnPos.getAttribute('data-state-side')).toBe('left')
    expect(fnPos.style.zIndex).toBe('99')

    const styleFnPos = screen.getByTestId('style-fn-pos')
    expect(styleFnPos.style.zIndex).toBe('10')
  })

  it('throws when Toast.Positioner is rendered outside Toast.Provider', () => {
    const toast: Toast.Root.ToastObject = { id: 'orphan', title: 'Orphan' }
    expect(() => render(() => <Toast.Positioner toast={toast} />)).toThrow(
      /brace-ui: ToastProviderContext is missing/,
    )
  })

  it('throws when Toast.Arrow is rendered outside Toast.Positioner', () => {
    expect(() => render(() => <Toast.Arrow />)).toThrow(/ToastPositionerContext is missing/)
  })
})

describe('audit regression A3 on Toast.Positioner', () => {
  it('respects toast.positionerProps.collisionAvoidance and per-edge collisionPadding', async () => {
    const anchor = document.createElement('button')
    anchor.getBoundingClientRect = () => new DOMRect(100, 422, 60, 30)
    document.body.append(anchor)
    try {
      const toastObj = {
        id: 't-a3',
        title: 'Anchored',
        positionerProps: {
          anchor,
          side: 'bottom' as const,
          collisionAvoidance: { side: 'none' as const, align: 'none' as const },
          collisionPadding: { top: 0, bottom: 80 },
        },
      }
      render(() => (
        <Toast.Provider>
          <Toast.Positioner data-testid="toast-a3-pos" toast={toastObj}>
            <Toast.Root toast={toastObj}>
              <Toast.Title />
            </Toast.Root>
          </Toast.Positioner>
        </Toast.Provider>
      ))
      const pos = screen.getByTestId('toast-a3-pos')
      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('bottom')
      })
    } finally {
      anchor.remove()
    }
  })
})
