import { render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Tooltip } from '../index'

describe('<Tooltip.Arrow />', () => {
  it('renders with aria-hidden, data-open, data-side, data-align, and absolute positioning', () => {
    render(() => (
      <Tooltip.Root defaultOpen>
        <Tooltip.Trigger>Trigger</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner side="bottom" align="start">
            <Tooltip.Popup>
              <Tooltip.Arrow data-testid="arrow" />
              Content
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const arrow = screen.getByTestId('arrow')
    expect(arrow.getAttribute('aria-hidden')).toBe('true')
    expect(arrow.hasAttribute('data-open')).toBe(true)
    expect(arrow.getAttribute('data-side')).toBe('bottom')
    expect(arrow.getAttribute('data-align')).toBe('start')
    expect(arrow.style.position).toBe('absolute')
  })

  it('throws when rendered outside Tooltip.Positioner', () => {
    const spyErr = vi.spyOn(console, 'error').mockImplementation(() => {})
    const spyWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() =>
        render(() => (
          <Tooltip.Root defaultOpen>
            <Tooltip.Arrow />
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
          <Tooltip.Positioner side="right">
            <Tooltip.Popup>
              <Tooltip.Arrow
                class={(s) => `arrow-${s.side}`}
                render={(props, state) => (
                  <span {...props} data-testid="arrow" data-arrow-side={state.side} />
                )}
              />
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    const arrow = screen.getByTestId('arrow')
    expect(arrow.tagName).toBe('SPAN')
    expect(arrow.classList.contains('arrow-right')).toBe(true)
    expect(arrow.getAttribute('data-arrow-side')).toBe('right')
  })
})
