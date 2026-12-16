import { cleanup, render, screen } from '@solidjs/testing-library'
import { Errored, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Popover } from '../index'

afterEach(cleanup)

describe('<Popover.Arrow />', () => {
  it('renders an aria-hidden div with open, side, and align data attributes', () => {
    const [open, setOpen] = createSignal(true)

    render(() => (
      <Popover.Root open={open()}>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal keepMounted>
          <Popover.Positioner side="top" align="start">
            <Popover.Popup>
              <Popover.Arrow data-testid="arrow" />
              Content
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const arrow = screen.getByTestId('arrow')
    expect(arrow.tagName).toBe('DIV')
    expect(arrow.getAttribute('aria-hidden')).toBe('true')
    expect(arrow.getAttribute('data-open')).toBe('')
    expect(arrow.getAttribute('data-closed')).toBeNull()
    expect(arrow.getAttribute('data-side')).toBe('top')
    expect(arrow.getAttribute('data-align')).toBe('start')
    expect(arrow.style.position).toBe('absolute')

    setOpen(false)
    flush()

    expect(arrow.getAttribute('data-closed')).toBe('')
    expect(arrow.getAttribute('data-open')).toBeNull()
  })

  it('supports function class/style props and string style', () => {
    render(() => (
      <Popover.Root open>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="right" align="end">
            <Popover.Popup>
              <Popover.Arrow
                data-testid="arrow-fn"
                class={(state) => `${state.side}-${state.align}-${state.open}`}
                style={(state) => ({ opacity: state.open ? '1' : '0' })}
              />
              <Popover.Arrow data-testid="arrow-str" style="color: blue;" />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const arrowFn = screen.getByTestId('arrow-fn')
    expect(arrowFn.className).toBe('right-end-true')
    expect(arrowFn.style.opacity).toBe('1')

    const arrowStr = screen.getByTestId('arrow-str')
    expect(arrowStr.style.position).toBe('absolute')
    expect(arrowStr.style.color).toBe('blue')
  })

  it('supports function render prop', () => {
    render(() => (
      <Popover.Root open>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="center">
            <Popover.Popup>
              <Popover.Arrow
                data-testid="arrow-fn"
                render={(props, state) => <i {...props} data-custom-side={state.side} />}
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const fnArrow = screen.getByTestId('arrow-fn')
    expect(fnArrow.tagName).toBe('I')
    expect(fnArrow.getAttribute('data-custom-side')).toBe('bottom')
  })

  it('throws when rendered outside Popover.Root or Popover.Positioner', () => {
    expect(() => render(() => <Popover.Arrow />)).toThrow(/brace-ui: PopoverContext is missing/)

    let caught: unknown
    render(() => (
      <Popover.Root open>
        <Errored
          fallback={(err) => {
            caught = err()
            return null
          }}
        >
          <Popover.Arrow />
        </Errored>
      </Popover.Root>
    ))
    expect(caught).toBeInstanceOf(Error)
  })
})
