import { render, screen } from '@solidjs/testing-library'
import { Errored } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { PreviewCard } from '../index'

describe('<PreviewCard.Popup />', () => {
  it('renders children, tabindex="-1", and state data attributes', () => {
    render(() => (
      <PreviewCard.Root open>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner side="right" align="end">
            <PreviewCard.Popup
              data-testid="popup"
              class={(state) => `side-${state.side} align-${state.align}`}
            >
              Content
            </PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.textContent).toBe('Content')
    expect(popup.getAttribute('tabindex')).toBe('-1')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-side')).toBe('right')
    expect(popup.getAttribute('data-align')).toBe('end')
    expect(popup.classList.contains('side-right')).toBe(true)
    expect(popup.classList.contains('align-end')).toBe(true)
  })

  it('throws a descriptive error when rendered outside <PreviewCard.Root>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    try {
      expect(() => render(() => <PreviewCard.Popup />)).toThrow(
        'brace-ui: PreviewCardRootContext is missing. Ensure it is rendered within <PreviewCardRootProvider>.',
      )
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })

  it('throws a descriptive error when rendered outside <PreviewCard.Positioner>', () => {
    let caught: unknown
    render(() => (
      <Errored
        fallback={(err) => {
          caught = err()
          return null
        }}
      >
        <PreviewCard.Root open>
          <PreviewCard.Portal>
            <PreviewCard.Popup />
          </PreviewCard.Portal>
        </PreviewCard.Root>
      </Errored>
    ))
    expect(caught).toBeInstanceOf(Error)
    expect((caught as Error).message).toBe(
      'brace-ui: PreviewCardPositionerContext is missing. Ensure it is rendered within <PreviewCardPositionerProvider>.',
    )
  })
})
