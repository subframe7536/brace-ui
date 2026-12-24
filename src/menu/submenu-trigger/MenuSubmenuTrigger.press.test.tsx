import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.SubmenuTrigger /> press semantics', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  function renderSubmenu(
    props: { openOnHover?: boolean; delay?: number; closeDelay?: number } = {},
  ) {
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

  function press(trigger: HTMLElement, pointerType: string) {
    fireEvent.pointerDown(trigger, { pointerType })
    fireEvent.mouseDown(trigger, { button: 0 })
    // The open waits one animation frame so focus lands first.
    vi.advanceTimersByTime(20)
    flush()
    fireEvent.click(trigger, { detail: 1 })
    flush()
  }

  it('opens on mousedown, and the following click does not toggle it closed', () => {
    vi.useFakeTimers()
    const trigger = renderSubmenu({ openOnHover: false })
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.mouseDown(trigger, { button: 0 })
    expect(screen.queryByText('Nested')).toBeNull()
    vi.advanceTimersByTime(20)
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
    fireEvent.click(trigger, { detail: 1 })
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
  })

  it('toggles closed on the next mousedown', () => {
    vi.useFakeTimers()
    const trigger = renderSubmenu({ openOnHover: false })
    press(trigger, 'mouse')
    expect(screen.getByText('Nested')).toBeTruthy()
    press(trigger, 'mouse')
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('ignores non-main mouse buttons', () => {
    vi.useFakeTimers()
    const trigger = renderSubmenu({ openOnHover: false })
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.mouseDown(trigger, { button: 2 })
    vi.advanceTimersByTime(20)
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('ignores mouse presses while openOnHover is enabled', () => {
    vi.useFakeTimers()
    const trigger = renderSubmenu()
    press(trigger, 'mouse')
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('keeps a hover-opened submenu open for the first touch press only', () => {
    vi.useFakeTimers()
    const trigger = renderSubmenu({ delay: 0 })
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(1)
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
    press(trigger, 'touch')
    expect(screen.getByText('Nested')).toBeTruthy()
    press(trigger, 'touch')
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('does not stick a submenu that was not opened by hover', () => {
    vi.useFakeTimers()
    const trigger = renderSubmenu()
    press(trigger, 'touch')
    expect(screen.getByText('Nested')).toBeTruthy()
    press(trigger, 'touch')
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('opens on a touch press without a double toggle from the following click', () => {
    vi.useFakeTimers()
    const trigger = renderSubmenu()
    press(trigger, 'touch')
    expect(screen.getByText('Nested')).toBeTruthy()
  })

  it('toggles with Enter and Space', () => {
    const trigger = renderSubmenu()
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
    fireEvent.keyDown(trigger, { key: ' ' })
    fireEvent.keyUp(trigger, { key: ' ' })
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
    fireEvent.keyDown(trigger, { key: ' ' })
    fireEvent.keyUp(trigger, { key: ' ' })
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('keeps a keyboard press from being treated as a mouse press after a pointer press', () => {
    vi.useFakeTimers()
    const trigger = renderSubmenu()
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.keyDown(trigger, { key: 'Enter' })
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
  })

  it('mouseout cancels a pending open without being gated on the submenu being closed', () => {
    vi.useFakeTimers()
    const trigger = renderSubmenu({ delay: 100 })
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(50)
    fireEvent.mouseOut(trigger, { relatedTarget: document.body })
    vi.advanceTimersByTime(200)
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('mouseout does not cancel a pending hover close', () => {
    vi.useFakeTimers()
    const trigger = renderSubmenu({ delay: 0, closeDelay: 200 })
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(1)
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
    fireEvent.pointerLeave(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(50)
    fireEvent.mouseOut(trigger, { relatedTarget: document.body })
    vi.advanceTimersByTime(300)
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('forgets a hover open event when a controlled submenu is closed and reopened externally', () => {
    vi.useFakeTimers()
    const [open, setOpen] = createSignal(false)
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.SubmenuRoot open={open()} onOpenChange={setOpen}>
              <Menu.SubmenuTrigger delay={0}>More</Menu.SubmenuTrigger>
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
    const trigger = screen.getByText('More')
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(1)
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()

    // Close and reopen from outside, without going through the submenu's own `setOpen`.
    setOpen(false)
    flush()
    vi.advanceTimersByTime(50)
    flush()
    setOpen(true)
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()

    // The stale hover event must not make this first press stick the submenu open.
    press(trigger, 'touch')
    expect(screen.queryByText('Nested')).toBeNull()
  })
})
