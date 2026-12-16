import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { NavigationMenu } from '../index'

describe('<NavigationMenu.List />', () => {
  it('throws a descriptive error when rendered outside <NavigationMenu.Root>', () => {
    expect(() => render(() => <NavigationMenu.List />)).toThrow(
      'brace-ui: NavigationMenuRootContext is missing. Ensure it is rendered within <NavigationMenuRootProvider>.',
    )
  })

  it('stops vertical navigation keys from escaping the list', () => {
    const handleKeyDown = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <div onKeyDown={handleKeyDown}>
        <NavigationMenu.Root orientation="vertical">
          <NavigationMenu.List data-testid="list">
            <NavigationMenu.Item>
              <NavigationMenu.Trigger>Item</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      </div>
    ))

    const trigger = screen.getByRole('button', { name: 'Item' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowUp' })
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })

    expect(handleKeyDown).toHaveBeenCalledTimes(0)

    fireEvent.keyDown(trigger, { key: 'PageDown' })
    expect(handleKeyDown).toHaveBeenCalledTimes(1)
  })

  it('navigates from the focused trigger after an earlier item is removed', () => {
    const [showFirst, setShowFirst] = createSignal(true)

    render(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <Show when={showFirst()}>
            <NavigationMenu.Item>
              <NavigationMenu.Trigger data-testid="first">One</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </Show>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger data-testid="middle">Two</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger data-testid="last">Three</NavigationMenu.Trigger>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    ))

    const first = screen.getByTestId('first')
    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowRight' })

    const middle = screen.getByTestId('middle')
    expect(document.activeElement).toBe(middle)
    fireEvent.keyDown(middle, { key: 'ArrowRight' })

    const last = screen.getByTestId('last')
    expect(document.activeElement).toBe(last)

    setShowFirst(false)
    flush()

    fireEvent.keyDown(last, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(middle)
  })
})
