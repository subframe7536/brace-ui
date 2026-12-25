import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Field } from '../../field'
import { PasswordField, PasswordFieldGroupDataAttributes } from '../index'

describe('<PasswordField.Group />', () => {
  it('reflects the revealed state through data-revealed and class callbacks', () => {
    render(() => (
      <PasswordField.Root defaultRevealed>
        <PasswordField.Group
          data-testid="group"
          class={(state) => (state.revealed ? 'revealed' : 'hidden')}
        >
          <PasswordField.Input />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Group>
      </PasswordField.Root>
    ))
    flush()

    const group = screen.getByTestId('group')
    expect(group.tagName).toBe('DIV')
    expect(group.classList.contains('revealed')).toBe(true)
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.revealed)).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    flush()

    expect(group.classList.contains('hidden')).toBe(true)
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.revealed)).toBe(false)
  })

  it('has data-disabled when the Root is disabled', () => {
    render(() => (
      <PasswordField.Root disabled>
        <PasswordField.Group data-testid="group">
          <PasswordField.Input />
        </PasswordField.Group>
      </PasswordField.Root>
    ))
    flush()

    expect(
      screen.getByTestId('group').hasAttribute(PasswordFieldGroupDataAttributes.disabled),
    ).toBe(true)
  })

  it('has data-disabled when a surrounding Field.Root is disabled', () => {
    render(() => (
      <Field.Root disabled>
        <PasswordField.Root>
          <PasswordField.Group data-testid="group">
            <PasswordField.Input />
          </PasswordField.Group>
        </PasswordField.Root>
      </Field.Root>
    ))
    flush()

    expect(
      screen.getByTestId('group').hasAttribute(PasswordFieldGroupDataAttributes.disabled),
    ).toBe(true)
  })

  it('reflects the Field state (invalid, focused, filled, dirty, touched)', () => {
    render(() => (
      <Field.Root name="password" invalid>
        <PasswordField.Root>
          <PasswordField.Group data-testid="group">
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Group>
        </PasswordField.Root>
      </Field.Root>
    ))
    flush()

    const group = screen.getByTestId('group')
    const input = screen.getByTestId<HTMLInputElement>('input')

    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.invalid)).toBe(true)
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.focused)).toBe(false)
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.filled)).toBe(false)

    input.focus()
    flush()
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.focused)).toBe(true)

    fireEvent.input(input, { target: { value: 's3cr3t' } })
    flush()
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.filled)).toBe(true)
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.dirty)).toBe(true)

    input.blur()
    flush()
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.touched)).toBe(true)
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.focused)).toBe(false)
  })

  it('supports function style, ref, and render prop', () => {
    let capturedRef: HTMLDivElement | undefined

    render(() => (
      <PasswordField.Root disabled defaultRevealed>
        <PasswordField.Group
          data-testid="group"
          ref={(el) => {
            capturedRef = el
          }}
          class={(s) => (s.revealed && s.disabled ? 'revealed-disabled' : '')}
          style={(s) => ({ opacity: s.disabled ? 0.5 : 1 })}
          render={(p, s) => (
            <section {...(p as Record<string, unknown>)} data-is-rev={String(s.revealed)} />
          )}
        >
          <PasswordField.Input />
        </PasswordField.Group>
      </PasswordField.Root>
    ))
    flush()

    const group = screen.getByTestId('group')
    expect(group.tagName).toBe('SECTION')
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.disabled)).toBe(true)
    expect(group.hasAttribute(PasswordFieldGroupDataAttributes.revealed)).toBe(true)
    expect(group.classList.contains('revealed-disabled')).toBe(true)
    expect(group.getAttribute('data-is-rev')).toBe('true')
    expect(capturedRef).toBe(group)
  })
})
