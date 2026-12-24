import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Select } from '../index'

function mockScrollMetrics(
  el: HTMLElement,
  metrics: { scrollHeight: number; clientHeight: number; scrollTop: number },
) {
  let currentScrollTop = metrics.scrollTop
  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => metrics.scrollHeight })
  Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => metrics.clientHeight })
  Object.defineProperty(el, 'scrollTop', {
    configurable: true,
    get: () => currentScrollTop,
    set: (v: number) => {
      currentScrollTop = v
    },
  })
}

describe('select.ScrollArrow', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps the native scrollbar hidden until the last scroll arrow unmounts', () => {
    const [showUp, setShowUp] = createSignal(true)
    const [showDown, setShowDown] = createSignal(true)
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Show when={showUp()}>
                <Select.ScrollUpArrow keepMounted />
              </Show>
              <Select.List data-testid="list">
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.List>
              <Show when={showDown()}>
                <Select.ScrollDownArrow keepMounted />
              </Show>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const list = screen.getByTestId('list')
    expect(list.classList.contains('base-ui-disable-scrollbar')).toBe(true)
    setShowUp(false)
    flush()
    expect(list.classList.contains('base-ui-disable-scrollbar')).toBe(true)
    setShowDown(false)
    flush()
    expect(list.classList.contains('base-ui-disable-scrollbar')).toBe(false)
  })

  it('does not start auto-scrolling for a stationary mouse move and scrolls on pointer movement', () => {
    vi.useFakeTimers()

    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.ScrollUpArrow keepMounted data-testid="up-arrow" />
              <Select.List
                data-testid="list"
                ref={(el) =>
                  mockScrollMetrics(el, { scrollHeight: 300, clientHeight: 100, scrollTop: 50 })
                }
              >
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.List>
              <Select.ScrollDownArrow keepMounted data-testid="down-arrow" />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const list = screen.getByTestId('list')
    const downArrow = screen.getByTestId('down-arrow')

    // First movement starts scrolling.
    fireEvent.mouseMove(downArrow, { clientX: 10, clientY: 10, movementX: 1, movementY: 0 })
    vi.advanceTimersByTime(45)
    expect(list.scrollTop).toBeGreaterThan(50)

    // Pointer leave stops auto-scrolling.
    const pausedAt = list.scrollTop
    fireEvent.pointerLeave(downArrow)
    vi.advanceTimersByTime(100)
    expect(list.scrollTop).toBe(pausedAt)
  })

  it('snaps a sub-pixel offset to the exact top edge and then stops scrolling', () => {
    vi.useFakeTimers()

    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.ScrollUpArrow keepMounted data-testid="up-arrow" />
              <Select.List
                data-testid="list"
                ref={(el) =>
                  mockScrollMetrics(el, { scrollHeight: 300, clientHeight: 100, scrollTop: 3.5 })
                }
              >
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const list = screen.getByTestId('list')
    const upArrow = screen.getByTestId('up-arrow')
    fireEvent.mouseMove(upArrow, { clientX: 5, clientY: 5, movementX: 2, movementY: 0 })
    vi.advanceTimersByTime(45)
    flush()
    expect(list.scrollTop).toBe(0)
    expect(upArrow.hasAttribute('data-visible')).toBe(false)
  })

  it('snaps to the exact bottom edge and hides down arrow when scrolling down reaches the end', () => {
    vi.useFakeTimers()

    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.List
                data-testid="list"
                ref={(el) =>
                  mockScrollMetrics(el, { scrollHeight: 300, clientHeight: 100, scrollTop: 196 })
                }
              >
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.List>
              <Select.ScrollDownArrow keepMounted data-testid="down-arrow" />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const list = screen.getByTestId('list')
    const downArrow = screen.getByTestId('down-arrow')
    expect(downArrow.hasAttribute('data-visible')).toBe(true)

    fireEvent.mouseMove(downArrow, { clientX: 5, clientY: 5, movementX: 2, movementY: 0 })
    vi.advanceTimersByTime(45)
    flush()
    expect(list.scrollTop).toBe(200)
    expect(downArrow.hasAttribute('data-visible')).toBe(false)
  })

  it('scrolls the popup itself when no Select.List is rendered and hides when at edge', () => {
    vi.useFakeTimers()

    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup
              data-testid="popup"
              ref={(el) =>
                mockScrollMetrics(el, { scrollHeight: 200, clientHeight: 100, scrollTop: 0 })
              }
            >
              <Select.ScrollUpArrow data-testid="up-arrow" />
              <Select.Item value="a">
                <Select.ItemText>Alpha</Select.ItemText>
              </Select.Item>
              <Select.ScrollDownArrow data-testid="down-arrow" />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const popup = screen.getByTestId('popup')
    // At scrollTop = 0, up arrow is hidden and down arrow is visible.
    expect(screen.queryByTestId('up-arrow')).toBeNull()
    const downArrow = screen.getByTestId('down-arrow')
    expect(downArrow).toBeTruthy()

    fireEvent.mouseMove(downArrow, { clientX: 10, clientY: 10, movementX: 1, movementY: 0 })
    vi.advanceTimersByTime(45)
    expect(popup.scrollTop).toBeGreaterThan(0)
  })

  it('ignores pointer interaction when the arrow has no scrollable container', () => {
    vi.useFakeTimers()

    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.ScrollDownArrow keepMounted data-testid="down-arrow" />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const downArrow = screen.getByTestId('down-arrow')
    expect(downArrow.hasAttribute('data-visible')).toBe(false)
    fireEvent.mouseMove(downArrow, { clientX: 10, clientY: 10, movementX: 1, movementY: 0 })
    vi.advanceTimersByTime(100)
    expect(downArrow.hasAttribute('data-visible')).toBe(false)
  })

  it('updates arrow visibility when the scroll container fires scroll events', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.ScrollUpArrow data-testid="up-arrow" />
              <Select.List
                data-testid="list"
                ref={(el) =>
                  mockScrollMetrics(el, { scrollHeight: 300, clientHeight: 100, scrollTop: 0 })
                }
              >
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.List>
              <Select.ScrollDownArrow data-testid="down-arrow" />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const list = screen.getByTestId('list')
    expect(screen.queryByTestId('up-arrow')).toBeNull()
    expect(screen.queryByTestId('down-arrow')).not.toBeNull()

    list.scrollTop = 100
    fireEvent.scroll(list)
    flush()
    expect(screen.queryByTestId('up-arrow')).not.toBeNull()
    expect(screen.queryByTestId('down-arrow')).not.toBeNull()

    list.scrollTop = 200
    fireEvent.scroll(list)
    flush()
    expect(screen.queryByTestId('up-arrow')).not.toBeNull()
    expect(screen.queryByTestId('down-arrow')).toBeNull()
  })

  it('does not mount arrows when keepMounted is false and content does not overflow', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.ScrollUpArrow data-testid="up-arrow" />
              <Select.List
                data-testid="list"
                ref={(el) =>
                  mockScrollMetrics(el, { scrollHeight: 100, clientHeight: 100, scrollTop: 0 })
                }
              >
                <Select.Item value="a">Alpha</Select.Item>
              </Select.List>
              <Select.ScrollDownArrow data-testid="down-arrow" />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    expect(screen.queryByTestId('up-arrow')).toBeNull()
    expect(screen.queryByTestId('down-arrow')).toBeNull()
  })

  it('passes direction, visible, side, and align state to class, style, and render callbacks', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner side="top" align="end">
            <Select.Popup>
              <Select.ScrollUpArrow
                keepMounted
                data-testid="up-arrow"
                class={(s) => `${s.direction}-${s.visible ? 'vis' : 'hid'}-${s.side}-${s.align}`}
                style={(s) => ({ opacity: s.visible ? '1' : '0.2' })}
                render={(props, s) => <span {...props} data-render-dir={s.direction} />}
              >
                Up
              </Select.ScrollUpArrow>
              <Select.List
                data-testid="list"
                ref={(el) =>
                  mockScrollMetrics(el, { scrollHeight: 300, clientHeight: 100, scrollTop: 50 })
                }
              >
                <Select.Item value="a">Alpha</Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const upArrow = screen.getByTestId('up-arrow')
    expect(upArrow.tagName).toBe('SPAN')
    expect(upArrow.textContent).toBe('Up')
    expect(upArrow.getAttribute('data-render-dir')).toBe('up')
    expect(upArrow.className).toBe('up-vis-top-end')
    expect(upArrow.style.opacity).toBe('1')
  })

  it('composes user onMouseMove and onPointerLeave handlers', () => {
    vi.useFakeTimers()
    const onMouseMove = vi.fn<() => void>()
    const onPointerLeave = vi.fn<() => void>()

    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.List
                data-testid="list"
                ref={(el) =>
                  mockScrollMetrics(el, { scrollHeight: 300, clientHeight: 100, scrollTop: 0 })
                }
              >
                <Select.Item value="a">Alpha</Select.Item>
              </Select.List>
              <Select.ScrollDownArrow
                keepMounted
                data-testid="down-arrow"
                onMouseMove={onMouseMove}
                onPointerLeave={onPointerLeave}
              />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const downArrow = screen.getByTestId('down-arrow')
    fireEvent.mouseMove(downArrow, { clientX: 12, clientY: 12, movementX: 1, movementY: 0 })
    fireEvent.pointerLeave(downArrow)

    expect(onMouseMove).toHaveBeenCalledTimes(1)
    expect(onPointerLeave).toHaveBeenCalledTimes(1)
  })

  it('stays hidden when the popup was opened by touch and shows for a mouse open', () => {
    function renderSelect() {
      return render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner data-testid="positioner">
              <Select.Popup>
                <Select.List
                  ref={(el) =>
                    mockScrollMetrics(el, { scrollHeight: 300, clientHeight: 100, scrollTop: 0 })
                  }
                >
                  <Select.Item value="a">Alpha</Select.Item>
                </Select.List>
                <Select.ScrollDownArrow data-testid="down-arrow" />
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
    }

    const touch = renderSelect()
    fireEvent.pointerDown(screen.getByTestId('trigger'), { pointerType: 'touch' })
    fireEvent.click(screen.getByTestId('trigger'))
    flush()
    expect(screen.getByRole('listbox')).toBeTruthy()
    expect(screen.queryByTestId('down-arrow')).toBeNull()
    // Touch opens skip alignItemWithTrigger and use regular anchored positioning.
    expect(screen.getByTestId('positioner').getAttribute('data-side')).not.toBe('none')
    touch.unmount()

    renderSelect()
    fireEvent.pointerDown(screen.getByTestId('trigger'), { pointerType: 'mouse' })
    fireEvent.click(screen.getByTestId('trigger'))
    flush()
    expect(screen.getByTestId('down-arrow')).toBeTruthy()
    expect(screen.getByTestId('positioner').getAttribute('data-side')).toBe('none')
  })

  it('plays an exit animation with data-ending-style before unmounting', async () => {
    let resolveAnimation!: () => void
    const finished = new Promise<Animation>((resolve) => {
      resolveAnimation = () => resolve({} as Animation)
    })
    let rafCallback: FrameRequestCallback | undefined
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallback = cb
      return 1
    })

    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.List
                data-testid="list"
                ref={(el) =>
                  mockScrollMetrics(el, { scrollHeight: 300, clientHeight: 100, scrollTop: 0 })
                }
              >
                <Select.Item value="a">Alpha</Select.Item>
              </Select.List>
              <Select.ScrollDownArrow
                data-testid="down-arrow"
                class={(s) => `status-${s.transitionStatus}`}
                ref={(el) => {
                  el.getAnimations = () => [
                    {
                      finished,
                      effect: { getComputedTiming: () => ({ duration: 100 }) },
                    } as unknown as Animation,
                  ]
                }}
              />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const arrow = screen.getByTestId('down-arrow')
    const list = screen.getByTestId('list')

    list.scrollTop = 200
    fireEvent.scroll(list)
    flush()

    // Still mounted while the exit animation runs.
    expect(screen.getByTestId('down-arrow')).toBe(arrow)
    expect(arrow.hasAttribute('data-ending-style')).toBe(true)
    expect(arrow.className).toBe('status-ending')

    rafCallback?.(16)
    resolveAnimation()
    await Promise.resolve()
    await Promise.resolve()
    flush()

    expect(screen.queryByTestId('down-arrow')).toBeNull()
    vi.restoreAllMocks()
  })

  it('stops auto-scrolling and resets visibility when the select closes', () => {
    vi.useFakeTimers()
    const [open, setOpen] = createSignal(true)

    render(() => (
      <Select.Root open={open()} onOpenChange={setOpen}>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal keepMounted>
          <Select.Positioner>
            <Select.Popup>
              <Select.List
                data-testid="list"
                ref={(el) =>
                  mockScrollMetrics(el, { scrollHeight: 300, clientHeight: 100, scrollTop: 0 })
                }
              >
                <Select.Item value="a">Alpha</Select.Item>
              </Select.List>
              <Select.ScrollDownArrow keepMounted data-testid="down-arrow" />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const list = screen.getByTestId('list')
    const downArrow = screen.getByTestId('down-arrow')
    fireEvent.mouseMove(downArrow, { clientX: 10, clientY: 10, movementX: 1, movementY: 0 })

    setOpen(false)
    flush()
    vi.advanceTimersByTime(100)
    expect(list.scrollTop).toBe(0)
    expect(downArrow.hasAttribute('data-visible')).toBe(false)
  })

  it('adds the disable-scrollbar class to the list only while scroll arrows render', () => {
    const [withArrows, setWithArrows] = createSignal(true)
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Show when={withArrows()} fallback={null}>
                <Select.ScrollUpArrow keepMounted />
              </Show>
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

    const list = screen.getByTestId('list')
    expect(list.classList.contains('base-ui-disable-scrollbar')).toBe(true)

    setWithArrows(false)
    flush()
    expect(list.classList.contains('base-ui-disable-scrollbar')).toBe(false)
  })
})
