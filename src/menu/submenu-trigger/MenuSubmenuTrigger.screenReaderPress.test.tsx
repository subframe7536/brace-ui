import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.SubmenuTrigger /> screen reader press', () => {
  it('opens submenu when activated via synthetic click with detail=0', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Sub A</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('menuitem', { name: 'More' })
    fireEvent.click(trigger, { detail: 0 })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('menuitem', { name: 'Sub A' })).toBeTruthy()
  })

  it('opens submenu when activated via Enter key', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Sub A</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('menuitem', { name: 'More' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(screen.getByRole('menuitem', { name: 'Sub A' })).toBeTruthy()
  })

  it('opens submenu when activated via Space key', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Sub A</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('menuitem', { name: 'More' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: ' ' })
    fireEvent.keyUp(trigger, { key: ' ' })
    expect(screen.getByRole('menuitem', { name: 'Sub A' })).toBeTruthy()
  })

  it('calls submenu onOpenChange with trigger-press reason on screen-reader click', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot onOpenChange={onOpenChange}>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Sub A</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }), { detail: 0 })
    expect(onOpenChange).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
  })

  it('opens deeply nested submenus sequentially via detail=0 clicks', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>Level 1</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger>Level 2</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Item>Deep Leaf</Menu.Item>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.click(screen.getByRole('menuitem', { name: 'Level 1' }), { detail: 0 })
    fireEvent.click(screen.getByRole('menuitem', { name: 'Level 2' }), { detail: 0 })
    expect(screen.getByRole('menuitem', { name: 'Deep Leaf' })).toBeTruthy()
  })

  it('does not open disabled submenu trigger on synthetic click', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger disabled>Disabled More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Sub A</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.click(screen.getByRole('menuitem', { name: 'Disabled More' }), { detail: 0 })
    expect(screen.queryByRole('menuitem', { name: 'Sub A' })).toBeNull()
  })

  it('keeps parent menu open when screen-reader click opens submenu', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Parent Item</Menu.Item>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Sub A</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }), { detail: 0 })
    expect(screen.getByRole('menuitem', { name: 'Parent Item' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Sub A' })).toBeTruthy()
  })
})

describe('<Menu.SubmenuTrigger /> virtual pointer press', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  // `isVirtualPointerEvent` always returns false for a jsdom user agent, so present a real one.
  function stubChromeUserAgent() {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    )
  }

  function renderSubmenu(props: { openOnHover?: boolean } = {}) {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger {...props}>More</Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>Nested</Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Root>
    ))
    return screen.getByText('More')
  }

  function pointerDownMouse(trigger: HTMLElement, init: PointerEventInit & { detail?: number }) {
    fireEvent.pointerDown(trigger, { pointerType: 'mouse', ...init })
  }

  function screenReaderMouseDown(trigger: HTMLElement) {
    pointerDownMouse(trigger, { width: 1, height: 1, pressure: 0, detail: 0, buttons: 0 })
    fireEvent.mouseDown(trigger, { button: 0, detail: 0 })
  }

  it('focuses the trigger and opens synchronously without waiting a frame', () => {
    vi.useFakeTimers()
    stubChromeUserAgent()
    const trigger = renderSubmenu()
    const focus = vi.spyOn(trigger, 'focus')
    screenReaderMouseDown(trigger)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    // No timers advanced: a frame-deferred open would not be visible yet.
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
  })

  it('treats the same press as an ignored mouse press when the pointer is not virtual', () => {
    vi.useFakeTimers()
    stubChromeUserAgent()
    const trigger = renderSubmenu()
    pointerDownMouse(trigger, { width: 1, height: 1, pressure: 0, detail: 0, buttons: 1 })
    fireEvent.mouseDown(trigger, { button: 0 })
    vi.advanceTimersByTime(50)
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('is not ignored by openOnHover and does not toggle closed on the trailing click', () => {
    vi.useFakeTimers()
    stubChromeUserAgent()
    const trigger = renderSubmenu({ openOnHover: true })
    screenReaderMouseDown(trigger)
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
    fireEvent.click(trigger, { detail: 0 })
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
  })

  it('toggles an open submenu closed on a second virtual press', () => {
    vi.useFakeTimers()
    stubChromeUserAgent()
    const trigger = renderSubmenu({ openOnHover: false })
    screenReaderMouseDown(trigger)
    flush()
    fireEvent.click(trigger, { detail: 0 })
    expect(screen.getByText('Nested')).toBeTruthy()
    screenReaderMouseDown(trigger)
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('keeps touch and mouse presses deferred by one frame', () => {
    vi.useFakeTimers()
    stubChromeUserAgent()
    const trigger = renderSubmenu({ openOnHover: false })
    pointerDownMouse(trigger, { width: 1, height: 1, pressure: 0.5, buttons: 1 })
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
    vi.advanceTimersByTime(20)
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
    fireEvent.click(trigger, { detail: 1 })
    flush()

    fireEvent.pointerDown(trigger, { pointerType: 'touch', width: 20, height: 20, pressure: 0.5 })
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
    vi.advanceTimersByTime(20)
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('keeps iOS VoiceOver touch presses typed as touch, so they stay deferred by one frame', () => {
    vi.useFakeTimers()
    stubChromeUserAgent()
    const trigger = renderSubmenu({ openOnHover: false })
    fireEvent.pointerDown(trigger, {
      pointerType: 'touch',
      width: 0.5,
      height: 0.5,
      pressure: 0,
      detail: 0,
    })
    fireEvent.mouseDown(trigger, { button: 0, detail: 0 })
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
    vi.advanceTimersByTime(20)
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
  })
})
