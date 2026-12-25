import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AlertDialog } from '../../alert-dialog'
import { Dialog } from '../../dialog'
import { Drawer } from '../index'

afterEach(cleanup)

function mockSize(el: HTMLElement, width: number, height: number) {
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: width })
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: height })
}

describe('Drawer.Popup', () => {
  describe('prop: id', () => {
    it('uses custom id on the popup and links trigger aria-controls to it', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup id="custom-drawer-popup" data-testid="popup">
                Content
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const trigger = screen.getByRole('button', { name: 'Open', hidden: true })
      expect(popup.id).toBe('custom-drawer-popup')
      expect(trigger.getAttribute('aria-controls')).toBe('custom-drawer-popup')
    })

    it('generates an automatic id when id prop is not provided', () => {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const trigger = screen.getByRole('button', { name: 'Open', hidden: true })
      expect(popup.id).toBeTruthy()
      expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    })

    it('updates popup id and trigger aria-controls when id prop changes', () => {
      const [id, setId] = createSignal('popup-first')

      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup id={id()} data-testid="popup">
                Content
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const popup = screen.getByTestId('popup')
      const trigger = screen.getByRole('button', { name: 'Open', hidden: true })
      expect(popup.id).toBe('popup-first')
      expect(trigger.getAttribute('aria-controls')).toBe('popup-first')

      setId('popup-second')
      flush()

      expect(popup.id).toBe('popup-second')
      expect(trigger.getAttribute('aria-controls')).toBe('popup-second')
    })
  })

  it('defaults initial focus to the popup element', () => {
    render(() => (
      <Drawer.Root>
        <Drawer.Trigger>Open</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">
              <button type="button">Inner Button</button>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    trigger.focus()
    fireEvent.click(trigger)

    const popup = screen.getByTestId('popup')
    expect(document.activeElement).toBe(popup)
  })

  it('leaves focus on trigger when initialFocus is false', () => {
    render(() => (
      <Drawer.Root>
        <Drawer.Trigger>Open</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup initialFocus={false} data-testid="popup">
              <button type="button">Inner Button</button>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    trigger.focus()
    fireEvent.click(trigger)

    expect(document.activeElement).toBe(trigger)
  })

  it('focuses the element returned by initialFocus getter function', () => {
    let inputEl: HTMLInputElement | undefined

    render(() => (
      <Drawer.Root>
        <Drawer.Trigger>Open</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup initialFocus={() => inputEl} data-testid="popup">
              <button type="button">First</button>
              <input ref={(el) => (inputEl = el)} data-testid="target-input" type="text" />
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(document.activeElement).toBe(screen.getByTestId('target-input'))
  })

  it('restores focus to trigger by default on close', () => {
    render(() => (
      <Drawer.Root>
        <Drawer.Trigger>Open</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">
              <Drawer.Close>Close</Drawer.Close>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    trigger.focus()
    fireEvent.click(trigger)
    expect(document.activeElement).toBe(screen.getByTestId('popup'))

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.activeElement).toBe(trigger)
  })

  it('does not move focus on close when finalFocus is false', () => {
    render(() => (
      <>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <Drawer.Root>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup finalFocus={false} data-testid="popup">
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      </>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    trigger.focus()
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(document.activeElement).not.toBe(trigger)
  })

  it('focuses the element returned by finalFocus getter on close', () => {
    let afterBtn: HTMLButtonElement | undefined

    render(() => (
      <>
        <button type="button" ref={(el) => (afterBtn = el)} data-testid="final-target">
          Final Target
        </button>
        <Drawer.Root>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup finalFocus={() => afterBtn} data-testid="popup">
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      </>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(document.activeElement).toBe(screen.getByTestId('final-target'))
  })

  it('restores focus to previously focused element when closed without a trigger', () => {
    const [open, setOpen] = createSignal(false)

    render(() => (
      <>
        <button type="button" data-testid="prev-btn">
          Previous
        </button>
        <Drawer.Root open={open()} onOpenChange={setOpen}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      </>
    ))

    const prevBtn = screen.getByTestId('prev-btn')
    prevBtn.focus()
    expect(document.activeElement).toBe(prevBtn)

    setOpen(true)
    flush()
    expect(document.activeElement).toBe(screen.getByTestId('popup'))

    setOpen(false)
    flush()
    expect(document.activeElement).toBe(prevBtn)
  })

  it('stops composite navigation keys when mounted inside a toolbar', () => {
    const parentKeyDown = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <div onKeyDown={parentKeyDown}>
        <Drawer.Root defaultOpen>
          <Drawer.Portal container={document.body}>
            <Drawer.Viewport role="toolbar" data-base-ui-composite-root="">
              <Drawer.Popup data-testid="popup">
                <button type="button">Item</button>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      </div>
    ))

    const popup = screen.getByTestId('popup')
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']) {
      const keyEvent = new KeyboardEvent('keydown', { key, bubbles: true })
      const stopPropSpy = vi.spyOn(keyEvent, 'stopPropagation')
      popup.dispatchEvent(keyEvent)
      expect(stopPropSpy).toHaveBeenCalled()
    }
  })

  it('traps Tab and Shift+Tab focus within a modal popup', () => {
    render(() => (
      <Drawer.Root defaultOpen modal>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">
              <button type="button" data-testid="first">
                First
              </button>
              <button type="button" data-testid="last">
                Last
              </button>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const popup = screen.getByTestId('popup')
    const first = screen.getByTestId('first')
    const last = screen.getByTestId('last')

    last.focus()
    fireEvent.keyDown(popup, { key: 'Tab' })
    expect(document.activeElement).toBe(first)

    first.focus()
    fireEvent.keyDown(popup, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
  })

  it('does not set aria-modal or trap focus when modal is false', () => {
    render(() => (
      <Drawer.Root defaultOpen modal={false}>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">
              <button type="button" data-testid="first">
                First
              </button>
              <button type="button" data-testid="last">
                Last
              </button>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.getAttribute('aria-modal')).toBeNull()

    const last = screen.getByTestId('last')
    last.focus()
    const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    popup.dispatchEvent(tabEvent)
    expect(tabEvent.defaultPrevented).toBe(false)
  })

  it('sets role="dialog", tabindex="-1", aria-labelledby, and aria-describedby', () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">
              <Drawer.Title>My Title</Drawer.Title>
              <Drawer.Description>My Description</Drawer.Description>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const popup = screen.getByTestId('popup')
    const title = screen.getByText('My Title')
    const description = screen.getByText('My Description')

    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('tabindex')).toBe('-1')
    expect(popup.getAttribute('aria-labelledby')).toBe(title.id)
    expect(popup.getAttribute('aria-describedby')).toBe(description.id)
  })

  it('sets data-swipe-direction for all four directions', () => {
    for (const dir of ['down', 'up', 'left', 'right'] as const) {
      render(() => (
        <Drawer.Root defaultOpen swipeDirection={dir}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid={`popup-${dir}`}>Content</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      expect(screen.getByTestId(`popup-${dir}`).getAttribute('data-swipe-direction')).toBe(dir)
      cleanup()
    }
  })

  it('sets data-expanded when activeSnapPoint is 1 and removes it at partial snap points', () => {
    const [snapPoint, setSnapPoint] = createSignal<number | null>(0.5)

    render(() => (
      <Drawer.Root defaultOpen snapPoints={[0.5, 1]} snapPoint={snapPoint()}>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">Snappable</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.hasAttribute('data-expanded')).toBe(false)

    setSnapPoint(1)
    flush()
    expect(popup.hasAttribute('data-expanded')).toBe(true)

    setSnapPoint(0.5)
    flush()
    expect(popup.hasAttribute('data-expanded')).toBe(false)
  })

  it('exposes default CSS variables on popup', () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">Content</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    expect(popup.style.getPropertyValue('--nested-drawers')).toBe('0')
    expect(popup.style.getPropertyValue('--drawer-snap-point-offset')).toBe('0px')
    expect(popup.style.getPropertyValue('--drawer-swipe-strength')).toBe('1')
  })

  it('tracks nested drawers via data-nested, data-nested-drawer-open, and --nested-drawers', () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport data-testid="parent-viewport">
            <Drawer.Popup data-testid="parent-popup">
              Parent
              <Drawer.Root>
                <Drawer.Trigger>Open Nested</Drawer.Trigger>
                <Drawer.Portal>
                  <Drawer.Viewport data-testid="child-viewport">
                    <Drawer.Popup data-testid="child-popup">
                      Child
                      <Drawer.Close>Close Nested</Drawer.Close>
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const parentPopup = screen.getByTestId('parent-popup')
    expect(parentPopup.hasAttribute('data-nested')).toBe(false)
    expect(parentPopup.hasAttribute('data-nested-drawer-open')).toBe(false)
    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('0')

    fireEvent.click(screen.getByRole('button', { name: 'Open Nested' }))

    const childPopup = screen.getByTestId('child-popup')
    const childViewport = screen.getByTestId('child-viewport')
    expect(childPopup.hasAttribute('data-nested')).toBe(true)
    expect(childViewport.hasAttribute('data-nested')).toBe(true)
    expect(parentPopup.hasAttribute('data-nested-drawer-open')).toBe(true)
    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1')

    fireEvent.click(screen.getByRole('button', { name: 'Close Nested' }))
    expect(parentPopup.hasAttribute('data-nested-drawer-open')).toBe(false)
    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('0')
  })

  it('tracks multiple sibling nested drawers open inside the same parent drawer', () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="parent-popup">
              <Drawer.Root defaultOpen>
                <Drawer.Portal>
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="child-a">
                      <Drawer.Close>Close A</Drawer.Close>
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
              <Drawer.Root defaultOpen>
                <Drawer.Portal>
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="child-b">
                      <Drawer.Close>Close B</Drawer.Close>
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const parentPopup = screen.getByTestId('parent-popup')
    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('2')

    fireEvent.click(screen.getByRole('button', { name: 'Close B', hidden: true }))
    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1')
    expect(parentPopup.hasAttribute('data-nested-drawer-open')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Close A', hidden: true }))
    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('0')
    expect(parentPopup.hasAttribute('data-nested-drawer-open')).toBe(false)
  })

  it('propagates --nested-drawers and --drawer-frontmost-height across 3 nested levels', () => {
    const heights: Record<string, number> = {
      'level-1': 240,
      'level-2': 340,
      'level-3': 520,
    }
    const origOffsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        const id = this.getAttribute?.('data-testid')
        return id && heights[id] ? heights[id] : 0
      },
    })

    try {
      render(() => (
        <Drawer.Root>
          <Drawer.Trigger>Open 1</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="level-1">
                <Drawer.Root>
                  <Drawer.Trigger>Open 2</Drawer.Trigger>
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup data-testid="level-2">
                        <Drawer.Root>
                          <Drawer.Trigger>Open 3</Drawer.Trigger>
                          <Drawer.Portal>
                            <Drawer.Viewport>
                              <Drawer.Popup data-testid="level-3">
                                <Drawer.Close>Close 3</Drawer.Close>
                              </Drawer.Popup>
                            </Drawer.Viewport>
                          </Drawer.Portal>
                        </Drawer.Root>
                      </Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open 1' }))
      fireEvent.click(screen.getByRole('button', { name: 'Open 2', hidden: true }))
      fireEvent.click(screen.getByRole('button', { name: 'Open 3', hidden: true }))

      const level1 = screen.getByTestId('level-1')
      const level2 = screen.getByTestId('level-2')
      const level3 = screen.getByTestId('level-3')

      expect(level1.style.getPropertyValue('--nested-drawers')).toBe('2')
      expect(level1.style.getPropertyValue('--drawer-frontmost-height')).toBe('520px')
      expect(level1.style.getPropertyValue('--drawer-height')).toBe('240px')

      expect(level2.style.getPropertyValue('--nested-drawers')).toBe('1')
      expect(level2.style.getPropertyValue('--drawer-frontmost-height')).toBe('520px')
      expect(level2.style.getPropertyValue('--drawer-height')).toBe('340px')

      expect(level3.style.getPropertyValue('--nested-drawers')).toBe('0')
      expect(level3.style.getPropertyValue('--drawer-frontmost-height')).toBe('520px')

      fireEvent.click(screen.getByRole('button', { name: 'Close 3', hidden: true }))

      expect(level1.style.getPropertyValue('--nested-drawers')).toBe('1')
      expect(level1.style.getPropertyValue('--drawer-frontmost-height')).toBe('340px')
      expect(level2.style.getPropertyValue('--nested-drawers')).toBe('0')
      expect(level2.style.getPropertyValue('--drawer-frontmost-height')).toBe('340px')
    } finally {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origOffsetHeight)
    }
  })

  it('resets frontmost height on close so reopening a nested drawer flushes parent height first', () => {
    const heights: Record<string, number> = {
      'parent-drawer': 340,
      'child-drawer': 520,
    }
    const parentSnapshotsOnMeasure: Array<{ height: string; frontmost: string }> = []
    let childInitialSwipeY = ''
    const origOffsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        const id = this.getAttribute?.('data-testid')
        if (id === 'parent-drawer') {
          parentSnapshotsOnMeasure.push({
            height: this.style.getPropertyValue('--drawer-height'),
            frontmost: this.style.getPropertyValue('--drawer-frontmost-height'),
          })
        } else if (id === 'child-drawer' && !childInitialSwipeY) {
          childInitialSwipeY = this.style.getPropertyValue('--drawer-swipe-movement-y')
        }
        return id && heights[id] ? heights[id] : 0
      },
    })

    try {
      render(() => (
        <Drawer.Root defaultOpen>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="parent-drawer">
                <Drawer.Root>
                  <Drawer.Trigger>Open Child</Drawer.Trigger>
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup data-testid="child-drawer">
                        <Drawer.Close>Close Child</Drawer.Close>
                      </Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ))

      const parent = screen.getByTestId('parent-drawer')
      parentSnapshotsOnMeasure.length = 0

      // First open
      fireEvent.click(screen.getByRole('button', { name: 'Open Child', hidden: true }))
      expect(childInitialSwipeY).toBe('0px')
      expect(parentSnapshotsOnMeasure).toContainEqual({
        height: '340px',
        frontmost: '340px',
      })
      expect(parent.style.getPropertyValue('--drawer-frontmost-height')).toBe('520px')

      // Close nested drawer
      fireEvent.click(screen.getByRole('button', { name: 'Close Child', hidden: true }))
      expect(parent.style.getPropertyValue('--drawer-frontmost-height')).toBe('340px')
      parentSnapshotsOnMeasure.length = 0

      // Reopen nested drawer: parent must flush layout at its own concrete height (340px)
      // before transitioning --drawer-frontmost-height to 520px
      fireEvent.click(screen.getByRole('button', { name: 'Open Child', hidden: true }))
      expect(parentSnapshotsOnMeasure).toContainEqual({
        height: '340px',
        frontmost: '340px',
      })
      expect(parent.style.getPropertyValue('--drawer-frontmost-height')).toBe('520px')
      expect(parent.style.getPropertyValue('--drawer-height')).toBe('340px')
    } finally {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origOffsetHeight)
    }
  })

  it('sets data-nested-drawer-swiping on parent popup when a nested drawer is swiped', () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="parent-popup">
              Parent
              <Drawer.Root defaultOpen swipeDirection="down">
                <Drawer.Portal>
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="child-popup">Child</Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const parentPopup = screen.getByTestId('parent-popup')
    const childPopup = screen.getByTestId('child-popup')
    mockSize(childPopup, 300, 200)

    expect(parentPopup.hasAttribute('data-nested-drawer-swiping')).toBe(false)

    fireEvent.pointerDown(childPopup, {
      button: 0,
      buttons: 1,
      clientX: 100,
      clientY: 100,
      pointerId: 1,
      pointerType: 'mouse',
    })
    fireEvent.pointerMove(childPopup, {
      buttons: 1,
      clientX: 100,
      clientY: 100,
      pointerId: 1,
      pointerType: 'mouse',
    })
    fireEvent.pointerMove(childPopup, {
      buttons: 1,
      clientX: 100,
      clientY: 140,
      pointerId: 1,
      pointerType: 'mouse',
    })

    expect(parentPopup.hasAttribute('data-nested-drawer-swiping')).toBe(true)

    fireEvent.pointerUp(childPopup, {
      buttons: 0,
      clientX: 100,
      clientY: 140,
      pointerId: 1,
      pointerType: 'mouse',
    })

    expect(parentPopup.hasAttribute('data-nested-drawer-swiping')).toBe(false)
  })

  it('does not treat Dialog or AlertDialog inside Drawer as nested drawers', () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="drawer-popup">
              <Dialog.Root>
                <Dialog.Trigger>Open Dialog</Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Popup>Plain Dialog</Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
              <AlertDialog.Root>
                <AlertDialog.Trigger>Open Alert</AlertDialog.Trigger>
                <AlertDialog.Portal>
                  <AlertDialog.Popup>Plain Alert</AlertDialog.Popup>
                </AlertDialog.Portal>
              </AlertDialog.Root>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const drawerPopup = screen.getByTestId('drawer-popup')

    fireEvent.click(screen.getByRole('button', { name: 'Open Dialog' }))
    expect(drawerPopup.hasAttribute('data-nested-drawer-open')).toBe(false)
    expect(drawerPopup.style.getPropertyValue('--nested-drawers')).toBe('0')

    fireEvent.keyDown(document, { key: 'Escape' })

    fireEvent.click(screen.getByRole('button', { name: 'Open Alert' }))
    expect(drawerPopup.hasAttribute('data-nested-drawer-open')).toBe(false)
    expect(drawerPopup.style.getPropertyValue('--nested-drawers')).toBe('0')
  })

  it('supports functional class, style, ref composition, and render prop', () => {
    let refNode: HTMLDivElement | undefined

    render(() => (
      <Drawer.Root defaultOpen swipeDirection="right">
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup
              data-testid="popup"
              ref={(el) => (refNode = el)}
              class={(state) => (state.open ? `is-open dir-${state.swipeDirection}` : 'is-closed')}
              style={(state) => ({ opacity: state.open ? '1' : '0' })}
              render={(props, state) => (
                <section {...props} data-custom-open={String(state.open)} />
              )}
            >
              Custom Popup
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.tagName).toBe('SECTION')
    expect(popup.getAttribute('data-custom-open')).toBe('true')
    expect(popup.className).toContain('is-open')
    expect(popup.className).toContain('dir-right')
    expect(popup.style.opacity).toBe('1')
    expect(refNode).toBe(popup)
  })

  it('supports render prop and string style merged with CSS variables', () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup" render={(p) => <aside {...p} />} style="z-index: 42">
              Aside Popup
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.tagName).toBe('ASIDE')
    expect(popup.style.zIndex).toBe('42')
    expect(popup.style.getPropertyValue('--nested-drawers')).toBe('0')
  })

  it('invokes custom onKeyDown handler alongside internal key handling', () => {
    const onKeyDown = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup" onKeyDown={onKeyDown}>
              Content
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const popup = screen.getByTestId('popup')
    fireEvent.keyDown(popup, { key: 'a' })
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })
})
