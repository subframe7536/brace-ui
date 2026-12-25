import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Fieldset } from '../../fieldset'
import { Form } from '../../form'
import type { FormErrors } from '../../form'
import { DEFAULT_VALIDITY_STATE } from '../../internals/field-root-context'
import { Field } from '../index'
import type { FieldRootActions, FieldValidityState } from '../index'
import { getCombinedFieldValidityData } from '../utils/getCombinedFieldValidityData'

afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('<Field.Root />', () => {
  describe('core rendering & data attributes', () => {
    it('renders a div element by default with no state data attributes initially', () => {
      render(() => (
        <Field.Root data-testid="root">
          <Field.Control />
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.tagName).toBe('DIV')
      expect(root.hasAttribute('data-disabled')).toBe(false)
      expect(root.hasAttribute('data-touched')).toBe(false)
      expect(root.hasAttribute('data-dirty')).toBe(false)
      expect(root.hasAttribute('data-valid')).toBe(false)
      expect(root.hasAttribute('data-invalid')).toBe(false)
      expect(root.hasAttribute('data-filled')).toBe(false)
      expect(root.hasAttribute('data-focused')).toBe(false)
    })

    it('synchronizes data-focused, data-filled, data-dirty, and data-touched across all parts', () => {
      render(() => (
        <Field.Root data-testid="root">
          <Field.Label data-testid="label">Name</Field.Label>
          <Field.Control data-testid="control" />
          <Field.Description data-testid="desc">Enter your name</Field.Description>
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      const label = screen.getByTestId('label')
      const control = screen.getByTestId('control')
      const desc = screen.getByTestId('desc')

      fireEvent.focus(control)
      expect(root.hasAttribute('data-focused')).toBe(true)
      expect(label.hasAttribute('data-focused')).toBe(true)
      expect(control.hasAttribute('data-focused')).toBe(true)
      expect(desc.hasAttribute('data-focused')).toBe(true)

      fireEvent.input(control, { target: { value: 'Alice' } })
      expect(root.hasAttribute('data-filled')).toBe(true)
      expect(label.hasAttribute('data-filled')).toBe(true)
      expect(control.hasAttribute('data-filled')).toBe(true)
      expect(desc.hasAttribute('data-filled')).toBe(true)
      expect(root.hasAttribute('data-dirty')).toBe(true)
      expect(label.hasAttribute('data-dirty')).toBe(true)
      expect(control.hasAttribute('data-dirty')).toBe(true)
      expect(desc.hasAttribute('data-dirty')).toBe(true)

      fireEvent.blur(control)
      expect(root.hasAttribute('data-focused')).toBe(false)
      expect(root.hasAttribute('data-touched')).toBe(true)
      expect(label.hasAttribute('data-touched')).toBe(true)
      expect(control.hasAttribute('data-touched')).toBe(true)
      expect(desc.hasAttribute('data-touched')).toBe(true)
    })

    it('supports function render prop', () => {
      render(() => (
        <Field.Root
          disabled
          render={(props, state) => (
            <article {...props} data-testid="fn-root" data-state-dis={String(state.disabled)} />
          )}
        >
          <Field.Control />
        </Field.Root>
      ))

      const el = screen.getByTestId('fn-root')
      expect(el.tagName).toBe('ARTICLE')
      expect(el.getAttribute('data-state-dis')).toBe('true')
    })

    it('supports static and functional class and style props', () => {
      render(() => (
        <Field.Root
          data-testid="root"
          class={(s) => (s.filled ? 'is-filled' : 'is-empty')}
          style={(s) => ({ 'padding-left': s.filled ? '8px' : '4px' })}
        >
          <Field.Control />
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.className).toBe('is-empty')
      expect(root.style.paddingLeft).toBe('4px')

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'hi' } })
      expect(root.className).toBe('is-filled')
      expect(root.style.paddingLeft).toBe('8px')
    })

    it('forwards arbitrary HTML attributes and ref to the root element', () => {
      let captured: HTMLElement | undefined

      render(() => (
        <Field.Root
          id="field-wrapper"
          data-testid="root"
          aria-label="Field Group"
          ref={(el) => {
            captured = el
          }}
        >
          <Field.Control />
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      expect(captured).toBe(root)
      expect(root.id).toBe('field-wrapper')
      expect(root.getAttribute('aria-label')).toBe('Field Group')
    })

    it('forwards name prop to Field.Control and Form submission payload', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="email">
            <Field.Control defaultValue="a@b.com" />
          </Field.Root>
          <button type="submit">Send</button>
        </Form>
      ))

      expect(screen.getByRole<HTMLInputElement>('textbox').name).toBe('email')
      fireEvent.click(screen.getByRole('button', { name: 'Send' }))
      expect(onFormSubmit).toHaveBeenCalledWith({ email: 'a@b.com' }, expect.anything())
    })

    it('updates Form registration when Field.Root name changes dynamically', () => {
      const [name, setName] = createSignal('first')
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name={name()}>
            <Field.Control defaultValue="val" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      setName('second')
      flush()
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledWith({ second: 'val' }, expect.anything())
    })

    it('handles Field.Root rendered with no control gracefully', () => {
      render(() => (
        <Field.Root data-testid="root">
          <Field.Label>Standalone Label</Field.Label>
          <Field.Description>Standalone Desc</Field.Description>
        </Field.Root>
      ))

      expect(screen.getByTestId('root')).toBeTruthy()
      expect(screen.getByText('Standalone Label')).toBeTruthy()
      expect(screen.getByText('Standalone Desc')).toBeTruthy()
    })
  })

  describe('prop: disabled', () => {
    it('propagates disabled to Field.Root, Field.Label, Field.Control, and Field.Description', () => {
      render(() => (
        <Field.Root data-testid="root" disabled>
          <Field.Label data-testid="label">Email</Field.Label>
          <Field.Control data-testid="control" />
          <Field.Description data-testid="desc">Help</Field.Description>
        </Field.Root>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByTestId('label').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByTestId<HTMLInputElement>('control').disabled).toBe(true)
      expect(screen.getByTestId('control').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByTestId('desc').hasAttribute('data-disabled')).toBe(true)
    })

    it('updates disabled state reactively when prop changes', () => {
      const [disabled, setDisabled] = createSignal(false)

      render(() => (
        <Field.Root data-testid="root" disabled={disabled()}>
          <Field.Control />
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      const input = screen.getByRole<HTMLInputElement>('textbox')
      expect(root.hasAttribute('data-disabled')).toBe(false)
      expect(input.disabled).toBe(false)

      setDisabled(true)
      flush()
      expect(root.hasAttribute('data-disabled')).toBe(true)
      expect(input.disabled).toBe(true)

      setDisabled(false)
      flush()
      expect(root.hasAttribute('data-disabled')).toBe(false)
      expect(input.disabled).toBe(false)
    })

    it('inherits disabled state from enclosing Fieldset.Root', () => {
      render(() => (
        <Fieldset.Root disabled>
          <Field.Root data-testid="root">
            <Field.Control />
          </Field.Root>
        </Fieldset.Root>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByRole<HTMLInputElement>('textbox').disabled).toBe(true)
    })

    it('keeps field disabled when Fieldset.Root is disabled even if Field.Root disabled={false}', () => {
      render(() => (
        <Fieldset.Root disabled>
          <Field.Root data-testid="root" disabled={false}>
            <Field.Control />
          </Field.Root>
        </Fieldset.Root>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByRole<HTMLInputElement>('textbox').disabled).toBe(true)
    })

    it('sets valid state to null when disabled unless invalid={true}', () => {
      const [invalid, setInvalid] = createSignal(false)

      render(() => (
        <Field.Root data-testid="root" disabled invalid={invalid()}>
          <Field.Control />
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.hasAttribute('data-valid')).toBe(false)
      expect(root.hasAttribute('data-invalid')).toBe(false)

      setInvalid(true)
      flush()
      expect(root.hasAttribute('data-invalid')).toBe(true)
    })

    it('hides Field.Error when disabled becomes true', () => {
      const [disabled, setDisabled] = createSignal(false)

      render(() => (
        <Field.Root validationMode="onChange" disabled={disabled()}>
          <Field.Control required defaultValue="a" />
          <Field.Error data-testid="err">Required</Field.Error>
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '' } })
      expect(screen.getByTestId('err')).toBeTruthy()

      setDisabled(true)
      flush()
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('skips native validation for disabled inputs during Form submission', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="optional" disabled>
            <Field.Control required />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
    })

    it('clears data-focused when Field.Root becomes disabled while focused', () => {
      const [disabled, setDisabled] = createSignal(false)

      render(() => (
        <Field.Root data-testid="root" disabled={disabled()}>
          <Field.Control />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      expect(screen.getByTestId('root').hasAttribute('data-focused')).toBe(true)

      setDisabled(true)
      flush()
      expect(screen.getByTestId('root').hasAttribute('data-focused')).toBe(false)
    })
  })

  describe('prop: dirty', () => {
    it('reflects controlled dirty={true} on root and child parts', () => {
      render(() => (
        <Field.Root data-testid="root" dirty>
          <Field.Label data-testid="label">Name</Field.Label>
          <Field.Control data-testid="ctrl" />
          <Field.Description data-testid="desc">Hint</Field.Description>
        </Field.Root>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-dirty')).toBe(true)
      expect(screen.getByTestId('label').hasAttribute('data-dirty')).toBe(true)
      expect(screen.getByTestId('ctrl').hasAttribute('data-dirty')).toBe(true)
      expect(screen.getByTestId('desc').hasAttribute('data-dirty')).toBe(true)
    })

    it('keeps data-dirty false when controlled dirty={false} even after user input', () => {
      render(() => (
        <Field.Root data-testid="root" dirty={false}>
          <Field.Control data-testid="ctrl" />
        </Field.Root>
      ))

      const ctrl = screen.getByTestId('ctrl')
      fireEvent.input(ctrl, { target: { value: 'changed' } })

      expect(screen.getByTestId('root').hasAttribute('data-dirty')).toBe(false)
      expect(ctrl.hasAttribute('data-dirty')).toBe(false)
    })

    it('updates data-dirty reactively when controlled dirty signal toggles', () => {
      const [dirty, setDirty] = createSignal(false)

      render(() => (
        <Field.Root data-testid="root" dirty={dirty()}>
          <Field.Control />
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.hasAttribute('data-dirty')).toBe(false)

      setDirty(true)
      flush()
      expect(root.hasAttribute('data-dirty')).toBe(true)

      setDirty(false)
      flush()
      expect(root.hasAttribute('data-dirty')).toBe(false)
    })

    it('enables required validation on blur immediately when controlled dirty={true}', () => {
      render(() => (
        <Field.Root validationMode="onBlur" dirty>
          <Field.Control required />
          <Field.Error data-testid="err">Required</Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)

      expect(screen.getByTestId('err').textContent).toBe('Required')
    })

    it('tracks uncontrolled dirty automatically and clears it when value returns to initialValue', () => {
      render(() => (
        <Field.Root data-testid="root">
          <Field.Control defaultValue="orig" />
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      const input = screen.getByRole('textbox')
      expect(root.hasAttribute('data-dirty')).toBe(false)

      fireEvent.input(input, { target: { value: 'mod' } })
      expect(root.hasAttribute('data-dirty')).toBe(true)

      fireEvent.input(input, { target: { value: 'orig' } })
      expect(root.hasAttribute('data-dirty')).toBe(false)
    })

    it('passes dirty state to functional class prop on Field.Root', () => {
      const [dirty, setDirty] = createSignal(false)

      render(() => (
        <Field.Root
          data-testid="root"
          dirty={dirty()}
          class={(s) => (s.dirty ? 'dirty-cls' : 'clean-cls')}
        >
          <Field.Control />
        </Field.Root>
      ))

      expect(screen.getByTestId('root').className).toBe('clean-cls')
      setDirty(true)
      flush()
      expect(screen.getByTestId('root').className).toBe('dirty-cls')
    })
  })

  describe('prop: touched', () => {
    it('reflects controlled touched={true} on root and child parts', () => {
      render(() => (
        <Field.Root data-testid="root" touched>
          <Field.Label data-testid="label">Name</Field.Label>
          <Field.Control data-testid="ctrl" />
          <Field.Description data-testid="desc">Hint</Field.Description>
        </Field.Root>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-touched')).toBe(true)
      expect(screen.getByTestId('label').hasAttribute('data-touched')).toBe(true)
      expect(screen.getByTestId('ctrl').hasAttribute('data-touched')).toBe(true)
      expect(screen.getByTestId('desc').hasAttribute('data-touched')).toBe(true)
    })

    it('keeps data-touched false when controlled touched={false} even after blur', () => {
      render(() => (
        <Field.Root data-testid="root" touched={false}>
          <Field.Control data-testid="ctrl" />
        </Field.Root>
      ))

      const ctrl = screen.getByTestId('ctrl')
      fireEvent.focus(ctrl)
      fireEvent.blur(ctrl)

      expect(screen.getByTestId('root').hasAttribute('data-touched')).toBe(false)
      expect(ctrl.hasAttribute('data-touched')).toBe(false)
    })

    it('updates data-touched reactively when controlled touched signal toggles', () => {
      const [touched, setTouched] = createSignal(false)

      render(() => (
        <Field.Root data-testid="root" touched={touched()}>
          <Field.Control />
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.hasAttribute('data-touched')).toBe(false)

      setTouched(true)
      flush()
      expect(root.hasAttribute('data-touched')).toBe(true)

      setTouched(false)
      flush()
      expect(root.hasAttribute('data-touched')).toBe(false)
    })

    it('sets uncontrolled touched on blur and preserves it across subsequent focus cycles', () => {
      render(() => (
        <Field.Root data-testid="root">
          <Field.Control />
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      const input = screen.getByRole('textbox')
      expect(root.hasAttribute('data-touched')).toBe(false)

      fireEvent.focus(input)
      expect(root.hasAttribute('data-touched')).toBe(false)

      fireEvent.blur(input)
      expect(root.hasAttribute('data-touched')).toBe(true)

      fireEvent.focus(input)
      expect(root.hasAttribute('data-touched')).toBe(true)
    })

    it('passes touched state to functional class prop on Field.Root', () => {
      const [touched, setTouched] = createSignal(false)

      render(() => (
        <Field.Root
          data-testid="root"
          touched={touched()}
          class={(s) => (s.touched ? 'touched-cls' : 'untouched-cls')}
        >
          <Field.Control />
        </Field.Root>
      ))

      expect(screen.getByTestId('root').className).toBe('untouched-cls')
      setTouched(true)
      flush()
      expect(screen.getByTestId('root').className).toBe('touched-cls')
    })
  })

  describe('prop: validate', () => {
    it('supports synchronous validation returning an error string', () => {
      render(() => (
        <Field.Root
          data-testid="root"
          validationMode="onBlur"
          validate={(v) => (v === 'bad' ? 'Bad value' : null)}
        >
          <Field.Control defaultValue="bad" />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(screen.getByTestId('err').textContent).toBe('Bad value')
    })

    it('supports synchronous validation returning an array of error strings', () => {
      render(() => (
        <Field.Root validationMode="onBlur" validate={() => ['Too short', 'Needs number']}>
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)

      const items = screen.getByTestId('err').querySelectorAll('li')
      expect(items).toHaveLength(2)
      expect(items[0]?.textContent).toBe('Too short')
      expect(items[1]?.textContent).toBe('Needs number')
    })

    it('treats null and undefined return values from validate as valid', () => {
      render(() => (
        <Field.Root data-testid="root" validationMode="onBlur" validate={() => undefined}>
          <Field.Control defaultValue="ok" />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)

      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('treats empty array return value from validate as valid', () => {
      render(() => (
        <Field.Root data-testid="root" validationMode="onBlur" validate={() => []}>
          <Field.Control defaultValue="ok" />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)

      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('filters out empty strings from validate array result', () => {
      render(() => (
        <Field.Root validationMode="onBlur" validate={() => ['', 'Real error', '']}>
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)

      expect(screen.getByTestId('err').textContent).toBe('Real error')
    })

    it('supports async validation resolving to an error string', async () => {
      render(() => (
        <Field.Root
          data-testid="root"
          validationMode="onChange"
          validate={async (v) => {
            await Promise.resolve()
            return v === 'taken' ? 'Already taken' : null
          }}
        >
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'taken' } })
      await Promise.resolve()
      await Promise.resolve()
      flush()

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('err').textContent).toBe('Already taken')
    })

    it('supports async validation resolving to null (valid)', async () => {
      render(() => (
        <Field.Root
          data-testid="root"
          validationMode="onChange"
          validate={async () => {
            await Promise.resolve()
            return null
          }}
        >
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'available' } })
      await Promise.resolve()
      await Promise.resolve()
      flush()

      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('ignores stale async validation results when a newer validation runs', async () => {
      const resolvers: Array<(value: string | null) => void> = []

      render(() => (
        <Field.Root
          data-testid="root"
          validationMode="onChange"
          validate={() =>
            new Promise<string | null>((resolve) => {
              resolvers.push(resolve)
            })
          }
        >
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'first' } })
      fireEvent.input(input, { target: { value: 'second' } })

      expect(resolvers).toHaveLength(2)

      // Resolve newer first as valid, then stale first as invalid
      resolvers[1]?.(null)
      await Promise.resolve()
      await Promise.resolve()
      flush()
      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)

      resolvers[0]?.('Stale error')
      await Promise.resolve()
      await Promise.resolve()
      flush()
      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('passes all form field values as the second argument to validate', () => {
      let capturedFormValues: Record<string, unknown> | undefined

      render(() => (
        <Form>
          <Field.Root name="password">
            <Field.Control defaultValue="secret123" />
          </Field.Root>
          <Field.Root
            name="confirmPassword"
            validationMode="onChange"
            validate={(value, formValues) => {
              capturedFormValues = formValues
              return value !== formValues.password ? 'Passwords do not match' : null
            }}
          >
            <Field.Control data-testid="confirm" />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      const confirm = screen.getByTestId('confirm')
      fireEvent.input(confirm, { target: { value: 'wrong' } })
      expect(capturedFormValues).toEqual({ password: 'secret123', confirmPassword: 'wrong' })
      expect(screen.getByTestId('err').textContent).toBe('Passwords do not match')

      fireEvent.input(confirm, { target: { value: 'secret123' } })
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('sets native customValidity on the input when custom validate fails and clears it when valid', () => {
      render(() => (
        <Field.Root
          validationMode="onChange"
          validate={(v) => (v === 'bad' ? 'Custom native msg' : null)}
        >
          <Field.Control />
        </Field.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      fireEvent.input(input, { target: { value: 'bad' } })
      expect(input.validity.customError).toBe(true)
      expect(input.validationMessage).toBe('Custom native msg')

      fireEvent.input(input, { target: { value: 'good' } })
      expect(input.validity.customError).toBe(false)
      expect(input.validationMessage).toBe('')
    })

    it('normalizes CRLF in custom error message when setting native customValidity', () => {
      render(() => (
        <Field.Root validationMode="onChange" validate={() => 'Line 1\r\nLine 2'}>
          <Field.Control />
        </Field.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      fireEvent.input(input, { target: { value: 'x' } })
      expect(input.validationMessage).toBe('Line 1\nLine 2')
    })

    it('runs custom validate on Form submit and blocks submission when invalid', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="code" validate={(v) => (v !== '42' ? 'Wrong code' : null)}>
            <Field.Control defaultValue="10" />
            <Field.Error data-testid="err" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('err').textContent).toBe('Wrong code')

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '42' } })
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
    })

    it('respects native constraint errors before calling custom validate in onBlur mode', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Custom')

      render(() => (
        <Field.Root validationMode="onBlur" validate={validate}>
          <Field.Control type="email" />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.input(input, { target: { value: 'not-email' } })
      fireEvent.blur(input)

      expect(validate).not.toHaveBeenCalled()
      expect(screen.getByTestId('err')).toBeTruthy()
    })
  })

  describe('prop: validateDebounceTime', () => {
    it('debounces validate calls in validationMode="onChange"', async () => {
      vi.useFakeTimers()
      const validate = vi.fn<(...args: Array<any>) => any>((v: unknown) =>
        v === 'bad' ? 'Invalid' : null,
      )

      render(() => (
        <Field.Root
          data-testid="root"
          validationMode="onChange"
          validationDebounceTime={150}
          validate={validate}
        >
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'b' } })
      vi.advanceTimersByTime(100)
      fireEvent.input(input, { target: { value: 'ba' } })
      vi.advanceTimersByTime(100)
      fireEvent.input(input, { target: { value: 'bad' } })

      expect(validate).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(150)
      flush()

      expect(validate).toHaveBeenCalledTimes(1)
      expect(validate).toHaveBeenCalledWith('bad', expect.anything())
      expect(screen.getByTestId('err').textContent).toBe('Invalid')
    })

    it('runs validation immediately without debounce when value is cleared to empty string', () => {
      vi.useFakeTimers()
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Cannot be empty')

      render(() => (
        <Field.Root validationMode="onChange" validationDebounceTime={300} validate={validate}>
          <Field.Control defaultValue="abc" />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '' } })
      expect(validate).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('err').textContent).toBe('Cannot be empty')
    })

    it('runs immediately when validationDebounceTime is 0 or omitted', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Err')

      render(() => (
        <Field.Root validationMode="onChange" validationDebounceTime={0} validate={validate}>
          <Field.Control />
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'x' } })
      expect(validate).toHaveBeenCalledTimes(1)
    })

    it('cancels pending debounced validation when blur triggers immediate validation', async () => {
      vi.useFakeTimers()
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Err')

      render(() => (
        <Field.Root validationMode="onChange" validationDebounceTime={500} validate={validate}>
          <Field.Control />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'abc' } })
      expect(validate).not.toHaveBeenCalled()

      fireEvent.blur(input)
      await vi.advanceTimersByTimeAsync(600)
      flush()
      expect(validate).toHaveBeenCalledTimes(1)
    })

    it('cancels pending debounced validation when Field.Control unmounts', async () => {
      vi.useFakeTimers()
      const [show, setShow] = createSignal(true)
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Err')

      render(() => (
        <Field.Root validationMode="onChange" validationDebounceTime={200} validate={validate}>
          <Show when={show()}>
            <Field.Control />
          </Show>
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'abc' } })
      setShow(false)
      flush()

      await vi.advanceTimersByTimeAsync(300)
      flush()
      expect(validate).not.toHaveBeenCalled()
    })
  })

  describe('prop: validationMode', () => {
    it('validates on submit by default inside Form', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Submit err')

      render(() => (
        <Form>
          <Field.Root name="user" validate={validate}>
            <Field.Control />
            <Field.Error data-testid="err" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.input(input, { target: { value: 'a' } })
      fireEvent.blur(input)
      expect(validate).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(validate).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('err').textContent).toBe('Submit err')
    })

    it('revalidates on change after first submit in validationMode="onSubmit"', () => {
      const validate = vi.fn<(...args: Array<any>) => any>((v: unknown) =>
        String(v).length < 3 ? 'Min 3' : null,
      )

      render(() => (
        <Form>
          <Field.Root name="user" validationMode="onSubmit" validate={validate}>
            <Field.Control />
            <Field.Error data-testid="err" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'a' } })
      expect(validate).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(screen.getByTestId('err').textContent).toBe('Min 3')

      fireEvent.input(input, { target: { value: 'abc' } })
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('validates on blur in validationMode="onBlur"', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Blur err')

      render(() => (
        <Field.Root validationMode="onBlur" validate={validate}>
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.input(input, { target: { value: 'a' } })
      expect(validate).not.toHaveBeenCalled()

      fireEvent.blur(input)
      expect(validate).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('err').textContent).toBe('Blur err')
    })

    it('validates on every change in validationMode="onChange"', () => {
      const validate = vi.fn<(...args: Array<any>) => any>((v: unknown) =>
        v === 'ok' ? null : 'Not ok',
      )

      render(() => (
        <Field.Root validationMode="onChange" validate={validate}>
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'o' } })
      expect(validate).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('err').textContent).toBe('Not ok')

      fireEvent.input(input, { target: { value: 'ok' } })
      expect(validate).toHaveBeenCalledTimes(2)
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('overrides Form validationMode with Field.Root validationMode', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Field override')

      render(() => (
        <Form validationMode="onSubmit">
          <Field.Root name="a" validationMode="onChange" validate={validate}>
            <Field.Control />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'x' } })
      expect(validate).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('err').textContent).toBe('Field override')
    })

    it('inherits Form validationMode="onBlur" when Field.Root validationMode is omitted', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Form blur mode')

      render(() => (
        <Form validationMode="onBlur">
          <Field.Root name="a" validate={validate}>
            <Field.Control />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.input(input, { target: { value: 'x' } })
      expect(validate).not.toHaveBeenCalled()

      fireEvent.blur(input)
      expect(validate).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('err').textContent).toBe('Form blur mode')
    })

    it('inherits Form validationMode="onChange" when Field.Root validationMode is omitted', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Form change mode')

      render(() => (
        <Form validationMode="onChange">
          <Field.Root name="a" validate={validate}>
            <Field.Control />
          </Field.Root>
        </Form>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'x' } })
      expect(validate).toHaveBeenCalledTimes(1)
    })

    it('does not show valueMissing on blur before control is dirty in onBlur mode', () => {
      render(() => (
        <Field.Root validationMode="onBlur">
          <Field.Control required />
          <Field.Error data-testid="err">Required</Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)

      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('shows valueMissing on blur after control has been dirtied and cleared', () => {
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

      expect(screen.getByTestId('err').textContent).toBe('Required')
    })
  })

  describe('prop: actionsRef', () => {
    it('supports callback actionsRef and populates validate()', () => {
      let actions: FieldRootActions | undefined

      render(() => (
        <Field.Root
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Field.Control />
        </Field.Root>
      ))

      expect(typeof actions?.validate).toBe('function')
    })

    it('triggers custom validation imperatively via actionsRef.validate()', async () => {
      let actions: FieldRootActions | undefined

      render(() => (
        <Field.Root
          data-testid="root"
          validate={(v) => (v === 'bad' ? 'Invalid' : null)}
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Field.Control defaultValue="bad" />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      expect(screen.queryByTestId('err')).toBeNull()

      actions?.validate()
      await Promise.resolve()
      flush()

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('err').textContent).toBe('Invalid')
    })

    it('triggers native required validation imperatively via actionsRef.validate() even before dirty', async () => {
      let actions: FieldRootActions | undefined

      render(() => (
        <Field.Root
          data-testid="root"
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Field.Control required />
          <Field.Error data-testid="err">Required</Field.Error>
        </Field.Root>
      ))

      actions?.validate()
      await Promise.resolve()
      flush()

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('err').textContent).toBe('Required')
    })

    it('transitions from invalid to valid when value is fixed and actionsRef.validate() is called', async () => {
      let actions: FieldRootActions | undefined

      render(() => (
        <Field.Root
          data-testid="root"
          validate={(v) => (v === 'bad' ? 'Invalid' : null)}
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Field.Control defaultValue="bad" />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      actions?.validate()
      await Promise.resolve()
      flush()
      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.value = 'good'
      actions?.validate()
      await Promise.resolve()
      flush()

      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('works with debounced onChange validation and Form integration', async () => {
      vi.useFakeTimers()
      let actions: FieldRootActions | undefined
      const validate = vi.fn<(...args: Array<any>) => any>((v: unknown) =>
        v === 'bad' ? 'Invalid' : null,
      )
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form data-testid="form" onFormSubmit={onFormSubmit}>
          <Field.Root
            data-testid="root"
            name="username"
            validationMode="onChange"
            validationDebounceTime={100}
            validate={validate}
            actionsRef={(a) => {
              actions = a
            }}
          >
            <Field.Label>Username</Field.Label>
            <Field.Control />
            <Field.Description>Pick a handle</Field.Description>
            <Field.Error />
            <Field.Validity>
              {(v) => <span data-testid="validity">{String(v.validity.valid)}</span>}
            </Field.Validity>
          </Field.Root>
        </Form>
      ))

      const root = screen.getByTestId('root')
      const input = screen.getByRole<HTMLInputElement>('textbox')
      fireEvent.input(input, { target: { value: 'bad' } })
      expect(validate).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(100)
      flush()
      expect(root.hasAttribute('data-invalid')).toBe(true)
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(screen.getByText('Invalid')).toBeTruthy()
      expect(screen.getByTestId('validity').textContent).toBe('false')

      input.value = 'ok'
      actions?.validate()
      await Promise.resolve()
      flush()
      expect(root.hasAttribute('data-valid')).toBe(true)
      expect(screen.getByTestId('validity').textContent).toBe('true')
    })
  })

  describe('prop: invalid & external form errors', () => {
    it('marks field invalid when invalid={true} and clears when invalid={false}', () => {
      const [invalid, setInvalid] = createSignal(true)

      render(() => (
        <Field.Root data-testid="root" invalid={invalid()}>
          <Field.Control />
          <Field.Error data-testid="err">Forced invalid</Field.Error>
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      const input = screen.getByRole('textbox')
      expect(root.hasAttribute('data-invalid')).toBe(true)
      expect(input.getAttribute('aria-invalid')).toBe('true')

      setInvalid(false)
      flush()
      expect(root.hasAttribute('data-invalid')).toBe(false)
      expect(input.hasAttribute('aria-invalid')).toBe(false)
    })

    it('marks field invalid when Form errors prop contains an error for its name', () => {
      const [errors, setErrors] = createSignal<FormErrors>({ email: 'Already registered' })

      render(() => (
        <Form errors={errors()}>
          <Field.Root data-testid="root" name="email">
            <Field.Control />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByRole('textbox').getAttribute('aria-invalid')).toBe('true')
      expect(screen.getByTestId('err').textContent).toBe('Already registered')

      setErrors({})
      flush()
      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(false)
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('ignores Form errors belonging to other field names', () => {
      render(() => (
        <Form errors={{ other: 'Other error' }}>
          <Field.Root data-testid="root" name="email">
            <Field.Control />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(false)
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('treats empty Form error array as not invalid', () => {
      render(() => (
        <Form errors={{ email: [] }}>
          <Field.Root data-testid="root" name="email">
            <Field.Control />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(false)
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('handles Form errors using control name when Field.Root name is omitted', () => {
      render(() => (
        <Form errors={{ nick: 'Invalid nickname' }}>
          <Field.Root data-testid="root">
            <Field.Control name="nick" />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('err').textContent).toBe('Invalid nickname')
    })
  })

  describe('native constraint validation & edge cases', () => {
    it('validates typeMismatch on email input', () => {
      render(() => (
        <Field.Root data-testid="root" validationMode="onChange">
          <Field.Control type="email" />
          <Field.Error data-testid="err" match="typeMismatch">
            Bad email
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'invalid' } })
      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('err').textContent).toBe('Bad email')

      fireEvent.input(input, { target: { value: 'a@b.co' } })
      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('validates patternMismatch on patterned input', () => {
      render(() => (
        <Field.Root data-testid="root" validationMode="onChange">
          <Field.Control pattern="[A-Z]{3}" />
          <Field.Error data-testid="err" match="patternMismatch">
            3 uppercase letters
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'abc' } })
      expect(screen.getByTestId('err').textContent).toBe('3 uppercase letters')

      fireEvent.input(input, { target: { value: 'ABC' } })
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('validates rangeUnderflow on number input with min', () => {
      render(() => (
        <Field.Root data-testid="root" validationMode="onChange">
          <Field.Control type="number" min={10} />
          <Field.Error data-testid="err" match="rangeUnderflow">
            Min 10
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('spinbutton')
      fireEvent.input(input, { target: { value: '5' } })
      expect(screen.getByTestId('err').textContent).toBe('Min 10')

      fireEvent.input(input, { target: { value: '12' } })
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('validates rangeOverflow on number input with max', () => {
      render(() => (
        <Field.Root data-testid="root" validationMode="onChange">
          <Field.Control type="number" max={10} />
          <Field.Error data-testid="err" match="rangeOverflow">
            Max 10
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('spinbutton')
      fireEvent.input(input, { target: { value: '15' } })
      expect(screen.getByTestId('err').textContent).toBe('Max 10')

      fireEvent.input(input, { target: { value: '8' } })
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('validates stepMismatch on number input with step', () => {
      render(() => (
        <Field.Root data-testid="root" validationMode="onChange">
          <Field.Control type="number" step={5} />
          <Field.Error data-testid="err" match="stepMismatch">
            Multiples of 5
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('spinbutton')
      fireEvent.input(input, { target: { value: '7' } })
      expect(screen.getByTestId('err').textContent).toBe('Multiples of 5')

      fireEvent.input(input, { target: { value: '10' } })
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('validates type="url" typeMismatch', () => {
      render(() => (
        <Field.Root validationMode="onChange">
          <Field.Control type="url" />
          <Field.Error data-testid="err" match="typeMismatch">
            Invalid URL
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'not-a-url' } })
      expect(screen.getByTestId('err').textContent).toBe('Invalid URL')

      fireEvent.input(input, { target: { value: 'https://example.com' } })
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('handles multiple independent Field.Root instances inside a single Form', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="first">
            <Field.Control defaultValue="Jane" required />
          </Field.Root>
          <Field.Root name="last">
            <Field.Control defaultValue="Doe" required />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledWith({ first: 'Jane', last: 'Doe' }, expect.anything())
    })

    it('focuses the first invalid field on Form submit when multiple fields are invalid', () => {
      render(() => (
        <Form>
          <Field.Root name="a">
            <Field.Control data-testid="a" required />
          </Field.Root>
          <Field.Root name="b">
            <Field.Control data-testid="b" required />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(document.activeElement).toBe(screen.getByTestId('a'))
    })

    it('unregisters field from Form when Field.Root unmounts', () => {
      const [showExtra, setShowExtra] = createSignal(true)
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="kept">
            <Field.Control defaultValue="yes" />
          </Field.Root>
          <Show when={showExtra()}>
            <Field.Root name="removed">
              <Field.Control defaultValue="gone" />
            </Field.Root>
          </Show>
          <button type="submit">Submit</button>
        </Form>
      ))

      setShowExtra(false)
      flush()

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledWith({ kept: 'yes' }, expect.anything())
    })

    it('unregisters control cleanly when Field.Control unmounts inside Field.Root', () => {
      const [showCtrl, setShowCtrl] = createSignal(true)
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="dyn">
            <Show when={showCtrl()}>
              <Field.Control defaultValue="present" />
            </Show>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      setShowCtrl(false)
      flush()

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledWith({}, expect.anything())
    })

    it('swaps Field.Control dynamically and submits the new control value', () => {
      const [useSecond, setUseSecond] = createSignal(false)
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="swap">
            <Show when={!useSecond()} fallback={<Field.Control defaultValue="two" />}>
              <Field.Control defaultValue="one" />
            </Show>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      setUseSecond(true)
      flush()

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledWith({ swap: 'two' }, expect.anything())
    })

    it('links Field.Label, Field.Description, and Field.Error to Field.Control simultaneously', () => {
      render(() => (
        <Field.Root invalid>
          <Field.Label data-testid="label">Bio</Field.Label>
          <Field.Control data-testid="ctrl" />
          <Field.Description id="bio-desc">Short bio</Field.Description>
          <Field.Error id="bio-err">Too long</Field.Error>
        </Field.Root>
      ))

      const ctrl = screen.getByTestId('ctrl')
      expect(screen.getByTestId('label').getAttribute('for')).toBe(ctrl.id)
      const describedBy = ctrl.getAttribute('aria-describedby') ?? ''
      expect(describedBy).toContain('bio-desc')
      expect(describedBy).toContain('bio-err')
    })

    it('supports multiple Field.Description elements linked in aria-describedby', () => {
      render(() => (
        <Field.Root>
          <Field.Control />
          <Field.Description id="d1">Hint 1</Field.Description>
          <Field.Description id="d2">Hint 2</Field.Description>
        </Field.Root>
      ))

      const describedBy = screen.getByRole('textbox').getAttribute('aria-describedby') ?? ''
      expect(describedBy).toContain('d1')
      expect(describedBy).toContain('d2')
    })

    it('supports multiple Field.Error elements with different match props', () => {
      render(() => (
        <Field.Root validationMode="onChange">
          <Field.Control type="email" required defaultValue="a@b.c" />
          <Field.Error data-testid="missing" match="valueMissing">
            Missing
          </Field.Error>
          <Field.Error data-testid="mismatch" match="typeMismatch">
            Mismatch
          </Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: '' } })
      expect(screen.getByTestId('missing')).toBeTruthy()
      expect(screen.queryByTestId('mismatch')).toBeNull()

      fireEvent.input(input, { target: { value: 'bad' } })
      expect(screen.queryByTestId('missing')).toBeNull()
      expect(screen.getByTestId('mismatch')).toBeTruthy()
    })

    it('reflects Field.Validity state accurately across valid/invalid transitions', () => {
      let latest: FieldValidityState | undefined

      render(() => (
        <Field.Root validationMode="onChange" validate={(v) => (v === 'no' ? 'Nope' : null)}>
          <Field.Control />
          <Field.Validity>
            {(s) => {
              latest = s
              return <span data-testid="v">{String(s.validity.valid)}</span>
            }}
          </Field.Validity>
        </Field.Root>
      ))

      expect(latest?.validity.valid).toBe(null)
      const input = screen.getByRole('textbox')

      fireEvent.input(input, { target: { value: 'no' } })
      expect(latest?.validity.valid).toBe(false)
      expect(latest?.error).toBe('Nope')
      expect(latest?.errors).toEqual(['Nope'])

      fireEvent.input(input, { target: { value: 'yes' } })
      expect(latest?.validity.valid).toBe(true)
      expect(latest?.error).toBe('')
      expect(latest?.errors).toEqual([])
    })

    it('supports Field.Item inside Field.Root with inherited root state', () => {
      render(() => (
        <Field.Root invalid>
          <Field.Item data-testid="item">
            <Field.Label data-testid="lbl">Option A</Field.Label>
            <Field.Control />
          </Field.Item>
        </Field.Root>
      ))

      expect(screen.getByTestId('item').hasAttribute('data-invalid')).toBe(true)
    })

    it('supports getCombinedFieldValidityData helper directly', () => {
      const base = {
        state: { ...DEFAULT_VALIDITY_STATE, valid: true },
        error: '',
        errors: [],
        value: 'ok',
        initialValue: '',
      }
      expect(getCombinedFieldValidityData(base, true).state.valid).toBe(false)
      expect(getCombinedFieldValidityData(base, false).state.valid).toBe(true)
      expect(getCombinedFieldValidityData(base, false)).toStrictEqual(base)
    })

    it('does not treat readOnly input as failing native validation', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="ro">
            <Field.Control readonly required />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
    })

    it('supports textarea rendered via Field.Control render={(p) => <textarea {...p} />}', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="notes" data-testid="root">
            <Field.Label data-testid="label">Notes</Field.Label>
            <Field.Control render={(p) => <textarea {...p} />} defaultValue="Hello world" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const textarea = screen.getByRole('textbox')
      expect(textarea.tagName).toBe('TEXTAREA')
      expect(screen.getByTestId('root').hasAttribute('data-filled')).toBe(true)
      expect(screen.getByTestId('label').getAttribute('for')).toBe(textarea.id)

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledWith({ notes: 'Hello world' }, expect.anything())
    })

    it('clears form-level error on user input when Form clears errors via onClearErrors', () => {
      const [errors, setErrors] = createSignal<FormErrors>({ handle: 'Taken' })

      render(() => (
        <Form errors={errors()} onClearErrors={setErrors}>
          <Field.Root name="handle" data-testid="root">
            <Field.Control />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('err').textContent).toBe('Taken')
      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'new-handle' } })
      flush()
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('preserves user-provided style string on Field.Root', () => {
      render(() => (
        <Field.Root data-testid="root" style="margin-top: 12px;">
          <Field.Control />
        </Field.Root>
      ))

      expect(screen.getByTestId('root').style.marginTop).toBe('12px')
    })

    it('preserves user-provided style object on Field.Root', () => {
      render(() => (
        <Field.Root data-testid="root" style={{ 'margin-bottom': '16px' }}>
          <Field.Control />
        </Field.Root>
      ))

      expect(screen.getByTestId('root').style.marginBottom).toBe('16px')
    })

    it('supports nested Fieldset.Root toggling disabled reactively', () => {
      const [fsDisabled, setFsDisabled] = createSignal(false)

      render(() => (
        <Fieldset.Root disabled={fsDisabled()}>
          <Field.Root data-testid="root">
            <Field.Control />
          </Field.Root>
        </Fieldset.Root>
      ))

      const root = screen.getByTestId('root')
      const input = screen.getByRole<HTMLInputElement>('textbox')
      expect(root.hasAttribute('data-disabled')).toBe(false)
      expect(input.disabled).toBe(false)

      setFsDisabled(true)
      flush()
      expect(root.hasAttribute('data-disabled')).toBe(true)
      expect(input.disabled).toBe(true)
    })

    it('handles rapid input changes in onChange mode without stale validity state', () => {
      render(() => (
        <Field.Root
          data-testid="root"
          validationMode="onChange"
          validate={(v) => (String(v).length < 4 ? 'Short' : null)}
        >
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'a' } })
      fireEvent.input(input, { target: { value: 'ab' } })
      fireEvent.input(input, { target: { value: 'abc' } })
      expect(screen.getByTestId('err').textContent).toBe('Short')

      fireEvent.input(input, { target: { value: 'abcd' } })
      expect(screen.queryByTestId('err')).toBeNull()
      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)
    })

    it('does not crash when validate is called on a Field.Root without any registered control', async () => {
      let actions: FieldRootActions | undefined
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'No control error')

      render(() => (
        <Field.Root
          data-testid="root"
          validate={validate}
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      actions?.validate()
      await Promise.resolve()
      flush()

      expect(validate).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('err').textContent).toBe('No control error')
    })

    it('clears custom error on blur when value becomes valid after failing earlier', () => {
      render(() => (
        <Field.Root
          data-testid="root"
          validationMode="onBlur"
          validate={(v) => (v === 'err' ? 'Has error' : null)}
        >
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.input(input, { target: { value: 'err' } })
      fireEvent.blur(input)
      expect(screen.getByTestId('err').textContent).toBe('Has error')

      fireEvent.focus(input)
      fireEvent.input(input, { target: { value: 'ok' } })
      fireEvent.blur(input)
      expect(screen.queryByTestId('err')).toBeNull()
      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)
    })

    it('keeps data-valid false and data-invalid true when invalid={true} even if value passes validate', () => {
      render(() => (
        <Field.Root data-testid="root" invalid validationMode="onChange" validate={() => null}>
          <Field.Control />
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'fine' } })
      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(false)
    })

    it('passes correct initialValue to Field.Validity for controlled prefilled input', () => {
      let latest: FieldValidityState | undefined

      render(() => (
        <Field.Root validationMode="onChange">
          <Field.Control value="seed" onValueChange={() => {}} />
          <Field.Validity>
            {(s) => {
              latest = s
              return <span />
            }}
          </Field.Validity>
        </Field.Root>
      ))

      expect(latest?.initialValue).toBe('seed')
    })

    it('re-evaluates custom validate when validate function prop changes', () => {
      const [minLen, setMinLen] = createSignal(2)

      render(() => (
        <Field.Root
          validationMode="onChange"
          validate={(v) => (String(v).length < minLen() ? `Min ${minLen()}` : null)}
        >
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'ab' } })
      expect(screen.queryByTestId('err')).toBeNull()

      setMinLen(5)
      flush()
      fireEvent.input(input, { target: { value: 'abc' } })
      expect(screen.getByTestId('err').textContent).toBe('Min 5')
    })

    it('sets data-valid on Field.Label, Field.Control, and Field.Description when valid', () => {
      render(() => (
        <Field.Root data-testid="root" validationMode="onBlur">
          <Field.Label data-testid="label">City</Field.Label>
          <Field.Control data-testid="ctrl" required />
          <Field.Description data-testid="desc">Your city</Field.Description>
        </Field.Root>
      ))

      const ctrl = screen.getByTestId('ctrl')
      fireEvent.focus(ctrl)
      fireEvent.input(ctrl, { target: { value: 'Dallas' } })
      fireEvent.blur(ctrl)

      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)
      expect(screen.getByTestId('label').hasAttribute('data-valid')).toBe(true)
      expect(ctrl.hasAttribute('data-valid')).toBe(true)
      expect(screen.getByTestId('desc').hasAttribute('data-valid')).toBe(true)
    })

    it('sets data-invalid on Field.Label, Field.Control, Field.Description, and Field.Error when invalid', () => {
      render(() => (
        <Field.Root data-testid="root" validationMode="onChange">
          <Field.Label data-testid="label">City</Field.Label>
          <Field.Control data-testid="ctrl" required defaultValue="a" />
          <Field.Description data-testid="desc">Your city</Field.Description>
          <Field.Error data-testid="err">Required</Field.Error>
        </Field.Root>
      ))

      const ctrl = screen.getByTestId('ctrl')
      fireEvent.input(ctrl, { target: { value: '' } })

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('label').hasAttribute('data-invalid')).toBe(true)
      expect(ctrl.hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('desc').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('err').hasAttribute('data-invalid')).toBe(true)
    })

    it('supports controlled dirty and touched together with validationMode="onBlur"', () => {
      render(() => (
        <Field.Root data-testid="root" dirty touched validationMode="onBlur">
          <Field.Control required />
          <Field.Error data-testid="err">Required</Field.Error>
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.hasAttribute('data-dirty')).toBe(true)
      expect(root.hasAttribute('data-touched')).toBe(true)

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)
      expect(screen.getByTestId('err').textContent).toBe('Required')
    })

    it('handles async validation in onSubmit mode inside Form', async () => {
      render(() => (
        <Form>
          <Field.Root
            name="email"
            validationMode="onSubmit"
            validate={async (v) => {
              await Promise.resolve()
              return v === 'dup@test.com' ? 'Duplicate email' : null
            }}
          >
            <Field.Control defaultValue="dup@test.com" />
            <Field.Error data-testid="err" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      await Promise.resolve()
      await Promise.resolve()
      flush()

      expect(screen.getByTestId('err').textContent).toBe('Duplicate email')
    })

    it('clears valid/invalid pending state during async validation in onSubmit mode', async () => {
      let resolveValidation: ((val: string | null) => void) | undefined

      render(() => (
        <Form>
          <Field.Root
            data-testid="root"
            name="user"
            validationMode="onSubmit"
            validate={() =>
              new Promise<string | null>((resolve) => {
                resolveValidation = resolve
              })
            }
          >
            <Field.Control defaultValue="alice" />
            <Field.Error data-testid="err" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(false)
      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(false)

      resolveValidation?.('Server says no')
      await Promise.resolve()
      await Promise.resolve()
      flush()
      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('err').textContent).toBe('Server says no')
    })

    it('supports Form submission with empty non-required field', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="middle">
            <Field.Control />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledWith({ middle: '' }, expect.anything())
    })

    it('retains control value when Field.Error mounts and unmounts dynamically', () => {
      render(() => (
        <Field.Root validationMode="onChange" validate={(v) => (v === 'x' ? 'Bad x' : null)}>
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      fireEvent.input(input, { target: { value: 'x' } })
      expect(screen.getByTestId('err')).toBeTruthy()
      expect(input.value).toBe('x')

      fireEvent.input(input, { target: { value: 'xy' } })
      expect(screen.queryByTestId('err')).toBeNull()
      expect(input.value).toBe('xy')
    })

    it('does not mark field dirty when typing the same value as defaultValue', () => {
      render(() => (
        <Field.Root data-testid="root">
          <Field.Control defaultValue="same" />
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'same' } })
      expect(screen.getByTestId('root').hasAttribute('data-dirty')).toBe(false)
    })

    it('supports number input with min, max, and required together', () => {
      render(() => (
        <Field.Root validationMode="onChange">
          <Field.Control type="number" required min={1} max={100} defaultValue="50" />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const input = screen.getByRole('spinbutton')
      fireEvent.input(input, { target: { value: '0' } })
      expect(screen.getByTestId('err')).toBeTruthy()

      fireEvent.input(input, { target: { value: '50' } })
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('supports Field.Control with type="password"', () => {
      render(() => (
        <Field.Root data-testid="root" name="pwd">
          <Field.Label>Password</Field.Label>
          <Field.Control type="password" data-testid="pwd" />
        </Field.Root>
      ))

      const pwd = screen.getByTestId<HTMLInputElement>('pwd')
      expect(pwd.type).toBe('password')
      fireEvent.input(pwd, { target: { value: 's3cr3t' } })
      expect(screen.getByTestId('root').hasAttribute('data-filled')).toBe(true)
      expect(screen.getByTestId('root').hasAttribute('data-dirty')).toBe(true)
    })

    it('supports Field.Control with type="search"', () => {
      render(() => (
        <Field.Root data-testid="root" name="q">
          <Field.Control type="search" />
        </Field.Root>
      ))

      const search = screen.getByRole<HTMLInputElement>('searchbox')
      fireEvent.input(search, { target: { value: 'solidjs' } })
      expect(screen.getByTestId('root').hasAttribute('data-filled')).toBe(true)
    })

    it('supports Field.Root with multiple Field.Item sections inside one field', () => {
      render(() => (
        <Field.Root data-testid="root">
          <Field.Item data-testid="item-a">
            <Field.Label data-testid="lbl-a">A</Field.Label>
            <Field.Control data-testid="ctrl-a" />
          </Field.Item>
          <Field.Item data-testid="item-b" disabled>
            <Field.Label data-testid="lbl-b">B</Field.Label>
            <Field.Control data-testid="ctrl-b" />
          </Field.Item>
        </Field.Root>
      ))

      expect(screen.getByTestId('item-a').hasAttribute('data-disabled')).toBe(false)
      expect(screen.getByTestId('item-b').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByTestId('lbl-a').getAttribute('for')).toBe(screen.getByTestId('ctrl-a').id)
      expect(screen.getByTestId('lbl-b').getAttribute('for')).toBe(screen.getByTestId('ctrl-b').id)
    })

    it('propagates Field.Root state to Field.Error functional class prop', () => {
      render(() => (
        <Field.Root validationMode="onChange">
          <Field.Control required defaultValue="a" />
          <Field.Error
            data-testid="err"
            class={(s) => (s.dirty && s.valid === false ? 'dirty-invalid' : 'other')}
          >
            Required
          </Field.Error>
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '' } })
      expect(screen.getByTestId('err').className).toBe('dirty-invalid')
    })

    it('keeps Form submission working when one field is disabled and another is valid', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="active">
            <Field.Control defaultValue="yes" required />
          </Field.Root>
          <Field.Root name="inactive" disabled>
            <Field.Control defaultValue="" required />
          </Field.Root>
          <button type="submit">Go</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Go' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
    })

    it('updates Field.Label data-focused when Field.Control focuses and blurs', () => {
      render(() => (
        <Field.Root>
          <Field.Label data-testid="lbl">Title</Field.Label>
          <Field.Control />
        </Field.Root>
      ))

      const lbl = screen.getByTestId('lbl')
      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      expect(lbl.hasAttribute('data-focused')).toBe(true)

      fireEvent.blur(input)
      expect(lbl.hasAttribute('data-focused')).toBe(false)
    })

    it('keeps aria-invalid absent on initial render before validation', () => {
      render(() => (
        <Field.Root>
          <Field.Control required />
        </Field.Root>
      ))

      expect(screen.getByRole('textbox').hasAttribute('aria-invalid')).toBe(false)
    })

    it('sets aria-invalid="true" on Form submit failure and removes it once fixed', () => {
      render(() => (
        <Form>
          <Field.Root name="req">
            <Field.Control required />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(input.getAttribute('aria-invalid')).toBe('true')

      fireEvent.input(input, { target: { value: 'filled' } })
      expect(input.hasAttribute('aria-invalid')).toBe(false)
    })

    it('exposes error message from Form errors inside Field.Error when children omitted', () => {
      render(() => (
        <Form errors={{ fieldA: 'Server rejected value' }}>
          <Field.Root name="fieldA">
            <Field.Control />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('err').textContent).toBe('Server rejected value')
    })

    it('prefers Field.Error children over Form errors text when children are provided', () => {
      render(() => (
        <Form errors={{ fieldA: 'Raw server code' }}>
          <Field.Root name="fieldA">
            <Field.Control />
            <Field.Error data-testid="err">Please check your input</Field.Error>
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('err').textContent).toBe('Please check your input')
    })

    it('supports clicking non-native Field.Label to focus associated Field.Control', () => {
      render(() => (
        <Field.Root>
          <Field.Label nativeLabel={false} render={(p) => <div {...p} />} data-testid="lbl">
            Custom Label
          </Field.Label>
          <Field.Control data-testid="ctrl" />
        </Field.Root>
      ))

      fireEvent.click(screen.getByTestId('lbl'))
      expect(document.activeElement).toBe(screen.getByTestId('ctrl'))
    })

    it('clears data-invalid when transitioning from Form error to valid input', () => {
      const [errors, setErrors] = createSignal<FormErrors>({ tag: 'Invalid tag' })

      render(() => (
        <Form errors={errors()} onClearErrors={setErrors}>
          <Field.Root data-testid="root" name="tag" validationMode="onChange">
            <Field.Control />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(true)
      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'good-tag' } })
      flush()

      expect(screen.getByTestId('root').hasAttribute('data-invalid')).toBe(false)
      expect(screen.getByTestId('root').hasAttribute('data-valid')).toBe(true)
    })

    it('handles controlled value reset to initial value clearing dirty flag', () => {
      const [val, setVal] = createSignal('init')

      render(() => (
        <Field.Root data-testid="root">
          <Field.Control value={val()} onValueChange={setVal} />
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'edited' } })
      expect(root.hasAttribute('data-dirty')).toBe(true)

      fireEvent.input(input, { target: { value: 'init' } })
      expect(root.hasAttribute('data-dirty')).toBe(false)
    })

    it('handles whitespace-only value as filled for text inputs', () => {
      render(() => (
        <Field.Root data-testid="root">
          <Field.Control />
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '   ' } })
      expect(screen.getByTestId('root').hasAttribute('data-filled')).toBe(true)
    })

    it('validates custom whitespace check via validate prop', () => {
      render(() => (
        <Field.Root
          validationMode="onChange"
          validate={(v) => (String(v).trim().length === 0 ? 'Cannot be blank' : null)}
        >
          <Field.Control />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '   ' } })
      expect(screen.getByTestId('err').textContent).toBe('Cannot be blank')
    })

    it('preserves native validation error when custom validate returns null', () => {
      render(() => (
        <Field.Root validationMode="onChange" validate={() => null}>
          <Field.Control type="email" />
          <Field.Error data-testid="err" match="typeMismatch">
            Bad email
          </Field.Error>
        </Field.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'nope' } })
      expect(screen.getByTestId('err').textContent).toBe('Bad email')
    })

    it('does not call validate on initial mount', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => null)

      render(() => (
        <Field.Root validationMode="onChange" validate={validate}>
          <Field.Control defaultValue="hello" />
        </Field.Root>
      ))

      expect(validate).not.toHaveBeenCalled()
    })

    it('calls validate with current DOM value when actionsRef.validate() runs on uncontrolled input', async () => {
      let actions: FieldRootActions | undefined
      const validate = vi.fn<(...args: Array<any>) => any>(() => null)

      render(() => (
        <Field.Root
          validate={validate}
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Field.Control defaultValue="initial" />
        </Field.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      fireEvent.input(input, { target: { value: 'updated' } })
      actions?.validate()
      await Promise.resolve()
      flush()

      expect(validate).toHaveBeenCalledWith('updated', expect.anything())
    })

    it('handles switching validationMode dynamically from onBlur to onChange', () => {
      const [mode, setMode] = createSignal<'onBlur' | 'onChange'>('onBlur')
      const validate = vi.fn<(...args: Array<any>) => any>(() => 'Err')

      render(() => (
        <Field.Root validationMode={mode()} validate={validate}>
          <Field.Control />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: 'a' } })
      expect(validate).not.toHaveBeenCalled()

      setMode('onChange')
      flush()
      fireEvent.input(input, { target: { value: 'ab' } })
      expect(validate).toHaveBeenCalledTimes(1)
    })

    it('supports Form with multiple fields where only one fails custom validate', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="good" validate={() => null}>
            <Field.Control defaultValue="ok" />
            <Field.Error data-testid="good-err" />
          </Field.Root>
          <Field.Root name="bad" validate={() => 'Broken'}>
            <Field.Control defaultValue="nope" />
            <Field.Error data-testid="bad-err" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.queryByTestId('good-err')).toBeNull()
      expect(screen.getByTestId('bad-err').textContent).toBe('Broken')
    })

    it('supports re-submitting Form after fixing invalid field', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="name">
            <Field.Control required />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const btn = screen.getByRole('button', { name: 'Submit' })
      fireEvent.click(btn)
      expect(onFormSubmit).not.toHaveBeenCalled()

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'Bob' } })
      fireEvent.click(btn)
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit).toHaveBeenCalledWith({ name: 'Bob' }, expect.anything())
    })

    it('sets data-touched on Field.Root when blurring even without typing', () => {
      render(() => (
        <Field.Root data-testid="root">
          <Field.Control />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)

      expect(screen.getByTestId('root').hasAttribute('data-touched')).toBe(true)
      expect(screen.getByTestId('root').hasAttribute('data-dirty')).toBe(false)
    })

    it('exposes FieldValidity transitionStatus property', () => {
      let status: string | undefined

      render(() => (
        <Field.Root invalid>
          <Field.Control />
          <Field.Validity>
            {(s) => {
              status = s.transitionStatus
              return <span>{s.transitionStatus}</span>
            }}
          </Field.Validity>
        </Field.Root>
      ))

      expect(['idle', 'starting', 'ending']).toContain(status)
    })

    it('supports Field.Control with custom id and Field.Error with custom id simultaneously', () => {
      render(() => (
        <Field.Root invalid>
          <Field.Label data-testid="lbl">Key</Field.Label>
          <Field.Control id="key-ctrl" />
          <Field.Error id="key-err">Bad key</Field.Error>
        </Field.Root>
      ))

      const ctrl = screen.getByRole('textbox')
      expect(ctrl.id).toBe('key-ctrl')
      expect(screen.getByTestId('lbl').getAttribute('for')).toBe('key-ctrl')
      expect(ctrl.getAttribute('aria-describedby')).toBe('key-err')
    })

    it('retains Field.Description in aria-describedby when Field.Error appears and disappears', () => {
      render(() => (
        <Field.Root validationMode="onChange">
          <Field.Control required defaultValue="x" />
          <Field.Description id="keep-desc">Always here</Field.Description>
          <Field.Error id="temp-err">Missing</Field.Error>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      expect(input.getAttribute('aria-describedby')).toBe('keep-desc')

      fireEvent.input(input, { target: { value: '' } })
      expect(input.getAttribute('aria-describedby')).toContain('keep-desc')
      expect(input.getAttribute('aria-describedby')).toContain('temp-err')

      fireEvent.input(input, { target: { value: 'y' } })
      expect(input.getAttribute('aria-describedby')).toBe('keep-desc')
    })
  })
})
