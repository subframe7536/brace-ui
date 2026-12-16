import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush, Errored } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Tooltip } from '../index'

describe('<Tooltip.Popup />', () => {
  it('renders with data-open, data-side, data-align, and tabindex=-1', () => {
    render(() => (
      <Tooltip.Root defaultOpen>
        <Tooltip.Trigger>Trigger</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner side="left" align="end">
            <Tooltip.Popup data-testid="popup">Tooltip text</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup?.textContent).toBe('Tooltip text')
    expect(popup.getAttribute('tabindex')).toBe('-1')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-side')).toBe('left')
    expect(popup.getAttribute('data-align')).toBe('end')
  })

  it('throws when rendered outside Tooltip.Positioner', () => {
    let caught: unknown
    render(() => (
      <Errored
        fallback={(err) => {
          caught = err()
          return null
        }}
      >
        <Tooltip.Root defaultOpen>
          <Tooltip.Portal>
            <Tooltip.Popup>Content</Tooltip.Popup>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Errored>
    ))
    expect(caught).toBeInstanceOf(Error)
    expect((caught as Error).message).toBe(
      'brace-ui: TooltipPositionerContext is missing. Ensure it is rendered within <TooltipPositionerProvider>.',
    )
  })

  it('supports function class, style, ref composition, and render prop', () => {
    let refEl: HTMLElement | undefined

    render(() => (
      <Tooltip.Root defaultOpen>
        <Tooltip.Trigger>Trigger</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner side="bottom">
            <Tooltip.Popup
              ref={(el) => {
                refEl = el
              }}
              class={(s) => (s.open ? `popup-${s.side}` : 'popup-closed')}
              style={(s) => ({ 'z-index': s.open ? '10' : '0' })}
              render={(props, state) => (
                <article {...props} data-testid="popup" data-state-side={state.side} />
              )}
            >
              Content
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.tagName).toBe('ARTICLE')
    expect(popup.classList.contains('popup-bottom')).toBe(true)
    expect(popup.getAttribute('data-state-side')).toBe('bottom')
    expect(refEl).toBe(popup)
  })

  it('exposes data-starting-style immediately upon opening', () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger delay={0}>Trigger</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Trigger' }))
    const popup = screen.getByTestId('popup')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.hasAttribute('data-starting-style')).toBe(true)
  })

  it('assigns role="tooltip", auto id, and merges trigger aria-describedby while open', () => {
    render(() => (
      <Tooltip.Root defaultOpen>
        <Tooltip.Trigger aria-describedby="existing-desc">Info</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>Helpful tip</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))
    flush()

    const trigger = screen.getByRole('button', { name: 'Info' })
    const tooltip = screen.getByRole('tooltip')
    expect(tooltip.id).toBeTruthy()
    expect(trigger.getAttribute('aria-describedby')).toBe(`existing-desc ${tooltip.id}`)
  })
})
