import { render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { NavigationMenu } from '../index'

describe('<NavigationMenu.Positioner />', () => {
  it('renders a div with side, align, and open attributes inside Portal', () => {
    let posRef: HTMLDivElement | undefined
    render(() => (
      <NavigationMenu.Root value="test">
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner
            data-testid="positioner"
            side="top"
            align="end"
            ref={(el) => {
              posRef = el
            }}
          />
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner).toBeInstanceOf(HTMLDivElement)
    expect(posRef).toBe(positioner)
    expect(positioner.hasAttribute('data-open')).toBe(true)
    expect(positioner.getAttribute('data-side')).toBe('top')
    expect(positioner.getAttribute('data-align')).toBe('end')
  })

  it('sets data-instant initially when opened by default and clears it after a tick', () => {
    vi.useFakeTimers()
    try {
      render(() => (
        <NavigationMenu.Root defaultValue="test">
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner data-testid="positioner" />
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      ))

      const positioner = screen.getByTestId('positioner')
      expect(positioner.hasAttribute('data-instant')).toBe(true)

      vi.advanceTimersByTime(10)
      flush()
      expect(positioner.hasAttribute('data-instant')).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('throws a descriptive error when rendered outside <NavigationMenu.Portal>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() =>
        render(() => (
          <NavigationMenu.Root value="test">
            <NavigationMenu.Positioner />
          </NavigationMenu.Root>
        )),
      ).toThrow(
        'brace-ui: NavigationMenuPortalContext is missing. Ensure it is rendered within <NavigationMenuPortalProvider>.',
      )
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })
})
