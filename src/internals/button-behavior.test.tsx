import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { createButtonBehavior } from './button-behavior'

describe('button-behavior', () => {
  it('handles native button disabled vs focusableWhenDisabled semantics', () => {
    const [disabled, setDisabled] = createSignal(true)
    const [focusable, setFocusable] = createSignal(false)
    const onActivate = vi.fn<(...args: Array<any>) => any>()

    function TestButton() {
      const behavior = createButtonBehavior({
        disabled,
        focusableWhenDisabled: focusable,
        nativeButton: () => true,
      })

      return (
        <button
          type={behavior.type()}
          disabled={behavior.disabled()}
          aria-disabled={behavior.ariaDisabled()}
          data-disabled={behavior.dataDisabled()}
          tabindex={behavior.tabIndex()}
          onClick={(event) => behavior.handleClick(event, onActivate)}
          onKeyDown={behavior.handleKeyDown}
          onKeyUp={behavior.handleKeyUp}
        >
          Action
        </button>
      )
    }

    render(() => <TestButton />)
    const button = screen.getByRole('button', { name: 'Action' }) as HTMLButtonElement

    expect(button.type).toBe('button')
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('aria-disabled')).toBeNull()
    expect(button.hasAttribute('data-disabled')).toBe(true)

    setFocusable(true)
    flush()

    expect(button.disabled).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.getAttribute('tabindex')).toBe('0')

    fireEvent.click(button)
    expect(onActivate).not.toHaveBeenCalled()

    setDisabled(false)
    flush()

    fireEvent.click(button)
    expect(onActivate).toHaveBeenCalledTimes(1)
  })

  it('activates non-native button elements on Enter keydown and Space keyup', () => {
    const onActivate = vi.fn<(...args: Array<any>) => any>()

    function NonNativeButton() {
      const behavior = createButtonBehavior({
        disabled: () => false,
        nativeButton: () => false,
      })

      return (
        <span
          role={behavior.role()}
          tabindex={behavior.tabIndex()}
          aria-disabled={behavior.ariaDisabled()}
          data-disabled={behavior.dataDisabled()}
          onClick={(event) => behavior.handleClick(event, onActivate)}
          onKeyDown={behavior.handleKeyDown}
          onKeyUp={behavior.handleKeyUp}
        >
          Custom
        </span>
      )
    }

    render(() => <NonNativeButton />)
    const button = screen.getByRole('button', { name: 'Custom' })

    expect(button.getAttribute('tabindex')).toBe('0')

    fireEvent.keyDown(button, { key: 'Enter' })
    expect(onActivate).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(button, { key: ' ' })
    expect(onActivate).toHaveBeenCalledTimes(1)

    fireEvent.keyUp(button, { key: ' ' })
    expect(onActivate).toHaveBeenCalledTimes(2)
  })

  it('f02: activates native composite <button> on Space keydown once and prevents duplicate click on Space keyup', () => {
    const onClick = vi.fn<(e: MouseEvent) => void>()
    render(() => {
      const behavior = createButtonBehavior({
        disabled: () => false,
        nativeButton: () => true,
        composite: () => true,
      })
      return (
        <button
          type={behavior.type()}
          data-testid="composite-native-btn"
          onClick={(e) => behavior.handleClick(e, onClick)}
          onKeyDown={behavior.handleKeyDown}
          onKeyUp={behavior.handleKeyUp}
        >
          Composite
        </button>
      )
    })

    const btn = screen.getByTestId('composite-native-btn')
    const downEvent = new KeyboardEvent('keydown', {
      key: ' ',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    })
    btn.dispatchEvent(downEvent)
    expect(downEvent.defaultPrevented).toBe(true)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick.mock.calls[0]?.[0]?.shiftKey).toBe(true)

    // Auto-repeat keydown does not re-activate
    const repeatEvent = new KeyboardEvent('keydown', {
      key: ' ',
      repeat: true,
      bubbles: true,
      cancelable: true,
    })
    btn.dispatchEvent(repeatEvent)
    expect(onClick).toHaveBeenCalledTimes(1)

    // Keyup prevents default so native <button> does not dispatch a second click
    const upEvent = new KeyboardEvent('keyup', {
      key: ' ',
      bubbles: true,
      cancelable: true,
    })
    btn.dispatchEvent(upEvent)
    expect(upEvent.defaultPrevented).toBe(true)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
