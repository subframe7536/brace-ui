import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Fieldset } from '../../fieldset'
import { Form } from '../../form'
import { REASONS } from '../../internals/reasons'
import { Switch, SwitchRootDataAttributes, SwitchThumbDataAttributes } from '../index'

describe('<Switch.Root />', () => {
  describe('interactions', () => {
    it('changes its state when clicked', () => {
      render(() => <Switch.Root />)
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('aria-checked')).toBe('false')
      fireEvent.click(sw)
      expect(sw.getAttribute('aria-checked')).toBe('true')
      fireEvent.click(sw)
      expect(sw.getAttribute('aria-checked')).toBe('false')
    })

    it('updates its state when changed from outside (controlled)', () => {
      const [checked, setChecked] = createSignal(false)
      render(() => <Switch.Root checked={checked()} />)
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('aria-checked')).toBe('false')
      setChecked(true)
      flush()
      expect(sw.getAttribute('aria-checked')).toBe('true')
      setChecked(false)
      flush()
      expect(sw.getAttribute('aria-checked')).toBe('false')
    })

    it('updates its state when the underlying hidden input is toggled', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Switch.Root
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('aria-checked')).toBe('false')
      fireEvent.click(inputEl!)
      expect(sw.getAttribute('aria-checked')).toBe('true')
    })

    it('activates with Enter key', () => {
      render(() => <Switch.Root />)
      const sw = screen.getByRole('switch')
      fireEvent.keyDown(sw, { key: 'Enter' })
      expect(sw.getAttribute('aria-checked')).toBe('true')
      fireEvent.keyDown(sw, { key: 'Enter' })
      expect(sw.getAttribute('aria-checked')).toBe('false')
    })

    it('activates with Space key', () => {
      render(() => <Switch.Root />)
      const sw = screen.getByRole('switch')
      fireEvent.keyDown(sw, { key: ' ' })
      fireEvent.keyUp(sw, { key: ' ' })
      expect(sw.getAttribute('aria-checked')).toBe('true')
    })

    it('renders as span by default with role="switch" and tabindex="0"', () => {
      render(() => <Switch.Root />)
      const sw = screen.getByRole('switch')
      expect(sw.tagName).toBe('SPAN')
      expect(sw.getAttribute('tabindex')).toBe('0')
    })

    it('supports defaultChecked', () => {
      render(() => <Switch.Root defaultChecked />)
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('aria-checked')).toBe('true')
      expect(sw.hasAttribute(SwitchRootDataAttributes.checked)).toBe(true)
    })

    it('forwards ref to root element', () => {
      let rootEl: HTMLElement | undefined
      render(() => (
        <Switch.Root
          ref={(el) => {
            rootEl = el
          }}
        />
      ))
      expect(rootEl).toBe(screen.getByRole('switch'))
    })

    it('can render a native button', () => {
      render(() => (
        <Switch.Root render={(p) => <button {...p} />} nativeButton aria-label="Native" />
      ))
      const sw = screen.getByRole('switch', { name: 'Native' })
      expect(sw.tagName).toBe('BUTTON')
      expect(sw.getAttribute('type')).toBe('button')
      fireEvent.click(sw)
      expect(sw.getAttribute('aria-checked')).toBe('true')
    })

    it('supports render callback receiving props and state', () => {
      render(() => (
        <Switch.Root
          render={(props, state) => (
            <button {...props} type="button" data-is-checked={String(state.checked)} />
          )}
          nativeButton
        />
      ))
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('data-is-checked')).toBe('false')
      fireEvent.click(sw)
      expect(sw.getAttribute('data-is-checked')).toBe('true')
    })

    it('supports function class and style props', () => {
      render(() => (
        <Switch.Root
          class={(state) => (state.checked ? 'sw-on' : 'sw-off')}
          style={(state) => ({ opacity: state.checked ? '1' : '0.5' })}
        />
      ))
      const sw = screen.getByRole('switch')
      expect(sw.classList.contains('sw-off')).toBe(true)
      expect(sw.style.opacity).toBe('0.5')
      fireEvent.click(sw)
      expect(sw.classList.contains('sw-on')).toBe(true)
      expect(sw.style.opacity).toBe('1')
    })
  })

  describe('extra props', () => {
    it('forwards arbitrary HTML attributes to root', () => {
      render(() => <Switch.Root data-testid="sw" aria-label="Notifications" />)
      const sw = screen.getByTestId('sw')
      expect(sw.getAttribute('aria-label')).toBe('Notifications')
    })

    it('forwards custom id prop to hidden input and to root when nativeButton is true', () => {
      const { container } = render(() => <Switch.Root id="custom-switch-id" />)
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement
      expect(input.id).toBe('custom-switch-id')
    })

    it('updates id reactively on nativeButton root', () => {
      const [id, setId] = createSignal('sw-1')
      render(() => <Switch.Root render={(p) => <button {...p} />} nativeButton id={id()} />)
      expect(screen.getByRole('switch').id).toBe('sw-1')
      setId('sw-2')
      flush()
      expect(screen.getByRole('switch').id).toBe('sw-2')
    })

    it('places style hooks on the root and the thumb', () => {
      render(() => (
        <Switch.Root>
          <Switch.Thumb data-testid="thumb" />
        </Switch.Root>
      ))
      const sw = screen.getByRole('switch')
      const thumb = screen.getByTestId('thumb')
      expect(sw.hasAttribute(SwitchRootDataAttributes.unchecked)).toBe(true)
      expect(thumb.hasAttribute(SwitchThumbDataAttributes.unchecked)).toBe(true)

      fireEvent.click(sw)
      expect(sw.hasAttribute(SwitchRootDataAttributes.checked)).toBe(true)
      expect(sw.hasAttribute(SwitchRootDataAttributes.unchecked)).toBe(false)
      expect(thumb.hasAttribute(SwitchThumbDataAttributes.checked)).toBe(true)
      expect(thumb.hasAttribute(SwitchThumbDataAttributes.unchecked)).toBe(false)
    })

    it('sets the name attribute only on the hidden input', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Switch.Root
          name="alerts"
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      expect(screen.getByRole('switch').hasAttribute('name')).toBe(false)
      expect(inputEl?.getAttribute('name')).toBe('alerts')
    })

    it('does not set the value attribute by default on root or input', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Switch.Root
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      expect(screen.getByRole('switch').hasAttribute('value')).toBe(false)
      expect(inputEl?.hasAttribute('value')).toBe(false)
    })

    it('sets the value attribute only on the hidden input when provided', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Switch.Root
          value="enabled"
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      expect(screen.getByRole('switch').hasAttribute('value')).toBe(false)
      expect(inputEl?.getAttribute('value')).toBe('enabled')
    })

    it('submits uncheckedValue when unchecked and value when checked', () => {
      const { container } = render(() => (
        <form>
          <Switch.Root name="mode" value="dark" uncheckedValue="light" />
        </form>
      ))
      const form = container.querySelector('form')!
      expect(new FormData(form).get('mode')).toBe('light')
      fireEvent.click(screen.getByRole('switch'))
      flush()
      expect(new FormData(form).get('mode')).toBe('dark')
    })

    it('omits unchecked field from FormData when uncheckedValue is not set', () => {
      const { container } = render(() => (
        <form>
          <Switch.Root name="optIn" />
        </form>
      ))
      const form = container.querySelector('form')!
      expect(new FormData(form).get('optIn')).toBeNull()
      fireEvent.click(screen.getByRole('switch'))
      flush()
      expect(new FormData(form).get('optIn')).toBe('on')
    })

    it('preserves managed state on native form reset (matching Base UI)', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => (
        <form>
          <Switch.Root name="mode" defaultChecked onCheckedChange={onCheckedChange} />
        </form>
      ))
      const form = container.querySelector('form')!
      const sw = screen.getByRole('switch')
      fireEvent.click(sw)
      expect(sw.getAttribute('aria-checked')).toBe('false')
      onCheckedChange.mockClear()
      form.reset()
      flush()
      expect(sw.getAttribute('aria-checked')).toBe('false')
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('associates hidden input with external form via form prop', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Switch.Root
          form="ext-form"
          name="sync"
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      expect(inputEl?.getAttribute('form')).toBe('ext-form')
    })
  })

  describe('prop: onCheckedChange', () => {
    it('calls onCheckedChange when clicked', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <Switch.Root onCheckedChange={onCheckedChange} />)
      fireEvent.click(screen.getByRole('switch'))
      expect(onCheckedChange).toHaveBeenCalledTimes(1)
      expect(onCheckedChange.mock.calls[0]?.[0]).toBe(true)
      expect(onCheckedChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.none)
    })

    it('reports event properties when calling onCheckedChange', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <Switch.Root onCheckedChange={onCheckedChange} />)
      fireEvent.click(screen.getByRole('switch'), { shiftKey: true })
      expect(onCheckedChange).toHaveBeenCalledTimes(1)
      expect(onCheckedChange.mock.calls[0]?.[1]?.event).toBeInstanceOf(Event)
    })

    it('does not change state when canceled via a root click', () => {
      render(() => (
        <Switch.Root
          onCheckedChange={(_next, details) => {
            details.cancel()
          }}
        />
      ))
      const sw = screen.getByRole('switch')
      fireEvent.click(sw)
      expect(sw.getAttribute('aria-checked')).toBe('false')
    })

    it('does not change state when canceled via a hidden input click', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Switch.Root
          inputRef={(el) => {
            inputEl = el
          }}
          onCheckedChange={(_next, details) => {
            details.cancel()
          }}
        />
      ))
      const sw = screen.getByRole('switch')
      fireEvent.click(inputEl!)
      expect(sw.getAttribute('aria-checked')).toBe('false')
    })

    it('does not change controlled state if parent does not update checked prop', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <Switch.Root checked={false} onCheckedChange={onCheckedChange} />)
      const sw = screen.getByRole('switch')
      fireEvent.click(sw)
      expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything())
      expect(sw.getAttribute('aria-checked')).toBe('false')
    })
  })

  describe('prop: onClick', () => {
    it('calls onClick when clicked', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => <Switch.Root onClick={onClick} />)
      fireEvent.click(screen.getByRole('switch'))
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('does not call onClick when disabled', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => <Switch.Root disabled onClick={onClick} />)
      fireEvent.click(screen.getByRole('switch'))
      expect(onClick).not.toHaveBeenCalled()
    })
  })

  describe('prop: disabled', () => {
    it('uses aria-disabled instead of HTML disabled on non-native switch', () => {
      render(() => <Switch.Root disabled />)
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('aria-disabled')).toBe('true')
      expect(sw.hasAttribute('disabled')).toBe(false)
      expect(sw.hasAttribute(SwitchRootDataAttributes.disabled)).toBe(true)
    })

    it('does not have aria-disabled when disabled is false', () => {
      render(() => <Switch.Root disabled={false} />)
      const sw = screen.getByRole('switch')
      expect(sw.hasAttribute('aria-disabled')).toBe(false)
      expect(sw.hasAttribute(SwitchRootDataAttributes.disabled)).toBe(false)
    })

    it('does not change its state when clicked while disabled', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <Switch.Root disabled onCheckedChange={onCheckedChange} />)
      const sw = screen.getByRole('switch')
      fireEvent.click(sw)
      expect(sw.getAttribute('aria-checked')).toBe('false')
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('disables the underlying hidden input when disabled', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Switch.Root
          disabled
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      expect(inputEl?.disabled).toBe(true)
    })

    it('sets data-disabled on Switch.Thumb when disabled', () => {
      render(() => (
        <Switch.Root disabled>
          <Switch.Thumb data-testid="thumb" />
        </Switch.Root>
      ))
      expect(screen.getByTestId('thumb').hasAttribute(SwitchThumbDataAttributes.disabled)).toBe(
        true,
      )
    })

    it('respects disabled from ancestor Fieldset.Root via Field.Root', () => {
      render(() => (
        <Fieldset.Root disabled>
          <Field.Root>
            <Switch.Root />
          </Field.Root>
        </Fieldset.Root>
      ))
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(sw)
      expect(sw.getAttribute('aria-checked')).toBe('false')
    })
  })

  describe('prop: readOnly', () => {
    it('sets aria-readonly and data-readonly when readOnly is true', () => {
      render(() => <Switch.Root readOnly />)
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('aria-readonly')).toBe('true')
      expect(sw.hasAttribute(SwitchRootDataAttributes.readonly)).toBe(true)
    })

    it('does not have aria-readonly when readOnly is false', () => {
      render(() => <Switch.Root readOnly={false} />)
      const sw = screen.getByRole('switch')
      expect(sw.hasAttribute('aria-readonly')).toBe(false)
      expect(sw.hasAttribute(SwitchRootDataAttributes.readonly)).toBe(false)
    })

    it('does not change its state when clicked while readOnly', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <Switch.Root readOnly onCheckedChange={onCheckedChange} />)
      const sw = screen.getByRole('switch')
      fireEvent.click(sw)
      expect(sw.getAttribute('aria-checked')).toBe('false')
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('does not change its state when its label is clicked while readOnly', () => {
      render(() => (
        <label>
          <Switch.Root readOnly />
          Read only label
        </label>
      ))
      fireEvent.click(screen.getByText('Read only label'))
      expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false')
    })

    it('sets data-readonly on Switch.Thumb when readOnly', () => {
      render(() => (
        <Switch.Root readOnly>
          <Switch.Thumb data-testid="thumb" />
        </Switch.Root>
      ))
      expect(screen.getByTestId('thumb').hasAttribute(SwitchThumbDataAttributes.readonly)).toBe(
        true,
      )
    })
  })

  describe('prop: required', () => {
    it('sets aria-required and data-required when required is true', () => {
      render(() => <Switch.Root required />)
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('aria-required')).toBe('true')
      expect(sw.hasAttribute(SwitchRootDataAttributes.required)).toBe(true)
    })

    it('does not have aria-required when required is false', () => {
      render(() => <Switch.Root required={false} />)
      const sw = screen.getByRole('switch')
      expect(sw.hasAttribute('aria-required')).toBe(false)
      expect(sw.hasAttribute(SwitchRootDataAttributes.required)).toBe(false)
    })

    it('sets required attribute on hidden input', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Switch.Root
          required
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      expect(inputEl?.required).toBe(true)
    })

    it('sets data-required on Switch.Thumb when required', () => {
      render(() => (
        <Switch.Root required>
          <Switch.Thumb data-testid="thumb" />
        </Switch.Root>
      ))
      expect(screen.getByTestId('thumb').hasAttribute(SwitchThumbDataAttributes.required)).toBe(
        true,
      )
    })
  })

  describe('prop: inputRef', () => {
    it('provides access to the native checkbox input via callback ref', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Switch.Root
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      expect(inputEl).toBeInstanceOf(HTMLInputElement)
      expect(inputEl?.type).toBe('checkbox')
    })

    it('reflects checked state on the native input', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Switch.Root
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      expect(inputEl?.checked).toBe(false)
      fireEvent.click(screen.getByRole('switch'))
      expect(inputEl?.checked).toBe(true)
    })
  })

  describe('with native <label>', () => {
    it('toggles the switch when a wrapping <label> is clicked', () => {
      render(() => (
        <label>
          <Switch.Root />
          Airplane Mode
        </label>
      ))
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('aria-checked')).toBe('false')
      fireEvent.click(screen.getByText('Airplane Mode'))
      expect(sw.getAttribute('aria-checked')).toBe('true')
    })

    it('toggles the switch when an explicitly linked <label for> is clicked', () => {
      render(() => (
        <div>
          <label for="linked-switch">Wi-Fi</label>
          <Switch.Root id="linked-switch" />
        </div>
      ))
      const sw = screen.getByRole('switch')
      fireEvent.click(screen.getByText('Wi-Fi'))
      expect(sw.getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('form', () => {
    it('triggers native validation on submit when required and unchecked', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="terms">
            <Switch.Root required />
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('error')).toBeTruthy()
      expect(screen.getByRole('switch').getAttribute('aria-invalid')).toBe('true')
    })

    it('submits boolean value in Form.onFormSubmit when valid', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="notifications">
            <Switch.Root defaultChecked />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0]?.[0]).toEqual({ notifications: true })
    })

    it('clears external Form errors on change', () => {
      render(() => (
        <Form errors={{ notifications: 'Server error' }}>
          <Field.Root name="notifications">
            <Switch.Root />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('error').textContent).toBe('Server error')
      fireEvent.click(screen.getByRole('switch'))
      expect(screen.queryByTestId('error')).toBeNull()
    })
  })

  describe('field', () => {
    it('receives disabled prop from Field.Root', () => {
      render(() => (
        <Field.Root disabled>
          <Switch.Root />
        </Field.Root>
      ))
      const sw = screen.getByRole('switch')
      expect(sw.getAttribute('aria-disabled')).toBe('true')
      expect(sw.hasAttribute(SwitchRootDataAttributes.disabled)).toBe(true)
    })

    it('receives name prop from Field.Root', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Field.Root name="field-sw">
          <Switch.Root
            inputRef={(el) => {
              inputEl = el
            }}
          />
        </Field.Root>
      ))
      expect(inputEl?.name).toBe('field-sw')
    })

    it('sets [data-touched] on blur', () => {
      render(() => (
        <Field.Root>
          <Switch.Root />
        </Field.Root>
      ))
      const sw = screen.getByRole('switch')
      expect(sw.hasAttribute(SwitchRootDataAttributes.touched)).toBe(false)
      fireEvent.focus(sw)
      fireEvent.blur(sw)
      expect(sw.hasAttribute(SwitchRootDataAttributes.touched)).toBe(true)
    })

    it('sets [data-dirty] when toggled away from initial value and clears when toggled back', () => {
      render(() => (
        <Field.Root>
          <Switch.Root />
        </Field.Root>
      ))
      const sw = screen.getByRole('switch')
      expect(sw.hasAttribute(SwitchRootDataAttributes.dirty)).toBe(false)
      fireEvent.click(sw)
      expect(sw.hasAttribute(SwitchRootDataAttributes.dirty)).toBe(true)
      fireEvent.click(sw)
      expect(sw.hasAttribute(SwitchRootDataAttributes.dirty)).toBe(false)
    })

    describe('[data-filled]', () => {
      it('adds [data-filled] when checked after being initially unchecked', () => {
        render(() => (
          <Field.Root>
            <Switch.Root />
          </Field.Root>
        ))
        const sw = screen.getByRole('switch')
        expect(sw.hasAttribute(SwitchRootDataAttributes.filled)).toBe(false)
        fireEvent.click(sw)
        expect(sw.hasAttribute(SwitchRootDataAttributes.filled)).toBe(true)
      })

      it('removes [data-filled] when unchecked after being initially checked', () => {
        render(() => (
          <Field.Root>
            <Switch.Root defaultChecked />
          </Field.Root>
        ))
        const sw = screen.getByRole('switch')
        expect(sw.hasAttribute(SwitchRootDataAttributes.filled)).toBe(true)
        fireEvent.click(sw)
        expect(sw.hasAttribute(SwitchRootDataAttributes.filled)).toBe(false)
      })

      it('clears [data-filled] when a controlled switch remounts unchecked', () => {
        const [checked, setChecked] = createSignal(true)
        const [mounted, setMounted] = createSignal(true)
        render(() => (
          <Field.Root data-testid="field">
            <Show when={mounted()}>
              <Switch.Root checked={checked()} />
            </Show>
          </Field.Root>
        ))
        expect(screen.getByTestId('field').hasAttribute('data-filled')).toBe(true)
        setMounted(false)
        setChecked(false)
        flush()
        setMounted(true)
        flush()
        expect(screen.getByTestId('field').hasAttribute('data-filled')).toBe(false)
      })
    })

    it('sets [data-focused] on focus and removes on blur', () => {
      render(() => (
        <Field.Root>
          <Switch.Root />
        </Field.Root>
      ))
      const sw = screen.getByRole('switch')
      fireEvent.focus(sw)
      expect(sw.hasAttribute(SwitchRootDataAttributes.focused)).toBe(true)
      fireEvent.blur(sw)
      expect(sw.hasAttribute(SwitchRootDataAttributes.focused)).toBe(false)
    })

    it('does not set [data-focused] when disabled', () => {
      render(() => (
        <Field.Root disabled>
          <Switch.Root />
        </Field.Root>
      ))
      const sw = screen.getByRole('switch')
      fireEvent.focus(sw)
      expect(sw.hasAttribute(SwitchRootDataAttributes.focused)).toBe(false)
    })

    it('removes [data-focused] when the focused switch becomes disabled', () => {
      const [disabled, setDisabled] = createSignal(false)
      render(() => (
        <Field.Root disabled={disabled()} data-testid="field">
          <Switch.Root />
        </Field.Root>
      ))
      const sw = screen.getByRole('switch')
      fireEvent.focus(sw)
      expect(sw.hasAttribute(SwitchRootDataAttributes.focused)).toBe(true)
      setDisabled(true)
      flush()
      expect(sw.hasAttribute(SwitchRootDataAttributes.focused)).toBe(false)
    })

    it('removes [data-focused] when the focused switch unmounts', () => {
      const [mounted, setMounted] = createSignal(true)
      render(() => (
        <Field.Root data-testid="field">
          <Show when={mounted()}>
            <Switch.Root />
          </Show>
        </Field.Root>
      ))
      fireEvent.focus(screen.getByRole('switch'))
      expect(screen.getByTestId('field').hasAttribute('data-focused')).toBe(true)
      setMounted(false)
      flush()
      expect(screen.getByTestId('field').hasAttribute('data-focused')).toBe(false)
    })

    it('supports Field validationMode="onChange"', () => {
      render(() => (
        <Field.Root validationMode="onChange" validate={(val) => (!val ? 'Must enable' : null)}>
          <Switch.Root defaultChecked />
          <Field.Error data-testid="error" />
        </Field.Root>
      ))
      expect(screen.queryByTestId('error')).toBeNull()
      fireEvent.click(screen.getByRole('switch'))
      expect(screen.getByTestId('error').textContent).toBe('Must enable')
      fireEvent.click(screen.getByRole('switch'))
      expect(screen.queryByTestId('error')).toBeNull()
    })

    it('supports Field validationMode="onBlur"', () => {
      render(() => (
        <Field.Root validationMode="onBlur" validate={(val) => (!val ? 'Required on blur' : null)}>
          <Switch.Root />
          <Field.Error data-testid="error" />
        </Field.Root>
      ))
      const sw = screen.getByRole('switch')
      fireEvent.focus(sw)
      expect(screen.queryByTestId('error')).toBeNull()
      fireEvent.blur(sw)
      expect(screen.getByTestId('error').textContent).toBe('Required on blur')
    })

    it('associates Field.Label explicitly and implicitly', () => {
      render(() => (
        <Field.Root>
          <Field.Label>Dark theme</Field.Label>
          <Switch.Root />
        </Field.Root>
      ))
      const sw = screen.getByRole('switch', { name: 'Dark theme' })
      expect(sw).toBeTruthy()
      fireEvent.click(screen.getByText('Dark theme'))
      expect(sw.getAttribute('aria-checked')).toBe('true')
    })

    it('associates Field.Label with native button Switch', () => {
      render(() => (
        <Field.Root>
          <Field.Label>Native label</Field.Label>
          <Switch.Root render={(p) => <button {...p} />} nativeButton />
        </Field.Root>
      ))
      const sw = screen.getByRole('switch', { name: 'Native label' })
      expect(sw.tagName).toBe('BUTTON')
    })

    it('associates Field.Description via aria-describedby', () => {
      render(() => (
        <Field.Root>
          <Field.Label>Sync</Field.Label>
          <Switch.Root />
          <Field.Description>Sync settings across devices</Field.Description>
        </Field.Root>
      ))
      const sw = screen.getByRole('switch', { name: 'Sync' })
      const desc = screen.getByText('Sync settings across devices')
      expect(sw.getAttribute('aria-describedby')).toContain(desc.id)
    })

    it('revalidates when a controlled value changes externally in onChange mode', () => {
      const [checked, setChecked] = createSignal(true)
      render(() => (
        <Field.Root validationMode="onChange" validate={(val) => (!val ? 'Cannot be off' : null)}>
          <Switch.Root checked={checked()} />
          <Field.Error data-testid="error" />
        </Field.Root>
      ))
      expect(screen.queryByTestId('error')).toBeNull()
      setChecked(false)
      flush()
      expect(screen.getByTestId('error').textContent).toBe('Cannot be off')
    })
  })

  describe('audit regressions (E11)', () => {
    it('inherits Fieldset.Root disabled while respecting native <legend> exception', () => {
      const { container } = render(() => (
        <Fieldset.Root disabled>
          <legend>
            <Switch.Root aria-label="In legend" />
          </legend>
          <Switch.Root aria-label="In body" />
        </Fieldset.Root>
      ))
      flush()

      const inLegend = screen.getByRole('switch', { name: 'In legend' })
      const inBody = screen.getByRole('switch', { name: 'In body' })
      const inputs = container.querySelectorAll('input[type="checkbox"]')

      expect(inLegend.hasAttribute('aria-disabled')).toBe(false)
      expect(inLegend.getAttribute('tabindex')).toBe('0')
      expect((inputs[0] as HTMLInputElement).hasAttribute('disabled')).toBe(false)
      fireEvent.click(inLegend)
      flush()
      expect(inLegend.getAttribute('aria-checked')).toBe('true')

      expect(inBody.getAttribute('aria-disabled')).toBe('true')
      expect(inBody.getAttribute('tabindex')).toBe('-1')
      expect((inputs[1] as HTMLInputElement).disabled).toBe(true)
    })
  })
})

describe('<Switch.Root /> change event details', () => {
  it('should report keyboard modifier event properties when calling onCheckedChange', () => {
    const handleChange = vi.fn<(checked: boolean, eventDetails: any) => any>(
      (_checked, eventDetails) => eventDetails,
    )
    render(() => <Switch.Root onCheckedChange={handleChange} />)

    fireEvent.click(screen.getByRole('switch'), { metaKey: true })

    expect(handleChange.mock.calls.length).toBe(1)
    expect(handleChange.mock.results[0]?.value.event.metaKey).toBe(true)
  })
})
