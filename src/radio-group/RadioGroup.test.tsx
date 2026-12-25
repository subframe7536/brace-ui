import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Portal } from '@solidjs/web'
import { For, createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../direction-provider'
import { Field } from '../field'
import { Fieldset } from '../fieldset'
import { Form } from '../form'
import { REASONS } from '../internals/reasons'
import { Radio } from '../radio'

import { RadioGroup, RadioGroupDataAttributes } from './index'

describe('<RadioGroup />', () => {
  describe('rendering and ARIA', () => {
    it('renders a div with role="radiogroup"', () => {
      render(() => (
        <RadioGroup aria-label="Options">
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup', { name: 'Options' })
      expect(group.tagName).toBe('DIV')
      expect(group.getAttribute('role')).toBe('radiogroup')
    })

    it('forwards ref to the radiogroup element', () => {
      let groupEl: HTMLDivElement | undefined
      render(() => (
        <RadioGroup
          ref={(el) => {
            groupEl = el
          }}
        >
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      expect(groupEl).toBe(screen.getByRole('radiogroup'))
    })

    it('supports custom render function receiving props and state', () => {
      render(() => (
        <RadioGroup
          required
          readOnly
          render={(props, state) => (
            <div
              {...props}
              data-state-required={String(state.required)}
              data-state-readonly={String(state.readOnly)}
            />
          )}
        >
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.getAttribute('data-state-required')).toBe('true')
      expect(group.getAttribute('data-state-readonly')).toBe('true')
    })

    it('supports static class string and static style object', () => {
      render(() => (
        <RadioGroup class="custom-group" style={{ 'margin-top': '8px' }}>
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.classList.contains('custom-group')).toBe(true)
      expect(group.style.marginTop).toBe('8px')
    })

    it('supports class callback receiving RadioGroupState', () => {
      const [disabled, setDisabled] = createSignal(false)
      render(() => (
        <RadioGroup
          disabled={disabled()}
          class={(state) => (state.disabled ? 'is-disabled' : 'is-enabled')}
        >
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.classList.contains('is-enabled')).toBe(true)

      setDisabled(true)
      flush()
      expect(group.classList.contains('is-disabled')).toBe(true)
    })

    it('supports style callback receiving RadioGroupState', () => {
      const [readOnly, setReadOnly] = createSignal(false)
      render(() => (
        <RadioGroup
          readOnly={readOnly()}
          style={(state) => ({ opacity: state.readOnly ? '0.6' : '1' })}
        >
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.style.opacity).toBe('1')

      setReadOnly(true)
      flush()
      expect(group.style.opacity).toBe('0.6')
    })

    it('associates aria-labelledby with Field.Label automatically', () => {
      render(() => (
        <Field.Root>
          <Field.Label data-testid="lbl">Favorite color</Field.Label>
          <RadioGroup>
            <Radio.Root value="red" aria-label="Red" />
          </RadioGroup>
        </Field.Root>
      ))
      const group = screen.getByRole('radiogroup')
      const lbl = screen.getByTestId('lbl')
      expect(group.getAttribute('aria-labelledby')).toBe(lbl.id)
    })

    it('associates aria-labelledby with Fieldset.Legend automatically', () => {
      render(() => (
        <Fieldset.Root>
          <Fieldset.Legend data-testid="legend">Plan tier</Fieldset.Legend>
          <RadioGroup>
            <Radio.Root value="free" aria-label="Free" />
          </RadioGroup>
        </Fieldset.Root>
      ))
      const group = screen.getByRole('radiogroup')
      const legend = screen.getByTestId('legend')
      expect(group.getAttribute('aria-labelledby')).toBe(legend.id)
    })

    it('prefers explicit aria-labelledby over Field.Label and Fieldset.Legend', () => {
      render(() => (
        <Fieldset.Root>
          <Fieldset.Legend>Legend</Fieldset.Legend>
          <span id="ext-label">External</span>
          <RadioGroup aria-labelledby="ext-label">
            <Radio.Root value="a" aria-label="A" />
          </RadioGroup>
        </Fieldset.Root>
      ))
      expect(screen.getByRole('radiogroup').getAttribute('aria-labelledby')).toBe('ext-label')
    })

    it('forwards aria-describedby, aria-invalid, and custom data attributes', () => {
      render(() => (
        <RadioGroup aria-describedby="help-id" aria-invalid="true" data-custom="val">
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.getAttribute('aria-describedby')).toBe('help-id')
      expect(group.getAttribute('aria-invalid')).toBe('true')
      expect(group.getAttribute('data-custom')).toBe('val')
    })

    it('renders Radio.Indicator only for the checked radio', () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" aria-label="A">
            <Radio.Indicator data-testid="ind-a" />
          </Radio.Root>
          <Radio.Root value="b" aria-label="B">
            <Radio.Indicator data-testid="ind-b" />
          </Radio.Root>
        </RadioGroup>
      ))

      expect(screen.getByTestId('ind-a')).toBeTruthy()
      expect(screen.queryByTestId('ind-b')).toBeNull()

      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(screen.queryByTestId('ind-a')).toBeNull()
      expect(screen.getByTestId('ind-b')).toBeTruthy()
    })
  })

  describe('value and defaultValue', () => {
    it('starts with no radio checked when neither value nor defaultValue is set', () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('false')
    })

    it('manages uncontrolled defaultValue and updates selection on click', () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))

      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioB = screen.getByRole('radio', { name: 'B' })
      expect(radioA.getAttribute('aria-checked')).toBe('true')
      expect(radioB.getAttribute('aria-checked')).toBe('false')

      fireEvent.click(radioB)
      flush()
      expect(radioA.getAttribute('aria-checked')).toBe('false')
      expect(radioB.getAttribute('aria-checked')).toBe('true')
    })

    it('does not uncheck an already-checked radio when clicked again', () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      fireEvent.click(radioA)
      flush()
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('supports controlled value updated via signal', () => {
      const [val, setVal] = createSignal('a')
      render(() => (
        <RadioGroup value={val()} onValueChange={(next) => setVal(next)}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioB = screen.getByRole('radio', { name: 'B' })
      expect(radioA.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(radioB)
      flush()
      expect(radioB.getAttribute('aria-checked')).toBe('true')
      expect(radioA.getAttribute('aria-checked')).toBe('false')

      setVal('a')
      flush()
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('does not change selection in controlled mode if value prop does not update', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup value="a" onValueChange={onValueChange}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioB = screen.getByRole('radio', { name: 'B' })

      fireEvent.click(radioB)
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(radioA.getAttribute('aria-checked')).toBe('true')
      expect(radioB.getAttribute('aria-checked')).toBe('false')
    })

    it('prefers controlled value over defaultValue when both are provided', () => {
      render(() => (
        <RadioGroup value="b" defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
    })

    it('supports numeric values', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup<number> defaultValue={1} onValueChange={onValueChange}>
          <Radio.Root value={1} aria-label="One" />
          <Radio.Root value={2} aria-label="Two" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radio', { name: 'One' }).getAttribute('aria-checked')).toBe('true')

      fireEvent.click(screen.getByRole('radio', { name: 'Two' }))
      flush()
      expect(screen.getByRole('radio', { name: 'Two' }).getAttribute('aria-checked')).toBe('true')
      expect(onValueChange).toHaveBeenCalledWith(2, expect.anything())
    })

    it('supports object values by reference equality', () => {
      const opt1 = { id: 1 }
      const opt2 = { id: 2 }
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup defaultValue={opt1} onValueChange={onValueChange}>
          <Radio.Root value={opt1} aria-label="Obj 1" />
          <Radio.Root value={opt2} aria-label="Obj 2" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radio', { name: 'Obj 1' }).getAttribute('aria-checked')).toBe('true')

      fireEvent.click(screen.getByRole('radio', { name: 'Obj 2' }))
      flush()
      expect(screen.getByRole('radio', { name: 'Obj 2' }).getAttribute('aria-checked')).toBe('true')
      expect(onValueChange).toHaveBeenCalledWith(opt2, expect.anything())
    })

    it('supports clearing controlled value back to undefined', () => {
      const [val, setVal] = createSignal<string | undefined>('a')
      render(() => (
        <RadioGroup value={val()}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('true')

      setVal(undefined)
      flush()
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('false')
    })

    it('supports Space key to select focused radio', () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      radioA.focus()
      fireEvent.keyDown(radioA, { key: ' ' })
      fireEvent.keyUp(radioA, { key: ' ' })
      flush()
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('prop: disabled', () => {
    it('sets aria-disabled and data-disabled on the radiogroup', () => {
      render(() => (
        <RadioGroup disabled>
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.getAttribute('aria-disabled')).toBe('true')
      expect(group.hasAttribute(RadioGroupDataAttributes.disabled)).toBe(true)
    })

    it('omits aria-disabled and data-disabled when disabled is false', () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.getAttribute('aria-disabled')).toBeNull()
      expect(group.hasAttribute(RadioGroupDataAttributes.disabled)).toBe(false)
    })

    it('propagates disabled state to all child radios', () => {
      render(() => (
        <RadioGroup disabled>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioB = screen.getByRole('radio', { name: 'B' })
      expect(radioA.getAttribute('aria-disabled')).toBe('true')
      expect(radioB.getAttribute('aria-disabled')).toBe('true')
      expect(radioA.getAttribute('tabindex')).toBe('-1')
      expect(radioB.getAttribute('tabindex')).toBe('-1')
    })

    it('ignores clicks on child radios when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup disabled onValueChange={onValueChange}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      fireEvent.click(screen.getByRole('radio', { name: 'A' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('false')
    })

    it('ignores arrow key navigation when group is disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup disabled defaultValue="a" onValueChange={onValueChange}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      fireEvent.keyDown(radioA, { key: 'ArrowDown' })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('disables all hidden radio inputs and omits value from FormData', () => {
      const { container } = render(() => (
        <form>
          <RadioGroup name="choice" defaultValue="a" disabled>
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" />
          </RadioGroup>
        </form>
      ))
      const inputs = container.querySelectorAll('input[type="radio"]')
      inputs.forEach((input) => {
        expect((input as HTMLInputElement).disabled).toBe(true)
      })
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).get('choice')).toBeNull()
    })

    it('inherits disabled from Field.Root', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Field.Root disabled>
          <RadioGroup onValueChange={onValueChange}>
            <Radio.Root value="a" aria-label="A" />
          </RadioGroup>
        </Field.Root>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.hasAttribute(RadioGroupDataAttributes.disabled)).toBe(true)
      fireEvent.click(screen.getByRole('radio', { name: 'A' }))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('inherits disabled from Fieldset.Root', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Fieldset.Root disabled>
          <RadioGroup onValueChange={onValueChange}>
            <Radio.Root value="a" aria-label="A" />
          </RadioGroup>
        </Fieldset.Root>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.hasAttribute(RadioGroupDataAttributes.disabled)).toBe(true)
      fireEvent.click(screen.getByRole('radio', { name: 'A' }))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('reactively enables and disables when disabled signal changes', () => {
      const [disabled, setDisabled] = createSignal(true)
      render(() => (
        <RadioGroup disabled={disabled()}>
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      fireEvent.click(radioA)
      flush()
      expect(radioA.getAttribute('aria-checked')).toBe('false')

      setDisabled(false)
      flush()
      expect(screen.getByRole('radiogroup').hasAttribute(RadioGroupDataAttributes.disabled)).toBe(
        false,
      )
      fireEvent.click(radioA)
      flush()
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('preserves defaultValue checked visual state when group is disabled', () => {
      render(() => (
        <RadioGroup defaultValue="b" disabled>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
    })

    it('does not block enabled siblings when only one child radio is disabled', () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" disabled />
          <Radio.Root value="c" aria-label="C" />
        </RadioGroup>
      ))
      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('true')

      fireEvent.click(screen.getByRole('radio', { name: 'C' }))
      flush()
      expect(screen.getByRole('radio', { name: 'C' }).getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('prop: id', () => {
    it('sets the id attribute on the radiogroup element', () => {
      render(() => (
        <RadioGroup id="my-radio-group">
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radiogroup').id).toBe('my-radio-group')
    })

    it('omits id attribute on the radiogroup element when id prop is not passed', () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radiogroup').getAttribute('id')).toBeNull()
    })

    it('updates id attribute reactively when id signal changes', () => {
      const [id, setId] = createSignal('group-1')
      render(() => (
        <RadioGroup id={id()}>
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radiogroup').id).toBe('group-1')

      setId('group-2')
      flush()
      expect(screen.getByRole('radiogroup').id).toBe('group-2')
    })

    it('keeps group id distinct from child radio ids', () => {
      render(() => (
        <RadioGroup id="rg-parent">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioB = screen.getByRole('radio', { name: 'B' })

      expect(group.id).toBe('rg-parent')
      expect(radioA.id).not.toBe('rg-parent')
      expect(radioB.id).not.toBe('rg-parent')
    })

    it('works with custom id inside Field.Root', () => {
      render(() => (
        <Field.Root name="plan">
          <Field.Label>Plan</Field.Label>
          <RadioGroup id="plan-group">
            <Radio.Root value="basic" aria-label="Basic" />
          </RadioGroup>
        </Field.Root>
      ))
      expect(screen.getByRole('radiogroup').id).toBe('plan-group')
    })

    it('allows external aria-controls to reference the group id', () => {
      render(() => (
        <div>
          <button type="button" aria-controls="rg-target">
            Control
          </button>
          <RadioGroup id="rg-target">
            <Radio.Root value="a" aria-label="A" />
          </RadioGroup>
        </div>
      ))
      const btn = screen.getByRole('button', { name: 'Control' })
      expect(document.getElementById(btn.getAttribute('aria-controls')!)).toBe(
        screen.getByRole('radiogroup'),
      )
    })
  })

  describe('prop: onValueChange', () => {
    it('fires with the selected value and REASONS.none on click', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup defaultValue="a" onValueChange={handleValueChange}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))

      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(handleValueChange).toHaveBeenCalledTimes(1)
      expect(handleValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(handleValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.none)
    })

    it('includes the native DOM event in eventDetails.event', () => {
      let capturedEvent: Event | undefined
      render(() => (
        <RadioGroup
          onValueChange={(_val, details) => {
            capturedEvent = details.event
          }}
        >
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      fireEvent.click(screen.getByRole('radio', { name: 'A' }))
      expect(capturedEvent).toBeInstanceOf(Event)
    })

    it('fires when selection changes via arrow keys', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup defaultValue="a" onValueChange={handleValueChange}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      radioA.focus()
      fireEvent.keyDown(radioA, { key: 'ArrowDown' })
      flush()
      expect(handleValueChange).toHaveBeenCalledTimes(1)
      expect(handleValueChange.mock.calls[0]?.[0]).toBe('b')
    })

    it('does not fire on initial mount with defaultValue', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup defaultValue="a" onValueChange={handleValueChange}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      flush()
      expect(handleValueChange).not.toHaveBeenCalled()
    })

    it('does not fire when clicking the already selected radio', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup defaultValue="a" onValueChange={handleValueChange}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      fireEvent.click(screen.getByRole('radio', { name: 'A' }))
      flush()
      expect(handleValueChange).not.toHaveBeenCalled()
    })

    it('prevents uncontrolled value change when eventDetails.cancel() is called', () => {
      render(() => (
        <RadioGroup
          defaultValue="a"
          onValueChange={(next, details) => {
            if (next === 'b') {
              details.cancel()
            }
          }}
        >
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
          <Radio.Root value="c" aria-label="C" />
        </RadioGroup>
      ))

      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('false')

      fireEvent.click(screen.getByRole('radio', { name: 'C' }))
      flush()
      expect(screen.getByRole('radio', { name: 'C' }).getAttribute('aria-checked')).toBe('true')
    })

    it('supports controlled value with cancel()', () => {
      function Controlled() {
        const [val, setVal] = createSignal('a')
        return (
          <RadioGroup
            value={val()}
            onValueChange={(next, details) => {
              if (next === 'b') {
                details.cancel()
                return
              }
              setVal(next)
            }}
          >
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" />
            <Radio.Root value="c" aria-label="C" />
          </RadioGroup>
        )
      }

      render(() => <Controlled />)
      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('true')

      fireEvent.click(screen.getByRole('radio', { name: 'C' }))
      flush()
      expect(screen.getByRole('radio', { name: 'C' }).getAttribute('aria-checked')).toBe('true')
    })

    it('does not fire onValueChange during form reset', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => (
        <form>
          <RadioGroup defaultValue="a" onValueChange={onValueChange}>
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" />
          </RadioGroup>
        </form>
      ))
      const formEl = container.querySelector('form')!

      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
      onValueChange.mockClear()

      formEl.reset()
      flush()
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('fires in sequence across multiple clicks', () => {
      const history: Array<string> = []
      render(() => (
        <RadioGroup onValueChange={(v) => history.push(v)}>
          <Radio.Root value="x" aria-label="X" />
          <Radio.Root value="y" aria-label="Y" />
          <Radio.Root value="z" aria-label="Z" />
        </RadioGroup>
      ))
      fireEvent.click(screen.getByRole('radio', { name: 'X' }))
      fireEvent.click(screen.getByRole('radio', { name: 'Z' }))
      fireEvent.click(screen.getByRole('radio', { name: 'Y' }))
      flush()
      expect(history).toEqual(['x', 'z', 'y'])
    })
  })

  describe('prop: readOnly', () => {
    it('sets aria-readonly="true" and data-readonly on the radiogroup', () => {
      render(() => (
        <RadioGroup readOnly>
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.getAttribute('aria-readonly')).toBe('true')
      expect(group.hasAttribute('data-readonly')).toBe(true)
    })

    it('omits aria-readonly and data-readonly when readOnly is false', () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.getAttribute('aria-readonly')).toBeNull()
      expect(group.hasAttribute('data-readonly')).toBe(false)
    })

    it('propagates aria-readonly and data-readonly to child radios', () => {
      render(() => (
        <RadioGroup readOnly defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioB = screen.getByRole('radio', { name: 'B' })
      expect(radioA.getAttribute('aria-readonly')).toBe('true')
      expect(radioB.getAttribute('aria-readonly')).toBe('true')
      expect(radioA.hasAttribute('data-readonly')).toBe(true)
      expect(radioB.hasAttribute('data-readonly')).toBe(true)
    })

    it('prevents changing selection on click when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup readOnly defaultValue="a" onValueChange={onValueChange}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('false')
    })

    it('prevents changing selection via arrow keys when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup readOnly defaultValue="a" onValueChange={onValueChange}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      radioA.focus()
      fireEvent.keyDown(radioA, { key: 'ArrowDown' })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('keeps child radios focusable when readOnly', () => {
      render(() => (
        <RadioGroup readOnly defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      expect(radioA.getAttribute('tabindex')).toBe('0')
      radioA.focus()
      expect(document.activeElement).toBe(radioA)
    })

    it('still submits the selected value in FormData when readOnly', () => {
      const { container } = render(() => (
        <form>
          <RadioGroup name="tier" defaultValue="pro" readOnly>
            <Radio.Root value="free" aria-label="Free" />
            <Radio.Root value="pro" aria-label="Pro" />
          </RadioGroup>
        </form>
      ))
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).get('tier')).toBe('pro')
    })

    it('reactively toggles readOnly when signal changes', () => {
      const [readOnly, setReadOnly] = createSignal(true)
      render(() => (
        <RadioGroup readOnly={readOnly()} defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('true')

      setReadOnly(false)
      flush()
      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('prop: validationMode', () => {
    it('validates on form submit by default (validationMode="onSubmit")', () => {
      const onSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onSubmit={onSubmit}>
          <Field.Root name="color">
            <Field.Label>Color</Field.Label>
            <RadioGroup required>
              <Radio.Root value="red" aria-label="Red" />
              <Radio.Root value="blue" aria-label="Blue" />
            </RadioGroup>
            <Field.Error data-testid="err" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const group = screen.getByRole('radiogroup')
      expect(group.hasAttribute('data-invalid')).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()
      expect(onSubmit).not.toHaveBeenCalled()
      expect(group.hasAttribute('data-invalid')).toBe(true)
      expect(group.getAttribute('aria-invalid')).toBe('true')
    })

    it('clears invalid state after selecting a value following failed submit', () => {
      render(() => (
        <Form>
          <Field.Root name="color">
            <RadioGroup required>
              <Radio.Root value="red" aria-label="Red" />
            </RadioGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const group = screen.getByRole('radiogroup')
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()
      expect(group.hasAttribute('data-invalid')).toBe(true)

      fireEvent.click(screen.getByRole('radio', { name: 'Red' }))
      flush()
      expect(group.hasAttribute('data-invalid')).toBe(false)
      expect(group.hasAttribute('data-valid')).toBe(true)
    })

    it('validates when focus leaves the group in validationMode="onBlur"', () => {
      const validate = vi.fn<(val: unknown) => string | null>((val) =>
        val === 'ok' ? null : 'Must select ok',
      )
      render(() => (
        <Field.Root validationMode="onBlur" validate={validate}>
          <RadioGroup defaultValue="bad">
            <Radio.Root value="bad" aria-label="Bad" />
            <Radio.Root value="ok" aria-label="Ok" />
          </RadioGroup>
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const group = screen.getByRole('radiogroup')
      const bad = screen.getByRole('radio', { name: 'Bad' })

      fireEvent.focus(bad)
      fireEvent.blur(group, { relatedTarget: null })
      flush()
      expect(validate).toHaveBeenCalledWith('bad', expect.anything())
      expect(screen.getByTestId('err').textContent).toBe('Must select ok')
      expect(group.hasAttribute('data-invalid')).toBe(true)
      expect(group.getAttribute('aria-invalid')).toBe('true')
    })

    it('does not trigger onBlur validation when focus moves between radios inside the group', () => {
      const validate = vi.fn<(val: unknown) => string | null>(() => 'Error')
      render(() => (
        <Field.Root validationMode="onBlur" validate={validate}>
          <RadioGroup defaultValue="a">
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" />
          </RadioGroup>
        </Field.Root>
      ))

      const group = screen.getByRole('radiogroup')
      const radioB = screen.getByRole('radio', { name: 'B' })
      fireEvent.blur(group, { relatedTarget: radioB })
      flush()
      expect(validate).not.toHaveBeenCalled()
    })

    it('validates immediately on selection change in validationMode="onChange"', () => {
      const validate = vi.fn<(val: unknown) => string | null>((val) =>
        val === 'valid' ? null : 'Invalid choice',
      )
      render(() => (
        <Field.Root validationMode="onChange" validate={validate}>
          <RadioGroup>
            <Radio.Root value="invalid" aria-label="Invalid" />
            <Radio.Root value="valid" aria-label="Valid" />
          </RadioGroup>
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      const group = screen.getByRole('radiogroup')
      fireEvent.click(screen.getByRole('radio', { name: 'Invalid' }))
      flush()
      expect(screen.getByTestId('err').textContent).toBe('Invalid choice')
      expect(group.hasAttribute('data-invalid')).toBe(true)

      fireEvent.click(screen.getByRole('radio', { name: 'Valid' }))
      flush()
      expect(screen.queryByTestId('err')).toBeNull()
      expect(group.hasAttribute('data-valid')).toBe(true)
    })

    it('clears Form errors for the field when value changes', () => {
      render(() => (
        <Form errors={{ size: 'Pick a size' }}>
          <Field.Root name="size">
            <RadioGroup>
              <Radio.Root value="s" aria-label="S" />
              <Radio.Root value="m" aria-label="M" />
            </RadioGroup>
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('err').textContent).toBe('Pick a size')
      fireEvent.click(screen.getByRole('radio', { name: 'S' }))
      flush()
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('sets data-valid on group when onBlur validation passes', () => {
      render(() => (
        <Field.Root validationMode="onBlur" validate={(val) => (val ? null : 'Required')}>
          <RadioGroup defaultValue="a">
            <Radio.Root value="a" aria-label="A" />
          </RadioGroup>
        </Field.Root>
      ))
      const group = screen.getByRole('radiogroup')
      fireEvent.blur(group, { relatedTarget: null })
      flush()
      expect(group.hasAttribute('data-valid')).toBe(true)
      expect(group.getAttribute('aria-invalid')).toBeNull()
    })

    it('supports async validate function in validationMode="onChange"', async () => {
      const validate = vi.fn<(val: unknown) => Promise<string | null>>(async (val) =>
        val === 'good' ? null : 'Async error',
      )
      render(() => (
        <Field.Root validationMode="onChange" validate={validate}>
          <RadioGroup>
            <Radio.Root value="bad" aria-label="Bad" />
            <Radio.Root value="good" aria-label="Good" />
          </RadioGroup>
          <Field.Error data-testid="err" />
        </Field.Root>
      ))

      fireEvent.click(screen.getByRole('radio', { name: 'Bad' }))
      flush()
      await Promise.resolve()
      await Promise.resolve()
      flush()
      expect(screen.getByTestId('err').textContent).toBe('Async error')
    })

    it('exposes validity state through Field.Validity', () => {
      render(() => (
        <Field.Root validationMode="onChange" validate={(val) => (val === 'a' ? null : 'Wrong')}>
          <RadioGroup>
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" />
          </RadioGroup>
          <Field.Validity>
            {(state) => <span data-testid="v">{String(state.validity.valid)}</span>}
          </Field.Validity>
        </Field.Root>
      ))
      expect(screen.getByTestId('v').textContent).toBe('null')

      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(screen.getByTestId('v').textContent).toBe('false')

      fireEvent.click(screen.getByRole('radio', { name: 'A' }))
      flush()
      expect(screen.getByTestId('v').textContent).toBe('true')
    })

    it('respects Field.Root invalid prop', () => {
      render(() => (
        <Field.Root invalid>
          <RadioGroup>
            <Radio.Root value="a" aria-label="A" />
          </RadioGroup>
        </Field.Root>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.hasAttribute('data-invalid')).toBe(true)
      expect(group.getAttribute('aria-invalid')).toBe('true')
    })
  })

  describe('keyboard navigation and roving focus', () => {
    it('sets tabindex="0" on the checked radio and "-1" on unchecked radios', () => {
      render(() => (
        <RadioGroup defaultValue="b">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
          <Radio.Root value="c" aria-label="C" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('tabindex')).toBe('-1')
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('tabindex')).toBe('0')
      expect(screen.getByRole('radio', { name: 'C' }).getAttribute('tabindex')).toBe('-1')
    })

    it('sets tabindex="0" on the first radio when none is checked', () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      expect(screen.getByRole('radio', { name: 'A' }).getAttribute('tabindex')).toBe('0')
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('tabindex')).toBe('-1')
    })

    it('navigates forward with ArrowDown and selects the next radio', () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
          <Radio.Root value="c" aria-label="C" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioB = screen.getByRole('radio', { name: 'B' })
      radioA.focus()
      fireEvent.keyDown(radioA, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(radioB)
      expect(radioB.getAttribute('aria-checked')).toBe('true')
    })

    it('navigates backward with ArrowUp and selects the previous radio', () => {
      render(() => (
        <RadioGroup defaultValue="b">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
          <Radio.Root value="c" aria-label="C" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioB = screen.getByRole('radio', { name: 'B' })
      radioB.focus()
      fireEvent.keyDown(radioB, { key: 'ArrowUp' })
      flush()
      expect(document.activeElement).toBe(radioA)
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('navigates forward with ArrowRight and backward with ArrowLeft in LTR', () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioB = screen.getByRole('radio', { name: 'B' })
      radioA.focus()
      fireEvent.keyDown(radioA, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(radioB)
      expect(radioB.getAttribute('aria-checked')).toBe('true')

      fireEvent.keyDown(radioB, { key: 'ArrowLeft' })
      flush()
      expect(document.activeElement).toBe(radioA)
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('reverses ArrowLeft and ArrowRight in RTL via DirectionProvider', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <RadioGroup defaultValue="a">
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" disabled />
            <Radio.Root value="c" aria-label="C" />
          </RadioGroup>
        </DirectionProvider>
      ))

      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioC = screen.getByRole('radio', { name: 'C' })

      radioA.focus()
      fireEvent.keyDown(radioA, { key: 'ArrowLeft' })
      flush()
      expect(document.activeElement).toBe(radioC)
      expect(radioC.getAttribute('aria-checked')).toBe('true')

      fireEvent.keyDown(radioC, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(radioA)
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('loops focus from last radio to first radio on ArrowDown', () => {
      render(() => (
        <RadioGroup defaultValue="c">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
          <Radio.Root value="c" aria-label="C" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioC = screen.getByRole('radio', { name: 'C' })
      radioC.focus()
      fireEvent.keyDown(radioC, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(radioA)
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('loops focus from first radio to last radio on ArrowUp', () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
          <Radio.Root value="c" aria-label="C" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioC = screen.getByRole('radio', { name: 'C' })
      radioA.focus()
      fireEvent.keyDown(radioA, { key: 'ArrowUp' })
      flush()
      expect(document.activeElement).toBe(radioC)
      expect(radioC.getAttribute('aria-checked')).toBe('true')
    })

    it('skips disabled radios when navigating forward and backward', () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" disabled />
          <Radio.Root value="c" aria-label="C" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioC = screen.getByRole('radio', { name: 'C' })
      radioA.focus()
      fireEvent.keyDown(radioA, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(radioC)
      expect(radioC.getAttribute('aria-checked')).toBe('true')

      fireEvent.keyDown(radioC, { key: 'ArrowUp' })
      flush()
      expect(document.activeElement).toBe(radioA)
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('ignores Home and End keys', () => {
      render(() => (
        <RadioGroup defaultValue="b">
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
          <Radio.Root value="c" aria-label="C" />
        </RadioGroup>
      ))
      const radioB = screen.getByRole('radio', { name: 'B' })
      radioB.focus()
      fireEvent.keyDown(radioB, { key: 'Home' })
      flush()
      expect(document.activeElement).toBe(radioB)
      expect(radioB.getAttribute('aria-checked')).toBe('true')

      fireEvent.keyDown(radioB, { key: 'End' })
      flush()
      expect(document.activeElement).toBe(radioB)
      expect(radioB.getAttribute('aria-checked')).toBe('true')
    })

    it('ignores arrow key navigation if user onKeyDown calls preventDefault', () => {
      render(() => (
        <RadioGroup
          defaultValue="a"
          onKeyDown={(e) => {
            e.preventDefault()
          }}
        >
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const radioA = screen.getByRole('radio', { name: 'A' })
      radioA.focus()
      fireEvent.keyDown(radioA, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(radioA)
      expect(radioA.getAttribute('aria-checked')).toBe('true')
    })

    it('calls user onKeyDown handler on key presses', () => {
      const onKeyDown = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <RadioGroup onKeyDown={onKeyDown}>
          <Radio.Root value="a" aria-label="A" />
        </RadioGroup>
      ))
      fireEvent.keyDown(screen.getByRole('radio', { name: 'A' }), { key: 'Tab' })
      expect(onKeyDown).toHaveBeenCalledTimes(1)
    })
  })

  describe('form and field integration', () => {
    it('submits selected radio value in FormData using name prop', () => {
      const { container } = render(() => (
        <form>
          <RadioGroup name="fruit" defaultValue="apple">
            <Radio.Root value="apple" aria-label="Apple" />
            <Radio.Root value="pear" aria-label="Pear" />
          </RadioGroup>
        </form>
      ))
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).get('fruit')).toBe('apple')

      fireEvent.click(screen.getByRole('radio', { name: 'Pear' }))
      flush()
      expect(new FormData(formEl).get('fruit')).toBe('pear')
    })

    it('submits nothing in FormData when no radio is selected', () => {
      const { container } = render(() => (
        <form>
          <RadioGroup name="fruit">
            <Radio.Root value="apple" aria-label="Apple" />
          </RadioGroup>
        </form>
      ))
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).get('fruit')).toBeNull()
    })

    it('inherits name from Field.Root when RadioGroup name prop is omitted', () => {
      const { container } = render(() => (
        <form>
          <Field.Root name="size">
            <RadioGroup defaultValue="m">
              <Radio.Root value="s" aria-label="S" />
              <Radio.Root value="m" aria-label="M" />
            </RadioGroup>
          </Field.Root>
        </form>
      ))
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).get('size')).toBe('m')
    })

    it('sets aria-required, data-required, and input.required when required is true', () => {
      const { container } = render(() => (
        <RadioGroup required>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.getAttribute('aria-required')).toBe('true')
      expect(group.hasAttribute('data-required')).toBe(true)

      const inputs = container.querySelectorAll('input[type="radio"]')
      inputs.forEach((input) => {
        expect((input as HTMLInputElement).required).toBe(true)
      })
    })

    it('forwards form prop to child hidden radio inputs', () => {
      const { container } = render(() => (
        <div>
          <form id="external-form" />
          <RadioGroup form="external-form" name="choice" defaultValue="a">
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" />
          </RadioGroup>
        </div>
      ))
      const inputs = container.querySelectorAll('input[type="radio"]')
      expect(inputs.length).toBe(2)
      inputs.forEach((input) => {
        expect(input.getAttribute('form')).toBe('external-form')
      })
    })

    it('preserves uncontrolled RadioGroup managed state on form.reset()', () => {
      const { container } = render(() => (
        <form>
          <RadioGroup name="size" defaultValue="s">
            <Radio.Root value="s" aria-label="Small" />
            <Radio.Root value="l" aria-label="Large" />
          </RadioGroup>
        </form>
      ))
      const formEl = container.querySelector('form')!
      const small = screen.getByRole('radio', { name: 'Small' })
      const large = screen.getByRole('radio', { name: 'Large' })

      fireEvent.click(large)
      flush()
      expect(large.getAttribute('aria-checked')).toBe('true')

      formEl.reset()
      flush()
      expect(large.getAttribute('aria-checked')).toBe('true')
      expect(small.getAttribute('aria-checked')).toBe('false')
    })

    it('preserves uncontrolled RadioGroup managed state when defaultValue is undefined on form.reset()', () => {
      const { container } = render(() => (
        <form>
          <RadioGroup name="size">
            <Radio.Root value="s" aria-label="Small" />
            <Radio.Root value="l" aria-label="Large" />
          </RadioGroup>
        </form>
      ))
      const formEl = container.querySelector('form')!
      const small = screen.getByRole('radio', { name: 'Small' })

      fireEvent.click(small)
      flush()
      expect(small.getAttribute('aria-checked')).toBe('true')

      formEl.reset()
      flush()
      expect(small.getAttribute('aria-checked')).toBe('true')
    })

    it('does not reset controlled RadioGroup on form.reset()', () => {
      const [val, setVal] = createSignal('b')
      const { container } = render(() => (
        <form>
          <RadioGroup name="ctrl" value={val()} onValueChange={(v) => setVal(v)}>
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" />
          </RadioGroup>
        </form>
      ))
      const formEl = container.querySelector('form')!
      formEl.reset()
      flush()
      expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
    })

    it('forwards inputRef to the checked or first enabled hidden input', () => {
      let forwardedInput: HTMLInputElement | null = null
      render(() => (
        <RadioGroup
          defaultValue="b"
          inputRef={(el) => {
            forwardedInput = el
          }}
        >
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      expect(forwardedInput).toBeInstanceOf(HTMLInputElement)
      expect((forwardedInput as HTMLInputElement | null)?.value).toBe('b')
    })

    it('forwards inputRef to the first enabled hidden input when none is checked', () => {
      let forwardedInput: HTMLInputElement | null = null
      render(() => (
        <RadioGroup
          inputRef={(el) => {
            forwardedInput = el
          }}
        >
          <Radio.Root value="a" aria-label="A" disabled />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      expect(forwardedInput).toBeInstanceOf(HTMLInputElement)
      expect((forwardedInput as HTMLInputElement | null)?.value).toBe('b')
    })

    it('tracks data-filled, data-dirty, data-focused, and data-touched inside Field.Root', () => {
      render(() => (
        <Field.Root name="opt">
          <RadioGroup>
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" />
          </RadioGroup>
        </Field.Root>
      ))
      const group = screen.getByRole('radiogroup')
      const radioA = screen.getByRole('radio', { name: 'A' })

      expect(group.hasAttribute('data-filled')).toBe(false)
      expect(group.hasAttribute('data-dirty')).toBe(false)
      expect(group.hasAttribute('data-touched')).toBe(false)

      fireEvent.focus(radioA)
      flush()
      expect(group.hasAttribute('data-focused')).toBe(true)

      fireEvent.click(radioA)
      flush()
      expect(group.hasAttribute('data-filled')).toBe(true)
      expect(group.hasAttribute('data-dirty')).toBe(true)

      fireEvent.blur(group, { relatedTarget: null })
      flush()
      expect(group.hasAttribute('data-touched')).toBe(true)
      expect(group.hasAttribute('data-focused')).toBe(false)
    })

    it('resets data-dirty when selection returns to initial defaultValue', () => {
      render(() => (
        <Field.Root name="opt">
          <RadioGroup defaultValue="a">
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" />
          </RadioGroup>
        </Field.Root>
      ))
      const group = screen.getByRole('radiogroup')
      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(group.hasAttribute('data-dirty')).toBe(true)

      fireEvent.click(screen.getByRole('radio', { name: 'A' }))
      flush()
      expect(group.hasAttribute('data-dirty')).toBe(false)
    })

    it('associates aria-describedby with Field.Description', () => {
      render(() => (
        <Field.Root>
          <RadioGroup>
            <Radio.Root value="a" aria-label="A" />
          </RadioGroup>
          <Field.Description data-testid="desc">Choose one option</Field.Description>
        </Field.Root>
      ))
      const group = screen.getByRole('radiogroup')
      const desc = screen.getByTestId('desc')
      expect(group.getAttribute('aria-describedby')).toContain(desc.id)
    })

    it('calls user onBlur handler alongside internal blur logic', () => {
      const onBlur = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Field.Root>
          <RadioGroup onBlur={onBlur}>
            <Radio.Root value="a" aria-label="A" />
          </RadioGroup>
        </Field.Root>
      ))
      const group = screen.getByRole('radiogroup')
      fireEvent.blur(group, { relatedTarget: null })
      flush()
      expect(onBlur).toHaveBeenCalledTimes(1)
      expect(group.hasAttribute('data-touched')).toBe(true)
    })

    it('unmounts cleanly without errors', () => {
      const { unmount } = render(() => (
        <Form>
          <Field.Root name="cleanup">
            <RadioGroup defaultValue="a">
              <Radio.Root value="a" aria-label="A" />
              <Radio.Root value="b" aria-label="B" />
            </RadioGroup>
          </Field.Root>
        </Form>
      ))
      expect(() => unmount()).not.toThrow()
    })

    it('handles Form onFormSubmit with selected radio value', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="plan">
            <RadioGroup defaultValue="pro">
              <Radio.Root value="free" aria-label="Free" />
              <Radio.Root value="pro" aria-label="Pro" />
            </RadioGroup>
          </Field.Root>
          <button type="submit">Go</button>
        </Form>
      ))
      fireEvent.click(screen.getByRole('button', { name: 'Go' }))
      flush()
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0]?.[0]).toEqual({ plan: 'pro' })
    })

    it('isolates multiple RadioGroups on the same page', () => {
      render(() => (
        <div>
          <RadioGroup name="g1" defaultValue="a" aria-label="Group 1">
            <Radio.Root value="a" aria-label="G1 A" />
            <Radio.Root value="b" aria-label="G1 B" />
          </RadioGroup>
          <RadioGroup name="g2" defaultValue="a" aria-label="Group 2">
            <Radio.Root value="a" aria-label="G2 A" />
            <Radio.Root value="b" aria-label="G2 B" />
          </RadioGroup>
        </div>
      ))
      fireEvent.click(screen.getByRole('radio', { name: 'G1 B' }))
      flush()
      expect(screen.getByRole('radio', { name: 'G1 B' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('radio', { name: 'G2 A' }).getAttribute('aria-checked')).toBe('true')
    })

    it('sets data-filled initially when defaultValue is provided inside Field.Root', () => {
      render(() => (
        <Field.Root name="pre">
          <RadioGroup defaultValue="x">
            <Radio.Root value="x" aria-label="X" />
          </RadioGroup>
        </Field.Root>
      ))
      expect(screen.getByRole('radiogroup').hasAttribute('data-filled')).toBe(true)
    })

    it('clears data-filled when controlled value becomes undefined', () => {
      const [val, setVal] = createSignal<string | undefined>('x')
      render(() => (
        <Field.Root name="dyn">
          <RadioGroup value={val()}>
            <Radio.Root value="x" aria-label="X" />
          </RadioGroup>
        </Field.Root>
      ))
      const group = screen.getByRole('radiogroup')
      expect(group.hasAttribute('data-filled')).toBe(true)

      setVal(undefined)
      flush()
      expect(group.hasAttribute('data-filled')).toBe(false)
    })
  })

  describe('prop: value', () => {
    it('moves the tab stop to the checked radio when the value changes from outside the group', () => {
      const [value, setValue] = createSignal('a')

      render(() => (
        <RadioGroup value={value()}>
          <Radio.Root value="a">A</Radio.Root>
          <Radio.Root value="b">B</Radio.Root>
        </RadioGroup>
      ))

      const [a, b] = screen.getAllByRole('radio')
      expect(a!.tabIndex).toBe(0)
      expect(b!.tabIndex).toBe(-1)

      setValue('b')
      flush()

      expect(a!.tabIndex).toBe(-1)
      expect(b!.tabIndex).toBe(0)
    })

    it.each([
      { name: 'first', from: ['a', 'c'], to: ['b', 'c'] },
      { name: 'last', from: ['c', 'a'], to: ['c', 'b'] },
    ])(
      'moves the tab stop to a newly mounted checked radio that replaces the $name radio',
      ({ from, to }) => {
        const [options, setOptions] = createSignal(from)
        const [value, setValue] = createSignal('a')

        render(() => (
          <RadioGroup value={value()}>
            <For each={options()}>
              {(option) => <Radio.Root value={option} data-testid={option} />}
            </For>
          </RadioGroup>
        ))

        expect(screen.getByTestId('a').tabIndex).toBe(0)

        setOptions(to)
        setValue('b')
        flush()

        expect(screen.getByTestId('b').tabIndex).toBe(0)
      },
    )

    it('keeps the tab stop on the focused radio when the value changes', () => {
      const [value, setValue] = createSignal('b')

      render(() => (
        <RadioGroup value={value()}>
          <Radio.Root value="a">A</Radio.Root>
          <Radio.Root value="b">B</Radio.Root>
        </RadioGroup>
      ))

      const [a, b] = screen.getAllByRole('radio')
      b!.focus()
      flush()
      expect(document.activeElement).toBe(b)

      setValue('a')
      flush()

      expect(a!.getAttribute('aria-checked')).toBe('true')
      expect(b!.tabIndex).toBe(0)
    })
  })

  describe('audit regressions (E8, E9)', () => {
    it('E8: passes logical selection to validate 1st arg and eligible null to formValues when selected radio is disabled', () => {
      const validate = vi.fn<(val: unknown, formValues: Record<string, unknown>) => string | null>(
        (_val, formValues) => (formValues.choice ? null : 'Required'),
      )
      const onFormSubmit = vi.fn<() => void>()
      const { container } = render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="choice" validate={validate}>
            <RadioGroup defaultValue="a" required>
              <Radio.Root value="a" disabled aria-label="A" />
              <Radio.Root value="b" aria-label="B" />
            </RadioGroup>
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      const form = container.querySelector('form') as HTMLFormElement
      fireEvent.submit(form)
      flush()

      expect(validate).toHaveBeenCalledWith('a', expect.objectContaining({ choice: null }))
      expect(screen.getByTestId('err').textContent).toBe('Required')
      expect(onFormSubmit).not.toHaveBeenCalled()
    })

    it('E9: clears data-focused and fires onBlur + Field.validate(onBlur) when focusout leaves the group', () => {
      const validate = vi.fn<() => string>(() => 'Group error')
      const onBlur = vi.fn<() => void>()
      render(() => (
        <div>
          <Field.Root validationMode="onBlur" validate={validate}>
            <RadioGroup defaultValue="a" onBlur={onBlur}>
              <Radio.Root value="a" aria-label="A" />
              <Radio.Root value="b" aria-label="B" />
            </RadioGroup>
            <Field.Error data-testid="err" />
          </Field.Root>
          <button type="button">Outside</button>
        </div>
      ))

      const group = screen.getByRole('radiogroup')
      const radioA = screen.getByRole('radio', { name: 'A' })
      const radioB = screen.getByRole('radio', { name: 'B' })
      const outside = screen.getByRole('button', { name: 'Outside' })

      fireEvent.focus(radioA)
      flush()
      expect(group.hasAttribute('data-focused')).toBe(true)

      // Moving inside group must not trigger blur
      radioA.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: radioB }))
      flush()
      expect(group.hasAttribute('data-focused')).toBe(true)
      expect(onBlur).not.toHaveBeenCalled()
      expect(validate).not.toHaveBeenCalled()

      // Moving outside group via focusout must clear data-focused and fire onBlur + validate
      radioB.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }))
      flush()
      expect(group.hasAttribute('data-focused')).toBe(false)
      expect(onBlur).toHaveBeenCalledTimes(1)
      expect(validate).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('err').textContent).toBe('Group error')
    })

    it('E8: blocks submit on required RadioGroup when only a disabled radio (or disabled fieldset radio) is checked', () => {
      const onFormSubmit = vi.fn<(values: Record<string, unknown>) => void>()
      const { container } = render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="plan">
            <RadioGroup defaultValue="locked" required>
              <Radio.Root value="locked" disabled aria-label="Locked" />
              <Radio.Root value="pro" aria-label="Pro" />
            </RadioGroup>
            <Field.Error data-testid="plan-err" />
          </Field.Root>
          <Field.Root name="tier">
            <RadioGroup defaultValue="fs-locked" required>
              <fieldset disabled>
                <Radio.Root value="fs-locked" aria-label="FS Locked" />
              </fieldset>
              <Radio.Root value="team" aria-label="Team" />
            </RadioGroup>
            <Field.Error data-testid="tier-err" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const form = container.querySelector('form') as HTMLFormElement
      expect(new FormData(form).get('plan')).toBeNull()
      expect(new FormData(form).get('tier')).toBeNull()

      fireEvent.submit(form)
      flush()
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('plan-err')).toBeTruthy()
      expect(screen.getByTestId('tier-err')).toBeTruthy()

      // Negative control: selecting normal enabled choices submits valid values and FormData
      fireEvent.click(screen.getByRole('radio', { name: 'Pro' }))
      fireEvent.click(screen.getByRole('radio', { name: 'Team' }))
      flush()
      fireEvent.submit(form)
      flush()

      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit).toHaveBeenCalledWith({ plan: 'pro', tier: 'team' }, expect.anything())
      expect(new FormData(form).get('plan')).toBe('pro')
      expect(new FormData(form).get('tier')).toBe('team')
    })

    it('E8 negative control: does not block submit when entire required RadioGroup is disabled', () => {
      const onFormSubmit = vi.fn<(values: Record<string, unknown>) => void>()
      const { container } = render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="plan">
            <RadioGroup defaultValue="a" required disabled>
              <Radio.Root value="a" aria-label="A" />
              <Radio.Root value="b" aria-label="B" />
            </RadioGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.submit(container.querySelector('form') as HTMLFormElement)
      flush()
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
    })

    it('E8: blocks standalone native form validity when required RadioGroup only has a disabled radio selected', () => {
      const { container } = render(() => (
        <form data-testid="native-form">
          <RadioGroup name="plan" defaultValue="locked" required>
            <Radio.Root value="locked" disabled aria-label="Locked" />
            <Radio.Root value="pro" aria-label="Pro" />
          </RadioGroup>
          <button type="submit">Submit</button>
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(new FormData(form).get('plan')).toBeNull()
      expect(form.checkValidity()).toBe(false)

      // Selecting enabled radio clears custom validity and submits valid FormData
      fireEvent.click(screen.getByRole('radio', { name: 'Pro' }))
      flush()
      expect(form.checkValidity()).toBe(true)
      expect(new FormData(form).get('plan')).toBe('pro')
    })

    it('E9: onBlur preventBaseUIHandler prevents validation, and onFocusOut preventBaseUIHandler still delivers onBlur once', () => {
      const validateBlur = vi.fn<() => string>(() => 'Blur error')
      const onBlurPrevent = vi.fn<(e: FocusEvent & { preventBaseUIHandler?: () => void }) => void>(
        (e) => {
          e.preventBaseUIHandler?.()
        },
      )

      const validateFocusOut = vi.fn<() => string>(() => 'FocusOut error')
      const onFocusOutPrevent = vi.fn<
        (e: FocusEvent & { preventBaseUIHandler?: () => void }) => void
      >((e) => {
        e.preventBaseUIHandler?.()
      })
      const onBlurStillDelivered = vi.fn<() => void>()

      render(() => (
        <div>
          <Field.Root validationMode="onBlur" validate={validateBlur}>
            <RadioGroup defaultValue="a" onBlur={onBlurPrevent}>
              <Radio.Root value="a" aria-label="G1-A" />
              <Radio.Root value="b" aria-label="G1-B" />
            </RadioGroup>
          </Field.Root>
          <Field.Root validationMode="onBlur" validate={validateFocusOut}>
            <RadioGroup
              defaultValue="x"
              onFocusOut={onFocusOutPrevent}
              onBlur={onBlurStillDelivered}
            >
              <Radio.Root value="x" aria-label="G2-X" />
              <Radio.Root value="y" aria-label="G2-Y" />
            </RadioGroup>
          </Field.Root>
          <button type="button">Outside</button>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })

      // 1) onBlur calling preventBaseUIHandler prevents validation on child focusout leaving group
      const g1A = screen.getByRole('radio', { name: 'G1-A' })
      fireEvent.focus(g1A)
      g1A.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }))
      flush()
      expect(onBlurPrevent).toHaveBeenCalledTimes(1)
      expect(validateBlur).not.toHaveBeenCalled()

      // 2) onFocusOut calling preventBaseUIHandler suppresses validation, NOT user onBlur delivery
      const g2X = screen.getByRole('radio', { name: 'G2-X' })
      const g2Y = screen.getByRole('radio', { name: 'G2-Y' })
      fireEvent.focus(g2X)
      // Moving inside group still respects boundary: onFocusOut fires, onBlur does NOT
      g2X.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: g2Y }))
      flush()
      expect(onFocusOutPrevent).toHaveBeenCalledTimes(1)
      expect(onBlurStillDelivered).not.toHaveBeenCalled()
      expect(validateFocusOut).not.toHaveBeenCalled()

      // Leaving group: onFocusOut prevents validation, yet onBlur is still delivered once
      g2Y.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }))
      flush()
      expect(onFocusOutPrevent).toHaveBeenCalledTimes(2)
      expect(onBlurStillDelivered).toHaveBeenCalledTimes(1)
      expect(validateFocusOut).not.toHaveBeenCalled()
    })

    it('E8: clears sticky custom error on barred fieldset radio when another enabled radio is selected and tracks raw fieldset eligibility without clobbering consumer errors', async () => {
      const { container } = render(() => (
        <form data-testid="raw-fieldset-form">
          <RadioGroup name="r" defaultValue="a" required>
            <Radio.Root value="a" disabled aria-label="Option A" />
            <fieldset data-testid="fs-b">
              <Radio.Root value="b" aria-label="Option B" />
            </fieldset>
            <fieldset data-testid="fs-c">
              <Radio.Root value="c" aria-label="Option C" />
            </fieldset>
          </RadioGroup>
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      const fsB = screen.getByTestId<HTMLFieldSetElement>('fs-b')
      const fsC = screen.getByTestId<HTMLFieldSetElement>('fs-c')
      const radioC = screen.getByRole('radio', { name: 'Option C' })

      // Initially only disabled A is checked -> invalid
      expect(form.checkValidity()).toBe(false)

      // Disable B's raw fieldset, select C, re-enable B's raw fieldset -> valid with r=c
      fsB.disabled = true
      await Promise.resolve()
      fireEvent.click(radioC)
      flush()
      fsB.disabled = false
      await Promise.resolve()
      expect(new FormData(form).get('r')).toBe('c')
      expect(form.checkValidity()).toBe(true)

      // Negative control 1: disabling C's raw fieldset while C is selected (and B is enabled) -> invalid again
      fsC.disabled = true
      await Promise.resolve()
      expect(new FormData(form).get('r')).toBeNull()
      expect(form.checkValidity()).toBe(false)

      // Negative control 2: re-enabling C's fieldset restores validity, and consumer custom error on B is not clobbered
      fsC.disabled = false
      await Promise.resolve()
      expect(form.checkValidity()).toBe(true)
      const inputB = fsB.querySelector('input[type="radio"]') as HTMLInputElement
      inputB.setCustomValidity('Consumer error')
      fsC.disabled = true
      await Promise.resolve()
      fsC.disabled = false
      await Promise.resolve()
      expect(inputB.validationMessage).toBe('Consumer error')
      expect(form.checkValidity()).toBe(false)
    })

    it('E8: preserves consumer custom error set on B while B fieldset is barred, after selecting C and re-enabling B', async () => {
      const { container } = render(() => (
        <form data-testid="barred-consumer-form">
          <RadioGroup name="r" defaultValue="a" required>
            <Radio.Root value="a" disabled aria-label="Option A" />
            <fieldset data-testid="barred-fs-b">
              <Radio.Root value="b" aria-label="Option B" />
            </fieldset>
            <fieldset data-testid="barred-fs-c">
              <Radio.Root value="c" aria-label="Option C" />
            </fieldset>
          </RadioGroup>
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      const fsB = screen.getByTestId<HTMLFieldSetElement>('barred-fs-b')
      const inputB = fsB.querySelector('input[type="radio"]') as HTMLInputElement
      const radioC = screen.getByRole('radio', { name: 'Option C' })

      // Initially A (disabled) is checked -> B and C are marked invalid by RadioGroup
      expect(form.checkValidity()).toBe(false)

      // Disable B's fieldset (bars B and hides validationMessage), consumer replaces B's custom error while barred
      fsB.disabled = true
      await Promise.resolve()
      inputB.setCustomValidity('Consumer barred error')
      expect(inputB.willValidate).toBe(false)
      expect(inputB.validationMessage).toBe('')

      // Select C -> RadioGroup clears C, must NOT erase B's consumer custom error while B is barred
      fireEvent.click(radioC)
      flush()

      // Re-enable B's fieldset -> B's consumer custom error must still be preserved
      fsB.disabled = false
      await Promise.resolve()
      expect(new FormData(form).get('r')).toBe('c')
      expect(inputB.validationMessage).toBe('Consumer barred error')
      expect(form.checkValidity()).toBe(false)
    })
  })

  describe('disabled checked radio with enabled sibling (F18)', () => {
    it('places the roving tab stop on the enabled sibling for non-native and native radios and updates dynamically', () => {
      const [disabledA, setDisabledA] = createSignal(true)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <>
          <RadioGroup defaultValue="a" onValueChange={onValueChange}>
            <Radio.Root value="a" disabled={disabledA()} aria-label="NonNative A" />
            <Radio.Root value="b" aria-label="NonNative B" />
          </RadioGroup>
          <RadioGroup defaultValue="x">
            <Radio.Root
              value="x"
              disabled
              nativeButton
              render={(p) => <button {...p} />}
              aria-label="Native X"
            />
            <Radio.Root
              value="y"
              nativeButton
              render={(p) => <button {...p} />}
              aria-label="Native Y"
            />
          </RadioGroup>
        </>
      ))
      flush()

      const nonNativeA = screen.getByRole('radio', { name: 'NonNative A' })
      const nonNativeB = screen.getByRole('radio', { name: 'NonNative B' })
      expect(nonNativeA.getAttribute('aria-checked')).toBe('true')
      expect(nonNativeA.getAttribute('tabindex')).toBe('-1')
      expect(nonNativeB.getAttribute('tabindex')).toBe('0')

      // Focusing B via Tab does not change checked selection
      nonNativeB.focus()
      flush()
      expect(document.activeElement).toBe(nonNativeB)
      expect(nonNativeA.getAttribute('aria-checked')).toBe('true')
      expect(nonNativeB.getAttribute('aria-checked')).toBe('false')
      expect(onValueChange).not.toHaveBeenCalled()

      const nativeX = screen.getByRole<HTMLButtonElement>('radio', { name: 'Native X' })
      const nativeY = screen.getByRole<HTMLButtonElement>('radio', { name: 'Native Y' })
      expect(nativeX.disabled).toBe(true)
      expect(nativeX.getAttribute('tabindex')).toBe('-1')
      expect(nativeY.getAttribute('tabindex')).toBe('0')

      // Dynamically re-enabling A restores tab stop to checked A once focus leaves
      nonNativeB.blur()
      setDisabledA(false)
      flush()
      expect(nonNativeA.getAttribute('tabindex')).toBe('0')
      expect(nonNativeB.getAttribute('tabindex')).toBe('-1')
    })
  })

  describe('Base UI v1.10.0 logical vs projected form value & inputRef parity (F20)', () => {
    it('returns null (not raw defaultValue) when inside Form with empty registry or no eligible radios, and keeps raw ?? null without Form', () => {
      const onFormSubmit = vi.fn<(values: Record<string, unknown>) => void>()
      const validateForm = vi.fn<(val: unknown, formValues: Record<string, unknown>) => null>(
        () => null,
      )
      const validateNoForm = vi.fn<(val: unknown, formValues: Record<string, unknown>) => null>(
        () => null,
      )
      let actionsForm: { validate: () => void } | undefined
      let actionsNoForm: { validate: () => void } | undefined
      const [showRadio, setShowRadio] = createSignal(false)

      const { container } = render(() => (
        <>
          <Field.Root
            name="standalone"
            actionsRef={(actions) => {
              actionsNoForm = actions
            }}
            validate={validateNoForm}
          >
            <RadioGroup defaultValue="ghost" />
          </Field.Root>
          <Form onFormSubmit={onFormSubmit}>
            <Field.Root
              name="choice"
              actionsRef={(actions) => {
                actionsForm = actions
              }}
              validate={validateForm}
            >
              <RadioGroup defaultValue="ghost">
                <Show when={showRadio()}>
                  <Radio.Root value="ghost" aria-label="Ghost" />
                </Show>
              </RadioGroup>
            </Field.Root>
            <button type="submit">Submit</button>
          </Form>
        </>
      ))
      flush()

      // Without Form: keeps raw value
      actionsNoForm!.validate()
      flush()
      expect(validateNoForm).toHaveBeenLastCalledWith('ghost', {})

      // Inside Form with empty registry: logical 1st arg is 'ghost', projected formValues & submit are null
      actionsForm!.validate()
      flush()
      expect(validateForm).toHaveBeenLastCalledWith('ghost', { choice: null })

      const form = container.querySelector('form') as HTMLFormElement
      fireEvent.submit(form)
      flush()
      expect(onFormSubmit).toHaveBeenLastCalledWith({ choice: null }, expect.anything())

      // Mounting the matching enabled radio makes it eligible
      setShowRadio(true)
      flush()
      fireEvent.submit(form)
      flush()
      expect(onFormSubmit).toHaveBeenLastCalledWith({ choice: 'ghost' }, expect.anything())
    })

    it('passes logical value to validate on change/blur and projected value to formValues, preserving Form context portals and excluding external form', () => {
      const validateBlur = vi.fn<(val: unknown, formValues: Record<string, unknown>) => null>(
        () => null,
      )
      const onFormSubmit = vi.fn<(values: Record<string, unknown>) => void>()
      const portalHost = document.createElement('div')
      document.body.append(portalHost)

      try {
        const { container } = render(() => (
          <>
            <Form id="rg-main-form" onFormSubmit={onFormSubmit}>
              <Field.Root name="foreign" validationMode="onBlur" validate={validateBlur}>
                <RadioGroup defaultValue="ext" form="rg-other-form">
                  <Radio.Root value="ext" aria-label="External" />
                </RadioGroup>
              </Field.Root>
              <Field.Root name="portaledChoice">
                <RadioGroup defaultValue="portaled">
                  <Portal mount={portalHost}>
                    <Radio.Root value="portaled" aria-label="Portaled" />
                  </Portal>
                </RadioGroup>
              </Field.Root>
              <button type="submit">Submit</button>
            </Form>
            <Form id="rg-other-form" />
            <button type="button">Outside</button>
          </>
        ))
        flush()

        const form = container.querySelector('#rg-main-form') as HTMLFormElement
        const externalRadio = screen.getByRole('radio', { name: 'External' })
        const outside = screen.getByRole('button', { name: 'Outside' })

        // Blur on external-form RadioGroup: logical 1st arg is 'ext', formValues excludes foreign field
        fireEvent.focus(externalRadio)
        externalRadio.dispatchEvent(
          new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }),
        )
        flush()
        expect(validateBlur).toHaveBeenLastCalledWith('ext', { portaledChoice: 'portaled' })

        // Submitting Form A includes portaled radio (no explicit form attr, input.form === null) and excludes foreign-form RadioGroup
        fireEvent.submit(form)
        flush()
        expect(onFormSubmit).toHaveBeenLastCalledWith(
          { portaledChoice: 'portaled' },
          expect.anything(),
        )
      } finally {
        portalHost.remove()
      }
    })

    it('F20 inputRef prefers checked enabled, else first enabled, else null when all disabled, and updates on dynamic enable', () => {
      const [disabledA, setDisabledA] = createSignal(true)
      const [disabledB, setDisabledB] = createSignal(true)
      let currentInput: HTMLInputElement | null = null
      const inputRef = (el: HTMLInputElement | null) => {
        currentInput = el
      }

      render(() => (
        <RadioGroup defaultValue="b" inputRef={inputRef}>
          <Radio.Root value="a" disabled={disabledA()} aria-label="A" />
          <Radio.Root value="b" disabled={disabledB()} aria-label="B" />
        </RadioGroup>
      ))
      flush()

      // All disabled -> null
      expect(currentInput).toBeNull()

      // Enable A (unchecked) while B (checked) is still disabled -> picks first enabled (A)
      setDisabledA(false)
      flush()
      expect(currentInput).toBeInstanceOf(HTMLInputElement)
      expect((currentInput as HTMLInputElement | null)?.value).toBe('a')

      // Enable B (checked) -> switches to checked enabled (B)
      setDisabledB(false)
      flush()
      expect((currentInput as HTMLInputElement | null)?.value).toBe('b')

      // Disable both again -> detaches to null
      setDisabledA(true)
      setDisabledB(true)
      flush()
      expect(currentInput).toBeNull()
    })

    it('F20 inputRef detaches old callback (cleanup or null) when callback changes, switches radios, and unmounts', () => {
      const cleanupA = vi.fn<() => void>()
      const refA = vi.fn<(el: HTMLInputElement | null) => () => void>(() => cleanupA)
      const refB = vi.fn<(el: HTMLInputElement | null) => void>()
      const [activeRef, setActiveRef] = createSignal<
        (el: HTMLInputElement | null) => void | (() => void)
      >(() => refA)

      const { unmount } = render(() => (
        <RadioGroup defaultValue="a" inputRef={activeRef()}>
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      flush()

      expect(refA).toHaveBeenCalledTimes(1)
      expect(refA.mock.calls[0]?.[0]?.value).toBe('a')

      // Switching checked radio runs cleanupA before binding new input to refA
      fireEvent.click(screen.getByRole('radio', { name: 'B' }))
      flush()
      expect(cleanupA).toHaveBeenCalledTimes(1)
      expect(refA).toHaveBeenCalledTimes(2)
      expect(refA.mock.calls[1]?.[0]?.value).toBe('b')

      // Swapping inputRef callback invokes cleanupA and binds current input to refB
      setActiveRef(() => refB)
      flush()
      expect(cleanupA).toHaveBeenCalledTimes(2)
      expect(refB).toHaveBeenCalledTimes(1)
      expect(refB.mock.calls[0]?.[0]?.value).toBe('b')

      // Unmounting calls refB(null) since refB returned no cleanup
      unmount()
      flush()
      expect(refB).toHaveBeenLastCalledWith(null)
    })

    it('F20 inputRef works with native button radios and external form attribute', () => {
      let currentInput: HTMLInputElement | null = null
      render(() => (
        <>
          <Form id="ext-rg-form" />
          <RadioGroup defaultValue="b" form="ext-rg-form" inputRef={(el) => (currentInput = el)}>
            <Radio.Root
              value="a"
              nativeButton
              render={(p) => <button {...p} />}
              aria-label="Native A"
            />
            <Radio.Root
              value="b"
              nativeButton
              render={(p) => <button {...p} />}
              aria-label="Native B"
            />
          </RadioGroup>
        </>
      ))
      flush()

      expect(currentInput).toBeInstanceOf(HTMLInputElement)
      expect((currentInput as HTMLInputElement | null)?.value).toBe('b')
      expect((currentInput as HTMLInputElement | null)?.getAttribute('form')).toBe('ext-rg-form')
    })

    it('keeps inputRef on first enabled DOM item A after controlled selecting A then clearing value', () => {
      const [val, setVal] = createSignal<string | undefined>('a')
      let currentInput: HTMLInputElement | null = null

      render(() => (
        <RadioGroup
          value={val()}
          onValueChange={(next) => setVal(next)}
          inputRef={(el) => {
            currentInput = el
          }}
        >
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      flush()
      expect((currentInput as HTMLInputElement | null)?.value).toBe('a')

      setVal(undefined)
      flush()
      expect((currentInput as HTMLInputElement | null)?.value).toBe('a')
    })

    it('switches inputRef from A to B when an ancestor native fieldset dynamically disables A', async () => {
      let currentInput: HTMLInputElement | null = null
      let fsA: HTMLFieldSetElement | undefined

      render(() => (
        <RadioGroup
          inputRef={(el) => {
            currentInput = el
          }}
        >
          <fieldset ref={(el) => (fsA = el)}>
            <Radio.Root value="a" aria-label="A" />
          </fieldset>
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      flush()
      expect((currentInput as HTMLInputElement | null)?.value).toBe('a')

      fsA!.disabled = true
      await Promise.resolve()
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      expect((currentInput as HTMLInputElement | null)?.value).toBe('b')

      fsA!.disabled = false
      await Promise.resolve()
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      expect((currentInput as HTMLInputElement | null)?.value).toBe('a')
    })

    it('unbinds mixed inputRef array slots independently on all-disabled, ref swap, and unmount', () => {
      const cleanup1 = vi.fn<() => void>()
      const ref1Calls: Array<HTMLInputElement | null> = []
      const ref1 = (el: HTMLInputElement | null) => {
        ref1Calls.push(el)
        if (el) {
          return cleanup1
        }
      }
      const ref2Calls: Array<HTMLInputElement | null> = []
      const ref2 = (el: HTMLInputElement | null) => {
        ref2Calls.push(el)
      }
      const cleanup3 = vi.fn<() => void>()
      const ref3Calls: Array<HTMLInputElement | null> = []
      const ref3 = (el: HTMLInputElement | null) => {
        ref3Calls.push(el)
        if (el) {
          return cleanup3
        }
      }
      const ref4Calls: Array<HTMLInputElement | null> = []
      const ref4 = (el: HTMLInputElement | null) => {
        ref4Calls.push(el)
      }

      const [allDisabled, setAllDisabled] = createSignal(false)
      const [useSecondSet, setUseSecondSet] = createSignal(false)

      const { unmount } = render(() => (
        <RadioGroup
          defaultValue="a"
          disabled={allDisabled()}
          inputRef={useSecondSet() ? [ref3, ref4] : [ref1, ref2]}
        >
          <Radio.Root value="a" aria-label="A" />
          <Radio.Root value="b" aria-label="B" />
        </RadioGroup>
      ))
      flush()

      expect(ref1Calls).toHaveLength(1)
      expect(ref1Calls[0]?.value).toBe('a')
      expect(ref2Calls).toHaveLength(1)
      expect(ref2Calls[0]?.value).toBe('a')

      // All-disabled: slot 1 runs cleanup only (never called with null), slot 2 receives null
      setAllDisabled(true)
      flush()
      expect(cleanup1).toHaveBeenCalledTimes(1)
      expect(ref1Calls).toHaveLength(1)
      expect(ref2Calls).toHaveLength(2)
      expect(ref2Calls[1]).toBeNull()

      // Re-enable -> rebinds both slots
      setAllDisabled(false)
      flush()
      expect(ref1Calls).toHaveLength(2)
      expect(ref1Calls[1]?.value).toBe('a')
      expect(ref2Calls).toHaveLength(3)
      expect(ref2Calls[2]?.value).toBe('a')

      // Swap ref array -> old slot 1 runs cleanup only, old slot 2 gets null; new slots bind
      setUseSecondSet(true)
      flush()
      expect(cleanup1).toHaveBeenCalledTimes(2)
      expect(ref1Calls).toHaveLength(2)
      expect(ref2Calls).toHaveLength(4)
      expect(ref2Calls[3]).toBeNull()
      expect(ref3Calls).toHaveLength(1)
      expect(ref3Calls[0]?.value).toBe('a')
      expect(ref4Calls).toHaveLength(1)
      expect(ref4Calls[0]?.value).toBe('a')

      // Unmount -> slot 3 runs cleanup only, slot 4 gets null
      unmount()
      flush()
      expect(cleanup3).toHaveBeenCalledTimes(1)
      expect(ref3Calls).toHaveLength(1)
      expect(ref4Calls).toHaveLength(2)
      expect(ref4Calls[1]).toBeNull()
    })

    it('projects actual eligible input.checked when a same-name native radio unchecks the registered radio', () => {
      const validatorSpy = vi.fn<(value: unknown, formValues: Record<string, unknown>) => null>(
        () => null,
      )
      const onFormSubmit = vi.fn<(formValues: Record<string, unknown>) => void>()

      render(() => (
        <Form onFormSubmit={(values) => onFormSubmit(values)}>
          <Field.Root name="choice" validate={validatorSpy}>
            <RadioGroup defaultValue="a" name="choice">
              <Radio.Root value="a" aria-label="A" />
              <Radio.Root value="b" aria-label="B" />
            </RadioGroup>
          </Field.Root>
          <input type="radio" name="choice" value="native" aria-label="Native" />
          <button type="submit">Submit</button>
        </Form>
      ))
      flush()

      const nativeRadio = screen.getByLabelText<HTMLInputElement>('Native')
      nativeRadio.click()
      flush()

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()

      expect(validatorSpy).toHaveBeenCalled()
      const lastCall = validatorSpy.mock.calls.at(-1)
      // 1st arg reads logical selection ('a'), 2nd arg reads projected form value (null)
      expect(lastCall?.[0]).toBe('a')
      expect(lastCall?.[1]?.choice).toBeNull()
      expect(onFormSubmit).toHaveBeenCalledWith(expect.objectContaining({ choice: null }))
    })

    it.each([false, true])(
      'synchronously updates native form validity and requestSubmit in the same task when selected Radio disabled toggles (nativeButton=%s)',
      (nativeButton) => {
        const [bDisabled, setBDisabled] = createSignal(false)
        const submitted: Array<string | null> = []

        render(() => (
          <form
            data-testid="native-form"
            onSubmit={(event) => {
              event.preventDefault()
              const data = new FormData(event.currentTarget)
              submitted.push(data.get('choice') as string | null)
            }}
          >
            <RadioGroup name="choice" defaultValue="b" required>
              <Radio.Root
                value="a"
                aria-label="A"
                nativeButton={nativeButton}
                render={nativeButton ? (p) => <button {...p} /> : undefined}
              />
              <Radio.Root
                value="b"
                aria-label="B"
                disabled={bDisabled()}
                nativeButton={nativeButton}
                render={nativeButton ? (p) => <button {...p} /> : undefined}
              />
            </RadioGroup>
          </form>
        ))
        flush()

        const form = screen.getByTestId<HTMLFormElement>('native-form')
        expect(form.checkValidity()).toBe(true)

        // Disable selected item B -> must immediately invalidate in the same task after flush()
        setBDisabled(true)
        flush()
        expect(form.checkValidity()).toBe(false)
        form.requestSubmit()
        expect(submitted).toEqual([])

        // Re-enable selected item B -> must immediately restore validity in the same task after flush()
        setBDisabled(false)
        flush()
        expect(form.checkValidity()).toBe(true)
        form.requestSubmit()
        expect(submitted).toEqual(['b'])
      },
    )
  })

  describe('upstream edge cases', () => {
    it('lets a tabIndex prop override the disabled group tab index', () => {
      render(() => (
        <RadioGroup disabled>
          <Radio.Root value="a" tabindex={0} data-testid="a" />
        </RadioGroup>
      ))

      expect(screen.getByTestId('a').getAttribute('tabindex')).toBe('0')
    })

    it.each(['metaKey', 'ctrlKey', 'altKey', 'single'])(
      'does not select on refocus after an ignored arrow (%s)',
      (scenario) => {
        const onValueChange = vi.fn<() => void>()
        render(() => (
          <>
            <RadioGroup onValueChange={onValueChange}>
              <Radio.Root value="a" aria-label="A" />
              <Radio.Root value="b" aria-label="B" disabled={scenario === 'single'} />
            </RadioGroup>
            <button type="button">Outside</button>
          </>
        ))

        const radio = screen.getByRole('radio', { name: 'A' })
        radio.focus()
        fireEvent.keyDown(radio, {
          key: 'ArrowDown',
          ...(scenario === 'single' ? {} : { [scenario]: true }),
        })

        expect(document.activeElement).toBe(radio)
        expect(radio.getAttribute('aria-checked')).toBe('false')

        screen.getByRole('button', { name: 'Outside' }).focus()
        radio.focus()

        expect(radio.getAttribute('aria-checked')).toBe('false')
        expect(onValueChange).not.toHaveBeenCalled()
      },
    )
  })

  it('clears data-focused on synchronous programmatic blur -> focus -> blur', () => {
    render(() => (
      <div>
        <button type="button">Outside</button>
        <Field.Root>
          <RadioGroup data-testid="group" defaultValue="a">
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" />
          </RadioGroup>
        </Field.Root>
      </div>
    ))
    flush()

    const group = screen.getByTestId('group')
    const radioA = screen.getByRole('radio', { name: 'A' })
    const radioB = screen.getByRole('radio', { name: 'B' })
    const outside = screen.getByRole('button', { name: 'Outside' })

    radioA.focus()
    flush()
    expect(group.hasAttribute('data-focused')).toBe(true)

    // Synchronous departure -> re-entry -> departure before microtask flush
    outside.focus()
    radioB.focus()
    outside.focus()
    flush()

    expect(group.hasAttribute('data-focused')).toBe(false)
  })
})
