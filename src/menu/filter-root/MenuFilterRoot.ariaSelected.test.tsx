import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

const WEBKIT_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'

describe('<Menu.Item /> aria-selected for Safari VoiceOver', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function renderMenu() {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Search" />
                <Menu.List>
                  <Menu.Item>Apple</Menu.Item>
                  <Menu.CheckboxItem>Banana</Menu.CheckboxItem>
                  <Menu.RadioGroup>
                    <Menu.RadioItem value="a">Cherry</Menu.RadioItem>
                  </Menu.RadioGroup>
                  <Menu.LinkItem href="#x">Docs</Menu.LinkItem>
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger>Share</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Item>Copy</Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    return screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
  }

  function highlight(input: HTMLInputElement, times: number) {
    for (let i = 0; i < times; i += 1) {
      fireEvent.keyDown(input, { key: 'ArrowDown' })
    }
    flush()
  }

  function items(): [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement] {
    return [
      screen.getByRole('menuitem', { name: 'Apple' }),
      screen.getByRole('menuitemcheckbox', { name: 'Banana' }),
      screen.getByRole('menuitemradio', { name: 'Cherry' }),
      screen.getByRole('menuitem', { name: 'Docs' }),
      screen.getByRole('menuitem', { name: 'Share' }),
    ]
  }

  it('sets aria-selected only on the highlighted item on WebKit with the input focused', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(WEBKIT_UA)
    const input = renderMenu()
    input.focus()
    flush()
    highlight(input, 1)
    const [apple, checkbox, radio, link, submenu] = items()
    expect(apple.getAttribute('aria-selected')).toBe('true')
    for (const item of [checkbox, radio, link, submenu]) {
      expect(item.hasAttribute('aria-selected')).toBe(false)
    }

    highlight(input, 1)
    expect(apple.hasAttribute('aria-selected')).toBe(false)
    expect(checkbox.getAttribute('aria-selected')).toBe('true')

    highlight(input, 1)
    expect(radio.getAttribute('aria-selected')).toBe('true')

    highlight(input, 1)
    expect(radio.hasAttribute('aria-selected')).toBe(false)
    expect(link.getAttribute('aria-selected')).toBe('true')

    highlight(input, 1)
    expect(link.hasAttribute('aria-selected')).toBe(false)
    expect(submenu.getAttribute('aria-selected')).toBe('true')
  })

  it('omits aria-selected on non-WebKit engines', () => {
    const input = renderMenu()
    input.focus()
    flush()
    highlight(input, 1)
    for (const item of items()) {
      expect(item.hasAttribute('aria-selected')).toBe(false)
    }
  })

  it('omits aria-selected when the input is not focused', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(WEBKIT_UA)
    const input = renderMenu()
    input.focus()
    flush()
    highlight(input, 1)
    const apple = screen.getByRole('menuitem', { name: 'Apple' })
    expect(apple.getAttribute('aria-selected')).toBe('true')

    input.blur()
    flush()
    expect(apple.hasAttribute('aria-selected')).toBe(false)
  })

  it('omits aria-selected on every highlighted item type when the input is blurred', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(WEBKIT_UA)
    const input = renderMenu()
    input.focus()
    flush()
    const all = items()
    for (const item of all) {
      highlight(input, 1)
      expect(item.getAttribute('aria-selected')).toBe('true')
      input.blur()
      flush()
      expect(item.hasAttribute('aria-selected')).toBe(false)
      input.focus()
      flush()
      expect(item.getAttribute('aria-selected')).toBe('true')
    }
  })

  it('omits aria-selected when no item is highlighted', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(WEBKIT_UA)
    const input = renderMenu()
    input.focus()
    flush()
    for (const item of items()) {
      expect(item.hasAttribute('aria-selected')).toBe(false)
    }
    expect(input).toBeTruthy()
  })
})
