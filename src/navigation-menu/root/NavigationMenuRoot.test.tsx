import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { REASONS } from '../../internals/reasons'
import type { Align, Side } from '../../internals/types'
import { NavigationMenu } from '../index'
import type { NavigationMenuRootActions, NavigationMenuRootChangeEventDetails } from '../index'
import { CLOSE_DELAY, OPEN_DELAY, PATIENT_CLICK_THRESHOLD } from '../utils/constants'

function BasicMenu(
  props: Partial<NavigationMenu.Root.Props<any>> & {
    side?: Side
    align?: Align
    portalKeepMounted?: boolean
  } = {},
) {
  return (
    <NavigationMenu.Root
      data-testid="root"
      value={props.value}
      defaultValue={props.defaultValue}
      onValueChange={props.onValueChange}
      onOpenChangeComplete={props.onOpenChangeComplete}
      actionsRef={props.actionsRef}
      delay={props.delay}
      closeDelay={props.closeDelay}
      orientation={props.orientation}
    >
      <NavigationMenu.List data-testid="list">
        <NavigationMenu.Item value="item-1">
          <NavigationMenu.Trigger data-testid="trigger-1">Item 1</NavigationMenu.Trigger>
          <NavigationMenu.Content data-testid="content-1">
            <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item value="item-2">
          <NavigationMenu.Trigger data-testid="trigger-2">Item 2</NavigationMenu.Trigger>
          <NavigationMenu.Content data-testid="content-2">
            <NavigationMenu.Link href="#link-2">Link 2</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item value="item-3">
          <NavigationMenu.Trigger data-testid="trigger-3">Item 3</NavigationMenu.Trigger>
          <NavigationMenu.Content data-testid="content-3">
            <NavigationMenu.Link href="#link-3">Link 3</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
      </NavigationMenu.List>

      <NavigationMenu.Portal keepMounted={props.portalKeepMounted}>
        <NavigationMenu.Positioner data-testid="positioner" side={props.side} align={props.align}>
          <NavigationMenu.Popup data-testid="popup">
            <NavigationMenu.Viewport data-testid="viewport" />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  )
}

describe('<NavigationMenu.Root />', () => {
  describe('rendering and structure', () => {
    it('renders <nav> at root and <div> when nested, without aria-orientation', () => {
      render(() => (
        <NavigationMenu.Root data-testid="root" defaultValue="item-1">
          <NavigationMenu.List data-testid="list">
            <NavigationMenu.Item value="item-1">
              <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <NavigationMenu.Root data-testid="nested-root">
                  <NavigationMenu.List data-testid="nested-list">
                    <NavigationMenu.Item value="nested-1">
                      <NavigationMenu.Trigger>Nested 1</NavigationMenu.Trigger>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                </NavigationMenu.Root>
              </NavigationMenu.Content>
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

      const root = screen.getByTestId('root')
      const list = screen.getByTestId('list')
      const nestedRoot = screen.getByTestId('nested-root')
      const nestedList = screen.getByTestId('nested-list')

      expect(root.tagName).toBe('NAV')
      expect(nestedRoot.tagName).toBe('DIV')
      expect(root.hasAttribute('aria-orientation')).toBe(false)
      expect(list.hasAttribute('aria-orientation')).toBe(false)
      expect(nestedRoot.hasAttribute('aria-orientation')).toBe(false)
      expect(nestedList.hasAttribute('aria-orientation')).toBe(false)
    })

    it('is closed by default and does not mount popup until opened', () => {
      render(() => <BasicMenu />)
      expect(screen.queryByTestId('popup')).toBeNull()
      expect(screen.queryByTestId('content-1')).toBeNull()
      expect(screen.getByTestId('trigger-1').getAttribute('aria-expanded')).toBe('false')
    })

    it('keeps popup mounted in DOM when Portal keepMounted is true', () => {
      render(() => <BasicMenu portalKeepMounted />)
      const popup = screen.getByTestId('popup')
      expect(popup).toBeTruthy()
      expect(popup.hasAttribute('data-closed')).toBe(true)
    })

    it('supports function class/style, class arrays/objects, ref, and render prop', () => {
      let rootEl: HTMLElement | undefined
      render(() => (
        <NavigationMenu.Root
          data-testid="root"
          defaultValue="item-1"
          ref={(el) => {
            rootEl = el
          }}
          class={(state) => ['base-nav', { 'is-open': state.open }]}
          style={(state) => ({ opacity: state.open ? '1' : '0.5' })}
          render={(props, state) => <section {...props} data-custom-open={String(state.open)} />}
        >
          <NavigationMenu.List>
            <NavigationMenu.Item value="item-1">
              <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.tagName).toBe('SECTION')
      expect(rootEl).toBe(root)
      expect(root.getAttribute('data-custom-open')).toBe('true')
      expect(root.classList.contains('base-nav')).toBe(true)
      expect(root.classList.contains('is-open')).toBe(true)
      expect(root.style.opacity).toBe('1')
    })

    it('forwards aria-label and custom data attributes to root', () => {
      render(() => (
        <NavigationMenu.Root aria-label="Main navigation" data-custom="nav">
          <NavigationMenu.List />
        </NavigationMenu.Root>
      ))
      const nav = screen.getByRole('navigation', { name: 'Main navigation' })
      expect(nav.getAttribute('data-custom')).toBe('nav')
    })

    it('updates root class callback reactively when menu opens and closes', () => {
      render(() => (
        <NavigationMenu.Root
          data-testid="root"
          class={(state) => (state.open ? 'nav-open' : 'nav-closed')}
        >
          <NavigationMenu.List>
            <NavigationMenu.Item value="a">
              <NavigationMenu.Trigger data-testid="t">A</NavigationMenu.Trigger>
              <NavigationMenu.Content>Panel</NavigationMenu.Content>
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

      const root = screen.getByTestId('root')
      expect(root.classList.contains('nav-closed')).toBe(true)

      fireEvent.click(screen.getByTestId('t'))
      flush()
      expect(root.classList.contains('nav-open')).toBe(true)
    })

    it('unmounts cleanly without throwing even while open', () => {
      const { unmount } = render(() => <BasicMenu defaultValue="item-1" />)
      expect(screen.getByTestId('content-1')).toBeTruthy()
      expect(() => unmount()).not.toThrow()
    })
  })

  describe('interactions', () => {
    it('opens on hover with mouse input and closes on hover leave', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu />)
        const trigger1 = screen.getByTestId('trigger-1')

        fireEvent.mouseEnter(trigger1)
        expect(screen.queryByTestId('content-1')).toBeNull()

        vi.advanceTimersByTime(OPEN_DELAY)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()
        expect(trigger1.getAttribute('aria-expanded')).toBe('true')
        expect(trigger1.hasAttribute('data-popup-open')).toBe(true)

        fireEvent.mouseLeave(trigger1, { relatedTarget: document.body })
        vi.advanceTimersByTime(CLOSE_DELAY)
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()
        expect(trigger1.getAttribute('aria-expanded')).toBe('false')
      } finally {
        vi.useRealTimers()
      }
    })

    it('switches items immediately on hover when already open', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu delay={200} />)
        const trigger1 = screen.getByTestId('trigger-1')
        const trigger2 = screen.getByTestId('trigger-2')

        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(200)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()

        fireEvent.mouseEnter(trigger2)
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()
        expect(screen.getByTestId('content-2')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    it('stays open when moving mouse from trigger into popup', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu />)
        const trigger1 = screen.getByTestId('trigger-1')

        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(OPEN_DELAY)
        flush()
        const popup = screen.getByTestId('popup')

        fireEvent.mouseLeave(trigger1, { relatedTarget: popup })
        vi.advanceTimersByTime(CLOSE_DELAY * 2)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    it('stays open when moving mouse from trigger directly to another trigger', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu />)
        const trigger1 = screen.getByTestId('trigger-1')
        const trigger2 = screen.getByTestId('trigger-2')

        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(OPEN_DELAY)
        flush()

        fireEvent.mouseLeave(trigger1, { relatedTarget: trigger2 })
        vi.advanceTimersByTime(CLOSE_DELAY * 2)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    it('clears top-level safe-polygon pointer events on trigger pointerdown', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu />)
        const trigger1 = screen.getByTestId('trigger-1')
        const list = screen.getByTestId('list')

        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(OPEN_DELAY)
        flush()
        expect(list.style.pointerEvents).toBe('none')

        fireEvent.pointerDown(trigger1, { pointerType: 'mouse' })
        expect(list.style.pointerEvents).toBe('')
      } finally {
        vi.useRealTimers()
      }
    })

    it('scopes safe-polygon pointer events to document.body for a custom list element', () => {
      vi.useFakeTimers()
      try {
        render(() => (
          <NavigationMenu.Root>
            <NavigationMenu.List render={(p) => <div {...p} />} data-testid="custom-list">
              <NavigationMenu.Item value="item-1">
                <NavigationMenu.Trigger data-testid="trigger-1">Item 1</NavigationMenu.Trigger>
                <NavigationMenu.Content data-testid="content-1">Content 1</NavigationMenu.Content>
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

        const trigger1 = screen.getByTestId('trigger-1')
        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(OPEN_DELAY)
        flush()

        expect(document.body.style.pointerEvents).toBe('none')
        fireEvent.pointerDown(trigger1, { pointerType: 'mouse' })
        expect(document.body.style.pointerEvents).toBe('')
      } finally {
        vi.useRealTimers()
      }
    })

    it('restores safe-polygon pointer events when menu closes', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu />)
        const trigger1 = screen.getByTestId('trigger-1')
        const list = screen.getByTestId('list')

        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(OPEN_DELAY)
        flush()
        expect(list.style.pointerEvents).toBe('none')

        fireEvent.keyDown(document, { key: 'Escape' })
        flush()
        expect(list.style.pointerEvents).toBe('')
      } finally {
        vi.useRealTimers()
      }
    })

    it('opens on click and switches without closing when clicking another trigger', () => {
      render(() => <BasicMenu />)
      const trigger1 = screen.getByTestId('trigger-1')
      const trigger2 = screen.getByTestId('trigger-2')

      fireEvent.click(trigger1)
      expect(screen.getByTestId('content-1')).toBeTruthy()
      expect(trigger1.getAttribute('aria-controls')).toBe(screen.getByTestId('popup').id)

      fireEvent.click(trigger2)
      expect(screen.queryByTestId('content-1')).toBeNull()
      expect(screen.getByTestId('content-2')).toBeTruthy()
      expect(trigger2.getAttribute('aria-expanded')).toBe('true')

      fireEvent.click(trigger2)
      expect(screen.queryByTestId('content-2')).toBeNull()
    })

    it('does not open on hover with touch input, but opens and switches on click', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu />)
        const trigger1 = screen.getByTestId('trigger-1')
        const trigger2 = screen.getByTestId('trigger-2')

        fireEvent.pointerEnter(trigger1, { pointerType: 'touch' })
        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(OPEN_DELAY + 50)
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()

        fireEvent.pointerDown(trigger1, { pointerType: 'touch' })
        fireEvent.click(trigger1)
        expect(screen.getByTestId('content-1')).toBeTruthy()

        fireEvent.pointerDown(trigger2, { pointerType: 'touch' })
        fireEvent.click(trigger2)
        expect(screen.getByTestId('content-2')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    it('respects patient click threshold after hover open', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu />)
        const trigger1 = screen.getByTestId('trigger-1')

        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(OPEN_DELAY)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()

        vi.advanceTimersByTime(PATIENT_CLICK_THRESHOLD - 100)
        flush()
        fireEvent.click(trigger1)
        expect(screen.getByTestId('content-1')).toBeTruthy()

        vi.advanceTimersByTime(200)
        flush()
        fireEvent.click(trigger1)
        expect(screen.queryByTestId('content-1')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('closes on Escape and returns focus to the trigger', () => {
      render(() => <BasicMenu />)
      const trigger1 = screen.getByTestId('trigger-1')
      trigger1.focus()
      fireEvent.click(trigger1)

      const link = screen.getByRole('link', { name: 'Link 1' })
      link.focus()
      expect(document.activeElement).toBe(link)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('content-1')).toBeNull()
      expect(document.activeElement).toBe(trigger1)
    })

    it('closes on outside press and does not return focus to the trigger', () => {
      render(() => (
        <div>
          <BasicMenu />
          <button type="button" data-testid="outside">
            Outside
          </button>
        </div>
      ))

      const trigger1 = screen.getByTestId('trigger-1')
      const outside = screen.getByTestId('outside')
      fireEvent.click(trigger1)
      expect(screen.getByTestId('content-1')).toBeTruthy()

      outside.focus()
      fireEvent.pointerDown(outside, { button: 0, pointerType: 'mouse' })
      expect(screen.queryByTestId('content-1')).toBeNull()
      expect(document.activeElement).toBe(outside)
    })

    it('does not close when clicking inside popup content', () => {
      render(() => <BasicMenu />)
      fireEvent.click(screen.getByTestId('trigger-1'))
      const content = screen.getByTestId('content-1')
      fireEvent.pointerDown(content, { button: 0, pointerType: 'mouse' })
      fireEvent.click(content)
      expect(screen.getByTestId('content-1')).toBeTruthy()
    })

    it('respects event.preventBaseUIHandler() on trigger click', () => {
      render(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item value="item-1">
              <NavigationMenu.Trigger
                data-testid="trigger-1"
                onClick={(event) => {
                  event.preventBaseUIHandler()
                }}
              >
                Item 1
              </NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="content-1">Content 1</NavigationMenu.Content>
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

      fireEvent.click(screen.getByTestId('trigger-1'))
      expect(screen.queryByTestId('content-1')).toBeNull()
    })

    it('opens via ArrowDown in horizontal mode', () => {
      render(() => <BasicMenu />)
      const trigger1 = screen.getByTestId('trigger-1')
      trigger1.focus()
      fireEvent.keyDown(trigger1, { key: 'ArrowDown' })
      flush()
      expect(screen.getByTestId('content-1')).toBeTruthy()
    })

    it('closes on blur when focus leaves the menu to an outside button', () => {
      render(() => (
        <div>
          <BasicMenu defaultValue="item-1" />
          <button type="button" data-testid="outside">
            Outside
          </button>
        </div>
      ))
      const trigger1 = screen.getByTestId('trigger-1')
      const outside = screen.getByTestId('outside')
      fireEvent.focus(trigger1)
      fireEvent.blur(trigger1, { relatedTarget: outside })
      flush()
      expect(screen.queryByTestId('content-1')).toBeNull()
    })

    it('stays open on trigger blur when focus moves into popup link', () => {
      render(() => <BasicMenu defaultValue="item-1" />)
      const trigger1 = screen.getByTestId('trigger-1')
      const link1 = screen.getByRole('link', { name: 'Link 1' })
      fireEvent.focus(trigger1)
      fireEvent.blur(trigger1, { relatedTarget: link1 })
      flush()
      expect(screen.getByTestId('content-1')).toBeTruthy()
    })

    it('renders Backdrop when menu is open', () => {
      render(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item value="item-1">
              <NavigationMenu.Trigger data-testid="trigger-1">Item 1</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="content-1">Content 1</NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Backdrop data-testid="backdrop" />
            <NavigationMenu.Positioner>
              <NavigationMenu.Popup>
                <NavigationMenu.Viewport />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      ))

      expect(screen.queryByTestId('backdrop')).toBeNull()
      fireEvent.click(screen.getByTestId('trigger-1'))
      flush()
      expect(screen.getByTestId('backdrop')).toBeTruthy()
    })
  })

  describe('prop: defaultValue', () => {
    it('opens the matching item initially', () => {
      render(() => <BasicMenu defaultValue="item-2" />)
      expect(screen.queryByTestId('content-1')).toBeNull()
      expect(screen.getByTestId('content-2')).toBeTruthy()
      expect(screen.getByTestId('trigger-2').getAttribute('aria-expanded')).toBe('true')
      expect(screen.getByTestId('trigger-2').hasAttribute('data-popup-open')).toBe(true)
    })

    it('keeps menu closed when defaultValue is null', () => {
      render(() => <BasicMenu defaultValue={null} />)
      expect(screen.queryByTestId('popup')).toBeNull()
      expect(screen.queryByTestId('content-1')).toBeNull()
    })

    it('keeps menu closed when defaultValue is undefined', () => {
      render(() => <BasicMenu defaultValue={undefined} />)
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('supports falsy numeric defaultValue of 0', () => {
      render(() => (
        <NavigationMenu.Root defaultValue={0}>
          <NavigationMenu.List>
            <NavigationMenu.Item value={0}>
              <NavigationMenu.Trigger data-testid="t0">Zero</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="c0">Zero content</NavigationMenu.Content>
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
      expect(screen.getByTestId('c0')).toBeTruthy()
      expect(screen.getByTestId('t0').getAttribute('aria-expanded')).toBe('true')
    })

    it('supports falsy empty string defaultValue ""', () => {
      render(() => (
        <NavigationMenu.Root defaultValue="">
          <NavigationMenu.List>
            <NavigationMenu.Item value="">
              <NavigationMenu.Trigger data-testid="t-empty">Empty</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="c-empty">Empty content</NavigationMenu.Content>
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
      expect(screen.getByTestId('c-empty')).toBeTruthy()
    })

    it('allows switching to another item from defaultValue', () => {
      render(() => <BasicMenu defaultValue="item-1" />)
      expect(screen.getByTestId('content-1')).toBeTruthy()

      fireEvent.click(screen.getByTestId('trigger-3'))
      flush()
      expect(screen.queryByTestId('content-1')).toBeNull()
      expect(screen.getByTestId('content-3')).toBeTruthy()
    })

    it('allows closing defaultValue item by clicking its trigger or pressing Escape', () => {
      render(() => <BasicMenu defaultValue="item-1" />)
      expect(screen.getByTestId('content-1')).toBeTruthy()

      fireEvent.click(screen.getByTestId('trigger-1'))
      flush()
      expect(screen.queryByTestId('content-1')).toBeNull()
    })

    it('does not call onValueChange on initial mount with defaultValue', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultValue="item-1" onValueChange={onValueChange} />)
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: value', () => {
    it('supports controlled value including falsy values', () => {
      const [val, setVal] = createSignal<number | null>(0)
      const onValueChange = vi.fn<(...args: Array<any>) => any>((next: number | null) =>
        setVal(next),
      )

      render(() => (
        <NavigationMenu.Root value={val()} onValueChange={onValueChange}>
          <NavigationMenu.List>
            <NavigationMenu.Item value={0}>
              <NavigationMenu.Trigger data-testid="trigger-0">Zero</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="content-0">Zero content</NavigationMenu.Content>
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

      expect(screen.getByTestId('content-0')).toBeTruthy()
      fireEvent.click(screen.getByTestId('trigger-0'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBeNull()
      expect((onValueChange.mock.calls[0] as any)?.[1]?.reason).toBe(REASONS.triggerPress)
      expect(screen.queryByTestId('content-0')).toBeNull()
    })

    it('updates active content reactively when controlled value signal changes', () => {
      const [val, setVal] = createSignal<string | null>(null)
      render(() => <BasicMenu value={val()} onValueChange={(next) => setVal(next)} />)

      expect(screen.queryByTestId('content-1')).toBeNull()

      setVal('item-1')
      flush()
      expect(screen.getByTestId('content-1')).toBeTruthy()

      setVal('item-2')
      flush()
      expect(screen.queryByTestId('content-1')).toBeNull()
      expect(screen.getByTestId('content-2')).toBeTruthy()

      setVal(null)
      flush()
      expect(screen.queryByTestId('content-2')).toBeNull()
    })

    it('does not change open state in controlled mode when parent ignores onValueChange', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu value="item-1" onValueChange={onValueChange} />)

      fireEvent.click(screen.getByTestId('trigger-2'))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('item-2', expect.anything())
      expect(screen.getByTestId('content-1')).toBeTruthy()
      expect(screen.queryByTestId('content-2')).toBeNull()
    })

    it('prefers controlled value over defaultValue when both are passed', () => {
      render(() => <BasicMenu value="item-2" defaultValue="item-1" />)
      expect(screen.queryByTestId('content-1')).toBeNull()
      expect(screen.getByTestId('content-2')).toBeTruthy()
    })

    it('keeps menu closed when controlled value is null even if defaultValue is set', () => {
      render(() => <BasicMenu value={null} defaultValue="item-1" />)
      expect(screen.queryByTestId('content-1')).toBeNull()
    })

    it('supports object values in controlled mode', () => {
      const obj1 = { key: 'a' }
      const obj2 = { key: 'b' }
      const [val, setVal] = createSignal<{ key: string } | null>(obj1)
      render(() => (
        <NavigationMenu.Root value={val()} onValueChange={(next) => setVal(next)}>
          <NavigationMenu.List>
            <NavigationMenu.Item value={obj1}>
              <NavigationMenu.Trigger data-testid="t1">Obj 1</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="c1">Content 1</NavigationMenu.Content>
            </NavigationMenu.Item>
            <NavigationMenu.Item value={obj2}>
              <NavigationMenu.Trigger data-testid="t2">Obj 2</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="c2">Content 2</NavigationMenu.Content>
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
      expect(screen.getByTestId('c1')).toBeTruthy()

      fireEvent.click(screen.getByTestId('t2'))
      flush()
      expect(screen.getByTestId('c2')).toBeTruthy()
    })
  })

  describe('prop: onValueChange', () => {
    it('fires with triggerPress reason on click open and click close', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu onValueChange={onValueChange} />)
      const trigger1 = screen.getByTestId('trigger-1')

      fireEvent.click(trigger1)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('item-1')
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)
      expect(onValueChange.mock.calls[0]?.[1]?.trigger).toBe(trigger1)

      fireEvent.click(trigger1)
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1]?.[0]).toBeNull()
      expect(onValueChange.mock.calls[1]?.[1]?.reason).toBe(REASONS.triggerPress)
    })

    it('fires with triggerHover reason on hover open and hover close', () => {
      vi.useFakeTimers()
      try {
        const onValueChange = vi.fn<(...args: Array<any>) => any>()
        render(() => <BasicMenu onValueChange={onValueChange} />)
        const trigger1 = screen.getByTestId('trigger-1')

        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(OPEN_DELAY)
        flush()
        expect(onValueChange).toHaveBeenCalledWith(
          'item-1',
          expect.objectContaining({ reason: REASONS.triggerHover }),
        )

        fireEvent.mouseLeave(trigger1, { relatedTarget: document.body })
        vi.advanceTimersByTime(CLOSE_DELAY)
        flush()
        expect(onValueChange).toHaveBeenLastCalledWith(
          null,
          expect.objectContaining({ reason: REASONS.triggerHover }),
        )
      } finally {
        vi.useRealTimers()
      }
    })

    it('fires with escapeKey reason when closed via Escape', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultValue="item-1" onValueChange={onValueChange} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBeNull()
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.escapeKey)
    })

    it('fires with outsidePress reason when closed via outside pointerdown', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <BasicMenu defaultValue="item-1" onValueChange={onValueChange} />
          <button type="button" data-testid="outside">
            Out
          </button>
        </div>
      ))

      fireEvent.pointerDown(screen.getByTestId('outside'), { button: 0, pointerType: 'mouse' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: REASONS.outsidePress }),
      )
    })

    it('fires with focusOut reason when focus leaves the menu', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <BasicMenu defaultValue="item-1" onValueChange={onValueChange} />
          <button type="button" data-testid="outside">
            Out
          </button>
        </div>
      ))

      const trigger1 = screen.getByTestId('trigger-1')
      fireEvent.focus(trigger1)
      fireEvent.blur(trigger1, { relatedTarget: screen.getByTestId('outside') })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: REASONS.focusOut }),
      )
    })

    it('fires with imperativeAction reason when actionsRef.close() is called', () => {
      let actions: NavigationMenuRootActions | undefined
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicMenu
          defaultValue="item-1"
          actionsRef={(a) => {
            actions = a
          }}
          onValueChange={onValueChange}
        />
      ))

      actions?.close()
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: REASONS.imperativeAction }),
      )
    })

    it('does not emit a duplicate onValueChange when opening via ArrowDown', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu onValueChange={onValueChange} />)

      const trigger1 = screen.getByTestId('trigger-1')
      trigger1.focus()
      fireEvent.keyDown(trigger1, { key: 'ArrowDown' })

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('item-1')
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.listNavigation)
    })

    it('does not open when onValueChange cancels the interaction', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>(
        (_next: string | null, details: NavigationMenuRootChangeEventDetails) => {
          details.cancel()
        },
      )

      render(() => <BasicMenu onValueChange={onValueChange} />)
      fireEvent.click(screen.getByTestId('trigger-1'))

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId('content-1')).toBeNull()
    })

    it('does not close when onValueChange cancels closing', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>(
        (next: string | null, details: NavigationMenuRootChangeEventDetails) => {
          if (next === null) {
            details.cancel()
          }
        },
      )

      render(() => <BasicMenu defaultValue="item-1" onValueChange={onValueChange} />)
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('content-1')).toBeTruthy()
    })

    it('does not switch items when onValueChange cancels switching', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>(
        (next: string | null, details: NavigationMenuRootChangeEventDetails) => {
          if (next === 'item-2') {
            details.cancel()
          }
        },
      )

      render(() => <BasicMenu defaultValue="item-1" onValueChange={onValueChange} />)
      fireEvent.click(screen.getByTestId('trigger-2'))
      flush()
      expect(screen.getByTestId('content-1')).toBeTruthy()
      expect(screen.queryByTestId('content-2')).toBeNull()
    })

    it('provides native event in eventDetails.event', () => {
      let receivedEvent: Event | undefined
      render(() => (
        <BasicMenu
          onValueChange={(_val, details) => {
            receivedEvent = details.event
          }}
        />
      ))
      fireEvent.click(screen.getByTestId('trigger-1'))
      expect(receivedEvent).toBeInstanceOf(Event)
    })
  })

  describe('prop: delay', () => {
    it('waits for default OPEN_DELAY before opening on hover', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu />)
        const trigger1 = screen.getByTestId('trigger-1')
        fireEvent.mouseEnter(trigger1)

        vi.advanceTimersByTime(OPEN_DELAY - 1)
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()

        vi.advanceTimersByTime(1)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    it('respects custom delay duration', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu delay={250} />)
        const trigger1 = screen.getByTestId('trigger-1')
        fireEvent.mouseEnter(trigger1)

        vi.advanceTimersByTime(200)
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()

        vi.advanceTimersByTime(50)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    it('opens immediately on mouseEnter when delay is 0', () => {
      render(() => <BasicMenu delay={0} />)
      fireEvent.mouseEnter(screen.getByTestId('trigger-1'))
      flush()
      expect(screen.getByTestId('content-1')).toBeTruthy()
    })

    it('cancels pending hover open if mouse leaves before delay expires', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu delay={200} />)
        const trigger1 = screen.getByTestId('trigger-1')
        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(100)
        fireEvent.mouseLeave(trigger1, { relatedTarget: document.body })
        vi.advanceTimersByTime(200)
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('cancels pending hover open when trigger is clicked', () => {
      vi.useFakeTimers()
      try {
        const onValueChange = vi.fn<(...args: Array<any>) => any>()
        render(() => <BasicMenu delay={200} onValueChange={onValueChange} />)
        const trigger1 = screen.getByTestId('trigger-1')

        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(50)
        fireEvent.click(trigger1)
        vi.advanceTimersByTime(200)
        flush()

        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('prop: closeDelay', () => {
    it('waits for default CLOSE_DELAY before closing on hover leave', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu />)
        const trigger1 = screen.getByTestId('trigger-1')

        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(OPEN_DELAY)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()

        fireEvent.mouseLeave(trigger1, { relatedTarget: document.body })
        vi.advanceTimersByTime(CLOSE_DELAY - 1)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()

        vi.advanceTimersByTime(1)
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('respects custom delay and closeDelay values', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu delay={200} closeDelay={300} />)
        const trigger1 = screen.getByTestId('trigger-1')

        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(150)
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()

        vi.advanceTimersByTime(50)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()

        fireEvent.mouseLeave(trigger1, { relatedTarget: document.body })
        vi.advanceTimersByTime(250)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()

        vi.advanceTimersByTime(50)
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('closes immediately on mouseLeave when closeDelay is 0', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu delay={0} closeDelay={0} />)
        const trigger1 = screen.getByTestId('trigger-1')

        fireEvent.mouseEnter(trigger1)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()

        fireEvent.mouseLeave(trigger1, { relatedTarget: document.body })
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('cancels pending close when re-entering the trigger before closeDelay expires', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu delay={0} closeDelay={300} />)
        const trigger1 = screen.getByTestId('trigger-1')

        fireEvent.mouseEnter(trigger1)
        flush()
        fireEvent.mouseLeave(trigger1, { relatedTarget: document.body })
        vi.advanceTimersByTime(150)
        fireEvent.mouseEnter(trigger1)
        vi.advanceTimersByTime(300)
        flush()

        expect(screen.getByTestId('content-1')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    it('cancels pending close when entering another trigger before closeDelay expires', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu delay={0} closeDelay={300} />)
        const trigger1 = screen.getByTestId('trigger-1')
        const trigger2 = screen.getByTestId('trigger-2')

        fireEvent.mouseEnter(trigger1)
        flush()
        fireEvent.mouseLeave(trigger1, { relatedTarget: document.body })
        vi.advanceTimersByTime(150)
        fireEvent.mouseEnter(trigger2)
        vi.advanceTimersByTime(300)
        flush()

        expect(screen.getByTestId('content-2')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    it('does not auto-close on mouseLeave when menu was opened via click', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu closeDelay={50} />)
        const trigger1 = screen.getByTestId('trigger-1')

        fireEvent.click(trigger1)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()

        fireEvent.mouseLeave(trigger1, { relatedTarget: document.body })
        vi.advanceTimersByTime(500)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('prop: side', () => {
    it('defaults to data-side="bottom" on positioner and popup', () => {
      render(() => <BasicMenu defaultValue="item-1" />)
      expect(screen.getByTestId('positioner').getAttribute('data-side')).toBe('bottom')
      expect(screen.getByTestId('popup').getAttribute('data-side')).toBe('bottom')
    })

    it('sets data-side="top" on positioner and popup', () => {
      render(() => <BasicMenu defaultValue="item-1" side="top" />)
      expect(screen.getByTestId('positioner').getAttribute('data-side')).toBe('top')
      expect(screen.getByTestId('popup').getAttribute('data-side')).toBe('top')
    })

    it('sets data-side="left" on positioner and popup', () => {
      render(() => <BasicMenu defaultValue="item-1" side="left" />)
      expect(screen.getByTestId('positioner').getAttribute('data-side')).toBe('left')
      expect(screen.getByTestId('popup').getAttribute('data-side')).toBe('left')
    })

    it('sets data-side="right" on positioner and popup', () => {
      render(() => <BasicMenu defaultValue="item-1" side="right" />)
      expect(screen.getByTestId('positioner').getAttribute('data-side')).toBe('right')
      expect(screen.getByTestId('popup').getAttribute('data-side')).toBe('right')
    })

    it('updates data-side reactively when side signal changes', () => {
      const [side, setSide] = createSignal<Side>('bottom')
      render(() => <BasicMenu defaultValue="item-1" side={side()} />)
      expect(screen.getByTestId('positioner').getAttribute('data-side')).toBe('bottom')

      setSide('top')
      flush()
      expect(screen.getByTestId('positioner').getAttribute('data-side')).toBe('top')
      expect(screen.getByTestId('popup').getAttribute('data-side')).toBe('top')
    })

    it('sets data-align for start, center, and end alignments', () => {
      const [align, setAlign] = createSignal<Align>('start')
      render(() => <BasicMenu defaultValue="item-1" align={align()} />)
      expect(screen.getByTestId('positioner').getAttribute('data-align')).toBe('start')
      expect(screen.getByTestId('popup').getAttribute('data-align')).toBe('start')

      setAlign('end')
      flush()
      expect(screen.getByTestId('positioner').getAttribute('data-align')).toBe('end')
      expect(screen.getByTestId('popup').getAttribute('data-align')).toBe('end')
    })
  })

  describe('prop: orientation', () => {
    it('navigates triggers with ArrowRight and ArrowLeft in horizontal orientation', () => {
      render(() => <BasicMenu orientation="horizontal" />)
      const t1 = screen.getByTestId('trigger-1')
      const t2 = screen.getByTestId('trigger-2')
      const t3 = screen.getByTestId('trigger-3')

      t1.focus()
      fireEvent.keyDown(t1, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(t2)

      fireEvent.keyDown(t2, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(t3)

      fireEvent.keyDown(t3, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(t2)
    })

    it('navigates triggers with ArrowDown and ArrowUp in vertical orientation', () => {
      render(() => <BasicMenu orientation="vertical" />)
      const t1 = screen.getByTestId('trigger-1')
      const t2 = screen.getByTestId('trigger-2')

      t1.focus()
      fireEvent.keyDown(t1, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(t2)

      fireEvent.keyDown(t2, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(t1)
    })

    it('reverses ArrowLeft and ArrowRight in RTL horizontal orientation', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <BasicMenu orientation="horizontal" />
        </DirectionProvider>
      ))
      const t1 = screen.getByTestId('trigger-1')
      const t2 = screen.getByTestId('trigger-2')

      t1.focus()
      fireEvent.keyDown(t1, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(t2)

      fireEvent.keyDown(t2, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(t1)
    })

    it('opens vertical menu with ArrowRight in LTR', () => {
      render(() => <BasicMenu orientation="vertical" />)
      const t1 = screen.getByTestId('trigger-1')
      t1.focus()
      fireEvent.keyDown(t1, { key: 'ArrowRight' })
      flush()
      expect(screen.getByTestId('content-1')).toBeTruthy()
    })

    it('opens vertical menu with ArrowLeft in RTL', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <BasicMenu orientation="vertical" />
        </DirectionProvider>
      ))
      const t1 = screen.getByTestId('trigger-1')
      t1.focus()
      fireEvent.keyDown(t1, { key: 'ArrowLeft' })
      flush()
      expect(screen.getByTestId('content-1')).toBeTruthy()
    })

    it('sets horizontal data-activation-direction when switching triggers', () => {
      render(() => <BasicMenu />)
      const t1 = screen.getByTestId('trigger-1')
      const t2 = screen.getByTestId('trigger-2')

      vi.spyOn(t1, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        right: 100,
        bottom: 40,
        width: 100,
        height: 40,
        x: 0,
        y: 0,
        toJSON: () => {},
      })
      vi.spyOn(t2, 'getBoundingClientRect').mockReturnValue({
        left: 120,
        top: 0,
        right: 220,
        bottom: 40,
        width: 100,
        height: 40,
        x: 120,
        y: 0,
        toJSON: () => {},
      })

      fireEvent.click(t1)
      flush()
      fireEvent.click(t2)
      flush()
      expect(screen.getByTestId('content-2').getAttribute('data-activation-direction')).toBe(
        'right',
      )

      fireEvent.click(t1)
      flush()
      expect(screen.getByTestId('content-1').getAttribute('data-activation-direction')).toBe('left')
    })

    it('sets vertical data-activation-direction when switching triggers', () => {
      render(() => <BasicMenu orientation="vertical" />)
      const t1 = screen.getByTestId('trigger-1')
      const t2 = screen.getByTestId('trigger-2')

      vi.spyOn(t1, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        right: 100,
        bottom: 40,
        width: 100,
        height: 40,
        x: 0,
        y: 0,
        toJSON: () => {},
      })
      vi.spyOn(t2, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 50,
        right: 100,
        bottom: 90,
        width: 100,
        height: 40,
        x: 0,
        y: 50,
        toJSON: () => {},
      })

      fireEvent.click(t1)
      flush()
      fireEvent.click(t2)
      flush()
      expect(screen.getByTestId('content-2').getAttribute('data-activation-direction')).toBe('down')

      fireEvent.click(t1)
      flush()
      expect(screen.getByTestId('content-1').getAttribute('data-activation-direction')).toBe('up')
    })
  })

  describe('prop: disabled', () => {
    it('does not open on hover, click, or keyboard when trigger is disabled', () => {
      vi.useFakeTimers()
      try {
        render(() => (
          <NavigationMenu.Root>
            <NavigationMenu.List>
              <NavigationMenu.Item value="item-1">
                <NavigationMenu.Trigger disabled data-testid="trigger-1">
                  Disabled
                </NavigationMenu.Trigger>
                <NavigationMenu.Content data-testid="content-1">Content</NavigationMenu.Content>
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

        const trigger = screen.getByTestId('trigger-1')
        fireEvent.mouseEnter(trigger)
        vi.advanceTimersByTime(OPEN_DELAY)
        flush()
        expect(screen.queryByTestId('content-1')).toBeNull()

        fireEvent.click(trigger)
        expect(screen.queryByTestId('content-1')).toBeNull()

        fireEvent.keyDown(trigger, { key: 'ArrowDown' })
        expect(screen.queryByTestId('content-1')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('skips disabled triggers during ArrowRight keyboard navigation', () => {
      render(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item value="1">
              <NavigationMenu.Trigger data-testid="t1">1</NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="2">
              <NavigationMenu.Trigger disabled data-testid="t2">
                2
              </NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="3">
              <NavigationMenu.Trigger data-testid="t3">3</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      ))
      const t1 = screen.getByTestId('t1')
      const t3 = screen.getByTestId('t3')
      t1.focus()
      fireEvent.keyDown(t1, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(t3)
    })

    it('allows opening after disabled trigger becomes enabled', () => {
      const [disabled, setDisabled] = createSignal(true)
      render(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item value="1">
              <NavigationMenu.Trigger disabled={disabled()} data-testid="t1">
                Item 1
              </NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="c1">Content 1</NavigationMenu.Content>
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

      fireEvent.click(screen.getByTestId('t1'))
      expect(screen.queryByTestId('c1')).toBeNull()

      setDisabled(false)
      flush()
      fireEvent.click(screen.getByTestId('t1'))
      flush()
      expect(screen.getByTestId('c1')).toBeTruthy()
    })

    it('does not switch away from open item when hovering a disabled sibling trigger', () => {
      vi.useFakeTimers()
      try {
        render(() => (
          <NavigationMenu.Root delay={0}>
            <NavigationMenu.List>
              <NavigationMenu.Item value="1">
                <NavigationMenu.Trigger data-testid="t1">1</NavigationMenu.Trigger>
                <NavigationMenu.Content data-testid="c1">Content 1</NavigationMenu.Content>
              </NavigationMenu.Item>
              <NavigationMenu.Item value="2">
                <NavigationMenu.Trigger disabled data-testid="t2">
                  2
                </NavigationMenu.Trigger>
                <NavigationMenu.Content data-testid="c2">Content 2</NavigationMenu.Content>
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

        fireEvent.click(screen.getByTestId('t1'))
        flush()
        fireEvent.mouseEnter(screen.getByTestId('t2'))
        vi.advanceTimersByTime(100)
        flush()
        expect(screen.getByTestId('c1')).toBeTruthy()
        expect(screen.queryByTestId('c2')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('prop: actionsRef', () => {
    it('closes an open menu imperatively via actionsRef callback close()', () => {
      let actions: NavigationMenuRootActions | undefined
      render(() => (
        <BasicMenu
          defaultValue="item-1"
          actionsRef={(a) => {
            actions = a
          }}
        />
      ))
      expect(screen.getByTestId('content-1')).toBeTruthy()

      actions?.close()
      flush()
      expect(screen.queryByTestId('content-1')).toBeNull()
    })

    it('keeps popup mounted until unmount() when preventUnmountOnClose is called', () => {
      let actions: NavigationMenuRootActions | undefined
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <BasicMenu
          defaultValue="item-1"
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChangeComplete={onOpenChangeComplete}
          onValueChange={(nextValue, details) => {
            if (nextValue === undefined || nextValue === null) {
              details.preventUnmountOnClose()
            }
          }}
        />
      ))

      expect(screen.getByTestId('popup')).toBeTruthy()

      actions?.unmount()
      flush()
      expect(screen.getByTestId('popup')).toBeTruthy()

      actions?.close()
      flush()
      const popup = screen.getByTestId('popup')
      expect(popup.hasAttribute('data-closed')).toBe(true)
      expect(popup.hasAttribute('data-ending-style')).toBe(true)
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)

      actions?.close()
      flush()
      expect(screen.getByTestId('popup')).toBeTruthy()

      actions?.unmount()
      flush()
      expect(screen.queryByTestId('popup')).toBeNull()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
      expect(onOpenChangeComplete).toHaveBeenCalledTimes(1)
    })

    it('resets preventUnmountOnClose when reopened before unmount() is called', () => {
      let actions: NavigationMenuRootActions | undefined
      let prevent = true
      render(() => (
        <BasicMenu
          defaultValue="item-1"
          actionsRef={(a) => {
            actions = a
          }}
          onValueChange={(next, details) => {
            if (next === null && prevent) {
              details.preventUnmountOnClose()
            }
          }}
        />
      ))

      actions?.close()
      flush()
      expect(screen.getByTestId('popup').hasAttribute('data-closed')).toBe(true)

      fireEvent.click(screen.getByTestId('trigger-2'))
      flush()
      expect(screen.getByTestId('content-2')).toBeTruthy()
      expect(screen.getByTestId('popup').hasAttribute('data-open')).toBe(true)

      prevent = false
      actions?.close()
      flush()
      expect(screen.queryByTestId('popup')).toBeNull()
    })
  })

  describe('prop: onOpenChangeComplete', () => {
    it('fires with false when menu closes', () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultValue="item-1" onOpenChangeComplete={onOpenChangeComplete} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    })

    it('does not fire on initial closed mount', () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu onOpenChangeComplete={onOpenChangeComplete} />)
      flush()
      expect(onOpenChangeComplete).not.toHaveBeenCalled()
    })

    it('fires with false after each open-and-close cycle', () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu onOpenChangeComplete={onOpenChangeComplete} />)

      const t1 = screen.getByTestId('trigger-1')
      fireEvent.click(t1)
      flush()
      fireEvent.click(t1)
      flush()

      fireEvent.click(t1)
      flush()
      fireEvent.click(t1)
      flush()

      const falseCalls = onOpenChangeComplete.mock.calls.filter((c) => c[0] === false)
      expect(falseCalls.length).toBe(2)
    })

    it('does not fire with false when switching between items without closing', () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultValue="item-1" onOpenChangeComplete={onOpenChangeComplete} />)

      fireEvent.click(screen.getByTestId('trigger-2'))
      flush()
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)
    })
  })

  describe('nested menus', () => {
    it('renders inline nested viewport and closes all levels when nested closeOnClick link is clicked', () => {
      const parentOnValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <NavigationMenu.Root onValueChange={parentOnValueChange}>
          <NavigationMenu.List>
            <NavigationMenu.Item value="top-1">
              <NavigationMenu.Trigger data-testid="top-trigger">Top 1</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="top-content">
                <NavigationMenu.Root defaultValue="nested-1">
                  <NavigationMenu.List>
                    <NavigationMenu.Item value="nested-1">
                      <NavigationMenu.Trigger data-testid="nested-trigger-1">
                        Nested 1
                        <NavigationMenu.Icon data-testid="nested-icon-1" />
                      </NavigationMenu.Trigger>
                      <NavigationMenu.Content data-testid="nested-content-1">
                        <NavigationMenu.Link href="#nested" closeOnClick>
                          Nested Link
                        </NavigationMenu.Link>
                      </NavigationMenu.Content>
                    </NavigationMenu.Item>
                    <NavigationMenu.Item value="nested-2">
                      <NavigationMenu.Trigger data-testid="nested-trigger-2">
                        Nested 2
                      </NavigationMenu.Trigger>
                      <NavigationMenu.Content data-testid="nested-content-2">
                        Nested Content 2
                      </NavigationMenu.Content>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                  <NavigationMenu.Viewport data-testid="nested-viewport" />
                </NavigationMenu.Root>
              </NavigationMenu.Content>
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

      fireEvent.click(screen.getByTestId('top-trigger'))
      expect(screen.getByTestId('nested-content-1')).toBeTruthy()
      expect(screen.getByTestId('nested-icon-1').hasAttribute('data-popup-open')).toBe(true)

      fireEvent.click(screen.getByTestId('nested-trigger-2'))
      expect(screen.getByTestId('nested-content-2')).toBeTruthy()

      fireEvent.click(screen.getByTestId('nested-trigger-1'))
      fireEvent.click(screen.getByRole('link', { name: 'Nested Link' }))

      expect(screen.queryByTestId('top-content')).toBeNull()
      expect(parentOnValueChange).toHaveBeenLastCalledWith(
        null,
        expect.objectContaining({ reason: REASONS.linkPress }),
      )
    })

    it('restores nested inline list pointer events when pointer moves outside safe polygon onto a sibling item', () => {
      vi.useFakeTimers()
      try {
        render(() => (
          <NavigationMenu.Root defaultValue="top-1">
            <NavigationMenu.List>
              <NavigationMenu.Item value="top-1">
                <NavigationMenu.Trigger>Top 1</NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <NavigationMenu.Root orientation="vertical" defaultValue="nested-1">
                    <NavigationMenu.List data-testid="nested-list">
                      <NavigationMenu.Item value="nested-1">
                        <NavigationMenu.Trigger data-testid="nested-trigger-1">
                          Nested 1
                        </NavigationMenu.Trigger>
                        <NavigationMenu.Content data-testid="nested-content-1">
                          Nested Content 1
                        </NavigationMenu.Content>
                      </NavigationMenu.Item>
                      <NavigationMenu.Item value="nested-2">
                        <NavigationMenu.Trigger data-testid="nested-trigger-2">
                          Nested 2
                        </NavigationMenu.Trigger>
                        <NavigationMenu.Content data-testid="nested-content-2">
                          Nested Content 2
                        </NavigationMenu.Content>
                      </NavigationMenu.Item>
                    </NavigationMenu.List>
                    <NavigationMenu.Viewport data-testid="nested-viewport" />
                  </NavigationMenu.Root>
                </NavigationMenu.Content>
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

        const nestedList = screen.getByTestId('nested-list')
        const trigger1 = screen.getByTestId('nested-trigger-1')
        const trigger2 = screen.getByTestId('nested-trigger-2')
        const viewport = screen.getByTestId('nested-viewport')

        trigger1.getBoundingClientRect = () =>
          ({ left: 0, top: 0, right: 160, bottom: 40, width: 160, height: 40 }) as DOMRect
        viewport.getBoundingClientRect = () =>
          ({ left: 200, top: 0, right: 500, bottom: 240, width: 300, height: 240 }) as DOMRect

        fireEvent.mouseEnter(trigger1, { clientX: 80, clientY: 20 })
        flush()
        expect(nestedList.style.pointerEvents).toBe('none')

        // Move straight down onto sibling trigger 2 (outside right-ward corridor polygon)
        fireEvent.mouseMove(document, { clientX: 40, clientY: 60 })
        expect(nestedList.style.pointerEvents).toBe('')

        fireEvent.mouseEnter(trigger2, { clientX: 40, clientY: 60 })
        vi.advanceTimersByTime(OPEN_DELAY)
        flush()
        expect(screen.getByTestId('nested-content-2')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    it('passes nested: true in state to class callback on nested Root', () => {
      render(() => (
        <NavigationMenu.Root
          data-testid="outer"
          defaultValue="a"
          class={(s) => (s.nested ? 'is-nested' : 'is-root')}
        >
          <NavigationMenu.List>
            <NavigationMenu.Item value="a">
              <NavigationMenu.Trigger>A</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <NavigationMenu.Root
                  data-testid="inner"
                  class={(s) => (s.nested ? 'is-nested' : 'is-root')}
                >
                  <NavigationMenu.List />
                </NavigationMenu.Root>
              </NavigationMenu.Content>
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

      expect(screen.getByTestId('outer').classList.contains('is-root')).toBe(true)
      expect(screen.getByTestId('inner').classList.contains('is-nested')).toBe(true)
    })

    it('keeps parent menu open when clicking nested link with closeOnClick={false}', () => {
      render(() => (
        <NavigationMenu.Root defaultValue="top-1">
          <NavigationMenu.List>
            <NavigationMenu.Item value="top-1">
              <NavigationMenu.Trigger>Top 1</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="top-content">
                <NavigationMenu.Root defaultValue="nested-1">
                  <NavigationMenu.List>
                    <NavigationMenu.Item value="nested-1">
                      <NavigationMenu.Trigger>Nested 1</NavigationMenu.Trigger>
                      <NavigationMenu.Content>
                        <NavigationMenu.Link href="#stay" closeOnClick={false}>
                          Stay Link
                        </NavigationMenu.Link>
                      </NavigationMenu.Content>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                  <NavigationMenu.Viewport />
                </NavigationMenu.Root>
              </NavigationMenu.Content>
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

      fireEvent.click(screen.getByRole('link', { name: 'Stay Link' }))
      flush()
      expect(screen.getByTestId('top-content')).toBeTruthy()
    })

    it('closes parent menu when hovering away from nested menu without open child', () => {
      vi.useFakeTimers()
      try {
        render(() => (
          <NavigationMenu.Root delay={0} closeDelay={50}>
            <NavigationMenu.List>
              <NavigationMenu.Item value="top-1">
                <NavigationMenu.Trigger data-testid="top-trigger">Top 1</NavigationMenu.Trigger>
                <NavigationMenu.Content data-testid="top-content">
                  <NavigationMenu.Root delay={0} closeDelay={50}>
                    <NavigationMenu.List>
                      <NavigationMenu.Item value="n1">
                        <NavigationMenu.Trigger data-testid="n1">N1</NavigationMenu.Trigger>
                        <NavigationMenu.Content data-testid="nc1">NC1</NavigationMenu.Content>
                      </NavigationMenu.Item>
                    </NavigationMenu.List>
                    <NavigationMenu.Viewport />
                  </NavigationMenu.Root>
                </NavigationMenu.Content>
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

        const topTrigger = screen.getByTestId('top-trigger')
        fireEvent.mouseEnter(topTrigger)
        flush()
        expect(screen.getByTestId('top-content')).toBeTruthy()

        fireEvent.mouseLeave(topTrigger, { relatedTarget: document.body })
        vi.advanceTimersByTime(60)
        flush()
        expect(screen.queryByTestId('top-content')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('arrow, icon, and auto-generated item values', () => {
    it('supports NavigationMenu.Item without explicit value prop', () => {
      render(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item>
              <NavigationMenu.Trigger data-testid="auto-1">Auto 1</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="auto-c1">Auto Content 1</NavigationMenu.Content>
            </NavigationMenu.Item>
            <NavigationMenu.Item>
              <NavigationMenu.Trigger data-testid="auto-2">Auto 2</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="auto-c2">Auto Content 2</NavigationMenu.Content>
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

      fireEvent.click(screen.getByTestId('auto-1'))
      flush()
      expect(screen.getByTestId('auto-c1')).toBeTruthy()

      fireEvent.click(screen.getByTestId('auto-2'))
      flush()
      expect(screen.queryByTestId('auto-c1')).toBeNull()
      expect(screen.getByTestId('auto-c2')).toBeTruthy()
    })

    it('renders NavigationMenu.Arrow with matching data-side and data-open', () => {
      render(() => (
        <NavigationMenu.Root defaultValue="a">
          <NavigationMenu.List>
            <NavigationMenu.Item value="a">
              <NavigationMenu.Trigger>A</NavigationMenu.Trigger>
              <NavigationMenu.Content>Panel</NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner side="top">
              <NavigationMenu.Popup>
                <NavigationMenu.Arrow data-testid="arrow" />
                <NavigationMenu.Viewport />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      ))

      const arrow = screen.getByTestId('arrow')
      expect(arrow.getAttribute('data-side')).toBe('top')
      expect(arrow.hasAttribute('data-open')).toBe(true)
    })

    it('updates NavigationMenu.Icon data-popup-open when item opens and closes', () => {
      render(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item value="a">
              <NavigationMenu.Trigger data-testid="t">
                A
                <NavigationMenu.Icon data-testid="icon" />
              </NavigationMenu.Trigger>
              <NavigationMenu.Content>Panel</NavigationMenu.Content>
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
      expect(icon.hasAttribute('data-popup-open')).toBe(false)

      fireEvent.click(screen.getByTestId('t'))
      flush()
      expect(icon.hasAttribute('data-popup-open')).toBe(true)

      fireEvent.click(screen.getByTestId('t'))
      flush()
      expect(icon.hasAttribute('data-popup-open')).toBe(false)
    })

    it('supports top-level NavigationMenu.Link items alongside triggers', () => {
      render(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item value="menu">
              <NavigationMenu.Trigger data-testid="t1">Menu</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="c1">Content</NavigationMenu.Content>
            </NavigationMenu.Item>
            <NavigationMenu.Item>
              <NavigationMenu.Link href="#about" active>
                About
              </NavigationMenu.Link>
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

      const t1 = screen.getByTestId('t1')
      const about = screen.getByRole('link', { name: 'About' })
      expect(about.getAttribute('aria-current')).toBe('page')

      t1.focus()
      fireEvent.keyDown(t1, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(about)
    })

    it('renders multiple independent NavigationMenu.Root instances without interference', () => {
      render(() => (
        <div>
          <NavigationMenu.Root>
            <NavigationMenu.List>
              <NavigationMenu.Item value="a">
                <NavigationMenu.Trigger data-testid="m1-t">M1</NavigationMenu.Trigger>
                <NavigationMenu.Content data-testid="m1-c">M1 Content</NavigationMenu.Content>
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
          <NavigationMenu.Root>
            <NavigationMenu.List>
              <NavigationMenu.Item value="b">
                <NavigationMenu.Trigger data-testid="m2-t">M2</NavigationMenu.Trigger>
                <NavigationMenu.Content data-testid="m2-c">M2 Content</NavigationMenu.Content>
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
        </div>
      ))

      fireEvent.click(screen.getByTestId('m1-t'))
      flush()
      expect(screen.getByTestId('m1-c')).toBeTruthy()
      expect(screen.queryByTestId('m2-c')).toBeNull()
    })

    it('renders popup with data-open when open', () => {
      render(() => <BasicMenu defaultValue="item-1" />)
      const popup = screen.getByTestId('popup')
      expect(popup.hasAttribute('data-open')).toBe(true)
      expect(popup.hasAttribute('data-closed')).toBe(false)
    })

    it('renders positioner with data-open when open', () => {
      render(() => <BasicMenu defaultValue="item-1" />)
      const positioner = screen.getByTestId('positioner')
      expect(positioner.hasAttribute('data-open')).toBe(true)
      expect(positioner.hasAttribute('data-closed')).toBe(false)
    })

    it('removes aria-controls from trigger once menu closes', () => {
      render(() => <BasicMenu />)
      const trigger1 = screen.getByTestId('trigger-1')
      fireEvent.click(trigger1)
      flush()
      expect(trigger1.getAttribute('aria-controls')).toBeTruthy()

      fireEvent.click(trigger1)
      flush()
      expect(trigger1.getAttribute('aria-controls')).toBeNull()
    })

    it('updates aria-controls to active trigger when switching between triggers', () => {
      render(() => <BasicMenu />)
      const trigger1 = screen.getByTestId('trigger-1')
      const trigger2 = screen.getByTestId('trigger-2')

      fireEvent.click(trigger1)
      flush()
      const popupId = screen.getByTestId('popup').id
      expect(trigger1.getAttribute('aria-controls')).toBe(popupId)
      expect(trigger2.getAttribute('aria-controls')).toBeNull()

      fireEvent.click(trigger2)
      flush()
      expect(trigger1.getAttribute('aria-controls')).toBeNull()
      expect(trigger2.getAttribute('aria-controls')).toBe(popupId)
    })

    it('clears data-activation-direction after menu closes and reopens', () => {
      render(() => <BasicMenu />)
      const t1 = screen.getByTestId('trigger-1')
      const t2 = screen.getByTestId('trigger-2')
      vi.spyOn(t1, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        right: 100,
        bottom: 40,
        width: 100,
        height: 40,
        x: 0,
        y: 0,
        toJSON: () => {},
      })
      vi.spyOn(t2, 'getBoundingClientRect').mockReturnValue({
        left: 120,
        top: 0,
        right: 220,
        bottom: 40,
        width: 100,
        height: 40,
        x: 120,
        y: 0,
        toJSON: () => {},
      })

      fireEvent.click(t1)
      fireEvent.click(t2)
      flush()
      expect(screen.getByTestId('content-2').getAttribute('data-activation-direction')).toBe(
        'right',
      )

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      fireEvent.click(t2)
      flush()
      expect(screen.getByTestId('content-2').getAttribute('data-activation-direction')).toBeNull()
    })

    it('handles rapid hover switching across three triggers', () => {
      vi.useFakeTimers()
      try {
        render(() => <BasicMenu delay={0} />)
        const t1 = screen.getByTestId('trigger-1')
        const t2 = screen.getByTestId('trigger-2')
        const t3 = screen.getByTestId('trigger-3')

        fireEvent.mouseEnter(t1)
        flush()
        expect(screen.getByTestId('content-1')).toBeTruthy()

        fireEvent.mouseEnter(t2)
        flush()
        expect(screen.getByTestId('content-2')).toBeTruthy()

        fireEvent.mouseEnter(t3)
        flush()
        expect(screen.getByTestId('content-3')).toBeTruthy()
        expect(screen.queryByTestId('content-1')).toBeNull()
        expect(screen.queryByTestId('content-2')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('does not throw when clicking Escape while menu is already closed', () => {
      render(() => <BasicMenu />)
      expect(() => fireEvent.keyDown(document, { key: 'Escape' })).not.toThrow()
      expect(screen.queryByTestId('popup')).toBeNull()
    })

    it('does not call onValueChange when clicking Escape while menu is closed', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu onValueChange={onValueChange} />)
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not call onValueChange when pressing outside while menu is closed', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <BasicMenu onValueChange={onValueChange} />
          <button type="button" data-testid="outside">
            Out
          </button>
        </div>
      ))
      fireEvent.pointerDown(screen.getByTestId('outside'), { button: 0, pointerType: 'mouse' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('renders Portal into custom container when Portal container prop is specified', () => {
      const customHost = document.createElement('div')
      document.body.append(customHost)
      try {
        render(() => (
          <NavigationMenu.Root defaultValue="a">
            <NavigationMenu.List>
              <NavigationMenu.Item value="a">
                <NavigationMenu.Trigger>A</NavigationMenu.Trigger>
                <NavigationMenu.Content data-testid="c">Panel</NavigationMenu.Content>
              </NavigationMenu.Item>
            </NavigationMenu.List>
            <NavigationMenu.Portal container={customHost}>
              <NavigationMenu.Positioner data-testid="pos">
                <NavigationMenu.Popup>
                  <NavigationMenu.Viewport />
                </NavigationMenu.Popup>
              </NavigationMenu.Positioner>
            </NavigationMenu.Portal>
          </NavigationMenu.Root>
        ))
        expect(customHost.contains(screen.getByTestId('pos'))).toBe(true)
      } finally {
        customHost.remove()
      }
    })

    it('supports positionMethod="fixed" on NavigationMenu.Positioner', () => {
      render(() => (
        <NavigationMenu.Root defaultValue="a">
          <NavigationMenu.List>
            <NavigationMenu.Item value="a">
              <NavigationMenu.Trigger>A</NavigationMenu.Trigger>
              <NavigationMenu.Content>Panel</NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner positionMethod="fixed" data-testid="pos">
              <NavigationMenu.Popup>
                <NavigationMenu.Viewport />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      ))
      expect(screen.getByTestId('pos').style.position).toBe('fixed')
    })

    it('renders focus guards when active trigger is open', () => {
      render(() => <BasicMenu defaultValue="item-1" />)
      const guards = document.querySelectorAll('[data-base-ui-focus-guard]')
      expect(guards.length).toBeGreaterThan(0)
    })

    it('removes trigger focus guards when menu closes', () => {
      render(() => <BasicMenu defaultValue="item-1" />)
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      const guards = document.querySelectorAll('[data-base-ui-focus-guard]')
      expect(guards.length).toBe(0)
    })

    it('does not return focus to trigger when closed via hover leave', () => {
      vi.useFakeTimers()
      try {
        render(() => (
          <div>
            <BasicMenu delay={0} closeDelay={0} />
            <button type="button" data-testid="other">
              Other
            </button>
          </div>
        ))
        const t1 = screen.getByTestId('trigger-1')
        const other = screen.getByTestId('other')
        other.focus()
        fireEvent.mouseEnter(t1)
        flush()
        fireEvent.mouseLeave(t1, { relatedTarget: other })
        flush()
        expect(document.activeElement).toBe(other)
      } finally {
        vi.useRealTimers()
      }
    })

    it('allows reopening with click immediately after Escape close', () => {
      render(() => <BasicMenu />)
      const t1 = screen.getByTestId('trigger-1')
      fireEvent.click(t1)
      flush()
      expect(screen.getByTestId('content-1')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(screen.queryByTestId('content-1')).toBeNull()

      fireEvent.click(t1)
      flush()
      expect(screen.getByTestId('content-1')).toBeTruthy()
    })

    it('keeps menu open when hovering the already-active trigger again', () => {
      vi.useFakeTimers()
      try {
        const onValueChange = vi.fn<(...args: Array<any>) => any>()
        render(() => <BasicMenu delay={0} onValueChange={onValueChange} />)
        const t1 = screen.getByTestId('trigger-1')

        fireEvent.mouseEnter(t1)
        flush()
        expect(onValueChange).toHaveBeenCalledTimes(1)

        fireEvent.mouseEnter(t1)
        flush()
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(screen.getByTestId('content-1')).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    it('does not close on right-click outside press', () => {
      render(() => (
        <div>
          <BasicMenu defaultValue="item-1" />
          <button type="button" data-testid="outside">
            Out
          </button>
        </div>
      ))
      fireEvent.pointerDown(screen.getByTestId('outside'), { button: 2, pointerType: 'mouse' })
      flush()
      expect(screen.getByTestId('content-1')).toBeTruthy()
    })

    it('does not throw when actionsRef.close() is called while already closed', () => {
      let actions: NavigationMenuRootActions | undefined
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicMenu
          actionsRef={(a) => {
            actions = a
          }}
          onValueChange={onValueChange}
        />
      ))
      expect(() => actions?.close()).not.toThrow()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('sets data-pressed on active trigger and clears it on inactive triggers', () => {
      render(() => <BasicMenu defaultValue="item-1" />)
      expect(screen.getByTestId('trigger-1').hasAttribute('data-pressed')).toBe(true)
      expect(screen.getByTestId('trigger-2').hasAttribute('data-pressed')).toBe(false)

      fireEvent.click(screen.getByTestId('trigger-2'))
      flush()
      expect(screen.getByTestId('trigger-1').hasAttribute('data-pressed')).toBe(false)
      expect(screen.getByTestId('trigger-2').hasAttribute('data-pressed')).toBe(true)
    })

    it('supports clicking trigger 1 -> trigger 2 -> trigger 3 -> trigger 3 (close)', () => {
      render(() => <BasicMenu />)
      fireEvent.click(screen.getByTestId('trigger-1'))
      expect(screen.getByTestId('content-1')).toBeTruthy()
      fireEvent.click(screen.getByTestId('trigger-2'))
      expect(screen.getByTestId('content-2')).toBeTruthy()
      fireEvent.click(screen.getByTestId('trigger-3'))
      expect(screen.getByTestId('content-3')).toBeTruthy()
      fireEvent.click(screen.getByTestId('trigger-3'))
      expect(screen.queryByTestId('content-3')).toBeNull()
    })

    it('sets role="list" or native ul on NavigationMenu.List', () => {
      render(() => <BasicMenu />)
      const list = screen.getByTestId('list')
      expect(list.tagName).toBe('UL')
    })

    it('sets native li on NavigationMenu.Item', () => {
      render(() => <BasicMenu />)
      const trigger1 = screen.getByTestId('trigger-1')
      expect(trigger1.parentElement?.tagName).toBe('LI')
    })

    it('handles custom anchor element on NavigationMenu.Positioner', () => {
      const anchor = document.createElement('div')
      document.body.append(anchor)
      try {
        render(() => (
          <NavigationMenu.Root defaultValue="a">
            <NavigationMenu.List>
              <NavigationMenu.Item value="a">
                <NavigationMenu.Trigger>A</NavigationMenu.Trigger>
                <NavigationMenu.Content data-testid="c">Panel</NavigationMenu.Content>
              </NavigationMenu.Item>
            </NavigationMenu.List>
            <NavigationMenu.Portal>
              <NavigationMenu.Positioner anchor={anchor} data-testid="pos">
                <NavigationMenu.Popup>
                  <NavigationMenu.Viewport />
                </NavigationMenu.Popup>
              </NavigationMenu.Positioner>
            </NavigationMenu.Portal>
          </NavigationMenu.Root>
        ))
        expect(screen.getByTestId('pos')).toBeTruthy()
        expect(screen.getByTestId('c')).toBeTruthy()
      } finally {
        anchor.remove()
      }
    })
  })

  describe('base UI implementation parity', () => {
    it('does not call onOpenChangeComplete(true) when opening, only false on close', () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu onOpenChangeComplete={onOpenChangeComplete} />)

      fireEvent.click(screen.getByTestId('trigger-1'))
      flush()
      expect(onOpenChangeComplete).not.toHaveBeenCalled()

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(onOpenChangeComplete).toHaveBeenCalledTimes(1)
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    })

    it('closes on outsidePress when clicking non-trigger area inside NavigationMenu.Root', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicMenu defaultValue="item-1" onValueChange={onValueChange} />)
      const root = screen.getByTestId('root')

      fireEvent.pointerDown(root, { button: 0, pointerType: 'mouse' })
      fireEvent.pointerUp(root, { button: 0, pointerType: 'mouse' })
      flush()

      expect(screen.queryByTestId('content-1')).toBeNull()
      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: REASONS.outsidePress }),
      )
    })

    it('anchors Popup to right:0 for side="left" and preserves string style', () => {
      render(() => (
        <NavigationMenu.Root defaultValue="a">
          <NavigationMenu.List>
            <NavigationMenu.Item value="a">
              <NavigationMenu.Trigger>A</NavigationMenu.Trigger>
              <NavigationMenu.Content>Panel</NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner side="left">
              <NavigationMenu.Popup data-testid="popup" style="background:red">
                <NavigationMenu.Viewport />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.style.position).toBe('absolute')
      expect(popup.style.top).toBe('0px')
      expect(popup.style.right).toBe('0px')
      expect(popup.style.background).toBe('red')
    })

    it('disables and re-enables focus inside Positioner on outside focusout/focusin', () => {
      render(() => (
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <BasicMenu defaultValue="item-1" />
        </div>
      ))

      const positioner = screen.getByTestId('positioner')
      const link = screen.getByText('Link 1')
      const outside = screen.getByTestId('outside')

      // Focus leaves positioner to outside element -> tabbables inside get tabindex="-1"
      fireEvent.focusOut(positioner, { relatedTarget: outside })
      flush()
      expect(link.getAttribute('tabindex')).toBe('-1')
      expect(link.hasAttribute('data-tabindex')).toBe(true)

      // Focus enters positioner from outside -> tabindex is restored
      fireEvent.focusIn(positioner, { relatedTarget: outside })
      flush()
      expect(link.hasAttribute('tabindex')).toBe(false)
      expect(link.hasAttribute('data-tabindex')).toBe(false)
    })

    it('returns focus to the trigger when Shift+Tab hits beforeOutside focus guard from popup', () => {
      render(() => (
        <div>
          <button type="button" data-testid="before-nav">
            Before
          </button>
          <BasicMenu defaultValue="item-1" />
        </div>
      ))

      const trigger1 = screen.getByTestId('trigger-1')
      const popup = screen.getByTestId('popup')
      const guards = trigger1.parentElement?.querySelectorAll('[data-base-ui-focus-guard]') ?? []
      const beforeOutsideGuard = guards[0] as HTMLElement

      expect(beforeOutsideGuard).toBeTruthy()
      beforeOutsideGuard.focus()
      fireEvent.focus(beforeOutsideGuard, { relatedTarget: popup })
      flush()

      expect(document.activeElement).toBe(trigger1)
    })

    it('keeps inline viewport open on active trigger click and switches on sibling click', () => {
      render(() => (
        <NavigationMenu.Root defaultValue="item-1">
          <NavigationMenu.List>
            <NavigationMenu.Item value="item-1">
              <NavigationMenu.Trigger data-testid="t1">One</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="c1">Content 1</NavigationMenu.Content>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="item-2">
              <NavigationMenu.Trigger data-testid="t2">Two</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="c2">Content 2</NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Viewport data-testid="inline-viewport" />
        </NavigationMenu.Root>
      ))

      expect(screen.getByTestId('c1')).toBeTruthy()

      // Clicking the already-active trigger in an inline viewport (no Positioner) keeps it open
      fireEvent.click(screen.getByTestId('t1'))
      flush()
      expect(screen.getByTestId('c1')).toBeTruthy()

      // Clicking a sibling trigger switches to the sibling content
      fireEvent.click(screen.getByTestId('t2'))
      flush()
      expect(screen.queryByTestId('c1')).toBeNull()
      expect(screen.getByTestId('c2')).toBeTruthy()
    })
  })
})

describe('<NavigationMenu.Root /> manual exit and hover press parity', () => {
  it('keeps the opt-out when focus leaves the trigger during a manual exit', () => {
    let actions: NavigationMenuRootActions | undefined
    const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <div>
        <BasicMenu
          defaultValue="item-1"
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChangeComplete={onOpenChangeComplete}
          onValueChange={(value, details) => {
            if (value === null) {
              details.preventUnmountOnClose()
            }
          }}
        />
        <button data-testid="outside">Outside</button>
      </div>
    ))
    const trigger = screen.getByTestId('trigger-1')
    trigger.focus()
    actions?.close()
    flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByTestId('popup')).not.toBeNull()
    const outside = screen.getByTestId('outside')
    fireEvent.focusOut(trigger, { relatedTarget: outside })
    fireEvent.blur(trigger, { relatedTarget: outside })
    outside.focus()
    fireEvent.pointerDown(outside)
    flush()
    expect(screen.queryByTestId('popup')).not.toBeNull()
    expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)
    actions?.unmount()
    flush()
    expect(screen.queryByTestId('popup')).toBeNull()
    expect(onOpenChangeComplete.mock.calls.filter(([open]) => !open)).toHaveLength(1)
  })

  it('closes after pointerdown on a link in a hover-open popup when pointer leaves', () => {
    vi.useFakeTimers()
    try {
      render(() => <BasicMenu />)
      const trigger1 = screen.getByTestId('trigger-1')
      fireEvent.pointerEnter(trigger1, { pointerType: 'mouse' })
      fireEvent.mouseEnter(trigger1)
      fireEvent.mouseMove(trigger1)
      vi.advanceTimersByTime(OPEN_DELAY + 10)
      flush()
      expect(screen.queryByTestId('content-1')).not.toBeNull()
      const popup = screen.getByTestId('positioner')
      const link = screen.getByText('Link 1')
      fireEvent.pointerLeave(trigger1, { pointerType: 'mouse' })
      fireEvent.mouseLeave(trigger1, { relatedTarget: link })
      fireEvent.pointerEnter(popup, { pointerType: 'mouse' })
      fireEvent.mouseEnter(popup)
      fireEvent.mouseMove(link, { clientX: 5, clientY: 5 })
      fireEvent.pointerDown(link, { pointerType: 'mouse' })
      fireEvent.pointerLeave(popup, { pointerType: 'mouse' })
      fireEvent.mouseLeave(popup, { relatedTarget: document.body })
      fireEvent.mouseMove(document.body, { clientX: 900, clientY: 900 })
      vi.advanceTimersByTime(CLOSE_DELAY + 500)
      flush()
      expect(screen.queryByTestId('content-1')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
