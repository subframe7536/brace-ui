import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Tooltip } from '../index'

describe('<Tooltip.Viewport />', () => {
  it('wraps children in a [data-current] container and mirrors data-instant', () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger delay={0}>Trigger</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>
              <Tooltip.Viewport data-testid="viewport">Hello</Tooltip.Viewport>
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    fireEvent.focus(screen.getByRole('button', { name: 'Trigger' }))
    const viewport = screen.getByTestId('viewport')
    expect(viewport.getAttribute('data-instant')).toBe('focus')
    const current = viewport.querySelector('[data-current]')
    expect(current).not.toBeNull()
    expect(current?.textContent).toBe('Hello')
  })

  it('computes data-activation-direction when switching between triggers', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="left-trigger" delay={0} payload="Left">
          Left
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="right-trigger" delay={0} payload="Right">
          Right
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>
                  <Tooltip.Viewport data-testid="viewport">{ctx.payload}</Tooltip.Viewport>
                </Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </>
    ))

    const leftBtn = screen.getByRole('button', { name: 'Left' })
    const rightBtn = screen.getByRole('button', { name: 'Right' })
    leftBtn.getBoundingClientRect = () => new DOMRect(10, 100, 50, 30)
    rightBtn.getBoundingClientRect = () => new DOMRect(200, 100, 50, 30)

    fireEvent.mouseEnter(leftBtn)
    const viewport = screen.getByTestId('viewport')
    expect(viewport.querySelector('[data-current]')?.textContent).toBe('Left')
    expect(viewport.querySelector('[data-previous]')).toBeNull()

    fireEvent.mouseEnter(rightBtn)
    expect(viewport.querySelector('[data-current]')?.textContent).toBe('Right')
    expect(viewport.querySelector('[data-previous]')?.textContent).toBe('Left')
    expect(viewport.hasAttribute('data-transitioning')).toBe(true)
    expect(viewport.getAttribute('data-activation-direction')).toBe('right ')

    fireEvent.mouseEnter(leftBtn)
    expect(viewport.querySelector('[data-current]')?.textContent).toBe('Left')
    expect(viewport.querySelector('[data-previous]')?.textContent).toBe('Right')
    expect(viewport.getAttribute('data-activation-direction')).toBe('left ')
  })

  it('does not mark data-instant="delay" when switching triggers on the same open tooltip inside Tooltip.Provider', () => {
    const handle = Tooltip.createHandle<string>()

    render(() => (
      <Tooltip.Provider>
        <Tooltip.Trigger handle={handle} id="t1" delay={0} payload="First">
          First
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="t2" delay={0} payload="Second">
          Second
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(ctx) => (
            <Tooltip.Portal>
              <Tooltip.Positioner data-testid="positioner">
                <Tooltip.Popup data-testid="popup">
                  <Tooltip.Viewport data-testid="viewport">{ctx.payload}</Tooltip.Viewport>
                </Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </Tooltip.Provider>
    ))

    const t1 = screen.getByRole('button', { name: 'First' })
    const t2 = screen.getByRole('button', { name: 'Second' })
    t1.getBoundingClientRect = () => new DOMRect(10, 100, 32, 32)
    t2.getBoundingClientRect = () => new DOMRect(42, 100, 32, 32)

    fireEvent.mouseEnter(t1)
    expect(screen.getByTestId('positioner').getAttribute('data-instant')).toBeNull()
    expect(screen.getByTestId('popup').getAttribute('data-instant')).toBeNull()

    fireEvent.mouseEnter(t2)
    expect(screen.getByTestId('positioner').getAttribute('data-instant')).toBeNull()
    expect(screen.getByTestId('popup').getAttribute('data-instant')).toBeNull()
    expect(screen.getByTestId('viewport').getAttribute('data-instant')).toBeNull()
    expect(screen.getByTestId('viewport').getAttribute('data-activation-direction')).toBe('right ')
  })

  it('throws when rendered outside Tooltip.Positioner', () => {
    const spyErr = vi.spyOn(console, 'error').mockImplementation(() => {})
    const spyWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() =>
        render(() => (
          <Tooltip.Root defaultOpen>
            <Tooltip.Viewport>Content</Tooltip.Viewport>
          </Tooltip.Root>
        )),
      ).toThrow(
        'brace-ui: TooltipPositionerContext is missing. Ensure it is rendered within <TooltipPositionerProvider>.',
      )
    } finally {
      spyErr.mockRestore()
      spyWarn.mockRestore()
    }
  })

  it('supports function class and render prop', () => {
    render(() => (
      <Tooltip.Root defaultOpen>
        <Tooltip.Trigger>Trigger</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>
              <Tooltip.Viewport
                class={(s) => (s.transitioning ? 'vp-transitioning' : 'vp-idle')}
                render={(props) => <section {...props} data-testid="viewport" />}
              >
                Content
              </Tooltip.Viewport>
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const viewport = screen.getByTestId('viewport')
    expect(viewport.tagName).toBe('SECTION')
    expect(viewport.classList.contains('vp-idle')).toBe(true)
  })
})
