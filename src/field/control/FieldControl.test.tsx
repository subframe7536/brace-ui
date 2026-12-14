import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Form } from '../../form'
import { REASONS } from '../../internals/reasons'
import { Field, FieldControlDataAttributes } from '../index'

afterEach(cleanup)

describe('<Field.Control />', () => {
  it('renders an input element, associates with Field.Label, and forwards ref', () => {
    let capturedRef: HTMLInputElement | undefined

    render(() => (
      <Field.Root name="username">
        <Field.Label data-testid="label">Username</Field.Label>
        <Field.Control
          ref={(el) => {
            capturedRef = el
          }}
        />
      </Field.Root>
    ))

    const control = screen.getByRole('textbox') as HTMLInputElement
    expect(control.tagName).toBe('INPUT')
    expect(capturedRef).toBe(control)
    expect(control.name).toBe('username')
    expect(screen.getByTestId('label').getAttribute('for')).toBe(control.id)
  })

  it('tracks filled, dirty, touched, and focused data attributes for uncontrolled input', () => {
    render(() => (
      <Field.Root data-testid="root">
        <Field.Control defaultValue="" />
      </Field.Root>
    ))

    const root = screen.getByTestId('root')
    const control = screen.getByRole('textbox')

    expect(root.hasAttribute('data-filled')).toBe(false)
    expect(root.hasAttribute('data-dirty')).toBe(false)
    expect(control.hasAttribute(FieldControlDataAttributes.focused)).toBe(false)

    fireEvent.focus(control)
    expect(root.hasAttribute('data-focused')).toBe(true)
    expect(control.hasAttribute(FieldControlDataAttributes.focused)).toBe(true)

    fireEvent.input(control, { target: { value: 'hello' } })
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(true)
    expect(control.hasAttribute(FieldControlDataAttributes.filled)).toBe(true)
    expect(control.hasAttribute(FieldControlDataAttributes.dirty)).toBe(true)

    fireEvent.blur(control)
    expect(root.hasAttribute('data-focused')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(control.hasAttribute(FieldControlDataAttributes.touched)).toBe(true)
  })

  it('sets filled state on mount when prefilled and clears dirty when returning to initial value', () => {
    function App() {
      const [value, setValue] = createSignal('5')
      return (
        <Field.Root data-testid="root">
          <Field.Control value={value()} onValueChange={setValue} />
        </Field.Root>
      )
    }

    render(() => <App />)

    const root = screen.getByTestId('root')
    const control = screen.getByRole('textbox')

    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(false)

    fireEvent.input(control, { target: { value: '56' } })
    expect(root.hasAttribute('data-dirty')).toBe(true)

    fireEvent.input(control, { target: { value: '5' } })
    expect(root.hasAttribute('data-dirty')).toBe(false)
  })

  it('clears filled attribute when input value becomes empty', () => {
    render(() => (
      <Field.Root data-testid="root">
        <Field.Control defaultValue="initial" />
      </Field.Root>
    ))

    const root = screen.getByTestId('root')
    const control = screen.getByRole('textbox')
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(control.hasAttribute('data-filled')).toBe(true)

    fireEvent.input(control, { target: { value: '' } })
    expect(root.hasAttribute('data-filled')).toBe(false)
    expect(control.hasAttribute('data-filled')).toBe(false)
  })

  it('supports controlled value updates from external state', () => {
    const [val, setVal] = createSignal('one')

    render(() => (
      <Field.Root data-testid="root">
        <Field.Control value={val()} onValueChange={setVal} />
      </Field.Root>
    ))

    const control = screen.getByRole('textbox') as HTMLInputElement
    expect(control.value).toBe('one')

    setVal('two')
    flush()
    expect(control.value).toBe('two')
    expect(screen.getByTestId('root').hasAttribute('data-filled')).toBe(true)

    setVal('')
    flush()
    expect(control.value).toBe('')
    expect(screen.getByTestId('root').hasAttribute('data-filled')).toBe(false)
  })

  it('calls onValueChange with value and change eventDetails', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Field.Root>
        <Field.Control onValueChange={onValueChange} />
      </Field.Root>
    ))

    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'hello' } })
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]?.[0]).toBe('hello')
    expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.none)
  })

  it('validates once on user change and skips validation when change is canceled', () => {
    const validate = vi.fn<(...args: Array<any>) => any>((_value: unknown) => null)

    render(() => (
      <Field.Root validationMode="onChange" validate={validate}>
        <Field.Control />
      </Field.Root>
    ))

    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'a' } })
    expect(validate).toHaveBeenCalledTimes(1)
    expect(validate.mock.lastCall?.[0]).toBe('a')

    const canceledValidate = vi.fn<(...args: Array<any>) => any>((_value: unknown) => null)
    render(() => (
      <Field.Root validationMode="onChange" validate={canceledValidate}>
        <Field.Control
          data-testid="canceled"
          onValueChange={(_, details) => {
            details.cancel()
          }}
        />
      </Field.Root>
    ))

    fireEvent.input(screen.getByTestId('canceled'), { target: { value: 'x' } })
    expect(canceledValidate).not.toHaveBeenCalled()
  })

  it('keeps uncontrolled input DOM value and dirty/filled state when onValueChange calls details.cancel()', () => {
    render(() => (
      <Field.Root>
        <Field.Control
          defaultValue="keep"
          onValueChange={(_, details) => {
            details.cancel()
          }}
        />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox') as HTMLInputElement
    fireEvent.input(input, { target: { value: 'reject' } })
    expect(input.value).toBe('reject')
    expect(input.hasAttribute('data-dirty')).toBe(true)
    expect(input.hasAttribute('data-filled')).toBe(true)
  })

  it('shows required error when a prefilled value is cleared in onChange mode', () => {
    render(() => (
      <Field.Root validationMode="onChange">
        <Field.Control data-testid="control" defaultValue="value" required />
        <Field.Error match="valueMissing">Required</Field.Error>
      </Field.Root>
    ))

    const control = screen.getByTestId('control')
    fireEvent.input(control, { target: { value: '' } })

    expect(control.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Required')).toBeTruthy()
  })

  it('removes data-focused when control or field root becomes disabled or unmounts', () => {
    const [disabled, setDisabled] = createSignal(false)
    const [mounted, setMounted] = createSignal(true)

    render(() => (
      <Field.Root data-testid="root" disabled={disabled()}>
        <Field.Label data-testid="label">Name</Field.Label>
        <Show when={mounted()}>
          <Field.Control data-testid="control" />
        </Show>
      </Field.Root>
    ))

    const root = screen.getByTestId('root')
    const control = screen.getByTestId('control')

    fireEvent.focus(control)
    expect(root.hasAttribute('data-focused')).toBe(true)
    expect(control.hasAttribute('data-focused')).toBe(true)

    setDisabled(true)
    flush()
    expect(root.hasAttribute('data-focused')).toBe(false)
    expect(control.hasAttribute('data-focused')).toBe(false)
    expect(screen.getByTestId('label').hasAttribute('data-focused')).toBe(false)

    setDisabled(false)
    flush()
    fireEvent.focus(control)
    expect(root.hasAttribute('data-focused')).toBe(true)

    setMounted(false)
    flush()
    expect(root.hasAttribute('data-focused')).toBe(false)
  })

  it('supports function render prop with reactive class, style, and data attributes', () => {
    render(() => (
      <Field.Root>
        <Field.Control
          defaultValue=""
          class={(state) => (state.filled ? 'ctrl-filled' : 'ctrl-empty')}
          style={(state) => ({ 'border-width': state.filled ? '2px' : '1px' })}
          render={(props, state) => (
            <input {...props} data-testid="fn-control" data-initial-filled={String(state.filled)} />
          )}
        />
      </Field.Root>
    ))

    const fnControl = screen.getByTestId('fn-control')
    expect(fnControl.className).toBe('ctrl-empty')
    expect(fnControl.style.borderWidth).toBe('1px')
    expect(fnControl.getAttribute('data-initial-filled')).toBe('false')
    expect(fnControl.hasAttribute(FieldControlDataAttributes.filled)).toBe(false)

    fireEvent.input(fnControl, { target: { value: 'abc' } })
    expect(fnControl.className).toBe('ctrl-filled')
    expect(fnControl.style.borderWidth).toBe('2px')
    expect(fnControl.hasAttribute(FieldControlDataAttributes.filled)).toBe(true)
  })

  it('inherits disabled from Field.Root and sets disabled and data-disabled', () => {
    render(() => (
      <Field.Root disabled>
        <Field.Control />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(input.disabled).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
  })

  it('supports disabled directly on Field.Control independently of Field.Root', () => {
    render(() => (
      <Field.Root data-testid="root">
        <Field.Control disabled />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(input.disabled).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
    expect(screen.getByTestId('root').hasAttribute('data-disabled')).toBe(false)
  })

  it('uses custom id on Field.Control and links Field.Label for attribute', () => {
    render(() => (
      <Field.Root>
        <Field.Label data-testid="label">Code</Field.Label>
        <Field.Control id="code-field" />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    expect(input.id).toBe('code-field')
    expect(screen.getByTestId('label').getAttribute('for')).toBe('code-field')
  })

  it('prefers Field.Root name over Field.Control name when both are set', () => {
    render(() => (
      <Field.Root name="root-name">
        <Field.Control name="ctrl-name" />
      </Field.Root>
    ))

    expect((screen.getByRole('textbox') as HTMLInputElement).name).toBe('root-name')
  })

  it('uses Field.Control name when Field.Root has no name', () => {
    render(() => (
      <Field.Root>
        <Field.Control name="ctrl-only" />
      </Field.Root>
    ))

    expect((screen.getByRole('textbox') as HTMLInputElement).name).toBe('ctrl-only')
  })

  it('forwards standard HTML input attributes (type, placeholder, readonly, maxLength, autoComplete)', () => {
    render(() => (
      <Field.Root>
        <Field.Control
          type="email"
          placeholder="you@example.com"
          readonly
          maxlength={64}
          autocomplete="email"
        />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(input.type).toBe('email')
    expect(input.placeholder).toBe('you@example.com')
    expect(input.readOnly).toBe(true)
    expect(input.maxLength).toBe(64)
    expect(input.autocomplete).toBe('email')
  })

  it('composes user onFocus, onBlur, onInput, and onChange handlers', () => {
    const onFocus = vi.fn<() => void>()
    const onBlur = vi.fn<() => void>()
    const onInput = vi.fn<() => void>()
    const onChange = vi.fn<() => void>()

    render(() => (
      <Field.Root>
        <Field.Control onFocus={onFocus} onBlur={onBlur} onInput={onInput} onChange={onChange} />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.focus(input)
    fireEvent.input(input, { target: { value: 'hi' } })
    fireEvent.change(input, { target: { value: 'hi' } })
    fireEvent.blur(input)

    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onInput).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('sets aria-invalid="true" and data-invalid when Field.Root invalid={true}', () => {
    render(() => (
      <Field.Root invalid>
        <Field.Control />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.hasAttribute('data-invalid')).toBe(true)
    expect(input.hasAttribute('data-valid')).toBe(false)
  })

  it('does not set aria-invalid when Field.Root is disabled even if invalid={true}', () => {
    render(() => (
      <Field.Root disabled invalid>
        <Field.Control />
      </Field.Root>
    ))

    expect(screen.getByRole('textbox').hasAttribute('aria-invalid')).toBe(false)
  })

  it('sets data-valid when validation passes in onBlur mode', () => {
    render(() => (
      <Field.Root validationMode="onBlur">
        <Field.Control required />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.focus(input)
    fireEvent.input(input, { target: { value: 'valid' } })
    fireEvent.blur(input)

    expect(input.hasAttribute('data-valid')).toBe(true)
    expect(input.hasAttribute('data-invalid')).toBe(false)
    expect(input.hasAttribute('aria-invalid')).toBe(false)
  })

  it('validates on blur in default validationMode="onBlur" when empty and required after becoming dirty', () => {
    render(() => (
      <Field.Root validationMode="onBlur">
        <Field.Control required />
        <Field.Error data-testid="err">Required</Field.Error>
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.focus(input)
    fireEvent.input(input, { target: { value: 'x' } })
    fireEvent.input(input, { target: { value: '' } })
    fireEvent.blur(input)

    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByTestId('err').textContent).toBe('Required')
  })

  it('revalidates on input after failing on blur to clear error immediately', () => {
    render(() => (
      <Field.Root validationMode="onBlur">
        <Field.Control required />
        <Field.Error data-testid="err">Required</Field.Error>
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.focus(input)
    fireEvent.input(input, { target: { value: 'x' } })
    fireEvent.input(input, { target: { value: '' } })
    fireEvent.blur(input)
    expect(screen.getByTestId('err')).toBeTruthy()

    fireEvent.input(input, { target: { value: 'fixed' } })
    expect(screen.queryByTestId('err')).toBeNull()
    expect(input.hasAttribute('data-valid')).toBe(true)
  })

  it('combines external aria-describedby with Field.Description and Field.Error ids', () => {
    render(() => (
      <Field.Root invalid>
        <Field.Control aria-describedby="ext-id" />
        <Field.Description id="desc-id">Help</Field.Description>
        <Field.Error id="err-id">Bad</Field.Error>
      </Field.Root>
    ))

    const describedBy = screen.getByRole('textbox').getAttribute('aria-describedby') ?? ''
    expect(describedBy).toContain('ext-id')
    expect(describedBy).toContain('desc-id')
    expect(describedBy).toContain('err-id')
  })

  it('works standalone outside Field.Root without throwing', () => {
    render(() => <Field.Control data-testid="standalone" defaultValue="solo" />)

    const input = screen.getByTestId('standalone') as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.value).toBe('solo')
    fireEvent.input(input, { target: { value: 'updated' } })
    expect(input.value).toBe('updated')
  })

  it('submits its value inside a Form component', () => {
    const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="city">
          <Field.Control defaultValue="Austin" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0]?.[0]).toEqual({ city: 'Austin' })
  })

  it('prevents Form submission when required Field.Control is empty', () => {
    const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="email">
          <Field.Control required />
          <Field.Error data-testid="err">Email required</Field.Error>
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(onFormSubmit).not.toHaveBeenCalled()
    expect(screen.getByTestId('err').textContent).toBe('Email required')
  })

  it('supports numeric defaultValue and tracks filled state for 0', () => {
    render(() => (
      <Field.Root data-testid="root">
        <Field.Control type="number" defaultValue={0} />
      </Field.Root>
    ))

    expect(screen.getByTestId('root').hasAttribute('data-filled')).toBe(true)
    expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('0')
  })

  it('preserves dirty state across blur events', () => {
    render(() => (
      <Field.Root data-testid="root">
        <Field.Control defaultValue="a" />
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.focus(input)
    fireEvent.input(input, { target: { value: 'ab' } })
    fireEvent.blur(input)

    expect(input.hasAttribute('data-dirty')).toBe(true)
    expect(input.hasAttribute('data-touched')).toBe(true)
    expect(screen.getByTestId('root').hasAttribute('data-dirty')).toBe(true)
  })

  it('supports string style prop alongside reactive class', () => {
    render(() => (
      <Field.Root>
        <Field.Control data-testid="ctrl" style="padding: 8px;" class="base-input" />
      </Field.Root>
    ))

    const ctrl = screen.getByTestId('ctrl')
    expect(ctrl.style.padding).toBe('8px')
    expect(ctrl.classList.contains('base-input')).toBe(true)
  })
})
