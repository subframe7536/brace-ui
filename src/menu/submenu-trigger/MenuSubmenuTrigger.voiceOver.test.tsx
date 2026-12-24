import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.SubmenuTrigger /> VoiceOver', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    Reflect.deleteProperty(navigator, 'maxTouchPoints')
  })

  function renderMenu() {
    return render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>Share</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Copy link</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
  }

  it('omits aria-expanded while open after keyboard activation on Apple platforms', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
    renderMenu()
    const trigger = screen.getByRole('menuitem', { name: 'Share' })
    fireEvent.click(trigger, { detail: 0 })
    flush()
    expect(screen.getByRole('menuitem', { name: 'Copy link' })).toBeTruthy()
    expect(trigger.hasAttribute('aria-expanded')).toBe(false)
  })

  it('keeps aria-expanded after keyboard activation on non-Apple platforms', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32')
    renderMenu()
    const trigger = screen.getByRole('menuitem', { name: 'Share' })
    fireEvent.click(trigger, { detail: 0 })
    flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })

  it.each([
    ['iPhone', 0, true],
    ['iPad', 0, true],
    ['MacIntel', 0, true],
    ['MacIntel', 5, true],
    ['Win32', 0, false],
    ['Linux armv8l', 5, false],
  ])(
    'detects VoiceOver platforms: platform %s, touch points %i',
    (platform, touchPoints, omits) => {
      vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform as string)
      // jsdom does not define `maxTouchPoints`.
      Object.defineProperty(navigator, 'maxTouchPoints', { value: touchPoints, configurable: true })
      renderMenu()
      const trigger = screen.getByRole('menuitem', { name: 'Share' })
      fireEvent.click(trigger, { detail: 0 })
      flush()
      expect(trigger.hasAttribute('aria-expanded')).toBe(!omits)
    },
  )

  it('keeps aria-expanded after pointer activation on Apple platforms', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
    renderMenu()
    const trigger = screen.getByRole('menuitem', { name: 'Share' })
    fireEvent.click(trigger, { detail: 1 })
    flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })

  it('exposes role="menuitem", aria-haspopup="menu", and aria-expanded for VoiceOver', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>Share</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Copy link</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('menuitem', { name: 'Share' })
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(trigger, { detail: 0 })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('menuitem', { name: 'Copy link' })).toBeTruthy()
  })

  it('links submenu popup aria-labelledby back to the submenu trigger id', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger id="vo-sub-trigger">Export</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="vo-sub-popup">
                      <Menu.Item>PDF</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.click(screen.getByRole('menuitem', { name: 'Export' }), { detail: 0 })
    expect(screen.getByTestId('vo-sub-popup').getAttribute('aria-labelledby')).toBe(
      'vo-sub-trigger',
    )
  })

  it('returns focus to submenu trigger when submenu closes via Escape', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot closeParentOnEsc={false}>
                <Menu.SubmenuTrigger>Format</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="vo-sub-popup">
                      <Menu.Item>Bold</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('menuitem', { name: 'Format' })
    fireEvent.click(trigger, { detail: 0 })
    expect(screen.getByTestId('vo-sub-popup')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('vo-sub-popup')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })
})
