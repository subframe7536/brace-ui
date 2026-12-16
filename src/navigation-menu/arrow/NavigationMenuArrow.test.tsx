import { render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { NavigationMenu } from '../index'

describe('<NavigationMenu.Arrow />', () => {
  it('renders a div with aria-hidden and side/align/open data attributes', () => {
    let arrowRef: HTMLDivElement | undefined
    render(() => (
      <NavigationMenu.Root value="test">
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner side="bottom" align="start">
            <NavigationMenu.Arrow
              data-testid="arrow"
              ref={(el) => {
                arrowRef = el
              }}
              class={(state) => (state.open ? 'arrow-open' : 'arrow-closed')}
            />
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    const arrow = screen.getByTestId('arrow')
    expect(arrow).toBeInstanceOf(HTMLDivElement)
    expect(arrowRef).toBe(arrow)
    expect(arrow.getAttribute('aria-hidden')).toBe('true')
    expect(arrow.hasAttribute('data-open')).toBe(true)
    expect(arrow.hasAttribute('data-closed')).toBe(false)
    expect(arrow.getAttribute('data-side')).toBe('bottom')
    expect(arrow.getAttribute('data-align')).toBe('start')
    expect(arrow.className).toContain('arrow-open')
  })

  it('throws a descriptive error when rendered outside <NavigationMenu.Positioner>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() =>
        render(() => (
          <NavigationMenu.Root>
            <NavigationMenu.Arrow />
          </NavigationMenu.Root>
        )),
      ).toThrow(
        'brace-ui: NavigationMenuPositionerContext is missing. Ensure it is rendered within <NavigationMenuPositionerProvider>.',
      )
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })
})
