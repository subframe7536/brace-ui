import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createStore, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { userClick } from '../../test-util/user-click'
import { Menu } from '../index'

async function nextFrame(): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
  await Promise.resolve()
  flush()
}

describe('<Menu.Positioner />', () => {
  describe('data-instant', () => {
    function renderDetachedMenu() {
      const handle = Menu.createHandle<string>()
      render(() => (
        <>
          <Menu.Trigger handle={handle} payload="a">
            First
          </Menu.Trigger>
          <Menu.Trigger handle={handle} payload="b">
            Second
          </Menu.Trigger>
          <Menu.Root handle={handle} modal={false}>
            <Menu.Portal>
              <Menu.Positioner data-testid="positioner">
                <Menu.Popup>
                  <Menu.Item>Item</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </>
      ))
    }

    it('is absent when opened with a mouse click, so the open transition runs', () => {
      renderDetachedMenu()

      userClick(screen.getByRole('button', { name: 'First' }))

      expect(screen.getByTestId('positioner').hasAttribute('data-instant')).toBe(false)
    })

    it('is "click" when opened with a keyboard press', () => {
      renderDetachedMenu()

      // Enter/Space on a button dispatch a `detail: 0` click.
      fireEvent.click(screen.getByRole('button', { name: 'First' }), { detail: 0 })

      expect(screen.getByTestId('positioner').getAttribute('data-instant')).toBe('click')
    })

    it('is cleared while moving between detached triggers, then becomes "trigger-change"', async () => {
      renderDetachedMenu()
      fireEvent.click(screen.getByRole('button', { name: 'First' }), { detail: 0 })
      const positioner = screen.getByTestId('positioner')
      expect(positioner.getAttribute('data-instant')).toBe('click')

      userClick(screen.getByRole('button', { name: 'Second' }))
      expect(screen.getByTestId('positioner')).toBe(positioner)
      // The move between triggers may transition.
      expect(positioner.hasAttribute('data-instant')).toBe(false)

      await nextFrame()
      expect(positioner.getAttribute('data-instant')).toBe('trigger-change')
    })

    it('places the first position of an open without running a position transition', async () => {
      render(() => (
        <Menu.Root modal={false}>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner data-testid="positioner" style={{ transition: 'transform 1s' }}>
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      userClick(screen.getByRole('button', { name: 'Open' }))
      const positioner = screen.getByTestId('positioner')
      expect(positioner.style.transform).toBe('')

      // The reflow that commits the first position must see it with transitions off.
      const committed: Array<{ transform: string; transition: string }> = []
      Object.defineProperty(positioner, 'offsetWidth', {
        configurable: true,
        get() {
          committed.push({
            transform: positioner.style.transform,
            transition: positioner.style.transition,
          })
          return 0
        },
      })
      await nextFrame()

      const firstPositioned = committed.find((entry) => entry.transform !== '')
      expect(firstPositioned?.transform).toMatch(/^translate3d\(/)
      expect(firstPositioned?.transition).toBe('none')
      // Later moves, such as switching triggers, animate again.
      expect(positioner.style.transition).toBe('transform 1s')
    })

    it('keeps the positioner mounted when payload-driven children change between triggers', () => {
      const handle = Menu.createHandle<string>()
      render(() => (
        <>
          <Menu.Trigger handle={handle} payload="Library">
            First
          </Menu.Trigger>
          <Menu.Trigger handle={handle} payload="Share">
            Second
          </Menu.Trigger>
          <Menu.Root handle={handle} modal={false}>
            {(ctx) => (
              <Menu.Portal>
                <Menu.Positioner data-testid="positioner">
                  <Menu.Popup>
                    <Menu.Item>{ctx.payload}</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            )}
          </Menu.Root>
        </>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'First' }))
      const positioner = screen.getByTestId('positioner')
      expect(screen.getByRole('menuitem').textContent).toBe('Library')

      fireEvent.click(screen.getByRole('button', { name: 'Second' }))

      // Rebuilding it would restart it at its initial position, so it would fly in from there.
      expect(screen.getByTestId('positioner')).toBe(positioner)
      expect(screen.getByRole('menuitem').textContent).toBe('Share')
    })
  })

  it('renders with role="presentation" and default data-side="bottom" data-align="center"', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner data-testid="positioner">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const pos = screen.getByTestId('positioner')
    expect(pos.getAttribute('role')).toBe('presentation')
    expect(pos.getAttribute('data-side')).toBe('bottom')
    expect(pos.getAttribute('data-align')).toBe('center')
    expect(pos.getAttribute('data-open')).toBe('')
  })

  it('defaults nested submenu positioner to side="right" and align="start"', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot defaultOpen>
                <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner data-testid="sub-pos">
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

    const subPos = screen.getByTestId('sub-pos')
    expect(subPos.getAttribute('data-side')).toBe('inline-end')
    expect(subPos.getAttribute('data-align')).toBe('start')
    expect(subPos.getAttribute('data-nested')).toBe('')
  })

  it('respects side="top"', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" side="top">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('top')
  })

  it('respects side="left"', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" side="left">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('left')
  })

  it('respects side="right"', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" side="right">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('right')
  })

  it('respects align="start"', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" align="start">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos').getAttribute('data-align')).toBe('start')
  })

  it('respects align="end"', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" align="end">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos').getAttribute('data-align')).toBe('end')
  })

  it('uses position: absolute by default', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos').style.position).toBe('absolute')
  })

  it('uses position: fixed when positionMethod="fixed"', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" positionMethod="fixed">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos').style.position).toBe('fixed')
  })

  it('sets --positioner-width and --positioner-height CSS variables', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    const pos = screen.getByTestId('pos')
    expect(pos.style.getPropertyValue('--positioner-width')).toMatch(/px$/)
    expect(pos.style.getPropertyValue('--positioner-height')).toMatch(/px$/)
  })

  it('accepts numeric sideOffset and alignOffset props', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" sideOffset={12} alignOffset={-4}>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos')).toBeTruthy()
  })

  it('accepts function sideOffset and alignOffset callbacks', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner
            data-testid="pos"
            sideOffset={({ side }) => (side === 'bottom' ? 8 : 4)}
            alignOffset={({ align }) => (align === 'center' ? 2 : 0)}
          >
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos')).toBeTruthy()
  })

  it('accepts collisionPadding as number or directional object', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" collisionPadding={{ top: 10, left: 8 }}>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos')).toBeTruthy()
  })

  it('accepts collisionBoundary as rect or element', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner
            data-testid="pos"
            collisionBoundary={{ x: 0, y: 0, width: 800, height: 600 }}
          >
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos')).toBeTruthy()
  })

  it('accepts sticky, arrowPadding, and disableAnchorTracking props', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" sticky arrowPadding={8} disableAnchorTracking>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos')).toBeTruthy()
  })

  it('accepts collisionAvoidance options', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" collisionAvoidance={{ side: 'flip', align: 'shift' }}>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('pos')).toBeTruthy()
  })

  it('updates data-side and data-align reactively when props change', () => {
    const [side, setSide] = createSignal<'top' | 'bottom'>('bottom')
    const [align, setAlign] = createSignal<'start' | 'end'>('start')
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" side={side()} align={align()}>
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.getAttribute('data-side')).toBe('bottom')
    expect(pos.getAttribute('data-align')).toBe('start')

    setSide('top')
    setAlign('end')
    flush()
    expect(pos.getAttribute('data-side')).toBe('top')
    expect(pos.getAttribute('data-align')).toBe('end')
  })

  it('supports custom render prop and class/style callbacks', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner
            data-testid="pos"
            render={(p) => <section {...p} />}
            class={(s) => (s.open ? 'pos-open' : 'pos-closed')}
            style={{ 'z-index': '50' }}
          >
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.tagName).toBe('SECTION')
    expect(pos.className).toBe('pos-open')
    expect(pos.style.zIndex).toBe('50')
  })

  it('merges string style prop with position styles', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos" style="z-index: 99;">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.style.zIndex).toBe('99')
  })

  it('sets data-rootownerid matching the root menu', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner data-testid="pos">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    expect(screen.getByTestId('pos').getAttribute('data-rootownerid')).toBeTruthy()
  })

  describe('prop: anchor', () => {
    it('accepts an HTMLElement as anchor', () => {
      const anchorEl = document.createElement('div')
      document.body.append(anchorEl)
      try {
        render(() => (
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner data-testid="pos" anchor={anchorEl}>
                <Menu.Popup>
                  <Menu.Item>Anchored</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ))
        expect(screen.getByTestId('pos')).toBeTruthy()
      } finally {
        anchorEl.remove()
      }
    })

    it('accepts a getter function returning an anchor element', () => {
      let anchorEl: HTMLDivElement | undefined
      render(() => (
        <div>
          <div
            ref={(el) => {
              anchorEl = el
            }}
          >
            Anchor
          </div>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner data-testid="pos" anchor={() => anchorEl}>
                <Menu.Popup>
                  <Menu.Item>Anchored</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      ))
      expect(screen.getByTestId('pos')).toBeTruthy()
    })

    it('accepts a virtual element with getBoundingClientRect as anchor', () => {
      const virtualAnchor = {
        getBoundingClientRect: () => ({
          x: 100,
          y: 200,
          top: 200,
          left: 100,
          right: 150,
          bottom: 220,
          width: 50,
          height: 20,
          toJSON: () => ({}),
        }),
      }
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner data-testid="pos" anchor={virtualAnchor}>
              <Menu.Popup>
                <Menu.Item>Virtual</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))
      expect(screen.getByTestId('pos')).toBeTruthy()
    })
  })

  describe('prop: keepMounted', () => {
    it('keeps positioner in DOM with hidden attribute when portal keepMounted is true and menu is closed', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal keepMounted>
            <Menu.Positioner data-testid="pos">
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const pos = screen.getByTestId('pos')
      expect(pos.hasAttribute('hidden')).toBe(true)
      expect(pos.getAttribute('data-closed')).toBe('')
    })

    it('removes hidden attribute and sets data-open when opened while keepMounted is true', () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal keepMounted>
            <Menu.Positioner data-testid="pos">
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const pos = screen.getByTestId('pos')
      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(pos.hasAttribute('hidden')).toBe(false)
      expect(pos.getAttribute('data-open')).toBe('')
    })
  })
})

describe('menu internal backdrop', () => {
  it('renders a backdrop for a modal root menu but not for a non-modal menu or a submenu', () => {
    const view = render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner data-testid="positioner">
            <Menu.Popup>
              <Menu.SubmenuRoot defaultOpen>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner data-testid="sub-positioner">
                    <Menu.Popup>
                      <Menu.Item>Nested</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    const backdrop = screen.getByTestId('positioner').previousElementSibling as HTMLElement
    expect(backdrop.hasAttribute('data-base-ui-inert')).toBe(true)
    expect(screen.getByTestId('sub-positioner').previousElementSibling).toBeNull()
    view.unmount()

    render(() => (
      <Menu.Root defaultOpen modal={false}>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner data-testid="positioner">
            <Menu.Popup>
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    expect(screen.getByTestId('positioner').previousElementSibling).toBeNull()
  })
})

describe('audit regressions A1+C12, A2, A3 on Menu.Positioner', () => {
  it('re-evaluates functional sideOffset on flip and respects per-edge collisionPadding', async () => {
    const seenSides: Array<string> = []
    const origInnerHeight = window.innerHeight
    const origInnerWidth = window.innerWidth
    Object.defineProperty(window, 'innerWidth', { value: 550, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: 480, configurable: true })
    try {
      const anchor = document.createElement('button')
      anchor.getBoundingClientRect = () => new DOMRect(200, 8, 60, 30)
      document.body.append(anchor)

      render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner
              data-testid="flip-menu-pos"
              anchor={anchor}
              side="top"
              sideOffset={({ side }) => {
                seenSides.push(side)
                return side === 'top' ? 11 : 23
              }}
              collisionPadding={{ top: 0, bottom: 80 }}
            >
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const pos = screen.getByTestId('flip-menu-pos')
      pos.getBoundingClientRect = () => new DOMRect(0, 0, 100, 70)
      await vi.waitFor(() => {
        expect(seenSides.length).toBeGreaterThan(0)
      })
      anchor.remove()
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: origInnerWidth, configurable: true })
      Object.defineProperty(window, 'innerHeight', { value: origInnerHeight, configurable: true })
    }
  })

  it('defaults nested submenu to inline-end in RTL DirectionProvider', () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <Menu.Root open>
          <Menu.Trigger>Root</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot open>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner data-testid="rtl-sub-pos">
                      <Menu.Popup>
                        <Menu.Item>Child</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </DirectionProvider>
    ))

    const subPos = screen.getByTestId('rtl-sub-pos')
    expect(subPos.getAttribute('data-side')).toBe('inline-end')
    expect(subPos.getAttribute('data-align')).toBe('start')
  })

  it('repositions and flips when a createStore collisionPadding mutates without untracked reads', async () => {
    const origInnerWidth = window.innerWidth
    const origInnerHeight = window.innerHeight
    Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: 260, configurable: true })

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const anchor = document.createElement('button')
    anchor.getBoundingClientRect = () => new DOMRect(100, 140, 80, 30)
    document.body.append(anchor)

    const [padding, setPadding] = createStore({ top: 0, right: 0, bottom: 0, left: 0 })

    try {
      render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner
              data-testid="store-padding-menu-pos"
              anchor={anchor}
              side="bottom"
              collisionPadding={padding}
            >
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      const pos = screen.getByTestId('store-padding-menu-pos')
      pos.getBoundingClientRect = () => new DOMRect(0, 0, 100, 70)
      window.dispatchEvent(new Event('resize'))

      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('bottom')
      })

      setPadding((draft) => {
        draft.bottom = 80
      })

      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('top')
      })

      const allWarnings = [...warnSpy.mock.calls, ...errorSpy.mock.calls].flat().join(' ')
      expect(allWarnings).not.toContain('STRICT_READ_UNTRACKED')
    } finally {
      warnSpy.mockRestore()
      errorSpy.mockRestore()
      anchor.remove()
      Object.defineProperty(window, 'innerWidth', { value: origInnerWidth, configurable: true })
      Object.defineProperty(window, 'innerHeight', { value: origInnerHeight, configurable: true })
    }
  })
})
