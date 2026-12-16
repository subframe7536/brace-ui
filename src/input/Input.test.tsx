import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../field'
import { Form } from '../form'

import { Input, InputDataAttributes } from './index'

describe('<Input />', () => {
  it('renders a native input element and forwards ref and native attributes', () => {
    let capturedRef: HTMLInputElement | undefined

    render(() => (
      <Input
        ref={(el) => {
          capturedRef = el
        }}
        id="email-input"
        type="email"
        placeholder="name@example.com"
        name="email"
      />
    ))

    const input = screen.getByPlaceholderText('name@example.com') as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.id).toBe('email-input')
    expect(input.type).toBe('email')
    expect(input.name).toBe('email')
    expect(input.disabled).toBe(false)
    expect(input.hasAttribute(InputDataAttributes.disabled)).toBe(false)
    expect(capturedRef).toBe(input)
  })

  it('supports uncontrolled defaultValue, onValueChange, cancel(), and native form reset', () => {
    const handleValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Form data-testid="form">
        <Field.Root name="note">
          <Input defaultValue="hello" onValueChange={handleValueChange} />
        </Field.Root>
      </Form>
    ))

    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(input.value).toBe('hello')

    fireEvent.input(input, { target: { value: 'hello world' } })
    expect(handleValueChange).toHaveBeenCalledTimes(1)
    expect(handleValueChange.mock.calls[0]![0]).toBe('hello world')
    expect(input.hasAttribute(InputDataAttributes.dirty)).toBe(true)

    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    flush()
    expect(input.value).toBe('hello')
    expect(handleValueChange).toHaveBeenCalledTimes(1)
    expect(input.hasAttribute(InputDataAttributes.dirty)).toBe(true)
  })

  it('supports controlled value and restores DOM value when eventDetails.cancel() is called', () => {
    function ControlledInput() {
      const [value, setValue] = createSignal('abc')
      return (
        <Input
          value={value()}
          onValueChange={(next, details) => {
            if (next.length <= 4) {
              setValue(next)
            } else {
              details.cancel()
            }
          }}
        />
      )
    }

    render(() => <ControlledInput />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(input.value).toBe('abc')

    fireEvent.input(input, { target: { value: 'abcd' } })
    expect(input.value).toBe('abcd')

    fireEvent.input(input, { target: { value: 'abcde' } })
    expect(input.value).toBe('abcd')
  })

  it('integrates with Field.Root for dirty, touched, filled, focused, valid, and invalid states', async () => {
    render(() => (
      <Field.Root
        name="username"
        validationMode="onBlur"
        validate={(v) => (v === 'bad' ? 'Invalid username' : null)}
      >
        <Field.Label>Username</Field.Label>
        <Input defaultValue="" />
        <Field.Error />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(input.hasAttribute(InputDataAttributes.filled)).toBe(false)

    fireEvent.focus(input)
    expect(input.hasAttribute(InputDataAttributes.focused)).toBe(true)

    fireEvent.input(input, { target: { value: 'bad' } })
    expect(input.hasAttribute(InputDataAttributes.dirty)).toBe(true)
    expect(input.hasAttribute(InputDataAttributes.filled)).toBe(true)

    fireEvent.blur(input)
    await Promise.resolve()
    flush()
    expect(input.hasAttribute(InputDataAttributes.touched)).toBe(true)
    expect(input.hasAttribute(InputDataAttributes.focused)).toBe(false)
    expect(input.hasAttribute(InputDataAttributes.invalid)).toBe(true)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Invalid username')).toBeTruthy()
  })

  it('preserves pre-hydration user input when hydrated element already has matching defaultValue', async () => {
    const preHydrated = document.createElement('input')
    preHydrated.defaultValue = 'server'
    preHydrated.value = 'typed-before-hydration'

    render(() => (
      <Input
        defaultValue="server"
        render={(props) => {
          const refs = Array.isArray(props.ref) ? props.ref : [props.ref]
          queueMicrotask(() => {
            for (const r of refs) {
              if (typeof r === 'function') {
                r(preHydrated as never)
              }
            }
          })
          return preHydrated
        }}
      />
    ))

    await Promise.resolve()
    expect(preHydrated.defaultValue).toBe('server')
    expect(preHydrated.value).toBe('typed-before-hydration')
  })
  it('cancels pending async validation and resyncs filled/validity on native form reset (E5)', async () => {
    let resolveValidation!: (result: string | null) => void
    const validate = vi.fn<() => Promise<string | null>>(
      () =>
        new Promise<string | null>((resolve) => {
          resolveValidation = resolve
        }),
    )
    const [formId, setFormId] = createSignal('form-1')

    render(() => (
      <>
        <form id="form-1" data-testid="form-1" />
        <form id="form-2" data-testid="form-2" />
        <Field.Root name="code" validationMode="onChange" validate={validate}>
          <Input form={formId()} data-testid="input" />
          <Field.Error data-testid="error" />
        </Field.Root>
      </>
    ))

    const input = screen.getByTestId('input') as HTMLInputElement
    fireEvent.input(input, { target: { value: 'bad' } })
    expect(input.hasAttribute(InputDataAttributes.filled)).toBe(true)

    setFormId('form-2')
    flush()

    ;(screen.getByTestId('form-2') as HTMLFormElement).reset()
    flush()

    expect(input.value).toBe('')
    expect(input.hasAttribute(InputDataAttributes.filled)).toBe(false)

    resolveValidation('not accepted')
    await Promise.resolve()
    await Promise.resolve()
    flush()

    expect(input.validity.customError).toBe(false)
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByTestId('error')).toBeNull()
  })

  it('resyncs post-reset native pattern validity from invalid to valid and inverse valid to invalid (E5)', async () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Form data-testid="form">
        <Field.Root name="validDefault" validationMode="onChange">
          <Input
            data-testid="valid-default"
            defaultValue="123"
            pattern="\d{3}"
            onValueChange={onValueChange}
          />
          <Field.Error data-testid="valid-default-error" />
        </Field.Root>
        <Field.Root name="invalidDefault" validationMode="onChange">
          <Input data-testid="invalid-default" defaultValue="abc" pattern="\d{3}" />
          <Field.Error data-testid="invalid-default-error" />
        </Field.Root>
      </Form>
    ))

    const form = screen.getByTestId('form') as HTMLFormElement
    const validDefault = screen.getByTestId('valid-default') as HTMLInputElement
    const invalidDefault = screen.getByTestId('invalid-default') as HTMLInputElement

    // Valid default '123' -> edit to invalid 'abc'
    fireEvent.input(validDefault, { target: { value: 'abc' } })
    flush()
    expect(validDefault.validity.valid).toBe(false)
    expect(validDefault.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('valid-default-error')).toBeTruthy()

    // Invalid default 'abc' -> edit to valid '123'
    fireEvent.input(invalidDefault, { target: { value: '123' } })
    flush()
    expect(invalidDefault.validity.valid).toBe(true)
    expect(invalidDefault.getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByTestId('invalid-default-error')).toBeNull()

    const callsBeforeReset = onValueChange.mock.calls.length
    form.reset()
    await Promise.resolve()
    flush()

    // Post-reset: validDefault is back to '123' (valid), invalidDefault is back to 'abc' (invalid)
    expect(validDefault.value).toBe('123')
    expect(validDefault.validity.valid).toBe(true)
    expect(validDefault.getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByTestId('valid-default-error')).toBeNull()

    expect(invalidDefault.value).toBe('abc')
    expect(invalidDefault.validity.valid).toBe(false)
    expect(invalidDefault.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('invalid-default-error')).toBeTruthy()
    expect(onValueChange).toHaveBeenCalledTimes(callsBeforeReset)
  })

  it('does not invalidate or clear errors on a canceled form reset (E5 negative control)', async () => {
    const clearErrors = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Form
        data-testid="canceled-form"
        errors={{ code: 'Server error' }}
        onClearErrors={clearErrors}
        onReset={(event) => event.preventDefault()}
      >
        <Field.Root name="code" validationMode="onChange">
          <Input data-testid="input" defaultValue="123" pattern="\d{3}" />
          <Field.Error data-testid="error" />
        </Field.Root>
      </Form>
    ))

    const form = screen.getByTestId('canceled-form') as HTMLFormElement
    const input = screen.getByTestId('input') as HTMLInputElement

    fireEvent.input(input, { target: { value: 'abc' } })
    flush()
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('error')).toBeTruthy()

    const clearsBefore = clearErrors.mock.calls.length
    form.reset()
    await Promise.resolve()
    flush()

    expect(input.value).toBe('abc')
    expect(input.validity.valid).toBe(false)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('error')).toBeTruthy()
    expect(clearErrors).toHaveBeenCalledTimes(clearsBefore)
  })
})
