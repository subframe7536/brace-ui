import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { Portal } from '@solidjs/web'
import { For, Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Checkbox } from '../checkbox'
import { CheckboxGroup } from '../checkbox-group'
import { Field } from '../field'
import { Fieldset } from '../fieldset'
import { Input } from '../input'
import { useFormContext } from '../internals/form-context'
import { REASONS } from '../internals/reasons'
import { NumberField } from '../number-field'
import { OTPField } from '../otp-field'
import { Slider } from '../slider'
import { Switch } from '../switch'

import { Form } from './index'
import type { FormActions, FormErrors, FormValidationMode } from './index'

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  flush()
}

describe('<Form />', () => {
  it('renders a native form and forwards ref', () => {
    let capturedRef: HTMLFormElement | undefined

    render(() => (
      <Form
        data-testid="form"
        ref={(el) => {
          capturedRef = el
        }}
      />
    ))

    const form = screen.getByTestId('form') as HTMLFormElement
    expect(form.tagName).toBe('FORM')
    expect(capturedRef).toBe(form)
  })

  it('does not submit if there are errors', () => {
    const onSubmit = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Form onSubmit={onSubmit}>
        <Field.Root>
          <Field.Control required />
          <Field.Error data-testid="error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(screen.getByTestId('error')).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('blocks submit and focuses the first invalid field across custom and native validation', () => {
    const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
    const select = vi.spyOn(HTMLInputElement.prototype, 'select')

    try {
      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="custom" validate={() => 'custom error'}>
            <Field.Control data-testid="custom" />
          </Field.Root>
          <Field.Root name="native">
            <Field.Control data-testid="native" required />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(screen.getByTestId('custom'))
      expect(select).toHaveBeenCalledTimes(1)
    } finally {
      select.mockRestore()
    }
  })

  it('keeps focusing the first invalid field after a control value changes', () => {
    render(() => (
      <Form>
        <Field.Root name="a">
          <Checkbox.Root required data-testid="a" />
        </Field.Root>
        <Field.Root name="b">
          <Checkbox.Root required data-testid="b" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    const checkboxA = screen.getByTestId('a')
    const submit = screen.getByRole('button', { name: 'Submit' })

    fireEvent.click(submit)
    expect(document.activeElement).toBe(checkboxA)

    fireEvent.click(checkboxA)
    fireEvent.click(checkboxA)

    fireEvent.click(submit)
    expect(document.activeElement).toBe(checkboxA)
  })

  it('keeps the registration-order focus fallback stable across disconnected trees', () => {
    const firstHost = document.createElement('div')
    const secondHost = document.createElement('div')
    const firstContainer = document.createElement('div')
    const secondContainer = document.createElement('div')
    const firstRoot = firstHost.attachShadow({ mode: 'open' })
    const secondRoot = secondHost.attachShadow({ mode: 'open' })
    firstRoot.append(firstContainer)
    secondRoot.append(secondContainer)
    document.body.append(firstHost, secondHost)

    try {
      render(() => (
        <Form>
          <Portal mount={firstContainer}>
            <Field.Root name="a">
              <Checkbox.Root required data-testid="a" />
            </Field.Root>
          </Portal>
          <Portal mount={secondContainer}>
            <Field.Root name="b">
              <Checkbox.Root required data-testid="b" />
            </Field.Root>
          </Portal>
          <button type="submit">Submit</button>
        </Form>
      ))

      const checkboxA = firstContainer.querySelector<HTMLElement>('[data-testid="a"]')!
      const form = screen.getByRole('button', { name: 'Submit' }).closest('form')!

      fireEvent.submit(form)
      expect(firstRoot.activeElement).toBe(checkboxA)

      fireEvent.click(checkboxA)
      fireEvent.click(checkboxA)
      fireEvent.submit(form)

      expect(firstRoot.activeElement).toBe(checkboxA)
    } finally {
      firstHost.remove()
      secondHost.remove()
    }
  })

  it('focuses the first invalid field in document order when keyed fields are reordered', () => {
    const [names, setNames] = createSignal(['a', 'b'])

    render(() => (
      <div>
        <button type="button" onClick={() => setNames(['b', 'a'])}>
          Reorder
        </button>
        <Form>
          <For each={names()}>
            {(name) => (
              <Field.Root name={name}>
                <Checkbox.Root required data-testid={name} />
              </Field.Root>
            )}
          </For>
          <button type="submit">Submit</button>
        </Form>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Reorder' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(document.activeElement).toBe(screen.getByTestId('b'))
  })

  it('submits when a valid async validator is pending', () => {
    const onSubmit = vi.fn<(event: Event) => void>((event) => {
      event.preventDefault()
    })
    const validate = vi.fn<() => Promise<null>>(() => new Promise<null>(() => {}))

    render(() => (
      <Form onSubmit={onSubmit}>
        <Field.Root validate={validate}>
          <Field.Control />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(validate).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('re-runs an onBlur cross-field validator on submit', () => {
    const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
    const validate = vi.fn<(value: unknown, formValues: Record<string, unknown>) => string | null>(
      (value, formValues) => (value !== formValues.password ? 'Passwords do not match' : null),
    )

    render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="password" validationMode="onBlur">
          <Field.Control data-testid="password" />
        </Field.Root>
        <Field.Root name="confirmPassword" validationMode="onBlur" validate={validate}>
          <Field.Control data-testid="confirm" />
          <Field.Error data-testid="confirm-error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    const password = screen.getByTestId('password')
    const confirm = screen.getByTestId('confirm')

    fireEvent.input(password, { target: { value: 'secret' } })
    fireEvent.input(confirm, { target: { value: 'typo' } })
    fireEvent.blur(confirm)

    expect(validate).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('confirm-error').textContent).toBe('Passwords do not match')

    fireEvent.input(password, { target: { value: 'typo' } })
    fireEvent.blur(password)

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(validate).toHaveBeenCalledTimes(2)
    expect(screen.queryByTestId('confirm-error')).toBeNull()
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
  })

  it('retires a stale async validation result on the next submit', async () => {
    const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
    const validate = vi.fn<(value: unknown) => Promise<string | null>>((value) =>
      Promise.resolve(value === 'bad' ? 'async error' : null),
    )

    render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="field" validationMode="onSubmit" validate={validate}>
          <Field.Control data-testid="control" defaultValue="bad" />
          <Field.Error data-testid="error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    const control = screen.getByTestId('control')
    const submit = screen.getByRole('button', { name: 'Submit' })

    fireEvent.click(submit)
    expect(onFormSubmit).toHaveBeenCalledTimes(1)

    await flushMicrotasks()
    await waitFor(() => {
      expect(screen.getByTestId('error').textContent).toBe('async error')
    })

    fireEvent.input(control, { target: { value: 'good' } })
    fireEvent.click(submit)
    expect(onFormSubmit).toHaveBeenCalledTimes(2)
    expect(screen.queryByTestId('error')).toBeNull()
    await flushMicrotasks()
  })

  it.each([{ validationMode: 'onBlur' as const }, { validationMode: 'onChange' as const }])(
    'blocks submission on a resolved async error in $validationMode mode',
    async ({ validationMode }) => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
      const validate = vi.fn<(value: unknown) => Promise<string | null>>((value) =>
        Promise.resolve(value === 'taken' ? 'Username is taken' : null),
      )

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="username" validationMode={validationMode} validate={validate}>
            <Field.Control data-testid="control" />
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const control = screen.getByTestId('control')
      fireEvent.input(control, { target: { value: 'taken' } })
      fireEvent.blur(control)
      await flushMicrotasks()

      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Username is taken')
      })

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('error').textContent).toBe('Username is taken')
    },
  )

  it('does not submit if an unnamed registered field control is invalid', () => {
    const onSubmit = vi.fn<(event: Event) => void>((event) => {
      event.preventDefault()
    })

    render(() => (
      <Form onSubmit={onSubmit}>
        <Field.Root>
          <Switch.Root required />
          <Field.Error data-testid="error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('switch').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('error')).toBeTruthy()
  })

  it('clears invalid state for an unnamed registered field control on change', () => {
    const onSubmit = vi.fn<(event: Event) => void>((event) => {
      event.preventDefault()
    })

    render(() => (
      <Form onSubmit={onSubmit}>
        <Field.Root>
          <Switch.Root required />
          <Field.Error data-testid="error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    const submit = screen.getByRole('button', { name: 'Submit' })
    const switchControl = screen.getByRole('switch')

    fireEvent.click(submit)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(switchControl.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('error')).toBeTruthy()

    fireEvent.click(switchControl)
    expect(switchControl.hasAttribute('aria-invalid')).toBe(false)
    expect(screen.queryByTestId('error')).toBeNull()

    fireEvent.click(submit)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('keeps same-name field validity scoped on submit', () => {
    const onSubmit = vi.fn<(event: Event) => void>((event) => {
      event.preventDefault()
    })

    render(() => (
      <Form onSubmit={onSubmit}>
        <Field.Root name="shared">
          <Switch.Root required data-testid="first" />
          <Field.Error data-testid="first-error" />
        </Field.Root>
        <Field.Root name="shared">
          <Switch.Root required defaultChecked data-testid="second" />
          <Field.Error data-testid="second-error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByTestId('first').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('first-error')).toBeTruthy()
    expect(screen.getByTestId('second').hasAttribute('aria-invalid')).toBe(false)
    expect(screen.queryByTestId('second-error')).toBeNull()
  })

  it('removes the previous registered field id when another control takes over', () => {
    const onSubmit = vi.fn<(event: Event) => void>((event) => {
      event.preventDefault()
    })

    render(() => (
      <Form onSubmit={onSubmit}>
        <Field.Root>
          <Switch.Root required data-testid="first" />
          <Switch.Root required defaultChecked data-testid="second" />
          <Field.Error data-testid="error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('error')).toBeNull()
    expect(screen.getByTestId('first').hasAttribute('aria-invalid')).toBe(false)
    expect(screen.getByTestId('second').hasAttribute('aria-invalid')).toBe(false)
  })

  it('removes unmounted fields from the form', () => {
    const submitSpy = vi.fn<(event: Event) => void>((event) => event.preventDefault())
    const [showEmail, setShowEmail] = createSignal(true)

    render(() => (
      <Form onSubmit={submitSpy}>
        <Field.Root name="name">
          <Field.Control defaultValue="Alice" />
        </Field.Root>
        <button type="button" onClick={() => setShowEmail((prev) => !prev)}>
          Toggle email
        </button>
        <Show when={showEmail()}>
          <Field.Root name="email">
            <Field.Control defaultValue="" required data-testid="email" />
          </Field.Root>
        </Show>
        <button type="submit">Submit</button>
      </Form>
    ))

    const submit = screen.getByRole('button', { name: 'Submit' })
    fireEvent.click(submit)
    expect(submitSpy).toHaveBeenCalledTimes(0)
    expect(screen.getByTestId('email').getAttribute('aria-invalid')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Toggle email' }))
    fireEvent.click(submit)
    expect(submitSpy).toHaveBeenCalledTimes(1)
  })

  it('excludes disabled fieldset fields from validation and onFormSubmit values', () => {
    const handleSubmit = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Form onFormSubmit={handleSubmit}>
        <Fieldset.Root disabled>
          <Field.Root name="disabled">
            <Field.Control required data-testid="disabled" />
          </Field.Root>
        </Fieldset.Root>
        <Field.Root name="enabled">
          <Field.Control defaultValue="sent" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(handleSubmit).toHaveBeenCalledTimes(1)
    expect(handleSubmit.mock.lastCall?.[0]).toEqual({ enabled: 'sent' })
    expect(screen.getByTestId('disabled').hasAttribute('aria-invalid')).toBe(false)
  })

  it('clears invalid UI when a fieldset field becomes disabled', () => {
    const handleSubmit = vi.fn<(...args: Array<any>) => any>()
    const [disabled, setDisabled] = createSignal(false)

    render(() => (
      <Form onFormSubmit={handleSubmit}>
        <Fieldset.Root disabled={disabled()}>
          <Field.Root name="disabled">
            <Field.Control required data-testid="control" />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Fieldset.Root>
        <button type="button" onClick={() => setDisabled(true)}>
          Disable
        </button>
        <button type="button" onClick={() => setDisabled(false)}>
          Enable
        </button>
        <button type="submit">Submit</button>
      </Form>
    ))

    const submit = screen.getByRole('button', { name: 'Submit' })
    fireEvent.click(submit)
    expect(handleSubmit).not.toHaveBeenCalled()
    expect(screen.getByTestId('control').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('error')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Disable' }))
    expect((screen.getByTestId('control') as HTMLInputElement).disabled).toBe(true)
    expect(screen.getByTestId('control').hasAttribute('aria-invalid')).toBe(false)
    expect(screen.queryByTestId('error')).toBeNull()

    fireEvent.click(submit)
    expect(handleSubmit).toHaveBeenCalledTimes(1)
    expect(handleSubmit.mock.lastCall?.[0]).toEqual({})

    fireEvent.click(screen.getByRole('button', { name: 'Enable' }))
    fireEvent.click(submit)
    expect(handleSubmit).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('control').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('error')).toBeTruthy()
  })

  it('clears invalid attributes when a field control becomes disabled', () => {
    const handleSubmit = vi.fn<(...args: Array<any>) => any>()
    const [disabled, setDisabled] = createSignal(false)

    render(() => (
      <Form onFormSubmit={handleSubmit}>
        <Field.Root name="disabled">
          <Field.Control disabled={disabled()} required data-testid="control" />
        </Field.Root>
        <button type="button" onClick={() => setDisabled(true)}>
          Disable
        </button>
        <button type="submit">Submit</button>
      </Form>
    ))

    const submit = screen.getByRole('button', { name: 'Submit' })
    fireEvent.click(submit)
    expect(screen.getByTestId('control').getAttribute('aria-invalid')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Disable' }))
    expect((screen.getByTestId('control') as HTMLInputElement).disabled).toBe(true)
    expect(screen.getByTestId('control').hasAttribute('aria-invalid')).toBe(false)

    fireEvent.click(submit)
    expect(handleSubmit).toHaveBeenCalledTimes(1)
    expect(handleSubmit.mock.lastCall?.[0]).toEqual({})
  })

  it('re-registers field controls when they become enabled again', () => {
    const handleSubmit = vi.fn<(...args: Array<any>) => any>()
    const [disabled, setDisabled] = createSignal(false)

    render(() => (
      <Form onFormSubmit={handleSubmit}>
        <Field.Root name="control">
          <Field.Control disabled={disabled()} required data-testid="control" />
        </Field.Root>
        <button type="button" onClick={() => setDisabled(true)}>
          Disable
        </button>
        <button type="button" onClick={() => setDisabled(false)}>
          Enable
        </button>
        <button type="submit">Submit</button>
      </Form>
    ))

    const submit = screen.getByRole('button', { name: 'Submit' })
    fireEvent.click(submit)
    expect(handleSubmit).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Disable' }))
    fireEvent.click(submit)
    expect(handleSubmit).toHaveBeenCalledTimes(1)
    expect(handleSubmit.mock.lastCall?.[0]).toEqual({})

    fireEvent.click(screen.getByRole('button', { name: 'Enable' }))
    fireEvent.click(submit)
    expect(handleSubmit).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('control').getAttribute('aria-invalid')).toBe('true')

    fireEvent.input(screen.getByTestId('control'), { target: { value: 'sent' } })
    fireEvent.click(submit)
    expect(handleSubmit).toHaveBeenCalledTimes(2)
    expect(handleSubmit.mock.lastCall?.[0]).toEqual({ control: 'sent' })
  })

  it('does not submit when invalid prop remains true even if validate returns null', () => {
    const submitSpy = vi.fn<(...args: Array<any>) => any>()
    const validateSpy = vi.fn<() => null>(() => null)

    render(() => (
      <Form onSubmit={submitSpy}>
        <Field.Root name="name" invalid validate={validateSpy} validationMode="onChange">
          <Field.Control data-testid="name" />
          <Field.Error data-testid="name-error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    const input = screen.getByTestId('name')
    fireEvent.input(input, { target: { value: 'o' } })
    expect(validateSpy).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(submitSpy).toHaveBeenCalledTimes(0)
    expect(input.getAttribute('aria-invalid')).toBe('true')
  })

  it('propagates validationMode reactively via FormContext', () => {
    const [mode, setMode] = createSignal<FormValidationMode>('onSubmit')

    function Inspector() {
      const ctx = useFormContext()
      return <div data-testid="inspector" data-mode={ctx.validationMode()} />
    }

    render(() => (
      <Form validationMode={mode()}>
        <Inspector />
      </Form>
    ))

    expect(screen.getByTestId('inspector').getAttribute('data-mode')).toBe('onSubmit')
    setMode('onBlur')
    flush()
    expect(screen.getByTestId('inspector').getAttribute('data-mode')).toBe('onBlur')
  })

  describe('prop: errors', () => {
    it('marks Field.Control as invalid and populates Field.Error', () => {
      render(() => (
        <Form errors={{ foo: 'bar' }}>
          <Field.Root name="foo">
            <Field.Control />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('error').textContent).toBe('bar')
      expect(screen.getByRole('textbox').getAttribute('aria-invalid')).toBe('true')
    })

    it('does not mark Field.Control as invalid if no error is provided', () => {
      render(() => (
        <Form>
          <Field.Root name="foo">
            <Field.Control />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>
      ))

      expect(screen.queryByTestId('error')).toBeNull()
      expect(screen.getByRole('textbox').hasAttribute('aria-invalid')).toBe(false)
    })

    it('focuses asynchronously replaced external errors and clears only the changed own property', async () => {
      const [errors, setErrors] = createSignal<FormErrors | undefined>(undefined)

      render(() => (
        <Form
          errors={errors()}
          onFormSubmit={() => {
            const nextErrors = Object.create(null) as Record<string, string>
            nextErrors.first = 'First error'
            nextErrors.second = 'Second error'
            void Promise.resolve().then(() => setErrors(nextErrors))
          }}
        >
          <Field.Root name="first">
            <Field.Control data-testid="first" />
            <Field.Error data-testid="first-error" />
          </Field.Root>
          <Field.Root name="second">
            <Field.Control data-testid="second" />
            <Field.Error data-testid="second-error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByTestId('first'))
      })
      expect(screen.getByTestId('first-error').textContent).toBe('First error')
      expect(screen.getByTestId('second-error').textContent).toBe('Second error')

      fireEvent.input(screen.getByTestId('first'), { target: { value: 'a' } })
      expect(screen.queryByTestId('first-error')).toBeNull()
      expect(screen.getByTestId('second-error').textContent).toBe('Second error')
    })

    it('focuses the first invalid field only on submit', () => {
      const [errors, setErrors] = createSignal<FormErrors>({})

      render(() => (
        <Form
          errors={errors()}
          onSubmit={(event) => {
            event.preventDefault()
            const formData = new FormData(event.currentTarget)
            const name = formData.get('name') as string
            const age = formData.get('age') as string
            setErrors({
              ...(name === '' && { name: 'Name is required' }),
              ...(age === '' && { age: 'Age is required' }),
            })
          }}
        >
          <Field.Root name="name">
            <Field.Control data-testid="name" />
            <Field.Error data-testid="name-error" />
          </Field.Root>
          <Field.Root name="age">
            <Field.Control data-testid="age" />
            <Field.Error data-testid="age-error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const submit = screen.getByRole('button', { name: 'Submit' })
      const name = screen.getByTestId('name')
      const age = screen.getByTestId('age')

      fireEvent.click(submit)
      expect(document.activeElement).toBe(name)

      fireEvent.input(name, { target: { value: 'John' } })
      expect(document.activeElement).not.toBe(age)

      fireEvent.click(submit)
      expect(document.activeElement).toBe(age)
    })

    it('does not swap focus immediately on change after two submissions', () => {
      const [errors, setErrors] = createSignal<FormErrors>({})

      render(() => (
        <Form
          errors={errors()}
          onSubmit={(event) => {
            event.preventDefault()
            const formData = new FormData(event.currentTarget)
            const name = formData.get('name') as string
            const age = formData.get('age') as string
            setErrors({
              ...(name === '' && { name: 'Name is required' }),
              ...(age === '' && { age: 'Age is required' }),
            })
          }}
        >
          <Field.Root name="name">
            <Field.Control data-testid="name" />
          </Field.Root>
          <Field.Root name="age">
            <Field.Control data-testid="age" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const submit = screen.getByRole('button', { name: 'Submit' })
      const name = screen.getByTestId('name')
      const age = screen.getByTestId('age')

      fireEvent.click(submit)
      expect(document.activeElement).toBe(name)

      fireEvent.click(submit)
      fireEvent.input(name, { target: { value: 'John' } })
      expect(document.activeElement).not.toBe(age)
    })

    it('removes errors upon change and calls onClearErrors', () => {
      const [errors, setErrors] = createSignal<FormErrors>({
        name: 'Name is required',
        age: 'Age is required',
      })
      const onClearErrors = vi.fn<(next: FormErrors) => void>((next) => setErrors(next))

      render(() => (
        <Form errors={errors()} onClearErrors={onClearErrors}>
          <Field.Root name="name">
            <Field.Control data-testid="name" />
            <Field.Error data-testid="name-error" />
          </Field.Root>
          <Field.Root name="age">
            <Field.Control data-testid="age" />
            <Field.Error data-testid="age-error" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('name-error')).toBeTruthy()
      expect(screen.getByTestId('age-error')).toBeTruthy()

      fireEvent.input(screen.getByTestId('name'), { target: { value: 'John' } })
      expect(onClearErrors).toHaveBeenCalledWith({ age: 'Age is required' })
      expect(screen.queryByTestId('name-error')).toBeNull()

      fireEvent.input(screen.getByTestId('age'), { target: { value: '42' } })
      expect(screen.queryByTestId('age-error')).toBeNull()
    })

    it('runs field validation on first change after Form error is set', () => {
      const validateSpy = vi.fn<(value: unknown) => string | null>((value) =>
        value === 'abcd' ? 'field error' : null,
      )
      const [errors, setErrors] = createSignal<FormErrors>({})

      render(() => (
        <Form
          errors={errors()}
          onSubmit={(event) => {
            event.preventDefault()
            const formData = new FormData(event.currentTarget)
            const name = formData.get('name') as string
            setErrors(name === 'abcde' ? { name: 'submit error' } : {})
          }}
        >
          <Field.Root name="name" validate={validateSpy}>
            <Field.Control data-testid="name" />
            <Field.Error data-testid="name-error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const input = screen.getByTestId('name')
      fireEvent.input(input, { target: { value: 'abcde' } })
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(screen.getByTestId('name-error').textContent).toBe('submit error')

      validateSpy.mockClear()
      fireEvent.input(input, { target: { value: 'abcd' } })
      expect(validateSpy).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('name-error').textContent).toBe('field error')
    })

    it('runs field validation on change when invalid prop is true and validationMode is onChange', () => {
      const validateSpy = vi.fn<() => string>(() => 'field error')

      render(() => (
        <Form errors={{ name: 'server error' }}>
          <Field.Root name="name" invalid validate={validateSpy} validationMode="onChange">
            <Field.Control data-testid="name" />
            <Field.Error data-testid="name-error" />
          </Field.Root>
        </Form>
      ))

      const input = screen.getByTestId('name')
      expect(screen.getByTestId('name-error').textContent).toBe('server error')

      fireEvent.input(input, { target: { value: 'a' } })
      expect(validateSpy).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('name-error').textContent).toBe('field error')
      expect(input.getAttribute('aria-invalid')).toBe('true')
    })

    it('does not run field validation on change for onBlur mode when invalid prop is true', () => {
      const validateSpy = vi.fn<() => string>(() => 'field error')

      render(() => (
        <Form errors={{ name: 'server error' }}>
          <Field.Root name="name" invalid validate={validateSpy} validationMode="onBlur">
            <Field.Control data-testid="name" />
            <Field.Error data-testid="name-error" />
          </Field.Root>
        </Form>
      ))

      const input = screen.getByTestId('name')
      expect(screen.getByTestId('name-error').textContent).toBe('server error')

      fireEvent.input(input, { target: { value: 'a' } })
      expect(validateSpy).toHaveBeenCalledTimes(0)
      expect(screen.queryByTestId('name-error')).toBeNull()

      fireEvent.blur(input)
      expect(validateSpy).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('name-error').textContent).toBe('field error')
    })

    it('removes errors for every field that changes within a single update', () => {
      const [a, setA] = createSignal(false)
      const [b, setB] = createSignal(false)
      const [c, setC] = createSignal(false)

      render(() => (
        <Form errors={{ a: 'A error', b: 'B error', c: 'C error' }}>
          <Field.Root name="a">
            <Switch.Root checked={a()} onCheckedChange={(v) => setA(v)} />
            <Field.Error data-testid="a-error" />
          </Field.Root>
          <Field.Root name="b">
            <Switch.Root checked={b()} onCheckedChange={(v) => setB(v)} />
            <Field.Error data-testid="b-error" />
          </Field.Root>
          <Field.Root name="c">
            <Switch.Root checked={c()} onCheckedChange={(v) => setC(v)} />
            <Field.Error data-testid="c-error" />
          </Field.Root>
          <button
            type="button"
            onClick={() => {
              setA(true)
              setB(true)
            }}
          >
            Change both
          </button>
        </Form>
      ))

      expect(screen.getByTestId('a-error')).toBeTruthy()
      expect(screen.getByTestId('b-error')).toBeTruthy()
      expect(screen.getByTestId('c-error')).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: 'Change both' }))
      expect(screen.queryByTestId('a-error')).toBeNull()
      expect(screen.queryByTestId('b-error')).toBeNull()
      expect(screen.getByTestId('c-error')).toBeTruthy()
    })
  })

  describe('prop: onFormSubmit', () => {
    it('runs with collected formValues and REASONS.none event details when valid', () => {
      const submitSpy = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={submitSpy}>
          <Field.Root name="username">
            <Field.Control defaultValue="alice132" />
          </Field.Root>
          <Field.Root name="quantity">
            <NumberField.Root defaultValue={5}>
              <NumberField.Input />
            </NumberField.Root>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(submitSpy).toHaveBeenCalledTimes(1)
      expect(submitSpy.mock.calls[0]?.[0]).toEqual({
        username: 'alice132',
        quantity: 5,
      })
      expect(submitSpy.mock.calls[0]?.[1]?.reason).toBe(REASONS.none)
      expect(submitSpy.mock.calls[0]?.[1]?.event?.defaultPrevented).toBe(true)
    })

    it('does not run when the form is invalid', () => {
      const submitSpy = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={submitSpy}>
          <Field.Root name="username">
            <Field.Control defaultValue="" required />
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      expect(screen.queryByTestId('error')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(submitSpy).toHaveBeenCalledTimes(0)
      expect(screen.getByTestId('error')).toBeTruthy()
    })
  })

  describe('prop: noValidate', () => {
    it('disables native validation if set to true (default)', () => {
      render(() => <Form data-testid="form" />)
      expect((screen.getByTestId('form') as HTMLFormElement).noValidate).toBe(true)
    })

    it('enables native validation if set to false', () => {
      render(() => <Form noValidate={false} data-testid="form" />)
      expect((screen.getByTestId('form') as HTMLFormElement).noValidate).toBe(false)
    })
  })

  describe('prop: actionsRef', () => {
    it('validates the form when the validate method is called', () => {
      let actions: FormActions | undefined

      render(() => (
        <div>
          <Form
            actionsRef={(a) => {
              actions = a
            }}
          >
            <Field.Root name="username">
              <Field.Control defaultValue="" required />
              <Field.Error data-testid="error" />
            </Field.Root>
            <Field.Root name="quantity" validate={() => 'error'}>
              <NumberField.Root defaultValue={5}>
                <NumberField.Input />
              </NumberField.Root>
              <Field.Error data-testid="error" />
            </Field.Root>
          </Form>
          <button type="button" onClick={() => actions?.validate()}>
            validate
          </button>
        </div>
      ))

      expect(screen.queryByTestId('error')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'validate' }))
      expect(screen.getAllByTestId('error').length).toBe(2)
    })

    it('validates a single field when validate is called with the field name', () => {
      let actions: FormActions | undefined

      render(() => (
        <div>
          <Form
            actionsRef={(a) => {
              actions = a
            }}
          >
            <Field.Root name="username">
              <Field.Control defaultValue="" required />
              <Field.Error data-testid="error" />
            </Field.Root>
            <Field.Root name="quantity" validate={() => 'number field error'}>
              <NumberField.Root defaultValue={5}>
                <NumberField.Input />
              </NumberField.Root>
              <Field.Error data-testid="error" />
            </Field.Root>
          </Form>
          <button type="button" onClick={() => actions?.validate('quantity')}>
            validate
          </button>
        </div>
      ))

      expect(screen.queryByTestId('error')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'validate' }))
      expect(screen.getByTestId('error').textContent).toBe('number field error')
    })

    it('targets only the current registration after name, id, and control replacement', () => {
      const initialValidate = vi.fn<() => null>(() => null)
      const renamedValidate = vi.fn<() => null>(() => null)
      const replacementValidate = vi.fn<() => null>(() => null)
      let actions: FormActions | undefined
      const [step, setStep] = createSignal(0)

      render(() => (
        <div>
          <Form
            actionsRef={(a) => {
              actions = a
            }}
          >
            <Show when={step() !== 2}>
              <Field.Root
                name={step() === 0 ? 'initial' : 'current'}
                validate={
                  step() === 0
                    ? initialValidate
                    : step() === 1
                      ? renamedValidate
                      : replacementValidate
                }
              >
                <Field.Control id={`control-${step()}`} />
              </Field.Root>
            </Show>
          </Form>
          <button type="button" onClick={() => setStep(1)}>
            Rename
          </button>
          <button type="button" onClick={() => setStep(2)}>
            Unmount
          </button>
          <button type="button" onClick={() => setStep(3)}>
            Replace
          </button>
          <button type="button" onClick={() => actions?.validate('initial')}>
            Validate initial
          </button>
          <button type="button" onClick={() => actions?.validate('current')}>
            Validate current
          </button>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Rename' }))
      fireEvent.click(screen.getByRole('button', { name: 'Validate initial' }))
      fireEvent.click(screen.getByRole('button', { name: 'Validate current' }))
      expect(initialValidate).not.toHaveBeenCalled()
      expect(renamedValidate).toHaveBeenCalledTimes(1)

      fireEvent.click(screen.getByRole('button', { name: 'Unmount' }))
      fireEvent.click(screen.getByRole('button', { name: 'Validate current' }))
      expect(renamedValidate).toHaveBeenCalledTimes(1)

      fireEvent.click(screen.getByRole('button', { name: 'Replace' }))
      fireEvent.click(screen.getByRole('button', { name: 'Validate current' }))
      expect(replacementValidate).toHaveBeenCalledTimes(1)
    })
  })
  describe('form ownership (E1)', () => {
    it('excludes foreign-owned controls from Form A values, validation, and focus across controls', () => {
      const submitSpy = vi.fn<(values: Record<string, unknown>) => void>()

      render(() => (
        <>
          <Form id="form-a" onFormSubmit={submitSpy}>
            <Field.Root name="owned">
              <Input defaultValue="ok" />
            </Field.Root>
            <Field.Root name="foreignInput">
              <Input form="form-b" defaultValue="x" required />
            </Field.Root>
            <Field.Root name="foreignCheckbox">
              <Checkbox.Root form="form-b" defaultChecked required />
            </Field.Root>
            <Field.Root name="foreignSwitch">
              <Switch.Root form="form-b" defaultChecked required />
            </Field.Root>
            <Field.Root name="foreignNumber">
              <NumberField.Root form="form-b" defaultValue={12} required>
                <NumberField.Input />
              </NumberField.Root>
            </Field.Root>
            <Field.Root name="foreignOtp">
              <OTPField.Root form="form-b" defaultValue="12" length={2} required>
                <OTPField.Input />
                <OTPField.Input />
              </OTPField.Root>
            </Field.Root>
            <Field.Root name="foreignSlider">
              <Slider.Root form="form-b" defaultValue={30}>
                <Slider.Control>
                  <Slider.Track>
                    <Slider.Thumb />
                  </Slider.Track>
                </Slider.Control>
              </Slider.Root>
            </Field.Root>
            <Field.Root name="missingOwner">
              <Input form="does-not-exist" defaultValue="ghost" required />
            </Field.Root>
            <Field.Root name="disabledOwned">
              <Input disabled defaultValue="off" />
            </Field.Root>
            <button type="submit">Submit A</button>
          </Form>
          <form id="form-b" />
        </>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit A' }))
      expect(submitSpy).toHaveBeenCalledTimes(1)
      expect(submitSpy).toHaveBeenCalledWith({ owned: 'ok' }, expect.anything())
    })

    it('updates ownership on form reassignment, unmount, and preserves portaled controls without explicit form', () => {
      const submitSpy = vi.fn<(values: Record<string, unknown>) => void>()
      const [owner, setOwner] = createSignal<string | undefined>('form-b')
      const [mounted, setMounted] = createSignal(true)

      render(() => (
        <>
          <Form id="form-a" onFormSubmit={submitSpy}>
            <Field.Root name="reassigned">
              <Input form={owner()} defaultValue="val" />
            </Field.Root>
            <Show when={mounted()}>
              <Field.Root name="transient">
                <Input defaultValue="temp" />
              </Field.Root>
            </Show>
            <Field.Root name="portaled">
              <Portal>
                <Input defaultValue="portal-val" />
              </Portal>
            </Field.Root>
            <button type="submit">Submit A</button>
          </Form>
          <form id="form-b" />
        </>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit A' }))
      expect(submitSpy).toHaveBeenLastCalledWith(
        { transient: 'temp', portaled: 'portal-val' },
        expect.anything(),
      )

      setOwner('form-a')
      setMounted(false)
      flush()

      fireEvent.click(screen.getByRole('button', { name: 'Submit A' }))
      expect(submitSpy).toHaveBeenLastCalledWith(
        { reassigned: 'val', portaled: 'portal-val' },
        expect.anything(),
      )
    })

    it('does not focus or block on an empty required foreign-owned input', () => {
      const submitSpy = vi.fn<(values: Record<string, unknown>) => void>()

      render(() => (
        <>
          <Form id="form-a" onFormSubmit={submitSpy}>
            <Field.Root name="foreignRequired">
              <Input form="form-b" required data-testid="foreign-req" />
            </Field.Root>
            <button type="submit">Submit A</button>
          </Form>
          <form id="form-b" />
        </>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit A' }))
      expect(submitSpy).toHaveBeenCalledTimes(1)
      expect(document.activeElement).not.toBe(screen.getByTestId('foreign-req'))
    })
  })

  describe('named server errors (E2)', () => {
    it('does not clear named server errors when typing in an unnamed control', () => {
      const [errors, setErrors] = createSignal<FormErrors>({ email: 'Server error' })
      const clearErrorsSpy = vi.fn<(next: FormErrors) => void>((next) => setErrors(next))
      const submitSpy = vi.fn<(values: Record<string, unknown>) => void>()

      render(() => (
        <Form errors={errors()} onClearErrors={clearErrorsSpy} onFormSubmit={submitSpy}>
          <Field.Root name="email">
            <Field.Control data-testid="email" defaultValue="a@b.com" />
            <Field.Error data-testid="email-error" />
          </Field.Root>
          <Input data-testid="filter" />
          <button type="submit">Submit</button>
        </Form>
      ))

      expect(screen.getByTestId('email-error').textContent).toBe('Server error')

      fireEvent.input(screen.getByTestId('filter'), { target: { value: 'abc' } })
      expect(clearErrorsSpy).not.toHaveBeenCalled()
      expect(screen.getByTestId('email-error').textContent).toBe('Server error')

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(submitSpy).not.toHaveBeenCalled()

      fireEvent.input(screen.getByTestId('email'), { target: { value: 'new@b.com' } })
      expect(clearErrorsSpy).toHaveBeenCalledWith({})
      expect(screen.queryByTestId('email-error')).toBeNull()
    })

    it('scopes external server error reads and clears to the owning form, including reactive ownership (E1/E2)', () => {
      const [errorsA, setErrorsA] = createSignal<FormErrors>({ email: 'Form A server error' })
      const clearErrorsA = vi.fn<(next: FormErrors) => void>((next) => setErrorsA(next))
      const submitA = vi.fn<(values: Record<string, unknown>) => void>()
      const [foreignOwner, setForeignOwner] = createSignal<string | undefined>('form-b')

      render(() => (
        <>
          <Form
            id="form-a"
            data-testid="form-a"
            errors={errorsA()}
            onClearErrors={clearErrorsA}
            onFormSubmit={submitA}
          >
            <Field.Root name="email">
              <Input data-testid="input-a" defaultValue="a@example.com" />
              <Field.Error data-testid="error-a" />
            </Field.Root>
            <Field.Root name="email">
              <Input
                form={foreignOwner()}
                data-testid="input-foreign"
                defaultValue="b@example.com"
              />
              <Field.Error data-testid="error-foreign" />
            </Field.Root>
            <button type="submit">Submit A</button>
          </Form>
          <Form id="form-b" data-testid="form-b" />
          <form id="native-external" data-testid="native-external" />
        </>
      ))

      flush()
      const inputA = screen.getByTestId('input-a') as HTMLInputElement
      const inputForeign = screen.getByTestId('input-foreign') as HTMLInputElement

      // Form A's own input shows Form A's error; foreign input owned by form-b does not
      expect(inputA.getAttribute('aria-invalid')).toBe('true')
      expect(screen.getByTestId('error-a').textContent).toBe('Form A server error')
      expect(inputForeign.getAttribute('aria-invalid')).toBeNull()
      expect(screen.queryByTestId('error-foreign')).toBeNull()

      // Editing foreign input must NOT clear Form A's error or allow Form A to submit
      fireEvent.input(inputForeign, { target: { value: 'edited-foreign@example.com' } })
      flush()
      expect(clearErrorsA).not.toHaveBeenCalled()
      expect(screen.getByTestId('error-a').textContent).toBe('Form A server error')

      fireEvent.submit(screen.getByTestId('form-a'))
      flush()
      expect(submitA).not.toHaveBeenCalled()

      // Switching foreign input to an external native <form> still does not read or clear Form A's error
      setForeignOwner('native-external')
      flush()
      expect(inputForeign.getAttribute('aria-invalid')).toBeNull()
      expect(screen.queryByTestId('error-foreign')).toBeNull()
      fireEvent.input(inputForeign, { target: { value: 'native-ext@example.com' } })
      flush()
      expect(clearErrorsA).not.toHaveBeenCalled()

      // Reactive ownership switch to form-a makes it read Form A's error and allows editing it to clear Form A's error
      setForeignOwner('form-a')
      flush()
      expect(inputForeign.getAttribute('aria-invalid')).toBe('true')
      expect(screen.getByTestId('error-foreign').textContent).toBe('Form A server error')

      // Switching back to form-b hides Form A's error again
      setForeignOwner('form-b')
      flush()
      expect(inputForeign.getAttribute('aria-invalid')).toBeNull()
      expect(screen.queryByTestId('error-foreign')).toBeNull()

      // Negative control: editing Form A's own input clears Form A's error and lets Form A submit
      fireEvent.input(inputA, { target: { value: 'fixed@example.com' } })
      flush()
      expect(clearErrorsA).toHaveBeenCalledTimes(1)
      expect(clearErrorsA).toHaveBeenCalledWith({})
      expect(screen.queryByTestId('error-a')).toBeNull()

      fireEvent.submit(screen.getByTestId('form-a'))
      flush()
      expect(submitA).toHaveBeenCalledTimes(1)
      expect(submitA).toHaveBeenCalledWith({ email: 'fixed@example.com' }, expect.anything())
    })

    it('ignores B-owned NumberField and bare Switch clearErrors while preserving portals and B-owned local pattern validity (E1/E2)', () => {
      const [errorsA, setErrorsA] = createSignal<FormErrors>({
        qty: 'A qty error',
        agree: 'A switch error',
        portalNote: 'A portal error',
      })
      const clearErrorsA = vi.fn<(next: FormErrors) => void>((next) => setErrorsA(next))
      const submitA = vi.fn<(values: Record<string, unknown>) => void>()
      const actions: { fieldB: { validate: () => void } | null; formA: FormActions | null } = {
        fieldB: null,
        formA: null,
      }

      render(() => (
        <>
          <Form
            id="form-a"
            data-testid="form-a"
            errors={errorsA()}
            onClearErrors={clearErrorsA}
            onFormSubmit={submitA}
            actionsRef={(a) => {
              actions.formA = a
            }}
          >
            <Field.Root name="qty">
              <NumberField.Root defaultValue={10}>
                <NumberField.Input data-testid="qty-a" />
                <NumberField.Increment data-testid="qty-a-inc">+</NumberField.Increment>
              </NumberField.Root>
              <Field.Error data-testid="qty-a-err" />
            </Field.Root>

            {/* B-owned NumberField nested under Form A */}
            <Field.Root name="qty">
              <NumberField.Root form="form-b" defaultValue={12}>
                <NumberField.Input data-testid="qty-b" />
                <NumberField.Increment data-testid="qty-b-inc">+</NumberField.Increment>
              </NumberField.Root>
            </Field.Root>

            {/* A-owned bare Switch (no Field.Root) and B-owned bare Switch (no Field.Root) */}
            <Switch.Root name="agree" data-testid="switch-a" />
            <Switch.Root name="agree" form="form-b" data-testid="switch-b" />

            {/* Portaled control inside Form A context (no explicit form attr) */}
            <Portal>
              <Field.Root name="portalNote">
                <Input data-testid="portal-input" defaultValue="hello" />
                <Field.Error data-testid="portal-err" />
              </Field.Root>
            </Portal>

            {/* B-owned Input with native pattern nested under Form A */}
            <Field.Root
              name="codeB"
              validationMode="onBlur"
              actionsRef={(a) => {
                actions.fieldB = a
              }}
            >
              <Input
                form="form-b"
                data-testid="input-b-pattern"
                defaultValue="abc"
                pattern="\d{3}"
              />
              <Field.Error data-testid="error-b-pattern" />
            </Field.Root>

            <button type="submit">Submit A</button>
          </Form>
          <Form id="form-b" data-testid="form-b" />
        </>
      ))
      flush()

      // B-owned NumberField 12 -> 13 and bare Switch toggle must NOT clear Form A errors or allow A submit
      fireEvent.click(screen.getByTestId('qty-b-inc'))
      fireEvent.click(screen.getByTestId('switch-b'))
      flush()
      expect(clearErrorsA).not.toHaveBeenCalled()
      expect(screen.getByTestId('qty-a-err').textContent).toBe('A qty error')

      fireEvent.submit(screen.getByTestId('form-a'))
      flush()
      expect(submitA).not.toHaveBeenCalled()

      // B-owned Input nested under A keeps its own native pattern validity on blur and Field.actions.validate
      const inputB = screen.getByTestId('input-b-pattern') as HTMLInputElement
      fireEvent.focus(inputB)
      fireEvent.blur(inputB)
      flush()
      expect(inputB.getAttribute('aria-invalid')).toBe('true')
      expect(screen.getByTestId('error-b-pattern')).toBeTruthy()

      fireEvent.input(inputB, { target: { value: '123' } })
      fireEvent.blur(inputB)
      flush()
      expect(inputB.getAttribute('aria-invalid')).toBeNull()
      expect(screen.queryByTestId('error-b-pattern')).toBeNull()

      fireEvent.input(inputB, { target: { value: 'xyz' } })
      actions.fieldB?.validate()
      flush()
      expect(inputB.getAttribute('aria-invalid')).toBe('true')
      expect(screen.getByTestId('error-b-pattern')).toBeTruthy()

      // Portaled control still clears Form A error when edited
      fireEvent.input(screen.getByTestId('portal-input'), { target: { value: 'updated' } })
      flush()
      expect(screen.queryByTestId('portal-err')).toBeNull()

      // Negative control: editing A's own NumberField and bare Switch clears A's errors and submits A (ignoring invalid B-owned Input)
      fireEvent.click(screen.getByTestId('qty-a-inc'))
      fireEvent.click(screen.getByTestId('switch-a'))
      flush()
      expect(screen.queryByTestId('qty-a-err')).toBeNull()

      actions.formA?.validate()
      fireEvent.submit(screen.getByTestId('form-a'))
      flush()
      expect(submitA).toHaveBeenCalledTimes(1)
      expect(submitA).toHaveBeenCalledWith(
        expect.objectContaining({ qty: 11, portalNote: 'updated' }),
        expect.anything(),
      )
    })

    it('scopes mixed-owner CheckboxGroup representative to actual form owner while preserving Field-local validation (E1/E2)', () => {
      const submitA = vi.fn<(values: Record<string, unknown>) => void>()
      const actions: { formA: FormActions | null; fieldLocal: { validate: () => void } | null } = {
        formA: null,
        fieldLocal: null,
      }

      render(() => (
        <>
          <Form
            id="mix-form-a"
            data-testid="mix-form-a"
            onFormSubmit={submitA}
            actionsRef={(a) => {
              actions.formA = a
            }}
          >
            <Field.Root
              name="choices"
              actionsRef={(a) => {
                actions.fieldLocal = a
              }}
            >
              <CheckboxGroup defaultValue={['a']}>
                <Checkbox.Root value="a" required data-testid="cb-a" aria-label="Choice A" />
                <Checkbox.Root
                  value="b"
                  required
                  form="mix-form-b"
                  data-testid="cb-b"
                  aria-label="Choice B"
                />
              </CheckboxGroup>
              <Field.Error data-testid="mix-err" />
            </Field.Root>
            <button type="submit">Submit A</button>
          </Form>
          <Form id="mix-form-b" data-testid="mix-form-b" />
        </>
      ))
      flush()

      const cbA = screen.getByTestId('cb-a')
      const cbB = screen.getByTestId('cb-b')

      // Form A submit & Form.actions.validate only consider A-owned checked checkbox A, NOT B-owned unchecked required B
      actions.formA?.validate()
      flush()
      expect(screen.queryByTestId('mix-err')).toBeNull()

      fireEvent.submit(screen.getByTestId('mix-form-a'))
      flush()
      expect(submitA).toHaveBeenCalledTimes(1)
      expect(submitA).toHaveBeenCalledWith({ choices: ['a'] }, expect.anything())
      expect(document.activeElement).not.toBe(cbB)

      // Field-local validation still validates all local enabled controls (including B)
      actions.fieldLocal?.validate()
      flush()
      expect(screen.getByTestId('mix-err')).toBeTruthy()

      // Negative control: unchecking A causes Form A submit to block and focus A (never B)
      fireEvent.click(cbA)
      flush()
      submitA.mockClear()
      fireEvent.submit(screen.getByTestId('mix-form-a'))
      flush()
      expect(submitA).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(cbA)
      expect(document.activeElement).not.toBe(cbB)
    })

    it('focuses visible NumberField.Input portaled into Form B when A-owned hidden required NumberField blocks Form A (E1)', () => {
      const submitA = vi.fn<() => void>()
      const [formBEl, setFormBEl] = createSignal<HTMLFormElement | null>(null)

      render(() => (
        <>
          <Form id="portal-nf-a" data-testid="portal-nf-a" onFormSubmit={submitA}>
            <Field.Root name="qtyA">
              <NumberField.Root required>
                <Show when={formBEl()}>
                  {(mount) => (
                    <Portal mount={mount()}>
                      <NumberField.Input data-testid="portaled-nf-input" />
                    </Portal>
                  )}
                </Show>
              </NumberField.Root>
            </Field.Root>
            <Field.Root name="qtyB">
              <NumberField.Root form="portal-nf-b" required>
                <NumberField.Input data-testid="foreign-nf-input" />
              </NumberField.Root>
            </Field.Root>
          </Form>
          <Form id="portal-nf-b" data-testid="portal-nf-b" ref={(el) => setFormBEl(el)} />
        </>
      ))
      flush()

      const portaledInput = screen.getByTestId('portaled-nf-input')
      const foreignInput = screen.getByTestId('foreign-nf-input')
      expect(screen.getByTestId('portal-nf-b').contains(portaledInput)).toBe(true)

      fireEvent.submit(screen.getByTestId('portal-nf-a'))
      flush()
      expect(submitA).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(portaledInput)
      expect(document.activeElement).not.toBe(foreignInput)
    })

    it('clears Form A server error on accepted logical CheckboxGroup change even when A projection is unchanged, while veto has no side effects', () => {
      const [errorsA, setErrorsA] = createSignal<FormErrors>({ choices: 'Server error A' })
      const [veto, setVeto] = createSignal(true)
      const onClearA = vi.fn<() => void>()
      const submitA = vi.fn<() => void>()

      render(() => (
        <>
          <Form
            id="cg-err-a"
            data-testid="cg-err-a"
            errors={errorsA()}
            onClearErrors={(next) => {
              onClearA()
              setErrorsA(next)
            }}
            onFormSubmit={submitA}
          >
            <Field.Root name="choices">
              <CheckboxGroup
                defaultValue={['a']}
                onValueChange={(_next, details) => {
                  if (veto()) {
                    details.cancel()
                  }
                }}
              >
                <Checkbox.Root value="a" data-testid="cg-a" aria-label="Choice A" />
                <Checkbox.Root value="b" form="cg-err-b" data-testid="cg-b" aria-label="Choice B" />
              </CheckboxGroup>
              <Field.Error data-testid="cg-err-msg" />
            </Field.Root>
          </Form>
          <Form id="cg-err-b" data-testid="cg-err-b" />
        </>
      ))
      flush()

      expect(screen.getByTestId('cg-err-msg').textContent).toBe('Server error A')

      // Vetoed click has zero side effects and does not clear server error
      fireEvent.click(screen.getByTestId('cg-b'))
      flush()
      expect(onClearA).not.toHaveBeenCalled()
      expect(screen.getByTestId('cg-err-msg').textContent).toBe('Server error A')

      // Accepted logical change (even though A's eligible projection stays ['a']) clears this field's server error
      setVeto(false)
      flush()
      fireEvent.click(screen.getByTestId('cg-b'))
      flush()
      expect(onClearA).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId('cg-err-msg')).toBeNull()

      // Submitting Form A still submits only Form A's eligible projection ['a']
      fireEvent.submit(screen.getByTestId('cg-err-a'))
      flush()
      expect(submitA).toHaveBeenCalledWith({ choices: ['a'] }, expect.anything())
    })
  })
})
