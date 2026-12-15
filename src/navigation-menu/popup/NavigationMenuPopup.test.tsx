import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, untrack } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { NavigationMenu } from '../index'

describe('<NavigationMenu.Popup />', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function installManualRaf() {
    let nextId = 1
    const callbacks = new Map<number, FrameRequestCallback>()
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = nextId++
      callbacks.set(id, cb)
      return id
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      callbacks.delete(id)
    })
    return {
      pendingCount() {
        return callbacks.size
      },
      step() {
        const batch = [...callbacks.entries()]
        callbacks.clear()
        for (const [, cb] of batch) {
          cb(performance.now())
        }
      },
      flushAll() {
        let guard = 0
        while (callbacks.size > 0 && guard++ < 20) {
          const batch = [...callbacks.entries()]
          callbacks.clear()
          for (const [, cb] of batch) {
            cb(performance.now())
          }
        }
      },
    }
  }

  function sizedPopup(
    sizes: Record<string, { width: number; height: number }> = {
      one: { width: 120, height: 80 },
      two: { width: 240, height: 160 },
      three: { width: 320, height: 200 },
    },
  ) {
    const [value, setValue] = createSignal<string | null>('one')
    let inFlightSize: { width: number; height: number } | null = null

    render(() => (
      <NavigationMenu.Root value={value()}>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>One</NavigationMenu.Trigger>
            <NavigationMenu.Content data-testid="content-one">One</NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Trigger>Two</NavigationMenu.Trigger>
            <NavigationMenu.Content data-testid="content-two">Two</NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="three">
            <NavigationMenu.Trigger>Three</NavigationMenu.Trigger>
            <NavigationMenu.Content data-testid="content-three">Three</NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal keepMounted>
          <NavigationMenu.Positioner data-testid="positioner">
            <NavigationMenu.Popup
              data-testid="popup"
              ref={(node) => {
                Object.defineProperties(node, {
                  offsetWidth: {
                    configurable: true,
                    get: () => {
                      const fixed = node.style.getPropertyValue('--popup-width')
                      if (fixed && fixed !== 'auto') {
                        return inFlightSize ? inFlightSize.width : Number.parseFloat(fixed)
                      }
                      const current = untrack(value)
                      return current ? (sizes[current]?.width ?? 0) : 0
                    },
                  },
                  offsetHeight: {
                    configurable: true,
                    get: () => {
                      const fixed = node.style.getPropertyValue('--popup-height')
                      if (fixed && fixed !== 'auto') {
                        return inFlightSize ? inFlightSize.height : Number.parseFloat(fixed)
                      }
                      const current = untrack(value)
                      return current ? (sizes[current]?.height ?? 0) : 0
                    },
                  },
                })
              }}
            >
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))
    return {
      popup: screen.getByTestId('popup'),
      positioner: screen.getByTestId('positioner'),
      setInFlightSize: (size: { width: number; height: number } | null) => {
        inFlightSize = size
      },
      change: (next: string | null) => {
        setValue(next)
        flush()
      },
    }
  }

  it('starts controlled switches at the previous panel dimensions', () => {
    const { change, popup, positioner } = sizedPopup()
    change('two')
    expect(popup.style.getPropertyValue('--popup-width')).toBe('120px')
    expect(popup.style.getPropertyValue('--popup-height')).toBe('80px')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe('240px')
    expect(positioner.style.getPropertyValue('--positioner-height')).toBe('160px')
  })

  it('starts interrupted A -> B -> C switches from the in-flight rendered size rather than B target size', async () => {
    const raf = installManualRaf()
    const { change, popup, positioner, setInFlightSize } = sizedPopup()

    // Settle panel A to auto sizing.
    raf.flushAll()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('auto')

    // Mock an active CSS size transition on the popup so B stays in-flight with fixed dimensions.
    let resolveBAnimation: (() => void) | undefined
    const bFinished = new Promise<void>((resolve) => {
      resolveBAnimation = resolve
    })
    let animations: Array<Animation> = [
      {
        effect: { getComputedTiming: () => ({ duration: 200 }) },
        finished: bFinished,
      } as unknown as Animation,
    ]
    popup.getAnimations = () => animations

    // Switch A -> B: popup starts at A (120x80), then rAF targets B (240x160).
    change('two')
    expect(popup.style.getPropertyValue('--popup-width')).toBe('120px')
    expect(popup.style.getPropertyValue('--popup-height')).toBe('80px')

    raf.step()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('240px')
    expect(popup.style.getPropertyValue('--popup-height')).toBe('160px')

    // Run animation check rAF so B's animation promise is now awaited.
    raf.step()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('240px')

    // Simulate popup mid-transition at 170x110 while B target is still 240x160.
    setInFlightSize({ width: 170, height: 110 })

    // Interrupt with switch B -> C: must start from in-flight 170x110, not target 240x160.
    change('three')
    expect(popup.style.getPropertyValue('--popup-width')).toBe('170px')
    expect(popup.style.getPropertyValue('--popup-height')).toBe('110px')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe('320px')
    expect(positioner.style.getPropertyValue('--positioner-height')).toBe('200px')

    // Resolving B's stale animation must NOT reset popup to auto while C is pending.
    resolveBAnimation?.()
    await Promise.resolve()
    await Promise.resolve()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('170px')

    // Now C finishes cleanly to target and then auto.
    setInFlightSize(null)
    animations = []
    raf.step()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('320px')
    expect(popup.style.getPropertyValue('--popup-height')).toBe('200px')
    raf.flushAll()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('auto')
  })

  it('cancels pending mutation resize work when a value switch occurs', async () => {
    const raf = installManualRaf()
    const sizes = {
      one: { width: 120, height: 80 },
      two: { width: 240, height: 160 },
      three: { width: 320, height: 200 },
    }
    const { change, popup, positioner, setInFlightSize } = sizedPopup(sizes)

    // Settle initial panel A to auto sizing, then establish a genuine in-flight A -> B transition.
    raf.flushAll()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('auto')

    let animations: Array<Animation> = [
      {
        effect: { getComputedTiming: () => ({ duration: 200 }) },
        finished: new Promise<void>(() => {}),
      } as unknown as Animation,
    ]
    popup.getAnimations = () => animations

    change('two')
    raf.step()
    raf.step()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('240px')
    expect(popup.style.getPropertyValue('--popup-height')).toBe('160px')

    // Mutate panel B while the popup is mid-transition at 170x110 so handleInterruptedMutationResize runs.
    setInFlightSize({ width: 170, height: 110 })
    const contentTwo = screen.getByTestId('content-two')
    sizes.two = { width: 185, height: 95 }
    contentTwo.append(document.createTextNode(' updated'))
    await Promise.resolve()

    expect(popup.style.getPropertyValue('--popup-width')).toBe('170px')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe('170px')
    expect(raf.pendingCount()).toBeGreaterThan(0)

    // Advance outer mutationFrame into the nested inner mutationFrame (still pending).
    raf.step()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('170px')
    expect(raf.pendingCount()).toBeGreaterThan(0)

    // Switch value to panel C while inner mutationFrame is pending; stale mutation work must be canceled.
    change('three')
    expect(popup.style.getPropertyValue('--popup-width')).toBe('170px')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe('320px')
    expect(positioner.style.getPropertyValue('--positioner-height')).toBe('200px')

    // Flushing all frames settles to auto with panel C's dimensions (never panel B's mutated 185x95).
    setInFlightSize(null)
    animations = []
    raf.flushAll()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('auto')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe('320px')
    expect(positioner.style.getPropertyValue('--positioner-height')).toBe('200px')
  })

  it('cancels pending mutation resize work when the window resizes', async () => {
    const raf = installManualRaf()
    const sizes = {
      one: { width: 120, height: 80 },
      two: { width: 240, height: 160 },
      three: { width: 320, height: 200 },
    }
    const { change, popup, positioner, setInFlightSize } = sizedPopup(sizes)

    // Settle initial panel A to auto sizing, then establish an in-flight A -> B fixed-size transition.
    raf.flushAll()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('auto')

    let animations: Array<Animation> = [
      {
        effect: { getComputedTiming: () => ({ duration: 200 }) },
        finished: new Promise<void>(() => {}),
      } as unknown as Animation,
    ]
    popup.getAnimations = () => animations

    change('two')
    raf.step()
    raf.step()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('240px')

    // Mutate panel B while in-flight at 170x110 so handleInterruptedMutationResize queues mutationFrame.
    setInFlightSize({ width: 170, height: 110 })
    const contentTwo = screen.getByTestId('content-two')
    sizes.two = { width: 190, height: 115 }
    contentTwo.append(document.createTextNode(' mutated'))
    await Promise.resolve()

    expect(popup.style.getPropertyValue('--popup-width')).toBe('170px')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe('170px')
    expect(raf.pendingCount()).toBeGreaterThan(0)

    // Step into the nested mutationFrame, then trigger window resize while it is pending.
    raf.step()
    expect(raf.pendingCount()).toBeGreaterThan(0)

    setInFlightSize(null)
    animations = []
    sizes.two = { width: 210, height: 130 }
    fireEvent(window, new Event('resize'))

    raf.flushAll()
    expect(popup.style.getPropertyValue('--popup-width')).toBe('auto')
    expect(popup.style.getPropertyValue('--popup-height')).toBe('auto')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe('210px')
    expect(positioner.style.getPropertyValue('--positioner-height')).toBe('130px')
  })

  it('does not reuse a closed panel size on keepMounted reopen', () => {
    const { change, popup, positioner } = sizedPopup()
    change(null)
    change('two')
    expect(popup.style.getPropertyValue('--popup-width')).toBe('240px')
    expect(popup.style.getPropertyValue('--popup-height')).toBe('160px')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe('240px')
    expect(positioner.style.getPropertyValue('--positioner-height')).toBe('160px')
  })

  it('renders a nav element with data-open, side, and align attributes', () => {
    let popupRef: HTMLElement | undefined
    render(() => (
      <NavigationMenu.Root value="test">
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner side="bottom" align="center">
            <NavigationMenu.Popup
              data-testid="popup"
              ref={(el) => {
                popupRef = el
              }}
              class={(state) => (state.open ? 'popup-open' : 'popup-closed')}
            />
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.tagName).toBe('NAV')
    expect(popupRef).toBe(popup)
    expect(popup.getAttribute('tabindex')).toBe('-1')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-side')).toBe('bottom')
    expect(popup.getAttribute('data-align')).toBe('center')
    expect(popup.className).toContain('popup-open')
  })
})
