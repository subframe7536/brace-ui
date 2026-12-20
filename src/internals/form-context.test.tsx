import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../field'
import { Form } from '../form'

import { DEFAULT_FORM_CONTEXT, FormContextProvider, useFormContext } from './form-context'
import type { FormContextValue, FormErrors, FormValidationMode } from './form-context'

describe('form-context', () => {
  it('returns default fallback context outside a provider', () => {
    let captured: FormContextValue | undefined

    function Consumer() {
      captured = useFormContext()
      return <div data-testid="mode">{captured.validationMode()}</div>
    }

    render(() => <Consumer />)

    expect(captured).toBe(DEFAULT_FORM_CONTEXT)
    expect(captured!.errors()).toEqual({})
    expect(captured!.validationMode()).toBe('onSubmit')
    expect(captured!.getSubmitCount()).toBe(0)
    expect(captured!.getElement()).toBeNull()
    expect(captured!.fields.size).toBe(0)
    expect(() => captured!.clearErrors('email')).not.toThrow()
  })

  it('propagates errors, clearErrors, and validationMode reactively', () => {
    const [errors, setErrors] = createSignal<FormErrors>({
      email: 'Invalid email',
      password: ['Too short', 'Needs number'],
    })
    const [validationMode, setValidationMode] = createSignal<FormValidationMode>('onSubmit')
    let submitCount = 0
    const element: HTMLFormElement | null = null
    const fields = new Map()

    const clearErrors = (name: string | undefined) => {
      if (!name) {
        setErrors({})
        return
      }
      setErrors((prev) => {
        if (!(name in prev)) {
          return prev
        }
        const next = { ...prev }
        delete next[name]
        return next
      })
    }

    const contextValue: FormContextValue = {
      errors,
      clearErrors,
      getElement: () => element,
      fields,
      validationMode,
      getSubmitCount: () => submitCount,
    }

    function Consumer() {
      const ctx = useFormContext()
      return (
        <div
          data-testid="form-consumer"
          data-email-error={String(ctx.errors().email ?? '')}
          data-mode={ctx.validationMode()}
        />
      )
    }

    render(() => (
      <FormContextProvider value={contextValue}>
        <Consumer />
      </FormContextProvider>
    ))

    const el = screen.getByTestId('form-consumer')
    expect(el.getAttribute('data-email-error')).toBe('Invalid email')
    expect(el.getAttribute('data-mode')).toBe('onSubmit')

    clearErrors('email')
    setValidationMode('onBlur')
    submitCount += 1
    flush()

    expect(el.getAttribute('data-email-error')).toBe('')
    expect(errors()).toEqual({ password: ['Too short', 'Needs number'] })
    expect(el.getAttribute('data-mode')).toBe('onBlur')
    expect(contextValue.getSubmitCount()).toBe(1)

    clearErrors(undefined)
    flush()
    expect(errors()).toEqual({})
  })

  it('registers real Field.Root entries in Form context and cleans them up on unmount', () => {
    let capturedFormCtx: FormContextValue | undefined
    const [showField, setShowField] = createSignal(true)
    const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

    function ContextInspector() {
      capturedFormCtx = useFormContext()
      return null
    }

    render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <ContextInspector />
        <Show when={showField()}>
          <Field.Root name="username">
            <Field.Control defaultValue="alice" />
          </Field.Root>
        </Show>
        <button type="submit">Submit</button>
      </Form>
    ))
    flush()

    expect(capturedFormCtx).toBeDefined()
    expect(capturedFormCtx!.fields.size).toBe(1)
    const registered = Array.from(capturedFormCtx!.fields.values())[0]
    expect(registered?.name).toBe('username')
    expect(registered?.getValue()).toBe('alice')

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(onFormSubmit).toHaveBeenCalledWith({ username: 'alice' }, expect.anything())

    setShowField(false)
    flush()
    expect(capturedFormCtx!.fields.size).toBe(0)

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(onFormSubmit).toHaveBeenLastCalledWith({}, expect.anything())
  })
})
