import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.SubmenuTrigger />', () => {
  it('waits for movement under a resting pointer after keyboard open', () => {
    vi.useFakeTimers()
    render(() => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger delay={10}>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>Nested</Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    const trigger = screen.getByText('Open')
    fireEvent.keyDown(trigger, { key: 'Enter' })
    fireEvent.click(trigger, { detail: 0 })
    const more = screen.getByText('More')
    fireEvent.pointerEnter(more, { pointerType: 'mouse' })
    vi.advanceTimersByTime(50)
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
    fireEvent.pointerMove(more, { pointerType: 'mouse' })
    vi.advanceTimersByTime(50)
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
  })
  it('does not return focus to a submenu trigger when the pointer leaves', () => {
    vi.useFakeTimers()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.SubmenuRoot>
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
    const focus = vi.spyOn(trigger, 'focus')
    fireEvent.pointerLeave(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(500)
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
    expect(focus).not.toHaveBeenCalled()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  function renderSubmenu(triggerProps: { openOnHover?: boolean; delay?: number } = {}) {
    return render(() => (
      <Menu.Root defaultOpen>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger
                openOnHover={triggerProps.openOnHover}
                delay={triggerProps.delay}
              >
                More
              </Menu.SubmenuTrigger>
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
  }

  describe('activation toggle', () => {
    it('closes an open submenu when activated again', () => {
      renderSubmenu({ openOnHover: false })
      const trigger = screen.getByText('More')
      fireEvent.click(trigger, { detail: 0 })
      flush()
      expect(screen.getByText('Nested')).toBeTruthy()
      fireEvent.click(trigger, { detail: 0 })
      flush()
      expect(screen.queryByText('Nested')).toBeNull()
    })

    it('ignores mouse clicks when openOnHover is enabled', () => {
      renderSubmenu()
      const trigger = screen.getByText('More')
      fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
      fireEvent.click(trigger, { detail: 1 })
      flush()
      expect(screen.queryByText('Nested')).toBeNull()
    })

    it('keeps a hover-opened submenu open on the first activation, then toggles', () => {
      vi.useFakeTimers()
      renderSubmenu({ delay: 0 })
      const trigger = screen.getByText('More')
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      vi.advanceTimersByTime(1)
      flush()
      expect(screen.getByText('Nested')).toBeTruthy()
      fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
      fireEvent.click(trigger, { detail: 1 })
      flush()
      expect(screen.getByText('Nested')).toBeTruthy()
      // The first non-mouse activation still keeps the hover-opened submenu open.
      fireEvent.keyDown(trigger, { key: 'Enter' })
      flush()
      expect(screen.getByText('Nested')).toBeTruthy()
      fireEvent.keyDown(trigger, { key: 'Enter' })
      flush()
      expect(screen.queryByText('Nested')).toBeNull()
    })
  })

  it('cancels a pending hover open when the pointer leaves via mouseout', () => {
    vi.useFakeTimers()
    renderSubmenu({ delay: 100 })
    const trigger = screen.getByText('More')
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(50)
    // The matching pointerleave is lost, so only mouseout reports the exit.
    fireEvent.mouseOut(trigger, { relatedTarget: document.body })
    vi.advanceTimersByTime(200)
    flush()
    expect(screen.queryByText('Nested')).toBeNull()
  })

  it('keeps a pending hover open when mouseout stays inside the trigger', () => {
    vi.useFakeTimers()
    renderSubmenu({ delay: 100 })
    const trigger = screen.getByText('More')
    const child = document.createElement('span')
    trigger.append(child)
    fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(50)
    fireEvent.mouseOut(trigger, { relatedTarget: child })
    vi.advanceTimersByTime(100)
    flush()
    expect(screen.getByText('Nested')).toBeTruthy()
  })

  it('throws when rendered outside Menu.SubmenuRoot', () => {
    expect(() => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.SubmenuTrigger>Orphan Sub</Menu.SubmenuTrigger>
        </Menu.Root>
      ))
    }).toThrow(/MenuSubmenuRootContext is missing/)
  })

  it('renders role="menuitem" with aria-haspopup="menu" and aria-expanded="false"', () => {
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
                      <Menu.Item>Sub item</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const subTrigger = screen.getByRole('menuitem', { name: 'More' })
    expect(subTrigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(subTrigger.getAttribute('aria-expanded')).toBe('false')
    expect(subTrigger.hasAttribute('data-popup-open')).toBe(false)
  })

  it('opens submenu on click and updates aria-expanded and data-popup-open', () => {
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
                      <Menu.Item>Sub item</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const subTrigger = screen.getByRole('menuitem', { name: 'More' })
    fireEvent.click(subTrigger)
    expect(subTrigger.getAttribute('aria-expanded')).toBe('true')
    expect(subTrigger.getAttribute('data-popup-open')).toBe('')
    expect(screen.getByRole('menuitem', { name: 'Sub item' })).toBeTruthy()
  })

  it('opens submenu on ArrowRight and focuses first submenu item', async () => {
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
                      <Menu.Item>Sub first</Menu.Item>
                      <Menu.Item>Sub second</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const parentPopup = screen.getByRole('menu')
    fireEvent.keyDown(parentPopup, { key: 'ArrowDown' })
    fireEvent.keyDown(parentPopup, { key: 'ArrowRight' })
    await Promise.resolve()
    flush()

    expect(
      screen.getByRole('menuitem', { name: 'Sub first' }).getAttribute('data-highlighted'),
    ).toBe('')
  })

  it('closes submenu on ArrowLeft from inside submenu', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="sub-popup">
                      <Menu.Item>Sub first</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    const subPopup = screen.getByTestId('sub-popup')
    fireEvent.keyDown(subPopup, { key: 'ArrowLeft' })
    expect(screen.queryByTestId('sub-popup')).toBeNull()
  })

  it('opens submenu on pointer hover after delay by default', () => {
    vi.useFakeTimers()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger delay={100}>Hover Sub</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Hovered item</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const subTrigger = screen.getByRole('menuitem', { name: 'Hover Sub' })
    fireEvent.pointerEnter(subTrigger, { pointerType: 'mouse' })
    vi.advanceTimersByTime(50)
    expect(screen.queryByRole('menuitem', { name: 'Hovered item' })).toBeNull()

    vi.advanceTimersByTime(60)
    flush()
    expect(screen.getByRole('menuitem', { name: 'Hovered item' })).toBeTruthy()
  })

  it('does not open on hover when openOnHover is false', () => {
    vi.useFakeTimers()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger openOnHover={false} delay={0}>
                  Click Only
                </Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Sub item</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'Click Only' }), {
      pointerType: 'mouse',
    })
    vi.advanceTimersByTime(200)
    expect(screen.queryByRole('menuitem', { name: 'Sub item' })).toBeNull()
  })

  it('closes open submenu when hovering a sibling menu item', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Sibling</Menu.Item>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger delay={0}>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Sub item</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    expect(screen.getByRole('menuitem', { name: 'Sub item' })).toBeTruthy()

    fireEvent.pointerMove(screen.getByRole('menuitem', { name: 'Sibling' }), {
      pointerType: 'mouse',
    })
    expect(screen.queryByRole('menuitem', { name: 'Sub item' })).toBeNull()
  })

  it('closes entire menu tree when a submenu item is clicked', () => {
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
                      <Menu.Item>Leaf action</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Leaf action' }))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('supports custom label prop for keyboard typeahead', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Alpha</Menu.Item>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger label="Zebra Sub">More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Leaf</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const popup = screen.getByRole('menu')
    fireEvent.keyDown(popup, { key: 'z' })
    flush()
    expect(screen.getByRole('menuitem', { name: 'More' }).getAttribute('data-highlighted')).toBe('')
  })

  it('supports dynamic class callback reflecting open and highlighted state', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger class={(s) => `${s.open ? 'sub-open' : 'sub-closed'}`}>
                  Styled Sub
                </Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Leaf</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const subTrigger = screen.getByRole('menuitem', { name: 'Styled Sub' })
    expect(subTrigger.className).toBe('sub-closed')
    fireEvent.click(subTrigger)
    expect(subTrigger.className).toBe('sub-open')
  })

  it('sets aria-controls to submenu popup id when open', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup id="sub-pop-99">
                      <Menu.Item>Leaf</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const subTrigger = screen.getByRole('menuitem', { name: 'More' })
    fireEvent.click(subTrigger)
    expect(subTrigger.getAttribute('aria-controls')).toBe('sub-pop-99')
  })

  describe('prop: disabled', () => {
    it('prevents opening submenu on click when disabled', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger disabled>Disabled Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const subTrigger = screen.getByRole('menuitem', { name: 'Disabled Sub' })
      expect(subTrigger.getAttribute('aria-disabled')).toBe('true')
      expect(subTrigger.getAttribute('data-disabled')).toBe('')

      fireEvent.click(subTrigger)
      expect(screen.queryByRole('menuitem', { name: 'Leaf' })).toBeNull()
    })

    it('prevents opening submenu on hover when disabled', () => {
      vi.useFakeTimers()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger disabled delay={0}>
                    Disabled Sub
                  </Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Leaf</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'Disabled Sub' }), {
        pointerType: 'mouse',
      })
      vi.advanceTimersByTime(100)
      expect(screen.queryByRole('menuitem', { name: 'Leaf' })).toBeNull()
    })
  })
})
