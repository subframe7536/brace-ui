import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import type { BaseUIEvent } from '../../internals/types'
import { PasswordField, PasswordFieldToggleDataAttributes } from '../index'

describe('<PasswordField.Toggle />', () => {
  it('toggles the password visibility when clicked', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input data-testid="input" />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    const toggle = screen.getByRole('button', { name: 'Show password' })

    expect(input.type).toBe('password')

    fireEvent.click(toggle)
    flush()
    expect(input.type).toBe('text')

    fireEvent.click(toggle)
    flush()
    expect(input.type).toBe('password')
  })

  it('reflects the visibility through aria-pressed, aria-controls, and data-revealed', () => {
    render(() => (
      <PasswordField.Root id="pw-input">
        <PasswordField.Input />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    const toggle = screen.getByRole('button', { name: 'Show password' }) as HTMLButtonElement
    expect(toggle.type).toBe('button')
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(toggle.getAttribute('aria-controls')).toBe('pw-input')
    expect(toggle.hasAttribute(PasswordFieldToggleDataAttributes.revealed)).toBe(false)

    fireEvent.click(toggle)
    flush()
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(toggle.hasAttribute(PasswordFieldToggleDataAttributes.revealed)).toBe(true)
  })

  it('stays a non-submitting button even if a consumer passes type="submit"', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input />
        {/* @ts-expect-error type is not part of props */}
        <PasswordField.Toggle type="submit" aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    expect(screen.getByRole('button', { name: 'Show password' }).getAttribute('type')).toBe(
      'button',
    )
  })

  it('does not set a default aria-label (the consumer provides a localized one)', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input />
        <PasswordField.Toggle />
      </PasswordField.Root>
    ))
    flush()

    expect(screen.getByRole('button').hasAttribute('aria-label')).toBe(false)
  })

  describe('prop: disabled', () => {
    it('disables the native button independently of the input', () => {
      render(() => (
        <PasswordField.Root>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle disabled aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' }) as HTMLButtonElement

      expect(input.disabled).toBe(false)
      expect(toggle.disabled).toBe(true)
      expect(toggle.hasAttribute(PasswordFieldToggleDataAttributes.disabled)).toBe(true)

      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('password')
    })

    it('passes disabled state to function class and style callbacks', () => {
      render(() => (
        <PasswordField.Root>
          <PasswordField.Input />
          <PasswordField.Toggle
            disabled
            aria-label="Show password"
            class={(s) => (s.disabled ? 'toggle-disabled' : 'toggle-enabled')}
            style={(s) => ({ opacity: s.disabled ? 0.5 : 1 })}
          />
        </PasswordField.Root>
      ))
      flush()

      const toggle = screen.getByRole('button', { name: 'Show password' })
      expect(toggle.classList.contains('toggle-disabled')).toBe(true)
      expect(toggle.style.opacity).toBe('0.5')
    })
  })

  describe('prop: nativeButton', () => {
    it('toggles the password visibility when rendered as a non-native button', () => {
      render(() => (
        <PasswordField.Root>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle
            render={(p) => <span {...p} />}
            nativeButton={false}
            aria-label="Show password"
          />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      expect(toggle.tagName).toBe('SPAN')
      expect(toggle.getAttribute('tabindex')).toBe('0')

      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('text')
    })

    it('supports keyboard activation with Enter and Space on a non-native button', () => {
      render(() => (
        <PasswordField.Root>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle
            render={(p) => <span {...p} />}
            nativeButton={false}
            aria-label="Show password"
          />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      fireEvent.keyDown(toggle, { key: 'Enter' })
      flush()
      expect(input.type).toBe('text')

      fireEvent.keyUp(toggle, { key: ' ' })
      flush()
      expect(input.type).toBe('password')
    })

    it('expresses disabled via aria-disabled and does not toggle when disabled', () => {
      render(() => (
        <PasswordField.Root>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle
            render={(p) => <span {...p} />}
            nativeButton={false}
            disabled
            aria-label="Show password"
          />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      expect(toggle.getAttribute('aria-disabled')).toBe('true')
      expect(toggle.hasAttribute('disabled')).toBe(false)

      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('password')
    })
  })

  describe('focus management', () => {
    it('prevents primary mousedown default when input is focused to keep focus on the input', () => {
      render(() => (
        <PasswordField.Root>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      input.focus()
      flush()
      expect(fireEvent.mouseDown(toggle, { button: 0 })).toBe(false)
      expect(document.activeElement).toBe(input)
    })

    it('does not prevent mousedown default when input is not focused or non-primary button is used', () => {
      render(() => (
        <PasswordField.Root>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      expect(fireEvent.mouseDown(toggle, { button: 0 })).toBe(true)

      input.focus()
      flush()
      expect(fireEvent.mouseDown(toggle, { button: 2 })).toBe(true)
    })
  })

  it('calls a consumer click handler and still toggles', () => {
    const onClick = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <PasswordField.Root>
        <PasswordField.Input data-testid="input" />
        <PasswordField.Toggle onClick={onClick} aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    flush()

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('input').getAttribute('type')).toBe('text')
  })

  it('supports function render prop and ref forwarding', () => {
    let capturedRef: HTMLButtonElement | undefined

    render(() => (
      <PasswordField.Root defaultRevealed>
        <PasswordField.Input />
        <PasswordField.Toggle
          aria-label="Show password"
          ref={(el) => {
            capturedRef = el
          }}
          render={(p, s) => (
            <button {...(p as Record<string, unknown>)} data-rev={String(s.revealed)} />
          )}
        />
      </PasswordField.Root>
    ))
    flush()

    const toggle = screen.getByRole('button', { name: 'Show password' })
    expect(toggle.getAttribute('data-rev')).toBe('true')
    expect(capturedRef).toBe(toggle)
  })

  it('does not toggle when a consumer click handler calls preventBaseUIHandler', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input data-testid="input" />
        <PasswordField.Toggle
          aria-label="Show password"
          onClick={(event) => (event as BaseUIEvent<MouseEvent>).preventBaseUIHandler()}
        />
      </PasswordField.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    flush()

    expect(screen.getByTestId('input').getAttribute('type')).toBe('password')
  })

  it('throws a descriptive error when rendered outside <PasswordField.Root>', () => {
    expect(() => render(() => <PasswordField.Toggle />)).toThrow(/PasswordFieldRootContext/)
  })
})
