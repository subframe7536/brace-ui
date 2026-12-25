import { render, screen } from '@solidjs/testing-library'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Select } from '../index'

function mockViewport(width: number, height: number) {
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    get: () => width,
  })
  Object.defineProperty(document.documentElement, 'clientHeight', {
    configurable: true,
    get: () => height,
  })
}

function restoreViewport() {
  Reflect.deleteProperty(document.documentElement, 'clientHeight')
  Reflect.deleteProperty(document.documentElement, 'clientWidth')
}

describe('Select.Positioner', () => {
  afterEach(() => {
    restoreViewport()
  })

  it('defaults to alignItemWithTrigger=true with fixed positioning and data-side="none" on positioner and popup', async () => {
    render(() => (
      <Select.Root defaultOpen defaultValue="b">
        <Select.Trigger
          data-testid="trigger"
          ref={(el) => {
            el.getBoundingClientRect = () => new DOMRect(100, 200, 160, 36)
          }}
        >
          <Select.Value
            data-testid="value"
            ref={(el) => {
              el.getBoundingClientRect = () => new DOMRect(112, 208, 80, 20)
            }}
          />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner
            data-testid="pos"
            ref={(el) => {
              el.getBoundingClientRect = () => new DOMRect(0, 0, 160, 80)
            }}
          >
            <Select.Popup data-testid="popup">
              <Select.List data-testid="list">
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
                <Select.Item value="b">
                  <Select.ItemText
                    data-testid="item-b-text"
                    ref={(el) => {
                      el.getBoundingClientRect = () => new DOMRect(28, 44, 80, 20)
                    }}
                  >
                    Beta
                  </Select.ItemText>
                </Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const pos = screen.getByTestId('pos')
    const popup = screen.getByTestId('popup')
    const list = screen.getByTestId('list')
    expect(pos.getAttribute('data-side')).toBe('none')
    expect(popup.getAttribute('data-side')).toBe('none')
    expect(pos.style.position).toBe('fixed')
    expect(list.style.maxHeight).toBe('100%')
    expect(list.style.overflowY).toBe('auto')

    await Promise.resolve()
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 25)
    })

    expect(pos.style.transform).toBe('none')
    // alignedLeft = positionerRect.left(0) + (valueRect.left(112) - textRect.left(28)) = 84px
    expect(pos.style.left).toBe('84px')
    // offsetY = textCenter(54) - valueCenterFromTrigger(18) = 36 -> top = triggerTop(200) - 36 = 164px
    expect(pos.style.top).toBe('164px')
  })

  it('measures alignItemWithTrigger in the unscaled coordinate space of a CSS-scaled trigger', async () => {
    render(() => (
      <Select.Root defaultOpen defaultValue="b">
        <Select.Trigger
          data-testid="trigger"
          style={{ width: '80px', height: '18px' }}
          ref={(el) => {
            // Rendered at 2x: the box is 80x18 but measures 160x36 on screen.
            Object.defineProperty(el, 'offsetWidth', { configurable: true, get: () => 80 })
            Object.defineProperty(el, 'offsetHeight', { configurable: true, get: () => 18 })
            el.getBoundingClientRect = () => new DOMRect(200, 200, 160, 36)
          }}
        >
          <Select.Value
            ref={(el) => {
              el.getBoundingClientRect = () => new DOMRect(112, 208, 80, 20)
            }}
          />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner
            data-testid="pos"
            ref={(el) => {
              el.getBoundingClientRect = () => new DOMRect(0, 0, 160, 80)
            }}
          >
            <Select.Popup>
              <Select.List>
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
                <Select.Item value="b">
                  <Select.ItemText
                    ref={(el) => {
                      el.getBoundingClientRect = () => new DOMRect(28, 44, 80, 20)
                    }}
                  >
                    Beta
                  </Select.ItemText>
                </Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const pos = screen.getByTestId('pos')
    await Promise.resolve()
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 25)
    })

    // Every rect is halved: alignedLeft = 0 + (56 - 14) = 42px. The unscaled computation
    // would give 84px.
    expect(pos.style.left).toBe('42px')
    // offsetY = textCenter(27) - valueCenterFromTrigger(9) = 18 -> top = triggerTop(100) - 18.
    expect(pos.style.top).toBe('82px')
  })

  it('aligns a lower selected item in a scrollable list directly over the trigger using top positioning', async () => {
    mockViewport(1200, 900)

    let posEl: HTMLElement | undefined
    render(() => (
      <Select.Root defaultOpen defaultValue="shanghai">
        <Select.Trigger
          data-testid="trigger"
          ref={(el) => {
            el.getBoundingClientRect = () => new DOMRect(400, 600, 240, 32)
          }}
        >
          <Select.Value
            data-testid="value"
            ref={(el) => {
              el.getBoundingClientRect = () => new DOMRect(409, 608, 160, 16)
            }}
          />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner
            data-testid="pos"
            ref={(el) => {
              posEl = el
              el.getBoundingClientRect = () => new DOMRect(0, 0, 260, 554)
            }}
          >
            <Select.Popup data-testid="popup">
              <Select.List
                data-testid="list"
                ref={(el) => {
                  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => 554 })
                  Object.defineProperty(el, 'clientHeight', {
                    configurable: true,
                    get: () => {
                      const h = Number.parseFloat(posEl?.style.height || '')
                      return Number.isFinite(h) ? Math.min(554, h) : 554
                    },
                  })
                }}
              >
                <Select.Item value="pago">
                  <Select.ItemText>UTC-11:00 — Pago Pago</Select.ItemText>
                </Select.Item>
                <Select.Item value="shanghai">
                  <Select.ItemText
                    ref={(el) => {
                      el.getBoundingClientRect = () => new DOMRect(28, 424, 160, 16)
                    }}
                  >
                    UTC+08:00 — Shanghai
                  </Select.ItemText>
                </Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    await Promise.resolve()
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 25)
    })

    const pos = screen.getByTestId('pos')
    const list = screen.getByTestId('list')
    // viewportHeight = 880, availableSpaceBeneathTrigger = 280, offsetY = 416, idealHeight = 706
    // isTopPositioned = true -> topOffset = 880 - 706 = 174px, height = 554px, scrollTop = 0
    expect(pos.style.top).toBe('174px')
    expect(pos.style.bottom).toBe('')
    expect(pos.style.height).toBe('554px')
    expect(list.scrollTop).toBe(0)
  })

  it('falls back to anchored positioning when WebKit is pinch-zoomed', async () => {
    mockViewport(1200, 900)
    const userAgent = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(
        'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
      )
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: {
        scale: 2,
        width: 1200,
        height: 900,
        offsetLeft: 0,
        offsetTop: 0,
        pageLeft: 0,
        pageTop: 0,
        addEventListener() {},
        removeEventListener() {},
      },
    })

    let posEl: HTMLElement | undefined
    render(() => (
      <Select.Root defaultOpen defaultValue="shanghai">
        <Select.Trigger
          data-testid="trigger"
          ref={(el) => {
            el.getBoundingClientRect = () => new DOMRect(400, 600, 240, 32)
          }}
        >
          <Select.Value
            data-testid="value"
            ref={(el) => {
              el.getBoundingClientRect = () => new DOMRect(409, 608, 160, 16)
            }}
          />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner
            data-testid="pos"
            ref={(el) => {
              posEl = el
              el.getBoundingClientRect = () => new DOMRect(0, 0, 260, 554)
            }}
          >
            <Select.Popup data-testid="popup">
              <Select.List
                data-testid="list"
                ref={(el) => {
                  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => 554 })
                  Object.defineProperty(el, 'clientHeight', {
                    configurable: true,
                    get: () => {
                      const h = Number.parseFloat(posEl?.style.height || '')
                      return Number.isFinite(h) ? Math.min(554, h) : 554
                    },
                  })
                }}
              >
                <Select.Item value="pago">
                  <Select.ItemText>UTC-11:00 — Pago Pago</Select.ItemText>
                </Select.Item>
                <Select.Item value="shanghai">
                  <Select.ItemText
                    ref={(el) => {
                      el.getBoundingClientRect = () => new DOMRect(28, 424, 160, 16)
                    }}
                  >
                    UTC+08:00 — Shanghai
                  </Select.ItemText>
                </Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    await Promise.resolve()
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 25)
    })

    try {
      const pos = screen.getByTestId('pos')
      expect(pos.style.height).toBe('')
      expect(pos.style.bottom).toBe('')
      expect(pos.getAttribute('data-side')).not.toBe('none')
    } finally {
      userAgent.mockRestore()
      Reflect.deleteProperty(window, 'visualViewport')
    }
  })

  it('anchors to bottom and scrolls when the list overflows beneath the trigger', async () => {
    mockViewport(1200, 900)

    let posEl: HTMLElement | undefined
    render(() => (
      <Select.Root defaultOpen defaultValue="mid">
        <Select.Trigger
          data-testid="trigger"
          ref={(el) => {
            el.getBoundingClientRect = () => new DOMRect(400, 400, 240, 32)
          }}
        >
          <Select.Value
            data-testid="value"
            ref={(el) => {
              el.getBoundingClientRect = () => new DOMRect(409, 408, 160, 16)
            }}
          />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner
            data-testid="pos"
            ref={(el) => {
              posEl = el
              el.getBoundingClientRect = () => new DOMRect(0, 0, 260, 1600)
            }}
          >
            <Select.Popup data-testid="popup">
              <Select.List
                data-testid="list"
                ref={(el) => {
                  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => 1600 })
                  Object.defineProperty(el, 'clientHeight', {
                    configurable: true,
                    get: () => {
                      const h = Number.parseFloat(posEl?.style.height || '')
                      return Number.isFinite(h) ? Math.min(1600, h) : 1600
                    },
                  })
                }}
              >
                <Select.Item value="mid">
                  <Select.ItemText
                    ref={(el) => {
                      el.getBoundingClientRect = () => new DOMRect(28, 808, 160, 16)
                    }}
                  >
                    Middle
                  </Select.ItemText>
                </Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    await Promise.resolve()
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 25)
    })

    const pos = screen.getByTestId('pos')
    const list = screen.getByTestId('list')
    // viewportHeight = 880, availableSpaceBeneathTrigger = 480, offsetY = 800, idealHeight = 1290
    // height = 880, scrollTop = 410, maxScrollTop = 720 -> isTopPositioned = false
    expect(pos.style.top).toBe('')
    expect(pos.style.bottom).toBe('0px')
    expect(pos.style.height).toBe('880px')
    expect(list.scrollTop).toBe(410)
  })

  it('grows a bottom-anchored popup as the list is scrolled', async () => {
    mockViewport(1200, 900)

    let posEl: HTMLElement | undefined
    render(() => (
      <Select.Root defaultOpen defaultValue="mid">
        <Select.Trigger
          data-testid="trigger"
          ref={(el) => {
            el.getBoundingClientRect = () => new DOMRect(400, 400, 240, 32)
          }}
        >
          <Select.Value
            data-testid="value"
            ref={(el) => {
              el.getBoundingClientRect = () => new DOMRect(409, 408, 160, 16)
            }}
          />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner
            data-testid="pos"
            ref={(el) => {
              posEl = el
              el.getBoundingClientRect = () =>
                new DOMRect(0, 0, 260, Number.parseFloat(el.style.height || '') || 600)
            }}
          >
            <Select.Popup data-testid="popup">
              <Select.List
                data-testid="list"
                ref={(el) => {
                  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => 1600 })
                  Object.defineProperty(el, 'clientHeight', {
                    configurable: true,
                    get: () => {
                      const h = Number.parseFloat(posEl?.style.height || '')
                      return Number.isFinite(h) ? Math.min(1600, h) : 1600
                    },
                  })
                }}
              >
                <Select.Item value="mid">
                  <Select.ItemText
                    ref={(el) => {
                      el.getBoundingClientRect = () => new DOMRect(28, 100, 160, 16)
                    }}
                  >
                    Middle
                  </Select.ItemText>
                </Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    await Promise.resolve()
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 25)
    })

    const pos = screen.getByTestId('pos')
    const list = screen.getByTestId('list')
    // availableSpaceBeneathTrigger = 480, offsetY = 92, idealHeight = 582 (< 880 viewport)
    expect(pos.style.bottom).toBe('0px')
    expect(pos.style.height).toBe('582px')
    expect(list.scrollTop).toBe(0)

    list.scrollTop = 200
    list.dispatchEvent(new Event('scroll'))

    // The scrolled distance is consumed as popup height and the list is re-pinned to the top.
    expect(pos.style.height).toBe('782px')
    expect(list.scrollTop).toBe(0)
  })

  it('exposes directional data-side, data-align, and positionMethod when alignItemWithTrigger={false}', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Choose" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner
            data-testid="pos"
            alignItemWithTrigger={false}
            side="top"
            align="start"
            sideOffset={8}
            alignOffset={4}
            collisionPadding={10}
            positionMethod="fixed"
          >
            <Select.Popup data-testid="popup">
              <Select.List data-testid="list">
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const pos = screen.getByTestId('pos')
    const popup = screen.getByTestId('popup')
    const list = screen.getByTestId('list')
    expect(pos.getAttribute('data-side')).toBe('top')
    expect(popup.getAttribute('data-side')).toBe('top')
    expect(pos.getAttribute('data-align')).toBe('start')
    expect(pos.style.position).toBe('fixed')
    expect(list.style.maxHeight).toBe('')
  })

  it('supports custom anchor, collisionAvoidance, collisionBoundary, sticky, arrowPadding, and disableAnchorTracking without leaking to DOM', () => {
    const customAnchor = document.createElement('div')
    document.body.append(customAnchor)

    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Choose" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner
            data-testid="pos"
            anchor={customAnchor}
            alignItemWithTrigger={false}
            collisionBoundary="clipping-ancestors"
            collisionAvoidance={{ side: 'flip', align: 'shift' }}
            arrowPadding={6}
            sticky
            disableAnchorTracking
          >
            <Select.Popup>
              <Select.Item value="a">
                <Select.ItemText>Alpha</Select.ItemText>
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.hasAttribute('alignItemWithTrigger')).toBe(false)
    expect(pos.hasAttribute('collisionAvoidance')).toBe(false)
    expect(pos.hasAttribute('collisionBoundary')).toBe(false)
    expect(pos.hasAttribute('disableAnchorTracking')).toBe(false)
    expect(pos.hasAttribute('arrowPadding')).toBe(false)
    expect(pos.hasAttribute('sticky')).toBe(false)
    expect(pos.style.position).toBe('absolute')
    customAnchor.remove()
  })
})

describe('select internal backdrop', () => {
  it('renders a backdrop before the positioner unless modal is false', () => {
    const view = render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner data-testid="positioner">
            <Select.Popup>
              <Select.Item value="a">A</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    const backdrop = screen.getByTestId('positioner').previousElementSibling as HTMLElement
    expect(backdrop.hasAttribute('data-base-ui-inert')).toBe(true)
    expect(backdrop.getAttribute('role')).toBe('presentation')
    view.unmount()

    render(() => (
      <Select.Root defaultOpen modal={false}>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner data-testid="positioner">
            <Select.Popup>
              <Select.Item value="a">A</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    expect(screen.getByTestId('positioner').previousElementSibling).toBeNull()
  })
})
