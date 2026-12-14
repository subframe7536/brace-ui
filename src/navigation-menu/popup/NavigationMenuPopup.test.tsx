import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { NavigationMenu } from '../index'

describe('<NavigationMenu.Popup />', () => {
  function sizedPopup() {
    const [value, setValue] = createSignal<string | null>('one')
    render(() => (
      <NavigationMenu.Root value={value()}>
        <NavigationMenu.Portal keepMounted>
          <NavigationMenu.Positioner data-testid="positioner">
            <NavigationMenu.Popup
              data-testid="popup"
              ref={(node) => {
                Object.defineProperties(node, {
                  offsetWidth: { get: () => (value() === 'one' ? 120 : 240) },
                  offsetHeight: { get: () => (value() === 'one' ? 80 : 160) },
                })
              }}
            />
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))
    return {
      popup: screen.getByTestId('popup'),
      positioner: screen.getByTestId('positioner'),
      change: (next: string | null) => {
        setValue(next)
        flush()
      },
    }
  }
  it('starts controlled switches at the previous panel dimensions', () => {
    const { change, popup, positioner } = sizedPopup()
    change('two')
    expect(popup.style.getPropertyValue('--popup-width')).toBe('120px')
    expect(popup.style.getPropertyValue('--popup-height')).toBe('80px')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe('240px')
    expect(positioner.style.getPropertyValue('--positioner-height')).toBe('160px')
  })
  it('does not reuse a closed panel size on keepMounted reopen', () => {
    const { change, popup } = sizedPopup()
    change(null)
    change('two')
    expect(popup.style.getPropertyValue('--popup-width')).toBe('240px')
    expect(popup.style.getPropertyValue('--popup-height')).toBe('160px')
  })
  it('renders a nav element with data-open, side, and align attributes', () => {
    let popupRef: HTMLElement | undefined
    render(() => (
      <NavigationMenu.Root value="test">
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner side="bottom" align="center">
            <NavigationMenu.Popup
              data-testid="popup"
              ref={(el) => {
                popupRef = el
              }}
              class={(state) => (state.open ? 'popup-open' : 'popup-closed')}
            />
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.tagName).toBe('NAV')
    expect(popupRef).toBe(popup)
    expect(popup.getAttribute('tabindex')).toBe('-1')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-side')).toBe('bottom')
    expect(popup.getAttribute('data-align')).toBe('center')
    expect(popup.className).toContain('popup-open')
  })
})
