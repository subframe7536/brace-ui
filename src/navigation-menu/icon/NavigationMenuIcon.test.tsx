import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { NavigationMenu } from '../index'

describe('<NavigationMenu.Icon />', () => {
  it('renders a span with aria-hidden and toggles data-popup-open with active item', () => {
    let iconRef: HTMLSpanElement | undefined
    render(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="item-1">
            <NavigationMenu.Trigger>
              Item 1
              <NavigationMenu.Icon
                data-testid="icon"
                ref={(el) => {
                  iconRef = el
                }}
                class={(state) => (state.open ? 'icon-open' : 'icon-closed')}
              />
            </NavigationMenu.Trigger>
            <NavigationMenu.Content>Content 1</NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    const icon = screen.getByTestId('icon')
    expect(icon).toBeInstanceOf(HTMLSpanElement)
    expect(iconRef).toBe(icon)
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.textContent).toBe('▼')
    expect(icon.hasAttribute('data-popup-open')).toBe(false)
    expect(icon.className).toContain('icon-closed')

    fireEvent.click(screen.getByRole('button', { name: 'Item 1' }))
    expect(icon.hasAttribute('data-popup-open')).toBe(true)
    expect(icon.className).toContain('icon-open')
  })

  it('throws a descriptive error when rendered outside <NavigationMenu.Item>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() =>
        render(() => (
          <NavigationMenu.Root>
            <NavigationMenu.Icon />
          </NavigationMenu.Root>
        )),
      ).toThrow(
        'brace-ui: NavigationMenuItemContext is missing. Ensure it is rendered within <NavigationMenuItemProvider>.',
      )
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })
})
