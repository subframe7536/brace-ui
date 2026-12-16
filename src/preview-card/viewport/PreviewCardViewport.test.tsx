import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Errored } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { PreviewCard } from '../index'

describe('<PreviewCard.Viewport />', () => {
  it('wraps content in [data-current] and computes data-activation-direction when switching triggers', () => {
    render(() => (
      <PreviewCard.Root>
        {(ctx) => (
          <>
            <PreviewCard.Trigger href="#" id="left" payload="Left" delay={0} closeDelay={0}>
              Left
            </PreviewCard.Trigger>
            <PreviewCard.Trigger href="#" id="right" payload="Right" delay={0} closeDelay={0}>
              Right
            </PreviewCard.Trigger>
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup>
                  <PreviewCard.Viewport data-testid="viewport">
                    {String(ctx.payload)}
                  </PreviewCard.Viewport>
                </PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </>
        )}
      </PreviewCard.Root>
    ))

    const leftTrigger = screen.getByRole('link', { name: 'Left' })
    const rightTrigger = screen.getByRole('link', { name: 'Right' })

    vi.spyOn(leftTrigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 50, 20))
    vi.spyOn(rightTrigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(120, 0, 50, 20))

    fireEvent.focus(leftTrigger)
    const viewport = screen.getByTestId('viewport')
    const current = viewport.querySelector('[data-current]')
    expect(current).not.toBeNull()
    expect(current?.textContent).toBe('Left')
    expect(viewport.getAttribute('data-instant')).toBe('focus')
    expect(viewport.querySelector('[data-previous]')).toBeNull()
    expect(viewport.hasAttribute('data-transitioning')).toBe(false)

    fireEvent.focus(rightTrigger)
    expect(viewport.querySelector('[data-current]')?.textContent).toBe('Right')
    expect(viewport.getAttribute('data-activation-direction')).toBe('right ')
    // The outgoing content morphs out of an inert `[data-previous]` container.
    const previous = viewport.querySelector('[data-previous]')
    expect(previous?.textContent).toBe('Left')
    expect(previous?.hasAttribute('inert')).toBe(true)
    expect(viewport.hasAttribute('data-transitioning')).toBe(true)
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
            <PreviewCard.Viewport />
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
