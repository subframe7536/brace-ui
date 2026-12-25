import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Form } from '../../form'
import { Field } from '../index'
import type { FieldValidityState } from '../index'

afterEach(cleanup)

describe('<Field.Validity />', () => {
  it('passes validity data in validationMode="onSubmit" and updates when corrected', () => {
    let latestState: FieldValidityState | undefined
    const handleValidity = vi.fn<(...args: Array<any>) => any>((state: FieldValidityState) => {
      latestState = state
      return <span data-testid="status">{String(state.validity.valid)}</span>
    })

    render(() => (
      <Form>
        <Field.Root>
          <Field.Control required />
          <Field.Validity>{handleValidity}</Field.Validity>
        </Field.Root>
        <button type="submit">submit</button>
      </Form>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')

    expect(latestState?.validity.valid).toBe(null)
    expect(screen.getByTestId('status').textContent).toBe('null')

    fireEvent.click(screen.getByText('submit'))
    expect(latestState?.validity.valid).toBe(false)
    expect(latestState?.validity.valueMissing).toBe(true)
    expect(latestState).toHaveProperty('transitionStatus')
    expect(screen.getByTestId('status').textContent).toBe('false')

    fireEvent.focus(input)
    fireEvent.input(input, { target: { value: 'test' } })
    expect(latestState?.value).toBe('test')
    expect(latestState?.validity.valid).toBe(true)
    expect(latestState?.validity.valueMissing).toBe(false)
    expect(screen.getByTestId('status').textContent).toBe('true')
  })

  it('passes validity data in validationMode="onBlur"', () => {
    let latestState: FieldValidityState | undefined

    render(() => (
      <Field.Root validationMode="onBlur">
        <Field.Control required />
        <Field.Validity>
          {(state) => {
            latestState = state
            return <span data-testid="valid">{String(state.validity.valid)}</span>
          }}
        </Field.Validity>
      </Field.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    expect(latestState?.validity.valid).toBe(null)

    fireEvent.focus(input)
    fireEvent.input(input, { target: { value: 'test' } })
    fireEvent.blur(input)

    expect(latestState?.value).toBe('test')
    expect(latestState?.validity.valid).toBe(true)
    expect(latestState?.validity.valueMissing).toBe(false)
  })

  it('passes validity data in validationMode="onChange"', () => {
    let latestState: FieldValidityState | undefined

    render(() => (
      <Field.Root
        validationMode="onChange"
        validate={(v) => (String(v).length < 3 ? 'Too short' : null)}
      >
        <Field.Control />
        <Field.Validity>
          {(state) => {
            latestState = state
            return <span data-testid="err">{state.error}</span>
          }}
        </Field.Validity>
      </Field.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.input(input, { target: { value: 'ab' } })
    expect(latestState?.validity.valid).toBe(false)
    expect(latestState?.validity.customError).toBe(true)
    expect(screen.getByTestId('err').textContent).toBe('Too short')

    fireEvent.input(input, { target: { value: 'abc' } })
    expect(latestState?.validity.valid).toBe(true)
    expect(screen.getByTestId('err').textContent).toBe('')
  })

  it('passes error and errors when validate returns a string or an array of strings', () => {
    let singleState: FieldValidityState | undefined
    render(() => (
      <Field.Root validationMode="onBlur" validate={() => 'error'}>
        <Field.Control data-testid="single-input" />
        <Field.Validity>
          {(state) => {
            singleState = state
            return <span>{state.error}</span>
          }}
        </Field.Validity>
      </Field.Root>
    ))

    const singleInput = screen.getByTestId('single-input')
    fireEvent.focus(singleInput)
    fireEvent.blur(singleInput)
    expect(singleState?.error).toBe('error')
    expect(singleState?.errors).toEqual(['error'])

    let multiState: FieldValidityState | undefined
    render(() => (
      <Field.Root validationMode="onBlur" validate={() => ['1', '2']}>
        <Field.Control data-testid="multi-input" />
        <Field.Validity>
          {(state) => {
            multiState = state
            return <span>{state.errors.join(',')}</span>
          }}
        </Field.Validity>
      </Field.Root>
    ))

    const multiInput = screen.getByTestId('multi-input')
    fireEvent.focus(multiInput)
    fireEvent.blur(multiInput)
    expect(multiState?.error).toBe('1')
    expect(multiState?.errors).toEqual(['1', '2'])
  })

  it('reflects controlled invalid prop on Field.Root', () => {
    const [invalid, setInvalid] = createSignal(false)
    let latestState: FieldValidityState | undefined

    render(() => (
      <Field.Root invalid={invalid()}>
        <Field.Control />
        <Field.Validity>
          {(state) => {
            latestState = state
            return <span data-testid="invalid-state">{String(state.validity.valid)}</span>
          }}
        </Field.Validity>
      </Field.Root>
    ))

    expect(latestState?.validity.valid).toBe(null)

    setInvalid(true)
    flush()
    expect(latestState?.validity.valid).toBe(false)
    expect(screen.getByTestId('invalid-state').textContent).toBe('false')
  })

  it('tracks initialValue alongside current value', () => {
    let latestState: FieldValidityState | undefined

    render(() => (
      <Field.Root validationMode="onChange">
        <Field.Control defaultValue="start" />
        <Field.Validity>
          {(state) => {
            latestState = state
            return <span data-testid="val">{String(state.value)}</span>
          }}
        </Field.Validity>
      </Field.Root>
    ))

    expect(latestState?.initialValue).toBe('start')
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'changed' } })
    expect(latestState?.initialValue).toBe('start')
    expect(latestState?.value).toBe('changed')
  })
})
