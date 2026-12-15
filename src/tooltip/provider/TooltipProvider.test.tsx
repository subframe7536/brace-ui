import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, For, Show } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Tooltip } from '../index'
import { OPEN_DELAY } from '../utils/constants'

describe('<Tooltip.Provider />', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('prop: delay', () => {
    it('waits for the delay before showing the tooltip', () => {
      render(() => (
        <Tooltip.Provider delay={10_000}>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseMove(trigger)

      expect(screen.queryByText('Content')).toBeNull()

      vi.advanceTimersByTime(1000)
      flush()
      expect(screen.queryByText('Content')).toBeNull()

      vi.advanceTimersByTime(9000)
      flush()
      expect(screen.queryByText('Content')).not.toBeNull()
    })

    it('respects delay=0', () => {
      render(() => (
        <Tooltip.Provider delay={0}>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseMove(trigger)

      expect(screen.queryByText('Content')).not.toBeNull()
    })

    it('respects trigger delay prop over provider delay prop', () => {
      render(() => (
        <Tooltip.Provider delay={10}>
          <Tooltip.Root>
            <Tooltip.Trigger delay={100}>Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.mouseEnter(trigger)
      fireEvent.mouseMove(trigger)

      expect(screen.queryByText('Content')).toBeNull()

      vi.advanceTimersByTime(99)
      flush()
      expect(screen.queryByText('Content')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByText('Content')).not.toBeNull()
    })
  })

  describe('prop: closeDelay', () => {
    it('waits for the closeDelay before hiding the tooltip', () => {
      render(() => (
        <Tooltip.Provider closeDelay={400}>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      expect(screen.queryByText('Content')).not.toBeNull()

      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(300)
      flush()
      expect(screen.queryByText('Content')).not.toBeNull()

      vi.advanceTimersByTime(100)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })

    it('uses the latest closeDelay after the prop updates', () => {
      const [closeDelay, setCloseDelay] = createSignal(400)
      render(() => (
        <Tooltip.Provider closeDelay={closeDelay()}>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.mouseEnter(trigger)
      vi.advanceTimersByTime(OPEN_DELAY)
      flush()
      expect(screen.queryByText('Content')).not.toBeNull()

      setCloseDelay(1000)
      flush()

      fireEvent.mouseLeave(trigger)
      vi.advanceTimersByTime(999)
      flush()
      expect(screen.queryByText('Content')).not.toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByText('Content')).toBeNull()
    })
  })

  describe('prop: timeout', () => {
    function setup(timeout = 400) {
      const [duration, setDuration] = createSignal(timeout)
      const [first, setFirst] = createSignal(true)
      const [third, setThird] = createSignal(true)
      function Tip(props: { name: string }) {
        return (
          <Tooltip.Root>
            <Tooltip.Trigger>{props.name}</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>{`Tip ${props.name}`}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        )
      }
      render(() => (
        <Tooltip.Provider delay={100} timeout={duration()}>
          <Show when={first()}>
            <Tip name="A" />
          </Show>
          <Tip name="B" />
          <Show when={third()}>
            <Tip name="C" />
          </Show>
        </Tooltip.Provider>
      ))
      function wait(ms: number) {
        vi.advanceTimersByTime(ms)
        flush()
      }
      function enter(name: string) {
        fireEvent.mouseEnter(screen.getByText(name))
      }
      function leave() {
        fireEvent.mouseLeave(screen.getByText('A'))
        wait(0)
        expect(screen.queryByText('Tip A')).toBeNull()
      }
      enter('A')
      wait(100)
      expect(screen.getByText('Tip A')).toBeTruthy()
      return {
        wait,
        enter,
        leave,
        duration: (ms: number) => {
          setDuration(ms)
          flush()
        },
        removeActive: () => {
          setFirst(false)
          flush()
        },
        removeClosed: () => {
          setThird(false)
          flush()
        },
      }
    }
    it('opens without a provider only after its own delay and closes the previous sibling', () => {
      render(() => (
        <For each={['A', 'B']}>
          {(name) => (
            <Tooltip.Root>
              <Tooltip.Trigger delay={100}>{name}</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup>{`Tip ${name}`}</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </Tooltip.Root>
          )}
        </For>
      ))
      for (const name of ['A', 'B']) {
        fireEvent.mouseEnter(screen.getByText(name))
        expect(screen.queryByText(`Tip ${name}`)).toBeNull()
        vi.advanceTimersByTime(100)
        flush()
        expect(screen.getByText(`Tip ${name}`)).toBeTruthy()
      }
      expect(screen.queryByText('Tip A')).toBeNull()
    })
    it('marks an adjacent tooltip as instant', () => {
      const t = setup()
      t.enter('B')
      expect(screen.getByText('Tip B').getAttribute('data-instant')).toBe('delay')
      expect(screen.queryByText('Tip A')).toBeNull()
    })
    it('resets immediately when timeout becomes zero', () => {
      const t = setup()
      t.leave()
      t.duration(0)
      t.enter('B')
      expect(screen.queryByText('Tip B')).toBeNull()
    })
    it('reschedules a shorter timeout', () => {
      const t = setup()
      t.leave()
      t.duration(100)
      t.wait(100)
      t.enter('B')
      expect(screen.queryByText('Tip B')).toBeNull()
      t.wait(100)
      expect(screen.getByText('Tip B')).toBeTruthy()
    })
    it('extends a running timeout', () => {
      const t = setup(100)
      t.leave()
      t.duration(500)
      t.wait(400)
      t.enter('B')
      expect(screen.getByText('Tip B')).toBeTruthy()
    })
    it('keeps the group active when an unrelated tooltip unmounts', () => {
      const t = setup()
      t.removeClosed()
      t.enter('B')
      expect(screen.getByText('Tip B')).toBeTruthy()
    })
    it('waits for the delay when the active trigger unmounts', () => {
      const t = setup()
      t.removeActive()
      t.enter('B')
      expect(screen.queryByText('Tip B')).toBeNull()
      t.wait(100)
      expect(screen.getByText('Tip B')).toBeTruthy()
    })
    it('keeps cooldown after a closed trigger unmounts', () => {
      const t = setup()
      t.leave()
      t.removeActive()
      t.wait(399)
      t.enter('B')
      expect(screen.getByText('Tip B')).toBeTruthy()
    })
    it('expires cooldown after a closed trigger unmounts', () => {
      const t = setup()
      t.leave()
      t.removeActive()
      t.wait(400)
      t.enter('B')
      expect(screen.queryByText('Tip B')).toBeNull()
      t.wait(100)
      expect(screen.getByText('Tip B').hasAttribute('data-instant')).toBe(false)
    })
    it('closes on pointerdown before click', () => {
      setup()
      fireEvent.pointerDown(screen.getByText('A'), { pointerType: 'mouse' })
      expect(screen.queryByText('Tip A')).toBeNull()
    })
    function TwoTooltips(props: {
      timeout: number
      providerDelay?: number
      triggerDelay?: number
    }) {
      return (
        <Tooltip.Provider delay={props.providerDelay ?? 100} timeout={props.timeout}>
          <For each={['One', 'Two']}>
            {(name) => (
              <Tooltip.Root>
                <Tooltip.Trigger delay={props.triggerDelay}>{name}</Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Positioner>
                    <Tooltip.Popup>{`Content ${name}`}</Tooltip.Popup>
                  </Tooltip.Positioner>
                </Tooltip.Portal>
              </Tooltip.Root>
            )}
          </For>
        </Tooltip.Provider>
      )
    }

    it('opens an adjacent tooltip instantly while the group is active and closes previous', () => {
      render(() => <TwoTooltips timeout={400} />)

      const first = screen.getByRole('button', { name: 'One' })
      const second = screen.getByRole('button', { name: 'Two' })

      fireEvent.mouseEnter(first)
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.queryByText('Content One')).not.toBeNull()

      fireEvent.mouseLeave(first)
      fireEvent.mouseEnter(second)

      expect(screen.queryByText('Content Two')).not.toBeNull()
      expect(screen.queryByText('Content One')).toBeNull()
    })

    it('respects a trigger delay over delay=0 outside the instant phase', () => {
      render(() => <TwoTooltips timeout={400} providerDelay={0} triggerDelay={100} />)

      const first = screen.getByRole('button', { name: 'One' })
      const second = screen.getByRole('button', { name: 'Two' })

      fireEvent.mouseEnter(first)
      vi.advanceTimersByTime(99)
      flush()
      expect(screen.queryByText('Content One')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByText('Content One')).not.toBeNull()

      fireEvent.mouseLeave(first)
      fireEvent.mouseEnter(second)
      expect(screen.queryByText('Content Two')).not.toBeNull()
      expect(screen.queryByText('Content One')).toBeNull()

      fireEvent.mouseLeave(second)
      vi.advanceTimersByTime(400)
      flush()

      fireEvent.mouseEnter(first)
      vi.advanceTimersByTime(99)
      flush()
      expect(screen.queryByText('Content One')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByText('Content One')).not.toBeNull()
    })

    it('requires the full delay again once the timeout elapses', () => {
      render(() => <TwoTooltips timeout={400} />)

      const first = screen.getByRole('button', { name: 'One' })
      const second = screen.getByRole('button', { name: 'Two' })

      fireEvent.mouseEnter(first)
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.queryByText('Content One')).not.toBeNull()

      fireEvent.mouseLeave(first)
      vi.advanceTimersByTime(400)
      flush()

      fireEvent.mouseEnter(second)
      expect(screen.queryByText('Content Two')).toBeNull()

      vi.advanceTimersByTime(100)
      flush()
      expect(screen.queryByText('Content Two')).not.toBeNull()
    })

    it('sets data-instant="delay" on externally controlled opens in a warm group', () => {
      const [openB, setOpenB] = createSignal(false)
      render(() => (
        <Tooltip.Provider delay={100} timeout={400}>
          <Tooltip.Root>
            <Tooltip.Trigger>A</Tooltip.Trigger>
            <Tooltip.Portal keepMounted>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="tip-a">Tip A</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root open={openB()} onOpenChange={setOpenB}>
            <Tooltip.Trigger>B</Tooltip.Trigger>
            <Tooltip.Portal keepMounted>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="tip-b">Tip B</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      fireEvent.mouseEnter(screen.getByRole('button', { name: 'A' }))
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByTestId('tip-a').hasAttribute('data-open')).toBe(true)
      expect(screen.getByTestId('tip-a').getAttribute('data-instant')).toBeNull()

      // Externally open B while group is warm (bypasses trigger hover handler).
      setOpenB(true)
      flush()
      expect(screen.getByTestId('tip-b').hasAttribute('data-open')).toBe(true)
      expect(screen.getByTestId('tip-b').getAttribute('data-instant')).toBe('delay')
      expect(screen.getByTestId('tip-a').hasAttribute('data-closed')).toBe(true)
      expect(screen.getByTestId('tip-a').getAttribute('data-instant')).toBe('delay')

      // Close B and wait for cooldown to expire; reopening B cold resets instant state.
      setOpenB(false)
      flush()
      vi.advanceTimersByTime(400)
      flush()

      setOpenB(true)
      flush()
      expect(screen.getByTestId('tip-b').hasAttribute('data-open')).toBe(true)
      expect(screen.getByTestId('tip-b').getAttribute('data-instant')).toBeNull()
    })

    it('updates instant phase when a shared root moves across providers', () => {
      const handle = Tooltip.createHandle<string>()
      render(() => (
        <div>
          <Tooltip.Provider delay={100} timeout={400}>
            <Tooltip.Trigger handle={handle} payload="From Provider 1">
              Trigger 1
            </Tooltip.Trigger>
          </Tooltip.Provider>
          <Tooltip.Provider delay={100} timeout={400}>
            <Tooltip.Root>
              <Tooltip.Trigger>Warm 2</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup>Warm Tip 2</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </Tooltip.Root>
            <Tooltip.Trigger handle={handle} payload="From Provider 2">
              Trigger 2
            </Tooltip.Trigger>
          </Tooltip.Provider>
          <Tooltip.Root handle={handle}>
            {({ payload }) => (
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup data-testid="shared-popup">{payload}</Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            )}
          </Tooltip.Root>
        </div>
      ))

      // Warm up Provider 2 first.
      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Warm 2' }))
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByText('Warm Tip 2')).toBeTruthy()
      fireEvent.mouseLeave(screen.getByRole('button', { name: 'Warm 2' }))
      flush()

      // Open shared root via Trigger 1 (cold Provider 1).
      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Trigger 1' }))
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByTestId('shared-popup').textContent).toBe('From Provider 1')
      expect(screen.getByTestId('shared-popup').getAttribute('data-instant')).toBeNull()

      // Move shared root to Trigger 2 (warm Provider 2).
      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Trigger 2' }))
      flush()
      expect(screen.getByTestId('shared-popup').textContent).toBe('From Provider 2')
      expect(screen.getByTestId('shared-popup').getAttribute('data-instant')).toBe('delay')

      // Close and reopen in cold Provider 1 after timeout expires.
      fireEvent.mouseLeave(screen.getByRole('button', { name: 'Trigger 2' }))
      vi.advanceTimersByTime(400)
      flush()
      fireEvent.mouseEnter(screen.getByRole('button', { name: 'Trigger 1' }))
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByTestId('shared-popup').textContent).toBe('From Provider 1')
      expect(screen.getByTestId('shared-popup').getAttribute('data-instant')).toBeNull()
    })

    it('resets instant state cleanly after close and reopen while preserving focus and dismiss semantics', () => {
      render(() => (
        <Tooltip.Provider delay={100} timeout={400}>
          <Tooltip.Root>
            <Tooltip.Trigger>A</Tooltip.Trigger>
            <Tooltip.Portal keepMounted>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="tip-a">Tip A</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root>
            <Tooltip.Trigger>B</Tooltip.Trigger>
            <Tooltip.Portal keepMounted>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="tip-b">Tip B</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      ))

      const btnA = screen.getByRole('button', { name: 'A' })
      const btnB = screen.getByRole('button', { name: 'B' })

      // Warm switch A -> B sets data-instant="delay" on B.
      fireEvent.mouseEnter(btnA)
      vi.advanceTimersByTime(100)
      flush()
      fireEvent.mouseLeave(btnA)
      fireEvent.mouseEnter(btnB)
      flush()
      expect(screen.getByTestId('tip-b').getAttribute('data-instant')).toBe('delay')

      // Escape closes B with data-instant="dismiss".
      fireEvent.keyDown(btnB, { key: 'Escape' })
      flush()
      expect(screen.getByTestId('tip-b').hasAttribute('data-closed')).toBe(true)
      expect(screen.getByTestId('tip-b').getAttribute('data-instant')).toBe('dismiss')

      // Focus reopens B with data-instant="focus".
      fireEvent.focus(btnB)
      flush()
      expect(screen.getByTestId('tip-b').hasAttribute('data-open')).toBe(true)
      expect(screen.getByTestId('tip-b').getAttribute('data-instant')).toBe('focus')

      // Blur closes B and after cooldown expires, hover reopen has no stale data-instant.
      fireEvent.blur(btnB)
      vi.advanceTimersByTime(400)
      flush()
      fireEvent.mouseEnter(btnB)
      vi.advanceTimersByTime(100)
      flush()
      expect(screen.getByTestId('tip-b').hasAttribute('data-open')).toBe(true)
      expect(screen.getByTestId('tip-b').getAttribute('data-instant')).toBeNull()
    })
  })
})
