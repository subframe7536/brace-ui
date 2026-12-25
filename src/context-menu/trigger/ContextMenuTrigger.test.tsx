import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ContextMenu } from '../index'

afterEach(() => {
  vi.useRealTimers()
})

describe('<ContextMenu.Trigger />', () => {
  it('throws when rendered outside ContextMenu.Root', () => {
    expect(() => render(() => <ContextMenu.Trigger>Orphan</ContextMenu.Trigger>)).toThrow(
      /ContextMenu/,
    )
  })

  it('opens menu on right click (contextmenu event)', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger>Trigger</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByText('Trigger'), { clientX: 50, clientY: 60 })
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('applies data-popup-open and data-pressed while open and supports function class/render', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger
          class={(state) => (state.open ? 'ctx-open' : 'ctx-closed')}
          render={(props) => <section {...props} data-testid="ctx-trigger" />}
        >
          Trigger Area
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Inspect</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const trigger = screen.getByTestId('ctx-trigger')
    expect(trigger.tagName).toBe('SECTION')
    expect(trigger.classList.contains('ctx-closed')).toBe(true)
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)

    fireEvent.contextMenu(trigger)
    expect(trigger.classList.contains('ctx-open')).toBe(true)
    expect(trigger.getAttribute('data-popup-open')).toBe('')
    expect(trigger.getAttribute('data-pressed')).toBe('')
  })

  it('calls onOpenChange when menu is opened via right click', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <ContextMenu.Root onOpenChange={onOpenChange}>
        <ContextMenu.Trigger>Trigger</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByText('Trigger'))
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
  })

  it('prevents default browser contextmenu when enabled', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger>Trigger</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    screen.getByText('Trigger').dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  it('supports style callback receiving state', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger
          data-testid="trigger"
          style={(state) => ({ opacity: state.open ? '0.5' : '1' })}
        >
          Styled
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const trigger = screen.getByTestId('trigger')
    expect(trigger.style.opacity).toBe('1')
    fireEvent.contextMenu(trigger)
    expect(trigger.style.opacity).toBe('0.5')
  })

  it('forwards custom onContextMenu handler', () => {
    const onContextMenu = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger onContextMenu={onContextMenu}>Trigger</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByText('Trigger'))
    expect(onContextMenu).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('cleans up cleanly when unmounted while open', () => {
    const [mounted, setMounted] = createSignal(true)
    render(() => (
      <Show when={mounted()}>
        <ContextMenu.Root>
          <ContextMenu.Trigger>Trigger</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      </Show>
    ))

    fireEvent.contextMenu(screen.getByText('Trigger'))
    expect(screen.getByRole('menu')).toBeTruthy()

    setMounted(false)
    flush()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('removes data-popup-open and data-pressed after menu closes', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger data-testid="trigger">Trigger</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const trigger = screen.getByTestId('trigger')
    fireEvent.contextMenu(trigger)
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(trigger.hasAttribute('data-pressed')).toBe(false)
  })

  it('keeps menu open when right-clicking again at a new coordinate', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger>Trigger</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const trigger = screen.getByText('Trigger')
    fireEvent.contextMenu(trigger, { clientX: 10, clientY: 10 })
    expect(screen.getByRole('menu')).toBeTruthy()

    fireEvent.contextMenu(trigger, { clientX: 80, clientY: 90 })
    expect(screen.getByRole('menu', { hidden: true })).toBeTruthy()
  })

  it('renders Backdrop when open', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger>Trigger</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Backdrop data-testid="backdrop" />
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    expect(screen.queryByTestId('backdrop')).toBeNull()
    fireEvent.contextMenu(screen.getByText('Trigger'))
    expect(screen.getByTestId('backdrop')).toBeTruthy()
  })

  it('handles nested context menus independently', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger data-testid="outer">
          Outer
          <ContextMenu.Root>
            <ContextMenu.Trigger data-testid="inner">Inner</ContextMenu.Trigger>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup>
                  <ContextMenu.Item>Inner Item</ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Outer Item</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByTestId('inner'))
    expect(screen.getByRole('menuitem', { name: 'Inner Item' })).toBeTruthy()
  })

  it('does not cancel opening menu on mouseup after mousedown outside before 500ms', () => {
    vi.useFakeTimers()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <ContextMenu.Root onOpenChange={onOpenChange}>
        <ContextMenu.Trigger data-testid="trigger">Right click me</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup />
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const trigger = screen.getByTestId('trigger')
    fireEvent.mouseDown(trigger)
    fireEvent.contextMenu(trigger)

    vi.advanceTimersByTime(499)
    flush()

    expect(onOpenChange.mock.calls.length).toBe(1)
    expect(onOpenChange.mock.lastCall?.[0]).toBe(true)

    fireEvent.mouseUp(document.body)

    vi.advanceTimersByTime(1)
    flush()

    expect(onOpenChange.mock.calls.length).toBe(1)
  })

  it('cancels opening menu on mouseup after mousedown outside after 500ms', () => {
    vi.useFakeTimers()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <ContextMenu.Root onOpenChange={onOpenChange}>
        <ContextMenu.Trigger data-testid="trigger">Right click me</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup />
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const trigger = screen.getByTestId('trigger')
    fireEvent.mouseDown(trigger)
    fireEvent.contextMenu(trigger)

    vi.advanceTimersByTime(501)
    flush()

    fireEvent.mouseUp(document.body)

    expect(onOpenChange.mock.calls.length).toBe(2)
    expect(onOpenChange.mock.lastCall?.[0]).toBe(false)
  })

  it('keeps the menu open when the context-menu gesture ends inside its positioner', () => {
    vi.useFakeTimers()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <ContextMenu.Root onOpenChange={onOpenChange}>
        <ContextMenu.Trigger data-testid="trigger">Right click me</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner data-testid="positioner">
            <ContextMenu.Popup />
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByTestId('trigger'))
    vi.advanceTimersByTime(501)
    flush()
    fireEvent.mouseUp(screen.getByTestId('positioner'))

    expect(onOpenChange.mock.calls).toHaveLength(1)
    expect(screen.queryByRole('menu')).not.toBeNull()
  })

  it('keeps the root menu open when the context-menu gesture ends in a portaled submenu', () => {
    vi.useFakeTimers()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <ContextMenu.Root onOpenChange={onOpenChange}>
        <ContextMenu.Trigger data-testid="trigger">Right click me</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.SubmenuRoot defaultOpen>
                <ContextMenu.SubmenuTrigger>More</ContextMenu.SubmenuTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.Positioner>
                    <ContextMenu.Popup data-testid="submenu-popup" />
                  </ContextMenu.Positioner>
                </ContextMenu.Portal>
              </ContextMenu.SubmenuRoot>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByTestId('trigger'))
    vi.advanceTimersByTime(501)
    flush()
    fireEvent.mouseUp(screen.getByTestId('submenu-popup'))

    expect(onOpenChange.mock.calls).toHaveLength(1)
    expect(screen.queryByTestId('submenu-popup')).not.toBeNull()
  })

  it('aborts the pending document mouseup listener when the trigger unmounts', () => {
    vi.useFakeTimers()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    const [showTrigger, setShowTrigger] = createSignal(true)

    render(() => (
      <ContextMenu.Root onOpenChange={onOpenChange}>
        <Show when={showTrigger()}>
          <ContextMenu.Trigger data-testid="trigger">Right click me</ContextMenu.Trigger>
        </Show>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup />
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    fireEvent.contextMenu(screen.getByTestId('trigger'))

    setShowTrigger(false)
    flush()

    vi.advanceTimersByTime(501)
    flush()
    fireEvent.mouseUp(document.body)

    expect(onOpenChange.mock.calls).toHaveLength(1)
    expect(screen.queryByRole('menu')).not.toBeNull()
  })

  it('blocks native context menus on both internal and external backdrops', () => {
    render(() => (
      <ContextMenu.Root defaultOpen>
        <ContextMenu.Trigger>Right click me</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Backdrop data-testid="backdrop" />
          <ContextMenu.Positioner data-testid="positioner">
            <ContextMenu.Popup />
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const internalBackdrop = screen.getByTestId('positioner').previousElementSibling!
    expect(internalBackdrop.hasAttribute('data-base-ui-inert')).toBe(true)
    const externalBackdrop = screen.getByTestId('backdrop')
    const internalEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    const externalEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    const outsideEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })

    internalBackdrop.dispatchEvent(internalEvent)
    externalBackdrop.dispatchEvent(externalEvent)
    document.body.dispatchEvent(outsideEvent)

    expect(internalEvent.defaultPrevented).toBe(true)
    expect(externalEvent.defaultPrevented).toBe(true)
    expect(outsideEvent.defaultPrevented).toBe(false)
  })

  it('blocks native context menus on the backdrop', () => {
    render(() => (
      <ContextMenu.Root defaultOpen>
        <ContextMenu.Trigger>Right click me</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Backdrop data-testid="backdrop" />
          <ContextMenu.Positioner>
            <ContextMenu.Popup />
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const backdropEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    const outsideEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })

    screen.getByTestId('backdrop').dispatchEvent(backdropEvent)
    document.body.dispatchEvent(outsideEvent)

    expect(backdropEvent.defaultPrevented).toBe(true)
    expect(outsideEvent.defaultPrevented).toBe(false)
  })

  it('blocks native context menus in a portal mounted inside the trigger DOM subtree', () => {
    const [container, setContainer] = createSignal<HTMLDivElement>()

    render(() => (
      <ContextMenu.Root defaultOpen>
        <ContextMenu.Trigger>
          Right click me
          <div ref={setContainer} />
        </ContextMenu.Trigger>
        <ContextMenu.Portal container={container()}>
          <ContextMenu.Positioner>
            <ContextMenu.Popup data-testid="popup" />
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(container()?.contains(popup)).toBe(true)

    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    popup.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
  })

  it('blocks the native context menu when onContextMenu skips the Base UI handler', () => {
    render(() => (
      <ContextMenu.Root>
        <ContextMenu.Trigger
          data-testid="trigger"
          onContextMenu={(event) => event.preventBaseUIHandler()}
        >
          Right click me
        </ContextMenu.Trigger>
      </ContextMenu.Root>
    ))

    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    screen.getByTestId('trigger').dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
  })

  describe('prop: disabled', () => {
    it('does not open on right-click when disabled', () => {
      render(() => (
        <ContextMenu.Root disabled>
          <ContextMenu.Trigger>Disabled</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      fireEvent.contextMenu(screen.getByText('Disabled'))
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('does not block the native context menu when disabled', () => {
      render(() => (
        <ContextMenu.Root disabled>
          <ContextMenu.Trigger>Disabled</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      screen.getByText('Disabled').dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    })

    it('does not open on long press when disabled', () => {
      vi.useFakeTimers()
      render(() => (
        <ContextMenu.Root disabled>
          <ContextMenu.Trigger>Disabled Touch</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Item</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      fireEvent.touchStart(screen.getByText('Disabled Touch'), {
        touches: [{ clientX: 20, clientY: 20 }],
      })
      vi.advanceTimersByTime(600)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })
  })

  describe('touch long press', () => {
    it('opens menu on long press after 500ms', () => {
      vi.useFakeTimers()
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger>Touch Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Share</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const trigger = screen.getByText('Touch Area')
      fireEvent.touchStart(trigger, { touches: [{ clientX: 40, clientY: 60 }] })
      vi.advanceTimersByTime(499)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('cancels long press when touch moves beyond threshold', () => {
      vi.useFakeTimers()
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger>Touch Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Share</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const trigger = screen.getByText('Touch Area')
      fireEvent.touchStart(trigger, { touches: [{ clientX: 40, clientY: 60 }] })
      fireEvent.touchMove(trigger, { touches: [{ clientX: 80, clientY: 120 }] })
      vi.advanceTimersByTime(600)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('keeps a pending long press when touch movement stays within threshold', () => {
      vi.useFakeTimers()
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger>Touch Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Share</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const trigger = screen.getByText('Touch Area')
      fireEvent.touchStart(trigger, { touches: [{ clientX: 40, clientY: 60 }] })
      fireEvent.touchMove(trigger, { touches: [{ clientX: 42, clientY: 62 }] })
      vi.advanceTimersByTime(500)
      flush()
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('cancels a pending long press when touch ends early', () => {
      vi.useFakeTimers()
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger>Touch Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Share</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const trigger = screen.getByText('Touch Area')
      fireEvent.touchStart(trigger, { touches: [{ clientX: 40, clientY: 60 }] })
      vi.advanceTimersByTime(250)
      fireEvent.touchEnd(trigger)
      vi.advanceTimersByTime(400)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('cancels a pending long press on touchcancel', () => {
      vi.useFakeTimers()
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger>Touch Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Share</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const trigger = screen.getByText('Touch Area')
      fireEvent.touchStart(trigger, { touches: [{ clientX: 40, clientY: 60 }] })
      fireEvent.touchCancel(trigger)
      vi.advanceTimersByTime(600)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('cancels a pending long press when gesture becomes multi-touch', () => {
      vi.useFakeTimers()
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger>Touch Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Share</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const trigger = screen.getByText('Touch Area')
      fireEvent.touchStart(trigger, {
        touches: [
          { clientX: 40, clientY: 60 },
          { clientX: 80, clientY: 90 },
        ],
      })
      vi.advanceTimersByTime(600)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('F10: closes ContextMenu on outside mouseup inside a same-origin iframe and cleans up on unmount', () => {
      vi.useFakeTimers()
      try {
        const iframe = document.createElement('iframe')
        document.body.append(iframe)
        const iframeDoc = iframe.contentDocument!
        const iframeContainer = iframeDoc.createElement('div')
        iframeDoc.body.append(iframeContainer)
        const onOpenChange = vi.fn<(open: boolean) => void>()

        const { unmount } = render(
          () => (
            <ContextMenu.Root onOpenChange={(open) => onOpenChange(open)}>
              <ContextMenu.Trigger>Iframe Area</ContextMenu.Trigger>
              <ContextMenu.Portal container={iframeDoc.body}>
                <ContextMenu.Positioner>
                  <ContextMenu.Popup>
                    <ContextMenu.Item>Copy</ContextMenu.Item>
                  </ContextMenu.Popup>
                </ContextMenu.Positioner>
              </ContextMenu.Portal>
            </ContextMenu.Root>
          ),
          { container: iframeContainer },
        )
        flush()

        const trigger = iframeContainer.querySelector('div')!
        fireEvent.contextMenu(trigger, { clientX: 40, clientY: 50 })
        flush()
        expect(iframeDoc.querySelector('[role="menu"]')).not.toBeNull()

        vi.advanceTimersByTime(600)
        fireEvent.mouseUp(iframeDoc.body)
        flush()
        expect(iframeDoc.querySelector('[role="menu"]')).toBeNull()

        // Re-open and unmount before mouseup -> listener must be aborted cleanly
        onOpenChange.mockClear()
        fireEvent.contextMenu(trigger, { clientX: 40, clientY: 50 })
        flush()
        vi.advanceTimersByTime(600)
        unmount()
        fireEvent.mouseUp(iframeDoc.body)
        flush()
        expect(onOpenChange).toHaveBeenCalledTimes(1)
        iframe.remove()
      } finally {
        vi.useRealTimers()
      }
    })
  })

  it('F05: macOS right-click drag-release activates item once when cursor moved, and non-macOS ignores right-button mouseup', () => {
    const platformDescriptor = Object.getOwnPropertyDescriptor(navigator, 'platform')
    const setPlatform = (val: string) => {
      Object.defineProperty(navigator, 'platform', { value: val, configurable: true })
    }
    try {
      // macOS: right-click drag-release activates item when moved >1px
      setPlatform('MacIntel')
      const onMacClick = vi.fn<(e: MouseEvent) => void>()
      const { unmount } = render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item onClick={onMacClick}>Paste</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      fireEvent.contextMenu(screen.getByText('Area'), { clientX: 100, clientY: 100 })
      const pasteItem = screen.getByRole('menuitem', { name: 'Paste' })
      fireEvent.mouseUp(pasteItem, {
        button: 2,
        clientX: 120,
        clientY: 130,
        altKey: true,
        shiftKey: true,
        ctrlKey: true,
        metaKey: true,
      })
      expect(onMacClick).toHaveBeenCalledTimes(1)
      const macEvent = onMacClick.mock.calls[0]?.[0]
      expect(macEvent?.button).toBe(0)
      expect(macEvent?.altKey).toBe(true)
      expect(macEvent?.shiftKey).toBe(true)
      expect(macEvent?.ctrlKey).toBe(true)
      expect(macEvent?.metaKey).toBe(true)
      unmount()

      // Non-macOS: right-button mouseup must NOT activate item
      setPlatform('Win32')
      const onWinClick = vi.fn<(e: MouseEvent) => void>()
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger>WinArea</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item onClick={onWinClick}>WinPaste</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      fireEvent.contextMenu(screen.getByText('WinArea'), { clientX: 100, clientY: 100 })
      const winItem = screen.getByRole('menuitem', { name: 'WinPaste' })
      fireEvent.mouseUp(winItem, { button: 2, clientX: 120, clientY: 130 })
      expect(onWinClick).not.toHaveBeenCalled()
    } finally {
      if (platformDescriptor) {
        Object.defineProperty(navigator, 'platform', platformDescriptor)
      }
    }
  })

  describe('keyboard trigger and pointer long press', () => {
    it('opens menu and highlights first enabled item on ContextMenu key and Shift+F10', () => {
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger tabindex={0} data-testid="trigger">
            Focusable Trigger
          </ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item disabled>Disabled</ContextMenu.Item>
                <ContextMenu.Item>First Enabled</ContextMenu.Item>
                <ContextMenu.Item>Second Enabled</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const trigger = screen.getByTestId('trigger')
      fireEvent.keyDown(trigger, { key: 'ContextMenu' })
      expect(screen.getByRole('menu')).toBeTruthy()
      const first = screen.getByRole('menuitem', { name: 'First Enabled' })
      expect(first.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menu')).toBeNull()

      fireEvent.keyDown(trigger, { key: 'F10', shiftKey: true })
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(
        screen.getByRole('menuitem', { name: 'First Enabled' }).hasAttribute('data-highlighted'),
      ).toBe(true)
    })

    it('opens menu on pen pointer long press and ignores mouse pointer long press', () => {
      vi.useFakeTimers()
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger data-testid="trigger">Pen Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Edit</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const trigger = screen.getByTestId('trigger')
      fireEvent.pointerDown(trigger, {
        pointerType: 'mouse',
        pointerId: 1,
        isPrimary: true,
        clientX: 20,
        clientY: 20,
      })
      vi.advanceTimersByTime(600)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()

      fireEvent.pointerDown(trigger, {
        pointerType: 'pen',
        pointerId: 2,
        isPrimary: true,
        clientX: 30,
        clientY: 40,
      })
      vi.advanceTimersByTime(499)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('cancels pointer long press on move beyond threshold or pointercancel', () => {
      vi.useFakeTimers()
      render(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger data-testid="trigger">Pointer Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Copy</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const trigger = screen.getByTestId('trigger')
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        pointerId: 1,
        isPrimary: true,
        clientX: 40,
        clientY: 60,
      })
      fireEvent.pointerMove(trigger, {
        pointerType: 'touch',
        pointerId: 1,
        isPrimary: true,
        clientX: 60,
        clientY: 90,
      })
      vi.advanceTimersByTime(600)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()

      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        pointerId: 2,
        isPrimary: true,
        clientX: 40,
        clientY: 60,
      })
      fireEvent.pointerCancel(trigger, { pointerType: 'touch', pointerId: 2, isPrimary: true })
      vi.advanceTimersByTime(600)
      flush()
      expect(screen.queryByRole('menu')).toBeNull()
    })

    it('suppresses paired native contextmenu after pointer long press opens menu', () => {
      vi.useFakeTimers()
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <ContextMenu.Root onOpenChange={onOpenChange}>
          <ContextMenu.Trigger data-testid="trigger">Touch Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Item>Share</ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ))

      const trigger = screen.getByTestId('trigger')
      fireEvent.pointerDown(trigger, {
        pointerType: 'touch',
        pointerId: 1,
        isPrimary: true,
        clientX: 40,
        clientY: 60,
      })
      vi.advanceTimersByTime(500)
      flush()
      expect(onOpenChange).toHaveBeenCalledTimes(1)

      const nativeCtx = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      trigger.dispatchEvent(nativeCtx)
      flush()
      expect(nativeCtx.defaultPrevented).toBe(true)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
    })
  })
})
