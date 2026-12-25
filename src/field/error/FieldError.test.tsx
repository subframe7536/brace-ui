import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Form } from '../../form'
import type { FormErrors } from '../../form'
import { Field } from '../index'

afterEach(cleanup)

describe('<Field.Error />', () => {
  it('does not render when the field has not been validated yet', () => {
    render(() => (
      <Field.Root>
        <Field.Control required />
        <Field.Error data-testid="err">Required field</Field.Error>
      </Field.Root>
    ))

    expect(screen.queryByTestId('err')).toBeNull()
  })

  it('renders automatically when validation fails and hides when corrected', () => {
    render(() => (
      <Field.Root validationMode="onChange">
        <Field.Control required defaultValue="abc" />
        <Field.Error data-testid="err">Required</Field.Error>
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.input(input, { target: { value: '' } })
    expect(screen.getByTestId('err').textContent).toBe('Required')

    fireEvent.input(input, { target: { value: 'ok' } })
    expect(screen.queryByTestId('err')).toBeNull()
  })

  it('renders native validationMessage when no children are provided', () => {
    render(() => (
      <Field.Root validationMode="onBlur">
        <Field.Control required />
        <Field.Error data-testid="err" />
      </Field.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.focus(input)
    fireEvent.input(input, { target: { value: 'a' } })
    fireEvent.input(input, { target: { value: '' } })
    fireEvent.blur(input)

    expect(screen.getByTestId('err').textContent).toBe(input.validationMessage)
  })

  it('renders custom validate string error when no children are provided', () => {
    render(() => (
      <Field.Root validationMode="onBlur" validate={() => 'Custom error text'}>
        <Field.Control />
        <Field.Error data-testid="err" />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.focus(input)
    fireEvent.blur(input)
    expect(screen.getByTestId('err').textContent).toBe('Custom error text')
  })

  it('renders an unordered list when validate returns multiple error strings', () => {
    render(() => (
      <Field.Root validationMode="onBlur" validate={() => ['Err 1', 'Err 2', 'Err 3']}>
        <Field.Control />
        <Field.Error data-testid="err" />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.focus(input)
    fireEvent.blur(input)

    const items = screen.getByTestId('err').querySelectorAll('li')
    expect(items).toHaveLength(3)
    expect(items[0]?.textContent).toBe('Err 1')
    expect(items[1]?.textContent).toBe('Err 2')
    expect(items[2]?.textContent).toBe('Err 3')
  })

  it('renders single-element array from validate as plain text without ul', () => {
    render(() => (
      <Field.Root validationMode="onBlur" validate={() => ['Only one']}>
        <Field.Control />
        <Field.Error data-testid="err" />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.focus(input)
    fireEvent.blur(input)

    const err = screen.getByTestId('err')
    expect(err.querySelector('ul')).toBeNull()
    expect(err.textContent).toBe('Only one')
  })

  it('renders Form errors and updates reactively when errors change', () => {
    const [errors, setErrors] = createSignal<FormErrors>({
      username: ['Reserved', 'Too short'],
    })

    render(() => (
      <Form errors={errors()}>
        <Field.Root name="username">
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      </Form>
    ))

    expect(screen.getByTestId('err').querySelectorAll('li')).toHaveLength(2)

    setErrors({ username: 'Taken' })
    flush()
    expect(screen.getByTestId('err').textContent).toBe('Taken')

    setErrors({})
    flush()
    expect(screen.queryByTestId('err')).toBeNull()
  })

  it('does not render when field is disabled unless forceShow or match={true}', () => {
    render(() => (
      <Field.Root disabled invalid>
        <Field.Control />
        <Field.Error data-testid="hidden-err">Hidden</Field.Error>
        <Field.Error data-testid="forced-err" forceShow>
          Forced
        </Field.Error>
      </Field.Root>
    ))

    expect(screen.queryByTestId('hidden-err')).toBeNull()
    expect(screen.getByTestId('forced-err').textContent).toBe('Forced')
  })

  it('registers error id in control aria-describedby while shown and removes on hide', () => {
    render(() => (
      <Field.Root validationMode="onChange">
        <Field.Control required defaultValue="x" />
        <Field.Error id="my-error-id">Required</Field.Error>
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    expect(input.hasAttribute('aria-describedby')).toBe(false)

    fireEvent.input(input, { target: { value: '' } })
    expect(input.getAttribute('aria-describedby')).toBe('my-error-id')

    fireEvent.input(input, { target: { value: 'y' } })
    expect(input.hasAttribute('aria-describedby')).toBe(false)
  })

  it('does not register empty string id in aria-describedby', () => {
    render(() => (
      <Field.Root>
        <Field.Control />
        <Field.Error id="" forceShow>
          No ID
        </Field.Error>
      </Field.Root>
    ))

    expect(screen.getByRole('textbox').hasAttribute('aria-describedby')).toBe(false)
  })

  it('supports forceShow prop regardless of field validity', () => {
    render(() => (
      <Field.Root>
        <Field.Control />
        <Field.Error data-testid="err" forceShow>
          Always visible
        </Field.Error>
      </Field.Root>
    ))

    expect(screen.getByTestId('err').textContent).toBe('Always visible')
  })

  it('supports custom children overriding default validation message', () => {
    render(() => (
      <Field.Root validationMode="onBlur" validate={() => 'Internal error'}>
        <Field.Control />
        <Field.Error data-testid="err">Friendly message</Field.Error>
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.focus(input)
    fireEvent.blur(input)
    expect(screen.getByTestId('err').textContent).toBe('Friendly message')
  })

  it('forwards ref, functional class, and functional style props', () => {
    let captured: HTMLElement | undefined

    render(() => (
      <Field.Root invalid>
        <Field.Control />
        <Field.Error
          data-testid="err"
          forceShow
          ref={(el) => {
            captured = el
          }}
          class={(s) => (s.valid === false ? 'err-invalid' : 'err-other')}
          style={(s) => ({ color: s.valid === false ? 'rgb(200, 0, 0)' : 'inherit' })}
        >
          Invalid!
        </Field.Error>
      </Field.Root>
    ))

    const err = screen.getByTestId('err')
    expect(captured).toBe(err)
    expect(err.classList.contains('err-invalid')).toBe(true)
    expect(err.style.color).toBe('rgb(200, 0, 0)')
    expect(err.hasAttribute('data-invalid')).toBe(true)
  })

  describe('prop: match', () => {
    it('always shows when match={true}', () => {
      render(() => (
        <Field.Root>
          <Field.Control />
          <Field.Error data-testid="err" match>
            Match true
          </Field.Error>
        </Field.Root>
      ))

      expect(screen.getByTestId('err').textContent).toBe('Match true')
    })

    it('shows only when match="valueMissing" matches ValidityState', () => {
      render(() => (
        <Field.Root validationMode="onChange">
          <Field.Control required defaultValue="a" />
          <Field.Error data-testid="missing" match="valueMissing">
            Value is required
          </Field.Error>
          <Field.Error data-testid="custom" match="customError">
            Custom err
          </Field.Error>
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '' } })
      expect(screen.getByTestId('missing').textContent).toBe('Value is required')
      expect(screen.queryByTestId('custom')).toBeNull()
    })

    it('shows only when match="customError" matches custom validate failure', () => {
      render(() => (
        <Field.Root validationMode="onBlur" validate={() => 'Bad custom'}>
          <Field.Control />
          <Field.Error data-testid="missing" match="valueMissing">
            Missing
          </Field.Error>
          <Field.Error data-testid="custom" match="customError">
            Custom matched
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)

      expect(screen.queryByTestId('missing')).toBeNull()
      expect(screen.getByTestId('custom').textContent).toBe('Custom matched')
    })

    it('shows when match="typeMismatch" matches invalid email input', () => {
      render(() => (
        <Field.Root validationMode="onChange">
          <Field.Control type="email" />
          <Field.Error data-testid="email-err" match="typeMismatch">
            Invalid email
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'not-an-email' } })
      expect(screen.getByTestId('email-err').textContent).toBe('Invalid email')

      fireEvent.input(input, { target: { value: 'user@example.com' } })
      expect(screen.queryByTestId('email-err')).toBeNull()
    })

    it('shows when match="patternMismatch" matches input failing pattern', () => {
      render(() => (
        <Field.Root validationMode="onChange">
          <Field.Control pattern="[0-9]+" />
          <Field.Error data-testid="pat-err" match="patternMismatch">
            Digits only
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'abc' } })
      expect(screen.getByTestId('pat-err').textContent).toBe('Digits only')

      fireEvent.input(input, { target: { value: '123' } })
      expect(screen.queryByTestId('pat-err')).toBeNull()
    })

    it('shows when match="rangeUnderflow" and match="rangeOverflow" match number input bounds', () => {
      render(() => (
        <Field.Root validationMode="onChange">
          <Field.Control type="number" min={5} max={10} />
          <Field.Error data-testid="low" match="rangeUnderflow">
            Too low
          </Field.Error>
          <Field.Error data-testid="high" match="rangeOverflow">
            Too high
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('spinbutton')
      fireEvent.input(input, { target: { value: '2' } })
      expect(screen.getByTestId('low').textContent).toBe('Too low')
      expect(screen.queryByTestId('high')).toBeNull()

      fireEvent.input(input, { target: { value: '20' } })
      expect(screen.queryByTestId('low')).toBeNull()
      expect(screen.getByTestId('high').textContent).toBe('Too high')
    })

    it('does not show specific match error for unrelated Form errors', () => {
      render(() => (
        <Form errors={{ email: 'Server error' }}>
          <Field.Root name="email">
            <Field.Control />
            <Field.Error data-testid="specific" match="valueMissing">
              Missing
            </Field.Error>
            <Field.Error data-testid="generic" />
          </Field.Root>
        </Form>
      ))

      expect(screen.queryByTestId('specific')).toBeNull()
      expect(screen.getByTestId('generic').textContent).toBe('Server error')
    })
  })

  describe('prop: render', () => {
    it('supports function render prop receiving props and FieldErrorState', () => {
      render(() => (
        <Field.Root invalid>
          <Field.Control />
          <Field.Error
            forceShow
            render={(props, state) => (
              <p {...props} data-testid="fn-err" data-valid-state={String(state.valid)} />
            )}
          >
            Paragraph Error
          </Field.Error>
        </Field.Root>
      ))

      const el = screen.getByTestId('fn-err')
      expect(el.tagName).toBe('P')
      expect(el.getAttribute('data-valid-state')).toBe('false')
      expect(el.textContent).toBe('Paragraph Error')
    })
  })
})
