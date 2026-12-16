import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import {
  DEFAULT_FIELD_ROOT_CONTEXT,
  DEFAULT_FIELD_ROOT_STATE,
  DEFAULT_FIELD_VALIDITY_DATA,
  DEFAULT_VALIDITY_STATE,
  FieldRootContextProvider,
  useFieldRootContext,
  useSetFieldFocused,
} from './field-root-context'
import type { FieldRootContextValue, FieldValidityData } from './field-root-context'
import type { FormValidationMode } from './form-context'

function createMockFieldContext(options?: {
  name?: string
  disabled?: boolean
  invalid?: boolean
  validationMode?: FormValidationMode
}) {
  const [name, setName] = createSignal<string | undefined>(options?.name)
  const [disabled, setDisabled] = createSignal<boolean | undefined>(options?.disabled)
  const [invalid, setInvalid] = createSignal<boolean | undefined>(options?.invalid)
  const [dirty, setDirty] = createSignal(false)
  const [touched, setTouched] = createSignal(false)
  const [filled, setFilled] = createSignal(false)
  const [focused, setFocused] = createSignal(false)
  const [validationMode, setValidationMode] = createSignal<FormValidationMode>(
    options?.validationMode ?? 'onSubmit',
  )
  const [validityData, setValidityData] = createSignal<FieldValidityData>({
    ...DEFAULT_FIELD_VALIDITY_DATA,
    state: { ...DEFAULT_VALIDITY_STATE },
  })
  let focusOwner: unknown

  const valid = (): boolean | null => {
    if (invalid() === true) {
      return false
    }
    return disabled() ? null : validityData().state.valid
  }

  const contextValue: FieldRootContextValue = {
    invalid,
    name,
    validityData,
    setValidityData,
    disabled,
    setTouched,
    setDirty,
    setFilled,
    setFocused,
    getFocusOwner: () => focusOwner,
    setFocusOwner: (owner) => {
      focusOwner = owner
    },
    validationMode,
    shouldValidateOnChange: () => validationMode() === 'onChange',
    state: {
      get disabled() {
        return Boolean(disabled())
      },
      get touched() {
        return touched()
      },
      get dirty() {
        return dirty()
      },
      get valid() {
        return valid()
      },
      get filled() {
        return filled()
      },
      get focused() {
        return focused()
      },
    },
    registerFieldControl: vi.fn<(...args: Array<any>) => any>(),
    validation: {
      ...DEFAULT_FIELD_ROOT_CONTEXT.validation,
      registeredInputs: new Map(),
    },
  }

  return {
    contextValue,
    setName,
    setDisabled,
    setInvalid,
    setDirty,
    setTouched,
    setFilled,
    setFocused,
    setValidationMode,
    setValidityData,
  }
}

describe('field-root-context', () => {
  it('returns default fallback context outside a provider when optional', async () => {
    let captured: FieldRootContextValue | undefined

    function Consumer() {
      captured = useFieldRootContext()
      return <div data-testid="state">{String(captured.state.valid)}</div>
    }

    render(() => <Consumer />)

    expect(captured).toBe(DEFAULT_FIELD_ROOT_CONTEXT)
    expect(captured!.name()).toBeUndefined()
    expect(captured!.disabled()).toBeUndefined()
    expect(captured!.invalid()).toBeUndefined()
    expect(captured!.state.valid).toBeNull()
    expect(captured!.state.dirty).toBe(false)
    expect(captured!.state.touched).toBe(false)
    expect(captured!.state.filled).toBe(false)
    expect(captured!.state.focused).toBe(false)
    expect(captured!.validationMode()).toBe('onSubmit')
    expect(captured!.shouldValidateOnChange()).toBe(false)
    expect(captured!.state).toEqual(DEFAULT_FIELD_ROOT_STATE)
    expect(captured!.validityData()).toEqual(DEFAULT_FIELD_VALIDITY_DATA)
    expect(captured!.validityData().state).toEqual(DEFAULT_VALIDITY_STATE)

    // No-op setters and validation helpers must be safe to call outside a provider.
    expect(() => {
      captured!.setDirty(true)
      captured!.setTouched(true)
      captured!.setFilled(true)
      captured!.setFocused(true)
      captured!.setValidityData(DEFAULT_FIELD_VALIDITY_DATA)
      captured!.registerFieldControl(Symbol('ctrl'), undefined)
      captured!.validation.change('abc')
    }).not.toThrow()
    expect(captured!.validation.getValidationProps(false, { id: 'x' })).toEqual({ id: 'x' })
    expect(captured!.validation.getInputControl()).toBeNull()
    await expect(captured!.validation.commit('abc')).resolves.toBeUndefined()
  })

  it('throws when useFieldRootContext(false) is called outside a provider', () => {
    function StrictConsumer() {
      useFieldRootContext(false)
      return <div />
    }

    expect(() => render(() => <StrictConsumer />)).toThrow(
      'brace-ui: FieldRootContext is missing. Ensure it is rendered within <FieldRootProvider>.',
    )
  })

  it('propagates reactive state updates for name, disabled, validationMode, dirty, touched, filled, focused, and valid', () => {
    expect(FieldRootContextProvider).toBe(FieldRootContextProvider)

    const mock = createMockFieldContext({
      name: 'email',
      disabled: false,
      validationMode: 'onBlur',
    })

    function Consumer() {
      const ctx = useFieldRootContext(false)
      return (
        <div
          data-testid="consumer"
          data-name={ctx.name() ?? ''}
          data-mode={ctx.validationMode()}
          data-disabled={String(ctx.state.disabled)}
          data-dirty={String(ctx.state.dirty)}
          data-touched={String(ctx.state.touched)}
          data-filled={String(ctx.state.filled)}
          data-focused={String(ctx.state.focused)}
          data-valid={String(ctx.state.valid)}
          data-error={ctx.validityData().error}
        />
      )
    }

    render(() => (
      <FieldRootContextProvider value={mock.contextValue}>
        <Consumer />
      </FieldRootContextProvider>
    ))

    const el = screen.getByTestId('consumer')
    expect(el.getAttribute('data-name')).toBe('email')
    expect(el.getAttribute('data-mode')).toBe('onBlur')
    expect(el.getAttribute('data-disabled')).toBe('false')
    expect(el.getAttribute('data-dirty')).toBe('false')
    expect(el.getAttribute('data-touched')).toBe('false')
    expect(el.getAttribute('data-filled')).toBe('false')
    expect(el.getAttribute('data-focused')).toBe('false')
    expect(el.getAttribute('data-valid')).toBe('null')

    mock.setDirty(true)
    mock.setTouched(true)
    mock.setFilled(true)
    mock.setFocused(true)
    mock.setName('contactEmail')
    mock.setValidationMode('onChange')
    mock.setValidityData({
      state: { ...DEFAULT_VALIDITY_STATE, valid: false, valueMissing: true },
      error: 'Email is required',
      errors: ['Email is required'],
      value: '',
      initialValue: '',
    })
    flush()

    expect(el.getAttribute('data-name')).toBe('contactEmail')
    expect(el.getAttribute('data-mode')).toBe('onChange')
    expect(el.getAttribute('data-dirty')).toBe('true')
    expect(el.getAttribute('data-touched')).toBe('true')
    expect(el.getAttribute('data-filled')).toBe('true')
    expect(el.getAttribute('data-focused')).toBe('true')
    expect(el.getAttribute('data-valid')).toBe('false')
    expect(el.getAttribute('data-error')).toBe('Email is required')

    // Disabling suppresses computed validity unless explicitly marked invalid.
    mock.setDisabled(true)
    flush()
    expect(el.getAttribute('data-disabled')).toBe('true')
    expect(el.getAttribute('data-valid')).toBe('null')

    mock.setInvalid(true)
    flush()
    expect(el.getAttribute('data-valid')).toBe('false')
  })

  it('tracks focus ownership with useSetFieldFocused across disable, re-enable, and sibling unmount', () => {
    const mock = createMockFieldContext()
    const [firstDisabled, setFirstDisabled] = createSignal(false)
    const [showSecond, setShowSecond] = createSignal(true)
    const onFirstFocusChange = vi.fn<(...args: Array<any>) => any>()

    function ControlA() {
      const [el, setEl] = createSignal<HTMLInputElement | null>(null)
      const setFieldFocused = useSetFieldFocused(firstDisabled, el, onFirstFocusChange)

      return (
        <input
          ref={setEl}
          data-testid="control-a"
          aria-disabled={firstDisabled() ? 'true' : undefined}
          onFocus={() => setFieldFocused(true)}
          onBlur={() => setFieldFocused(false)}
        />
      )
    }

    function ControlB() {
      const [el, setEl] = createSignal<HTMLInputElement | null>(null)
      const setFieldFocused = useSetFieldFocused(false, el)

      return (
        <input
          ref={setEl}
          data-testid="control-b"
          onFocus={() => setFieldFocused(true)}
          onBlur={() => setFieldFocused(false)}
        />
      )
    }

    function Status() {
      const ctx = useFieldRootContext(false)
      return <div data-testid="focused">{String(ctx.state.focused)}</div>
    }

    render(() => (
      <FieldRootContextProvider value={mock.contextValue}>
        <ControlA />
        <Show when={showSecond()}>
          <ControlB />
        </Show>
        <Status />
      </FieldRootContextProvider>
    ))

    const inputA = screen.getByTestId('control-a') as HTMLInputElement
    const status = screen.getByTestId('focused')

    expect(status.textContent).toBe('false')

    inputA.focus()
    fireEvent.focus(inputA)
    expect(status.textContent).toBe('true')
    expect(onFirstFocusChange).toHaveBeenLastCalledWith(true)

    // Unmounting ControlB must not clear focus owned by ControlA.
    setShowSecond(false)
    flush()
    expect(status.textContent).toBe('true')

    // Disabling ControlA clears field focus even without a browser blur event.
    setFirstDisabled(true)
    flush()
    expect(status.textContent).toBe('false')
    expect(onFirstFocusChange).toHaveBeenLastCalledWith(false)

    // Re-enabling ControlA while it still holds DOM focus reclaims field focus.
    setFirstDisabled(false)
    flush()
    expect(document.activeElement).toBe(inputA)
    expect(status.textContent).toBe('true')
    expect(onFirstFocusChange).toHaveBeenLastCalledWith(true)

    fireEvent.blur(inputA)
    expect(status.textContent).toBe('false')
  })
})
