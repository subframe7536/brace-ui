import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.Trigger />', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('throws when rendered outside Menu.Root without a handle', () => {
    expect(() => {
      render(() => <Menu.Trigger>Orphan</Menu.Trigger>)
    }).toThrow(/must be either used within a <Menu\.Root>/)
  })

  it('renders a button with aria-haspopup="menu" and aria-expanded="false" initially', () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
  })

  it('opens and closes the menu on click and toggles aria-expanded and data-popup-open', () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('data-popup-open')).toBe('')
    expect(screen.getByRole('menu')).toBeTruthy()

    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('sets aria-controls to the popup id while open', () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup id="menu-pop-1">
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-controls')).toBe('menu-pop-1')
  })

  it('opens the menu and highlights first item on ArrowDown', async () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>First</Menu.Item>
              <Menu.Item>Second</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    await Promise.resolve()
    flush()

    expect(screen.getByRole('menu')).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'First' }).getAttribute('data-highlighted')).toBe(
      '',
    )
  })

  it('opens the menu and highlights last item on ArrowUp', async () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>First</Menu.Item>
              <Menu.Item>Last</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowUp' })
    await Promise.resolve()
    flush()

    expect(screen.getByRole('menu')).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Last' }).getAttribute('data-highlighted')).toBe('')
  })

  it('opens on Enter key when nativeButton is false', () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger nativeButton={false} render={(p) => <div {...p} />}>
          Custom Trigger
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Custom Trigger' })
    expect(trigger.tagName).toBe('DIV')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('opens on Space key when nativeButton is false', () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger nativeButton={false} render={(p) => <span {...p} />}>
          Span Trigger
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Span Trigger' })
    expect(trigger.tagName).toBe('SPAN')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: ' ' })
    fireEvent.keyUp(trigger, { key: ' ' })
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('opens on hover after delay when openOnHover is true', () => {
    vi.useFakeTimers()
    render(() => (
      <Menu.Root>
        <Menu.Trigger openOnHover delay={120}>
          Hover me
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Hover me' })
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(100)
    expect(screen.queryByRole('menu')).toBeNull()

    vi.advanceTimersByTime(30)
    flush()
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('opens immediately on hover when delay is 0', () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger openOnHover delay={0}>
          Instant Hover
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Instant Hover' }), {
      pointerType: 'mouse',
    })
    flush()
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('cancels pending hover open if pointer leaves before delay elapses', () => {
    vi.useFakeTimers()
    render(() => (
      <Menu.Root>
        <Menu.Trigger openOnHover delay={150}>
          Hover Cancel
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Hover Cancel' })
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(50)
    fireEvent.pointerLeave(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(200)
    flush()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('does not open on touch pointerEnter even when openOnHover is true', () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger openOnHover delay={0}>
          Touch Trigger
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Touch Trigger' }), {
      pointerType: 'touch',
    })
    flush()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('closes after closeDelay when pointer leaves hover-opened trigger', () => {
    vi.useFakeTimers()
    render(() => (
      <Menu.Root>
        <Menu.Trigger openOnHover delay={0} closeDelay={80}>
          Hover Close
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Hover Close' })
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    flush()
    expect(screen.getByRole('menu')).toBeTruthy()

    fireEvent.pointerLeave(trigger, { pointerType: 'mouse', relatedTarget: document.body })
    vi.advanceTimersByTime(40)
    expect(screen.getByRole('menu')).toBeTruthy()

    vi.advanceTimersByTime(50)
    flush()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('invokes user onClick handler alongside toggling menu', () => {
    const onClick = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Menu.Root>
        <Menu.Trigger onClick={onClick}>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('supports function class and style callbacks reflecting open state', () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger
          class={(s) => (s.open ? 'trig-open' : 'trig-closed')}
          style={(s) => ({ opacity: s.open ? '0.8' : '1' })}
        >
          Styled
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Styled' })
    expect(trigger.className).toBe('trig-closed')
    expect(trigger.style.opacity).toBe('1')

    fireEvent.click(trigger)
    expect(trigger.className).toBe('trig-open')
    expect(trigger.style.opacity).toBe('0.8')
  })

  it('supports custom render callback receiving trigger props and state', () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger render={(p) => <button {...p} data-custom-render="yes" />}>
          Custom
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Custom' })
    expect(trigger.getAttribute('data-custom-render')).toBe('yes')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })

  describe('focus guards', () => {
    function GuardedMenu(props: { modal?: boolean }) {
      return (
        <div>
          <input data-testid="before" />
          <Menu.Root modal={props.modal}>
            <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup data-testid="menu">
                  <Menu.Item data-testid="item-1">One</Menu.Item>
                  <Menu.Item>Two</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <input data-testid="after" />
        </div>
      )
    }

    function open() {
      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.getByTestId('menu')).toBeTruthy()
    }

    it('renders guards around the trigger only while its menu is open', () => {
      render(() => <GuardedMenu />)
      const trigger = screen.getByTestId('trigger')
      expect(trigger.previousElementSibling?.hasAttribute('data-base-ui-focus-guard')).toBe(false)

      open()
      expect(trigger.previousElementSibling?.hasAttribute('data-base-ui-focus-guard')).toBe(true)
      expect(trigger.nextElementSibling?.hasAttribute('data-base-ui-focus-guard')).toBe(true)
    })

    it('closes the menu and moves focus to the next element when tabbing forward from the open menu', () => {
      render(() => <GuardedMenu modal={false} />)
      open()

      const item = screen.getByTestId('item-1')
      item.focus()
      fireEvent.keyDown(item, { key: 'Tab' })
      flush()

      expect(document.activeElement).toBe(screen.getByTestId('after'))
      expect(screen.queryByTestId('menu')).toBeNull()
    })

    it('closes the menu and moves focus to the trigger when shift-tabbing from the open menu', () => {
      render(() => <GuardedMenu />)
      open()

      const item = screen.getByTestId('item-1')
      item.focus()
      fireEvent.keyDown(item, { key: 'Tab', shiftKey: true })
      flush()

      expect(document.activeElement).toBe(screen.getByTestId('trigger', { hidden: true } as never))
      expect(screen.queryByTestId('menu')).toBeNull()
    })

    it('closes and moves before the trigger when shift-tabbing from the trigger', () => {
      render(() => <GuardedMenu modal={false} />)
      open()

      const trigger = screen.getByTestId('trigger')
      fireEvent.focus(trigger.previousElementSibling!, { relatedTarget: trigger })
      flush()

      expect(document.activeElement).toBe(screen.getByTestId('before'))
      expect(screen.queryByTestId('menu')).toBeNull()
    })
  })

  describe('prop: disabled', () => {
    it('prevents opening on click and sets disabled attribute on native button', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger disabled>Disabled</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Disabled' }) as HTMLButtonElement
      expect(trigger.disabled).toBe(true)
      expect(trigger.getAttribute('data-disabled')).toBe('')

      fireEvent.click(trigger)
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('prevents opening on hover when disabled and openOnHover are both true', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger disabled openOnHover delay={0}>
            Disabled Hover
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Disabled Hover' }), {
        pointerType: 'mouse',
      })
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('updates disabled state reactively', () => {
      const [isDisabled, setIsDisabled] = createSignal(true)
      render(() => (
        <Menu.Root>
          <Menu.Trigger disabled={isDisabled()}>Toggle</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' }) as HTMLButtonElement
      expect(trigger.disabled).toBe(true)

      setIsDisabled(false)
      flush()
      expect(trigger.disabled).toBe(false)
      fireEvent.click(trigger)
      expect(screen.getByRole('menu')).toBeTruthy()
    })
  })

  it('f05: opens on primary mousedown, ignores short (<200ms) release on item, and executes once on >200ms drag-release with modifiers', () => {
    vi.useFakeTimers()
    try {
      const onItemClick = vi.fn<(e: MouseEvent) => void>()
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item onClick={onItemClick}>Copy</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })

      // 1. Primary mousedown opens menu immediately; paired click does not immediately close it
      fireEvent.mouseDown(trigger, { button: 0 })
      expect(screen.queryByRole('menu')).not.toBeNull()
      fireEvent.click(trigger, { detail: 1 })
      expect(screen.queryByRole('menu')).not.toBeNull()

      // Short release (<200ms) on item does NOT execute it
      vi.advanceTimersByTime(100)
      fireEvent.mouseUp(screen.getByRole('menuitem', { name: 'Copy' }), { button: 0 })
      expect(onItemClick).not.toHaveBeenCalled()
      expect(screen.queryByRole('menu')).not.toBeNull()

      // Close menu via Escape, then reopen via mousedown and hold >200ms before releasing on item
      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
      expect(screen.queryByRole('menu')).toBeNull()

      fireEvent.mouseDown(trigger, { button: 0 })
      expect(screen.queryByRole('menu')).not.toBeNull()
      vi.advanceTimersByTime(250)

      const item = screen.getByRole('menuitem', { name: 'Copy' })
      fireEvent.mouseUp(item, { button: 0, metaKey: true, shiftKey: true })
      expect(onItemClick).toHaveBeenCalledTimes(1)
      expect(onItemClick.mock.calls[0]?.[0]?.metaKey).toBe(true)
      expect(onItemClick.mock.calls[0]?.[0]?.shiftKey).toBe(true)
      expect(screen.queryByRole('menu')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('f05: drag-release onto a disabled item focuses it without executing or closing the menu', () => {
    vi.useFakeTimers()
    try {
      const onDisabledClick = vi.fn<() => void>()
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Enabled</Menu.Item>
                <Menu.Item disabled onClick={onDisabledClick}>
                  Disabled Item
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.mouseDown(trigger, { button: 0 })
      expect(screen.queryByRole('menu')).not.toBeNull()

      vi.advanceTimersByTime(250)
      const disabledItem = screen.getByRole('menuitem', { name: 'Disabled Item' })
      fireEvent.mouseUp(disabledItem, { button: 0 })

      expect(document.activeElement).toBe(disabledItem)
      expect(onDisabledClick).not.toHaveBeenCalled()
      expect(screen.queryByRole('menu')).not.toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('f05: drag-release onto disabled middle item syncs active index so ArrowDown goes to Three and ArrowUp goes to One', () => {
    vi.useFakeTimers()
    try {
      const onDisabledClick = vi.fn<() => void>()
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
                <Menu.Item disabled onClick={onDisabledClick}>
                  Two
                </Menu.Item>
                <Menu.Item>Three</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.mouseDown(trigger, { button: 0 })
      expect(screen.queryByRole('menu')).not.toBeNull()

      vi.advanceTimersByTime(250)
      const one = screen.getByRole('menuitem', { name: 'One' })
      const two = screen.getByRole('menuitem', { name: 'Two' })
      const three = screen.getByRole('menuitem', { name: 'Three' })

      fireEvent.mouseUp(two, { button: 0 })
      expect(document.activeElement).toBe(two)
      expect(onDisabledClick).not.toHaveBeenCalled()
      expect(screen.queryByRole('menu')).not.toBeNull()

      fireEvent.keyDown(two, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(three)

      // Close and test ArrowUp from drag-released disabled Two -> One
      fireEvent.keyDown(three, { key: 'Escape' })
      expect(screen.queryByRole('menu')).toBeNull()

      fireEvent.mouseDown(trigger, { button: 0 })
      vi.advanceTimersByTime(250)
      const one2 = screen.getByRole('menuitem', { name: 'One' })
      const two2 = screen.getByRole('menuitem', { name: 'Two' })

      fireEvent.mouseUp(two2, { button: 0 })
      expect(document.activeElement).toBe(two2)
      expect(onDisabledClick).not.toHaveBeenCalled()

      fireEvent.keyDown(two2, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(one2)
      expect(one).not.toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
