import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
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

  it('resyncs after delayed trusted reset default action and preserves pending validation on late preventDefault (E5)', async () => {
    let resolvePending!: (msg: string | null) => void
    const asyncValidate = vi.fn<() => Promise<string | null>>(
      () =>
        new Promise<string | null>((resolve) => {
          resolvePending = resolve
        }),
    )

    render(() => (
      <>
        <Form data-testid="delayed-form">
          <Field.Root name="code" validationMode="onChange">
            <Input data-testid="delayed-input" defaultValue="123" pattern="\d{3}" />
            <Field.Error data-testid="delayed-error" />
          </Field.Root>
        </Form>
        <Form data-testid="late-cancel-form">
          <Field.Root name="asyncCode" validationMode="onChange" validate={asyncValidate}>
            <Input data-testid="late-input" defaultValue="123" />
            <Field.Error data-testid="late-error" />
          </Field.Root>
        </Form>
      </>
    ))

    // 1) Simulate trusted reset where native default resets DOM value AFTER microtask checkpoint
    const delayedForm = screen.getByTestId('delayed-form') as HTMLFormElement
    const delayedInput = screen.getByTestId('delayed-input') as HTMLInputElement
    fireEvent.input(delayedInput, { target: { value: 'abc' } })
    flush()
    expect(delayedInput.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('delayed-error')).toBeTruthy()

    const resetEvent = new Event('reset', { bubbles: true, cancelable: true })
    delayedForm.dispatchEvent(resetEvent)
    // Microtask runs while DOM value is still 'abc'; native default applies before macrotask
    await Promise.resolve()
    delayedInput.value = delayedInput.defaultValue
    await new Promise<void>((r) => {
      setTimeout(r, 10)
    })
    flush()

    expect(delayedInput.value).toBe('123')
    expect(delayedInput.validity.valid).toBe(true)
    expect(delayedInput.getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByTestId('delayed-error')).toBeNull()

    // 2) Late preventDefault on window must NOT cancel pending async validation on retained bad input
    const lateForm = screen.getByTestId('late-cancel-form') as HTMLFormElement
    const lateInput = screen.getByTestId('late-input') as HTMLInputElement
    const lateCanceler = (ev: Event) => {
      if (ev.target === lateForm) {
        ev.preventDefault()
      }
    }
    window.addEventListener('reset', lateCanceler)
    try {
      fireEvent.input(lateInput, { target: { value: 'bad-async' } })
      flush()
      lateForm.reset()
      await Promise.resolve()
      await new Promise<void>((r) => {
        setTimeout(r, 10)
      })
      resolvePending('Still invalid after canceled reset')
      await Promise.resolve()
      await Promise.resolve()
      flush()

      expect(lateInput.value).toBe('bad-async')
      expect(lateInput.getAttribute('aria-invalid')).toBe('true')
      expect(screen.getByTestId('late-error').textContent).toBe(
        'Still invalid after canceled reset',
      )
    } finally {
      window.removeEventListener('reset', lateCanceler)
    }
  })

  it('does not emit phantom Field.Error when an untouched invalid Input unmounts while Field.Root remains (E5 teardown)', () => {
    const [showInput, setShowInput] = createSignal(true)

    render(() => (
      <Form>
        <Field.Root name="code" data-testid="field-root">
          <Show when={showInput()}>
            <Input data-testid="teardown-input" defaultValue="abc" pattern="\d{3}" />
          </Show>
          <Field.Error data-testid="teardown-error" />
        </Field.Root>
      </Form>
    ))
    flush()

    expect(screen.queryByTestId('teardown-error')).toBeNull()
    setShowInput(false)
    flush()

    expect(screen.queryByTestId('teardown-input')).toBeNull()
    expect(screen.queryByTestId('teardown-error')).toBeNull()
    expect(screen.getByTestId('field-root').hasAttribute('data-invalid')).toBe(false)
  })

  it('preserves pending validator on late-canceled controlled reset, does not kill same-task actionsRef.validate, and keeps sticky dirty on accepted reset (E5)', async () => {
    // 1) Late-canceled controlled native reset must NOT cancel pending async validator
    let resolveControlled!: (msg: string | null) => void
    const controlledValidate = vi.fn<() => Promise<string | null>>(
      () =>
        new Promise<string | null>((resolve) => {
          resolveControlled = resolve
        }),
    )
    const [ctrlVal, setCtrlVal] = createSignal('123')

    // 2) Reset then actionsRef.validate in same task must NOT kill newer generation
    let resolveNewer!: (msg: string | null) => void
    let callCount = 0
    const genValidate = vi.fn<() => Promise<string | null>>(() => {
      callCount += 1
      return new Promise<string | null>((resolve) => {
        if (callCount === 2) {
          resolveNewer = resolve
        }
      })
    })
    const actions: { field: { validate: () => void } | null } = { field: null }

    render(() => (
      <>
        <Form data-testid="ctrl-reset-form">
          <Field.Root name="ctrl" validationMode="onChange" validate={controlledValidate}>
            <Input
              data-testid="ctrl-input"
              value={ctrlVal()}
              onValueChange={(next) => setCtrlVal(next)}
            />
            <Field.Error data-testid="ctrl-error" />
          </Field.Root>
        </Form>
        <Form data-testid="gen-reset-form">
          <Field.Root
            name="gen"
            data-testid="gen-field"
            validationMode="onChange"
            validate={genValidate}
            actionsRef={(a) => {
              actions.field = a
            }}
          >
            <Input data-testid="gen-input" defaultValue="123" />
            <Field.Error data-testid="gen-error" />
          </Field.Root>
        </Form>
        <Form data-testid="dirty-reset-form">
          <Field.Root name="sticky" data-testid="dirty-field" validationMode="onChange">
            <Input data-testid="dirty-input" defaultValue="123" pattern="\d{3}" />
            <Field.Error data-testid="dirty-error" />
          </Field.Root>
        </Form>
      </>
    ))
    flush()

    // Case 1: Late-canceled controlled reset
    const ctrlForm = screen.getByTestId('ctrl-reset-form') as HTMLFormElement
    const ctrlInput = screen.getByTestId('ctrl-input') as HTMLInputElement
    const cancelCtrlReset = (ev: Event) => {
      if (ev.target === ctrlForm) {
        ev.preventDefault()
      }
    }
    window.addEventListener('reset', cancelCtrlReset)
    try {
      fireEvent.input(ctrlInput, { target: { value: 'bad' } })
      flush()
      ctrlForm.reset()
      await new Promise<void>((r) => {
        setTimeout(r, 10)
      })
      resolveControlled('Controlled async error')
      await Promise.resolve()
      await Promise.resolve()
      flush()
      expect(ctrlInput.value).toBe('bad')
      expect(ctrlInput.getAttribute('aria-invalid')).toBe('true')
      expect(screen.getByTestId('ctrl-error').textContent).toBe('Controlled async error')
    } finally {
      window.removeEventListener('reset', cancelCtrlReset)
    }

    // Case 2: Reset then actionsRef.validate in same task must NOT kill newer generation
    const genForm = screen.getByTestId('gen-reset-form') as HTMLFormElement
    const genInput = screen.getByTestId('gen-input') as HTMLInputElement
    fireEvent.input(genInput, { target: { value: 'abc' } })
    flush()
    expect(callCount).toBe(1)

    genForm.reset()
    actions.field?.validate()
    expect(callCount).toBe(2)

    await new Promise<void>((r) => {
      setTimeout(r, 10)
    })
    resolveNewer('Newer validation error')
    await Promise.resolve()
    await Promise.resolve()
    flush()
    expect(genInput.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('gen-error').textContent).toBe('Newer validation error')

    // Case 3: Accepted trusted reset clears aria-invalid/error while keeping sticky dirty
    const dirtyForm = screen.getByTestId('dirty-reset-form') as HTMLFormElement
    const dirtyField = screen.getByTestId('dirty-field')
    const dirtyInput = screen.getByTestId('dirty-input') as HTMLInputElement
    fireEvent.input(dirtyInput, { target: { value: 'abc' } })
    flush()
    expect(dirtyField.hasAttribute('data-dirty')).toBe(true)
    expect(dirtyInput.getAttribute('aria-invalid')).toBe('true')

    const trustedReset = new Event('reset', { bubbles: true, cancelable: true })
    dirtyForm.dispatchEvent(trustedReset)
    await Promise.resolve()
    dirtyInput.value = dirtyInput.defaultValue
    await new Promise<void>((r) => {
      setTimeout(r, 10)
    })
    flush()
    expect(dirtyInput.value).toBe('123')
    expect(dirtyInput.getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByTestId('dirty-error')).toBeNull()
    expect(dirtyField.hasAttribute('data-dirty')).toBe(true)
  })
})

describe('audit regression F21: uncontrolled defaultValue updates form reset baseline', () => {
  it('updates DOM defaultValue for form.reset() without clobbering user input', () => {
    const [defaultVal, setDefaultVal] = createSignal('initial')

    render(() => (
      <Form data-testid="form">
        <Field.Root name="title">
          <Field.Control data-testid="input" defaultValue={defaultVal()} />
        </Field.Root>
      </Form>
    ))

    const form = screen.getByTestId('form') as HTMLFormElement
    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input.value).toBe('initial')
    expect(input.defaultValue).toBe('initial')

    fireEvent.input(input, { target: { value: 'user typed' } })
    flush()
    expect(input.value).toBe('user typed')

    setDefaultVal('updated-default')
    flush()
    expect(input.value).toBe('user typed')
    expect(input.defaultValue).toBe('updated-default')

    form.reset()
    flush()
    expect(input.value).toBe('updated-default')
  })
})
