import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Popover } from '../index'

afterEach(cleanup)

describe('<Popover.Backdrop />', () => {
  it('renders a presentation div with open/closed data attributes and hidden when closed', () => {
    const [open, setOpen] = createSignal(true)

    render(() => (
      <Popover.Root open={open()}>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal keepMounted>
          <Popover.Backdrop data-testid="backdrop" />
          <Popover.Positioner>
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const backdrop = screen.getByTestId('backdrop')
    expect(backdrop.tagName).toBe('DIV')
    expect(backdrop.getAttribute('role')).toBe('presentation')
    expect(backdrop.hasAttribute('hidden')).toBe(false)
    expect(backdrop.getAttribute('data-open')).toBe('')
    expect(backdrop.getAttribute('data-closed')).toBeNull()

    setOpen(false)
    flush()

    expect(backdrop.getAttribute('data-closed')).toBe('')
    expect(backdrop.getAttribute('data-open')).toBeNull()
  })

  it.each([false, true])(
    'does not start an entry phase when initially open (controlled=%s)',
    (controlled) => {
      let observedStatus: Popover.Backdrop.State['transitionStatus'] = 'starting'

      render(() => (
        <Popover.Root open={controlled ? true : undefined} defaultOpen={!controlled}>
          <Popover.Backdrop
            data-testid="backdrop"
            render={(props, state) => {
              observedStatus = state.transitionStatus
              return <div {...props} />
            }}
          />
        </Popover.Root>
      ))

      expect(observedStatus).toBe('idle')
      expect(screen.getByTestId('backdrop').hasAttribute('data-starting-style')).toBe(false)
    },
  )

  it('sets pointer-events: none when opened by hover and omits it when opened by click', () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger openOnHover delay={0}>
          Open
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Backdrop data-testid="backdrop" />
          <Popover.Positioner>
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    fireEvent.mouseEnter(trigger)
    flush()

    expect(screen.getByTestId('backdrop').style.pointerEvents).toBe('none')

    cleanup()

    render(() => (
      <Popover.Root>
        <Popover.Trigger openOnHover>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Backdrop data-testid="backdrop" />
          <Popover.Positioner>
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    flush()

    expect(screen.getByTestId('backdrop').style.pointerEvents).not.toBe('none')
  })

  it('supports function class/style props, string style, and function render prop', () => {
    render(() => (
      <Popover.Root open>
        <Popover.Backdrop
          data-testid="backdrop-fn"
          class={(state) => (state.open ? 'bd-open' : 'bd-closed')}
          style={(state) => ({ opacity: state.open ? '0.5' : '0' })}
        />
        <Popover.Backdrop data-testid="backdrop-str" style="background: black;" />
        <Popover.Backdrop
          data-testid="backdrop-render"
          render={(props, state) => <aside {...props} data-is-open={String(state.open)} />}
        />
      </Popover.Root>
    ))

    const fnEl = screen.getByTestId('backdrop-fn')
    expect(fnEl.className).toBe('bd-open')
    expect(fnEl.style.opacity).toBe('0.5')

    const strEl = screen.getByTestId('backdrop-str')
    expect(strEl.style.background).toBe('black')

    const renderEl = screen.getByTestId('backdrop-render')
    expect(renderEl.tagName).toBe('ASIDE')
    expect(renderEl.getAttribute('data-is-open')).toBe('true')
  })

  it('throws when rendered outside Popover.Root', () => {
    expect(() => render(() => <Popover.Backdrop />)).toThrow(/brace-ui: PopoverContext is missing/)
  })
})
