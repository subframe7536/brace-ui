import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Portal } from '@solidjs/web'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Checkbox } from '../checkbox'
import { Field } from '../field'
import { Fieldset } from '../fieldset'
import { Form } from '../form'
import { REASONS } from '../internals/reasons'

import { CheckboxGroup, CheckboxGroupDataAttributes } from './index'

describe('<CheckboxGroup />', () => {
  describe('rendering & attributes', () => {
    it('renders a div with role="group" by default', () => {
      render(() => (
        <CheckboxGroup data-testid="group">
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      const group = screen.getByTestId('group')
      expect(group.tagName).toBe('DIV')
      expect(group.getAttribute('role')).toBe('group')
    })

    it('forwards custom HTML attributes and data attributes', () => {
      render(() => (
        <CheckboxGroup data-testid="group" data-custom="hello" aria-label="Fruits">
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      const group = screen.getByTestId('group')
      expect(group.getAttribute('data-custom')).toBe('hello')
      expect(group.getAttribute('aria-label')).toBe('Fruits')
    })

    it('applies string class prop', () => {
      render(() => (
        <CheckboxGroup data-testid="group" class="custom-group">
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      expect(screen.getByTestId('group').className).toContain('custom-group')
    })

    it('applies function class prop receiving state', () => {
      const [isDisabled, setIsDisabled] = createSignal(false)
      render(() => (
        <CheckboxGroup
          data-testid="group"
          disabled={isDisabled()}
          class={(state) => (state.disabled ? 'is-disabled' : 'is-enabled')}
        >
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      const group = screen.getByTestId('group')
      expect(group.className).toContain('is-enabled')

      setIsDisabled(true)
      flush()
      expect(group.className).toContain('is-disabled')
    })

    it('applies object style prop', () => {
      render(() => (
        <CheckboxGroup data-testid="group" style={{ 'background-color': 'rgb(10, 20, 30)' }}>
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      expect(screen.getByTestId('group').style.backgroundColor).toBe('rgb(10, 20, 30)')
    })

    it('applies function style prop receiving state', () => {
      const [isDisabled, setIsDisabled] = createSignal(false)
      render(() => (
        <CheckboxGroup
          data-testid="group"
          disabled={isDisabled()}
          style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
        >
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      const group = screen.getByTestId('group')
      expect(group.style.opacity).toBe('1')

      setIsDisabled(true)
      flush()
      expect(group.style.opacity).toBe('0.5')
    })

    it('supports render prop as a function receiving props and state', () => {
      render(() => (
        <CheckboxGroup
          disabled
          render={(props, state) => (
            <section
              {...props}
              data-testid="custom-render"
              data-state-disabled={String(state.disabled)}
            />
          )}
        >
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      const group = screen.getByTestId('custom-render')
      expect(group.tagName).toBe('SECTION')
      expect(group.getAttribute('role')).toBe('group')
      expect(group.getAttribute('data-state-disabled')).toBe('true')
    })

    it('forwards ref callback to the root DOM element', () => {
      let element: HTMLDivElement | null = null
      render(() => (
        <CheckboxGroup
          data-testid="group"
          ref={(el) => {
            element = el
          }}
        >
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      expect(element).toBe(screen.getByTestId('group'))
    })

    it('respects explicit aria-labelledby and aria-describedby props', () => {
      render(() => (
        <div>
          <span id="custom-label">Custom Label</span>
          <span id="custom-desc">Custom Desc</span>
          <CheckboxGroup
            data-testid="group"
            aria-labelledby="custom-label"
            aria-describedby="custom-desc"
          >
            <Checkbox.Root value="a" aria-label="A" />
          </CheckboxGroup>
        </div>
      ))

      const group = screen.getByTestId('group')
      expect(group.getAttribute('aria-labelledby')).toBe('custom-label')
      expect(group.getAttribute('aria-describedby')).toBe('custom-desc')
    })
  })

  describe('prop: value', () => {
    it('checks checkboxes whose values are included in value prop', () => {
      render(() => (
        <CheckboxGroup value={['a', 'c']}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
          <Checkbox.Root value="c" aria-label="C" />
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'C' }).getAttribute('aria-checked')).toBe('true')
    })

    it('leaves all checkboxes unchecked when value is an empty array', () => {
      render(() => (
        <CheckboxGroup value={[]}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('false')
    })

    it('does not update checked state when value is controlled without onValueChange updating it', () => {
      render(() => (
        <CheckboxGroup value={['a']}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })

      fireEvent.click(boxB)
      expect(boxB.getAttribute('aria-checked')).toBe('false')

      fireEvent.click(boxA)
      expect(boxA.getAttribute('aria-checked')).toBe('true')
    })

    it('updates checked states reactively when controlled value prop changes', () => {
      const [val, setVal] = createSignal<Array<string>>(['a'])
      render(() => (
        <CheckboxGroup value={val()} onValueChange={setVal}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
          <Checkbox.Root value="c" aria-label="C" />
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('false')

      setVal(['b', 'c'])
      flush()
      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'C' }).getAttribute('aria-checked')).toBe('true')
    })

    it('supports controlled updates via user clicks', () => {
      function Controlled() {
        const [val, setVal] = createSignal<Array<string>>(['a'])
        return (
          <CheckboxGroup value={val()} onValueChange={setVal}>
            <Checkbox.Root value="a" aria-label="A" />
            <Checkbox.Root value="b" aria-label="B" />
          </CheckboxGroup>
        )
      }

      render(() => <Controlled />)
      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })

      fireEvent.click(boxB)
      expect(boxA.getAttribute('aria-checked')).toBe('true')
      expect(boxB.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(boxA)
      expect(boxA.getAttribute('aria-checked')).toBe('false')
      expect(boxB.getAttribute('aria-checked')).toBe('true')
    })

    it('ignores values in value prop that do not match any rendered checkbox', () => {
      render(() => (
        <CheckboxGroup value={['a', 'nonexistent']}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('false')
    })

    it('takes precedence over defaultValue when both are provided', () => {
      render(() => (
        <CheckboxGroup value={['b']} defaultValue={['a']}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
    })

    it('updates data-checked and data-unchecked attributes on children in controlled mode', () => {
      const [val, setVal] = createSignal<Array<string>>(['a'])
      render(() => (
        <CheckboxGroup value={val()} onValueChange={setVal}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })
      expect(boxA.hasAttribute('data-checked')).toBe(true)
      expect(boxB.hasAttribute('data-unchecked')).toBe(true)

      setVal(['b'])
      flush()
      expect(boxA.hasAttribute('data-unchecked')).toBe(true)
      expect(boxB.hasAttribute('data-checked')).toBe(true)
    })
  })

  describe('prop: defaultValue', () => {
    it('sets initially checked checkboxes from defaultValue', () => {
      render(() => (
        <CheckboxGroup defaultValue={['a', 'c']}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
          <Checkbox.Root value="c" aria-label="C" />
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'C' }).getAttribute('aria-checked')).toBe('true')
    })

    it('defaults to all unchecked when defaultValue is omitted', () => {
      render(() => (
        <CheckboxGroup>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('false')
    })

    it('allows toggling checkboxes freely in uncontrolled mode', () => {
      render(() => (
        <CheckboxGroup defaultValue={['a']}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })

      fireEvent.click(boxB)
      expect(boxA.getAttribute('aria-checked')).toBe('true')
      expect(boxB.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(boxA)
      expect(boxA.getAttribute('aria-checked')).toBe('false')
      expect(boxB.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(boxB)
      expect(boxA.getAttribute('aria-checked')).toBe('false')
      expect(boxB.getAttribute('aria-checked')).toBe('false')
    })

    it('does not mutate the defaultValue array passed by the caller', () => {
      const initial = ['a']
      render(() => (
        <CheckboxGroup defaultValue={initial}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'B' }))
      expect(initial).toEqual(['a'])
    })

    it('supports toggling all checkboxes on and off when starting from empty defaultValue', () => {
      render(() => (
        <CheckboxGroup defaultValue={[]}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })

      fireEvent.click(boxA)
      fireEvent.click(boxB)
      expect(boxA.getAttribute('aria-checked')).toBe('true')
      expect(boxB.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(boxA)
      fireEvent.click(boxB)
      expect(boxA.getAttribute('aria-checked')).toBe('false')
      expect(boxB.getAttribute('aria-checked')).toBe('false')
    })

    it('initializes parent checkbox as mixed when defaultValue is a proper subset of allValues', () => {
      render(() => (
        <CheckboxGroup defaultValue={['a']} allValues={['a', 'b', 'c']}>
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
          <Checkbox.Root value="c" aria-label="C" />
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'All' }).getAttribute('aria-checked')).toBe(
        'mixed',
      )
    })

    it('initializes parent checkbox as checked when defaultValue contains allValues', () => {
      render(() => (
        <CheckboxGroup defaultValue={['a', 'b']} allValues={['a', 'b']}>
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'All' }).getAttribute('aria-checked')).toBe(
        'true',
      )
    })
  })

  describe('prop: onValueChange', () => {
    it('calls onValueChange with the new array when checking a checkbox', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup defaultValue={['a']} onValueChange={handleValueChange}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'B' }))
      expect(handleValueChange).toHaveBeenCalledTimes(1)
      expect(handleValueChange.mock.calls[0]![0]).toEqual(['a', 'b'])
    })

    it('calls onValueChange with the new array when unchecking a checkbox', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup defaultValue={['a', 'b']} onValueChange={handleValueChange}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'A' }))
      expect(handleValueChange).toHaveBeenCalledTimes(1)
      expect(handleValueChange.mock.calls[0]![0]).toEqual(['b'])
    })

    it('passes eventDetails with reason "none" and native event', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup onValueChange={handleValueChange}>
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'A' }))
      expect(handleValueChange).toHaveBeenCalledTimes(1)
      const details = handleValueChange.mock.calls[0]![1] as CheckboxGroup.ChangeEventDetails
      expect(details.reason).toBe(REASONS.none)
      expect(details.event).toBeInstanceOf(Event)
      expect(details.isCanceled).toBe(false)
    })

    it('prevents uncontrolled state update when eventDetails.cancel() is called', () => {
      const handleValueChange = vi.fn<
        (next: Array<string>, details: CheckboxGroup.ChangeEventDetails) => void
      >((_next, details) => {
        details.cancel()
      })
      render(() => (
        <CheckboxGroup defaultValue={['a']} onValueChange={handleValueChange}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const boxB = screen.getByRole('checkbox', { name: 'B' })
      fireEvent.click(boxB)
      expect(handleValueChange).toHaveBeenCalledTimes(1)
      expect(boxB.getAttribute('aria-checked')).toBe('false')
    })

    it('supports selective cancel() in controlled mode', () => {
      function Controlled() {
        const [val, setVal] = createSignal<Array<string>>(['a'])
        return (
          <CheckboxGroup
            value={val()}
            onValueChange={(next, details) => {
              if (next.length === 0) {
                details.cancel()
                return
              }
              setVal(next)
            }}
          >
            <Checkbox.Root value="a" aria-label="A" />
            <Checkbox.Root value="b" aria-label="B" />
          </CheckboxGroup>
        )
      }

      render(() => <Controlled />)
      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })

      fireEvent.click(boxA)
      expect(boxA.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(boxB)
      expect(boxB.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(boxA)
      expect(boxA.getAttribute('aria-checked')).toBe('false')
      expect(boxB.getAttribute('aria-checked')).toBe('true')
    })

    it('is called when parent checkbox toggles all checkboxes', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup allValues={['a', 'b']} onValueChange={handleValueChange}>
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const parent = screen.getByRole('checkbox', { name: 'All' })
      fireEvent.click(parent)
      expect(handleValueChange).toHaveBeenCalledTimes(1)
      expect(handleValueChange.mock.calls[0]![0]).toEqual(['a', 'b'])

      fireEvent.click(parent)
      expect(handleValueChange).toHaveBeenCalledTimes(2)
      expect(handleValueChange.mock.calls[1]![0]).toEqual([])
    })

    it('is not called when clicking a disabled child checkbox', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup onValueChange={handleValueChange}>
          <Checkbox.Root value="a" disabled aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'A' }))
      expect(handleValueChange).not.toHaveBeenCalled()
    })

    it('is not called when clicking a readOnly child checkbox', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup defaultValue={['a']} onValueChange={handleValueChange}>
          <Checkbox.Root value="a" readOnly aria-label="A" />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'A' }))
      expect(handleValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
    })

    it('is called with a fresh array instance on every change', () => {
      const calls: Array<Array<string>> = []
      render(() => (
        <CheckboxGroup
          onValueChange={(next) => {
            calls.push(next)
          }}
        >
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'A' }))
      fireEvent.click(screen.getByRole('checkbox', { name: 'B' }))
      expect(calls).toHaveLength(2)
      expect(calls[0]).not.toBe(calls[1])
      expect(calls[0]).toEqual(['a'])
      expect(calls[1]).toEqual(['a', 'b'])
    })

    it('calls both child onCheckedChange and group onValueChange', () => {
      const order: Array<string> = []
      render(() => (
        <CheckboxGroup onValueChange={() => order.push('group')}>
          <Checkbox.Root value="a" aria-label="A" onCheckedChange={() => order.push('child')} />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'A' }))
      expect(order).toEqual(['child', 'group'])
    })
  })

  describe('prop: disabled', () => {
    it('sets data-disabled attribute on group when disabled is true', () => {
      render(() => (
        <CheckboxGroup disabled data-testid="group">
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      expect(screen.getByTestId('group').hasAttribute(CheckboxGroupDataAttributes.disabled)).toBe(
        true,
      )
    })

    it('omits data-disabled attribute when disabled is false or omitted', () => {
      render(() => (
        <CheckboxGroup data-testid="group">
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      expect(screen.getByTestId('group').hasAttribute(CheckboxGroupDataAttributes.disabled)).toBe(
        false,
      )
    })

    it('disables all child checkboxes when group is disabled', () => {
      render(() => (
        <CheckboxGroup disabled>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })
      expect(boxA.getAttribute('aria-disabled')).toBe('true')
      expect(boxB.getAttribute('aria-disabled')).toBe('true')
      expect(boxA.hasAttribute('data-disabled')).toBe(true)
      expect(boxB.hasAttribute('data-disabled')).toBe(true)
    })

    it('prevents user clicks from changing value when group is disabled', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup disabled defaultValue={['a']} onValueChange={handleValueChange}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'A' }))
      fireEvent.click(screen.getByRole('checkbox', { name: 'B' }))
      expect(handleValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('false')
    })

    it('disables parent checkbox when group is disabled', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup disabled allValues={['a', 'b']} onValueChange={handleValueChange}>
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const parent = screen.getByRole('checkbox', { name: 'All' })
      expect(parent.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(parent)
      expect(handleValueChange).not.toHaveBeenCalled()
    })

    it('disables child checkboxes reactively when disabled prop toggles', () => {
      const [isDisabled, setIsDisabled] = createSignal(false)
      render(() => (
        <CheckboxGroup disabled={isDisabled()} data-testid="group">
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      const group = screen.getByTestId('group')
      const boxA = screen.getByRole('checkbox', { name: 'A' })

      expect(group.hasAttribute('data-disabled')).toBe(false)
      expect(boxA.getAttribute('aria-disabled')).not.toBe('true')

      setIsDisabled(true)
      flush()
      expect(group.hasAttribute('data-disabled')).toBe(true)
      expect(boxA.getAttribute('aria-disabled')).toBe('true')

      setIsDisabled(false)
      flush()
      expect(group.hasAttribute('data-disabled')).toBe(false)
      expect(boxA.getAttribute('aria-disabled')).not.toBe('true')
    })

    it('inherits disabled state from Field.Root', () => {
      render(() => (
        <Field.Root disabled>
          <CheckboxGroup data-testid="group">
            <Checkbox.Root value="a" aria-label="A" />
          </CheckboxGroup>
        </Field.Root>
      ))

      expect(screen.getByTestId('group').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-disabled')).toBe('true')
    })

    it('inherits disabled state from Fieldset.Root', () => {
      render(() => (
        <Fieldset.Root disabled>
          <CheckboxGroup data-testid="group">
            <Checkbox.Root value="a" aria-label="A" />
          </CheckboxGroup>
        </Fieldset.Root>
      ))

      expect(screen.getByTestId('group').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-disabled')).toBe('true')
    })

    it('allows individual child disabled while keeping other children enabled', () => {
      render(() => (
        <CheckboxGroup>
          <Checkbox.Root value="a" disabled aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })
      expect(boxA.getAttribute('aria-disabled')).toBe('true')
      expect(boxB.getAttribute('aria-disabled')).not.toBe('true')

      fireEvent.click(boxA)
      fireEvent.click(boxB)
      expect(boxA.getAttribute('aria-checked')).toBe('false')
      expect(boxB.getAttribute('aria-checked')).toBe('true')
    })

    it('keeps child disabled even when child sets disabled={false} inside disabled group', () => {
      render(() => (
        <CheckboxGroup disabled>
          <Checkbox.Root value="a" disabled={false} aria-label="A" />
        </CheckboxGroup>
      ))

      const boxA = screen.getByRole('checkbox', { name: 'A' })
      expect(boxA.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(boxA)
      expect(boxA.getAttribute('aria-checked')).toBe('false')
    })
  })

  describe('prop: id', () => {
    it('sets the id attribute on the root element when provided', () => {
      render(() => (
        <CheckboxGroup id="fruits-group" data-testid="group">
          <Checkbox.Root value="apple" aria-label="Apple" />
        </CheckboxGroup>
      ))

      expect(screen.getByTestId('group').id).toBe('fruits-group')
    })

    it('does not set an id attribute when id prop is omitted', () => {
      render(() => (
        <CheckboxGroup data-testid="group">
          <Checkbox.Root value="apple" aria-label="Apple" />
        </CheckboxGroup>
      ))

      expect(screen.getByTestId('group').getAttribute('id')).toBeNull()
    })

    it('updates the id attribute reactively when id prop changes', () => {
      const [groupId, setGroupId] = createSignal('group-1')
      render(() => (
        <CheckboxGroup id={groupId()} data-testid="group">
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      const group = screen.getByTestId('group')
      expect(group.id).toBe('group-1')

      setGroupId('group-2')
      flush()
      expect(group.id).toBe('group-2')
    })

    it('preserves child checkbox ids independently from group id', () => {
      render(() => (
        <CheckboxGroup id="my-group" data-testid="group">
          <Checkbox.Root id="child-a" value="a" aria-label="A" />
          <Checkbox.Root id="child-b" value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const { container } = { container: screen.getByTestId('group') }
      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })
      expect(container.id).toBe('my-group')
      expect(container.querySelector('#child-a')).toBeTruthy()
      expect(container.querySelector('#child-b')).toBeTruthy()
      expect(boxA.id).not.toBe('my-group')
      expect(boxB.id).not.toBe('my-group')
      expect(boxA.id).not.toBe('child-a')
      expect(boxB.id).not.toBe('child-b')
    })
  })

  describe('parent checkbox integration', () => {
    it('coordinates parent checkbox (mixed -> on -> off -> mixed) and aria-controls', () => {
      render(() => (
        <CheckboxGroup defaultValue={['a']} allValues={['a', 'b']}>
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root id="opt-a" value="a" aria-label="A" />
          <Checkbox.Root id="opt-b" value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const parent = screen.getByRole('checkbox', { name: 'All' })
      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })

      expect(parent.getAttribute('aria-checked')).toBe('mixed')
      expect(parent.getAttribute('aria-controls')).toBe(`${boxA.id} ${boxB.id}`)

      fireEvent.click(parent)
      expect(parent.getAttribute('aria-checked')).toBe('true')
      expect(boxA.getAttribute('aria-checked')).toBe('true')
      expect(boxB.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(parent)
      expect(parent.getAttribute('aria-checked')).toBe('false')
      expect(boxA.getAttribute('aria-checked')).toBe('false')
      expect(boxB.getAttribute('aria-checked')).toBe('false')

      fireEvent.click(parent)
      expect(parent.getAttribute('aria-checked')).toBe('mixed')
      expect(boxA.getAttribute('aria-checked')).toBe('true')
      expect(boxB.getAttribute('aria-checked')).toBe('false')
    })

    it('toggles all children on and off when starting from empty state', () => {
      render(() => (
        <CheckboxGroup allValues={['a', 'b', 'c']}>
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
          <Checkbox.Root value="c" aria-label="C" />
        </CheckboxGroup>
      ))

      const parent = screen.getByRole('checkbox', { name: 'All' })
      expect(parent.getAttribute('aria-checked')).toBe('false')

      fireEvent.click(parent)
      expect(parent.getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'C' }).getAttribute('aria-checked')).toBe('true')

      fireEvent.click(parent)
      expect(parent.getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('false')
      expect(screen.getByRole('checkbox', { name: 'C' }).getAttribute('aria-checked')).toBe('false')
    })

    it('supports controlled group with parent checkbox', () => {
      function ControlledParent() {
        const [val, setVal] = createSignal<Array<string>>([])
        return (
          <CheckboxGroup value={val()} onValueChange={setVal} allValues={['a', 'b']}>
            <Checkbox.Root parent aria-label="All" />
            <Checkbox.Root value="a" aria-label="A" />
            <Checkbox.Root value="b" aria-label="B" />
          </CheckboxGroup>
        )
      }

      render(() => <ControlledParent />)
      const parent = screen.getByRole('checkbox', { name: 'All' })
      fireEvent.click(parent)
      expect(parent.getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('field integration', () => {
    it('associates Field.Label with CheckboxGroup via aria-labelledby', () => {
      render(() => (
        <Field.Root>
          <Field.Label data-testid="label">Toppings</Field.Label>
          <CheckboxGroup data-testid="group">
            <Checkbox.Root value="cheese" aria-label="Cheese" />
          </CheckboxGroup>
        </Field.Root>
      ))

      const label = screen.getByTestId('label')
      const group = screen.getByTestId('group')
      expect(label.id).toBeTruthy()
      expect(group.getAttribute('aria-labelledby')).toBe(label.id)
    })

    it('associates Field.Description with CheckboxGroup via aria-describedby', () => {
      render(() => (
        <Field.Root>
          <Field.Description data-testid="desc">Pick your toppings</Field.Description>
          <CheckboxGroup data-testid="group">
            <Checkbox.Root value="cheese" aria-label="Cheese" />
          </CheckboxGroup>
        </Field.Root>
      ))

      const desc = screen.getByTestId('desc')
      const group = screen.getByTestId('group')
      expect(desc.id).toBeTruthy()
      expect(group.getAttribute('aria-describedby')).toContain(desc.id)
    })

    it('merges external aria-describedby with Field.Description id', () => {
      render(() => (
        <Field.Root>
          <span id="ext-desc">Extra</span>
          <Field.Description data-testid="desc">Field desc</Field.Description>
          <CheckboxGroup data-testid="group" aria-describedby="ext-desc">
            <Checkbox.Root value="cheese" aria-label="Cheese" />
          </CheckboxGroup>
        </Field.Root>
      ))

      const desc = screen.getByTestId('desc')
      const describedBy = screen.getByTestId('group').getAttribute('aria-describedby') ?? ''
      expect(describedBy).toContain('ext-desc')
      expect(describedBy).toContain(desc.id)
    })

    it('sets data-filled when at least one checkbox is checked and clears when empty', () => {
      render(() => (
        <Field.Root>
          <CheckboxGroup data-testid="group">
            <Checkbox.Root value="a" aria-label="A" />
            <Checkbox.Root value="b" aria-label="B" />
          </CheckboxGroup>
        </Field.Root>
      ))

      const group = screen.getByTestId('group')
      expect(group.hasAttribute('data-filled')).toBe(false)

      const boxA = screen.getByRole('checkbox', { name: 'A' })
      fireEvent.click(boxA)
      flush()
      expect(group.hasAttribute('data-filled')).toBe(true)

      fireEvent.click(boxA)
      flush()
      expect(group.hasAttribute('data-filled')).toBe(false)
    })

    it('sets data-filled initially when defaultValue is non-empty', () => {
      render(() => (
        <Field.Root>
          <CheckboxGroup defaultValue={['a']} data-testid="group">
            <Checkbox.Root value="a" aria-label="A" />
          </CheckboxGroup>
        </Field.Root>
      ))

      flush()
      expect(screen.getByTestId('group').hasAttribute('data-filled')).toBe(true)
    })

    it('sets data-dirty when value changes from initial value and clears when restored', () => {
      render(() => (
        <Field.Root>
          <CheckboxGroup defaultValue={[]} data-testid="group">
            <Checkbox.Root value="a" aria-label="A" />
          </CheckboxGroup>
        </Field.Root>
      ))

      const group = screen.getByTestId('group')
      const boxA = screen.getByRole('checkbox', { name: 'A' })
      expect(group.hasAttribute('data-dirty')).toBe(false)

      fireEvent.click(boxA)
      flush()
      expect(group.hasAttribute('data-dirty')).toBe(true)

      fireEvent.click(boxA)
      flush()
      expect(group.hasAttribute('data-dirty')).toBe(false)
    })

    it('sets data-touched on blur and data-focused on focus/blur', () => {
      render(() => (
        <Field.Root>
          <CheckboxGroup data-testid="group">
            <Checkbox.Root value="a" aria-label="A" />
          </CheckboxGroup>
        </Field.Root>
      ))

      const group = screen.getByTestId('group')
      const boxA = screen.getByRole('checkbox', { name: 'A' })

      expect(group.hasAttribute('data-touched')).toBe(false)
      expect(group.hasAttribute('data-focused')).toBe(false)

      fireEvent.focus(boxA)
      flush()
      expect(group.hasAttribute('data-focused')).toBe(true)

      fireEvent.blur(boxA)
      flush()
      expect(group.hasAttribute('data-focused')).toBe(false)
      expect(group.hasAttribute('data-touched')).toBe(true)
    })

    it('reflects Field.Root invalid prop with data-invalid', () => {
      render(() => (
        <Field.Root invalid>
          <CheckboxGroup data-testid="group">
            <Checkbox.Root value="a" aria-label="A" />
          </CheckboxGroup>
        </Field.Root>
      ))

      const group = screen.getByTestId('group')
      expect(group.hasAttribute('data-invalid')).toBe(true)
      expect(group.hasAttribute('data-valid')).toBe(false)
    })

    it('validates via Field.Root validate prop on change when validationMode="onChange"', () => {
      render(() => (
        <Field.Root
          name="fruits"
          validationMode="onChange"
          validate={(value) => {
            const arr = Array.isArray(value) ? value : []
            return arr.length < 2 ? 'Select at least 2 fruits' : null
          }}
        >
          <CheckboxGroup data-testid="group">
            <Checkbox.Root value="apple" aria-label="Apple" />
            <Checkbox.Root value="banana" aria-label="Banana" />
          </CheckboxGroup>
          <Field.Error data-testid="error" />
        </Field.Root>
      ))

      const group = screen.getByTestId('group')
      fireEvent.click(screen.getByRole('checkbox', { name: 'Apple' }))
      flush()
      expect(group.hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('error').textContent).toBe('Select at least 2 fruits')

      fireEvent.click(screen.getByRole('checkbox', { name: 'Banana' }))
      flush()
      expect(group.hasAttribute('data-valid')).toBe(true)
      expect(group.hasAttribute('data-invalid')).toBe(false)
      expect(screen.queryByTestId('error')).toBeNull()
    })

    it('validates via Field.Root validate prop on blur when validationMode="onBlur"', () => {
      render(() => (
        <Field.Root
          name="fruits"
          validationMode="onBlur"
          validate={(value) => {
            const arr = Array.isArray(value) ? value : []
            return arr.length === 0 ? 'Required' : null
          }}
        >
          <CheckboxGroup data-testid="group">
            <Checkbox.Root value="apple" aria-label="Apple" />
          </CheckboxGroup>
          <Field.Error data-testid="error" />
        </Field.Root>
      ))

      const box = screen.getByRole('checkbox', { name: 'Apple' })
      fireEvent.focus(box)
      fireEvent.blur(box)
      flush()
      expect(screen.getByTestId('error').textContent).toBe('Required')
    })

    it('passes validity state to Field.Validity', () => {
      render(() => (
        <Field.Root
          name="fruits"
          validationMode="onChange"
          validate={(value) => (Array.isArray(value) && value.length > 0 ? null : 'Pick one')}
        >
          <CheckboxGroup>
            <Checkbox.Root value="apple" aria-label="Apple" />
          </CheckboxGroup>
          <Field.Validity>
            {(state) => <span data-testid="validity">{String(state.validity.valid)}</span>}
          </Field.Validity>
        </Field.Root>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'Apple' }))
      flush()
      expect(screen.getByTestId('validity').textContent).toBe('true')

      fireEvent.click(screen.getByRole('checkbox', { name: 'Apple' }))
      flush()
      expect(screen.getByTestId('validity').textContent).toBe('false')
    })

    it('does not override explicit aria-labelledby with Field.Label id', () => {
      render(() => (
        <Field.Root>
          <span id="explicit-label">Explicit</span>
          <Field.Label>Field Label</Field.Label>
          <CheckboxGroup data-testid="group" aria-labelledby="explicit-label">
            <Checkbox.Root value="a" aria-label="A" />
          </CheckboxGroup>
        </Field.Root>
      ))

      expect(screen.getByTestId('group').getAttribute('aria-labelledby')).toBe('explicit-label')
    })
  })

  describe('form integration', () => {
    it('preserves uncontrolled CheckboxGroup managed state on form reset', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form data-testid="form">
          <Field.Root name="fruits">
            <CheckboxGroup defaultValue={['apple']} onValueChange={onValueChange}>
              <Checkbox.Root value="apple" aria-label="Apple" />
              <Checkbox.Root value="pear" aria-label="Pear" />
            </CheckboxGroup>
          </Field.Root>
        </Form>
      ))

      const apple = screen.getByRole('checkbox', { name: 'Apple' })
      const pear = screen.getByRole('checkbox', { name: 'Pear' })

      fireEvent.click(pear)
      fireEvent.click(apple)
      expect(apple.getAttribute('aria-checked')).toBe('false')
      expect(pear.getAttribute('aria-checked')).toBe('true')
      onValueChange.mockClear()

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()
      expect(apple.getAttribute('aria-checked')).toBe('false')
      expect(pear.getAttribute('aria-checked')).toBe('true')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('preserves uncontrolled CheckboxGroup managed state when defaultValue is omitted on form reset', () => {
      render(() => (
        <Form data-testid="form">
          <CheckboxGroup>
            <Checkbox.Root value="apple" aria-label="Apple" />
            <Checkbox.Root value="pear" aria-label="Pear" />
          </CheckboxGroup>
        </Form>
      ))

      const apple = screen.getByRole('checkbox', { name: 'Apple' })
      fireEvent.click(apple)
      expect(apple.getAttribute('aria-checked')).toBe('true')

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()
      expect(apple.getAttribute('aria-checked')).toBe('true')
    })

    it('does not reset controlled CheckboxGroup on form reset', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form data-testid="form">
          <CheckboxGroup value={['apple']} onValueChange={handleValueChange}>
            <Checkbox.Root value="apple" aria-label="Apple" />
            <Checkbox.Root value="pear" aria-label="Pear" />
          </CheckboxGroup>
        </Form>
      ))

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()
      expect(handleValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('checkbox', { name: 'Apple' }).getAttribute('aria-checked')).toBe(
        'true',
      )
    })

    it('allows canceling form reset via eventDetails.cancel() in onValueChange', () => {
      render(() => (
        <Form data-testid="form">
          <CheckboxGroup
            defaultValue={['apple']}
            onValueChange={(_next, details) => {
              if (details.event.type === 'reset') {
                details.cancel()
              }
            }}
          >
            <Checkbox.Root value="apple" aria-label="Apple" />
            <Checkbox.Root value="pear" aria-label="Pear" />
          </CheckboxGroup>
        </Form>
      ))

      const pear = screen.getByRole('checkbox', { name: 'Pear' })
      fireEvent.click(pear)
      expect(pear.getAttribute('aria-checked')).toBe('true')

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()
      expect(pear.getAttribute('aria-checked')).toBe('true')
    })

    it('submits checked values through Form onFormSubmit', () => {
      const handleFormSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onFormSubmit={handleFormSubmit}>
          <Field.Root name="fruits">
            <CheckboxGroup defaultValue={['apple']}>
              <Checkbox.Root value="apple" aria-label="Apple" />
              <Checkbox.Root value="banana" aria-label="Banana" />
              <Checkbox.Root value="cherry" aria-label="Cherry" />
            </CheckboxGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'Cherry' }))
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()

      expect(handleFormSubmit).toHaveBeenCalledTimes(1)
      expect(handleFormSubmit.mock.calls[0]![0]).toEqual({ fruits: ['apple', 'cherry'] })
    })

    it('excludes disabled child checkboxes from Form onFormSubmit values', () => {
      const handleFormSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onFormSubmit={handleFormSubmit}>
          <Field.Root name="fruits">
            <CheckboxGroup defaultValue={['apple', 'banana']}>
              <Checkbox.Root value="apple" disabled aria-label="Apple" />
              <Checkbox.Root value="banana" aria-label="Banana" />
            </CheckboxGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()

      expect(handleFormSubmit).toHaveBeenCalledTimes(1)
      expect(handleFormSubmit.mock.calls[0]![0]).toEqual({ fruits: ['banana'] })
    })

    it('clears Form server errors when checkbox group value changes', () => {
      const [errors, setErrors] = createSignal<Record<string, string | Array<string>>>({
        fruits: 'Server error on fruits',
      })

      render(() => (
        <Form errors={errors()} onClearErrors={setErrors}>
          <Field.Root name="fruits">
            <CheckboxGroup data-testid="group">
              <Checkbox.Root value="apple" aria-label="Apple" />
            </CheckboxGroup>
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>
      ))

      flush()
      expect(screen.getByTestId('error').textContent).toBe('Server error on fruits')

      fireEvent.click(screen.getByRole('checkbox', { name: 'Apple' }))
      flush()
      expect(screen.queryByTestId('error')).toBeNull()
    })

    it('blocks Form submission when Field.Root validation fails', () => {
      const handleFormSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onFormSubmit={handleFormSubmit}>
          <Field.Root
            name="fruits"
            validate={(val) => (Array.isArray(val) && val.length > 0 ? null : 'Pick at least one')}
          >
            <CheckboxGroup>
              <Checkbox.Root value="apple" aria-label="Apple" />
            </CheckboxGroup>
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()
      expect(handleFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('error').textContent).toBe('Pick at least one')

      fireEvent.click(screen.getByRole('checkbox', { name: 'Apple' }))
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()
      expect(handleFormSubmit).toHaveBeenCalledTimes(1)
    })

    it('unregisters field control when disabled', () => {
      const handleFormSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onFormSubmit={handleFormSubmit}>
          <Field.Root name="fruits">
            <CheckboxGroup disabled defaultValue={['apple']}>
              <Checkbox.Root value="apple" aria-label="Apple" />
            </CheckboxGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()
      expect(handleFormSubmit).toHaveBeenCalledTimes(1)
      expect(handleFormSubmit.mock.calls[0]![0]).toEqual({})
    })
  })

  describe('keyboard & label interactions', () => {
    it('toggles checkbox inside group when pressing Space key', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup onValueChange={handleValueChange}>
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      const boxA = screen.getByRole('checkbox', { name: 'A' })
      boxA.focus()
      fireEvent.keyDown(boxA, { key: ' ' })
      fireEvent.keyUp(boxA, { key: ' ' })
      expect(boxA.getAttribute('aria-checked')).toBe('true')
      expect(handleValueChange).toHaveBeenCalled()
    })

    it('toggles checkbox when clicking an associated wrapping label', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup onValueChange={handleValueChange}>
          <label>
            <Checkbox.Root value="apple" />
            Apple
          </label>
          <label>
            <Checkbox.Root value="banana" />
            Banana
          </label>
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByText('Apple'))
      expect(handleValueChange).toHaveBeenCalledTimes(1)
      expect(handleValueChange.mock.calls[0]![0]).toEqual(['apple'])

      fireEvent.click(screen.getByText('Banana'))
      expect(handleValueChange).toHaveBeenCalledTimes(2)
      expect(handleValueChange.mock.calls[1]![0]).toEqual(['apple', 'banana'])
    })

    it('renders hidden native checkbox inputs inside the group with matching checked states', () => {
      const { container } = render(() => (
        <CheckboxGroup defaultValue={['a']}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const inputs = Array.from(
        container.querySelectorAll('input[type="checkbox"]'),
      ) as Array<HTMLInputElement>
      expect(inputs).toHaveLength(2)
      expect(inputs[0]!.checked).toBe(true)
      expect(inputs[1]!.checked).toBe(false)

      fireEvent.click(screen.getByRole('checkbox', { name: 'B' }))
      expect(inputs[1]!.checked).toBe(true)
    })

    it('propagates Field.Root name to child checkbox hidden inputs', () => {
      const { container } = render(() => (
        <Field.Root name="toppings">
          <CheckboxGroup defaultValue={['cheese']}>
            <Checkbox.Root value="cheese" aria-label="Cheese" />
            <Checkbox.Root value="olives" aria-label="Olives" />
          </CheckboxGroup>
        </Field.Root>
      ))

      const inputs = Array.from(
        container.querySelectorAll('input[type="checkbox"]'),
      ) as Array<HTMLInputElement>
      expect(inputs[0]!.name).toBe('toppings')
      expect(inputs[1]!.name).toBe('toppings')
    })

    it('supports multiple independent CheckboxGroup instances on the same page', () => {
      render(() => (
        <div>
          <CheckboxGroup defaultValue={['a']}>
            <Checkbox.Root value="a" aria-label="Group 1 A" />
            <Checkbox.Root value="b" aria-label="Group 1 B" />
          </CheckboxGroup>
          <CheckboxGroup defaultValue={['b']}>
            <Checkbox.Root value="a" aria-label="Group 2 A" />
            <Checkbox.Root value="b" aria-label="Group 2 B" />
          </CheckboxGroup>
        </div>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'Group 1 B' }))
      expect(screen.getByRole('checkbox', { name: 'Group 1 B' }).getAttribute('aria-checked')).toBe(
        'true',
      )
      expect(screen.getByRole('checkbox', { name: 'Group 2 A' }).getAttribute('aria-checked')).toBe(
        'false',
      )
      expect(screen.getByRole('checkbox', { name: 'Group 2 B' }).getAttribute('aria-checked')).toBe(
        'true',
      )
    })

    it('renders Checkbox.Indicator only when corresponding checkbox in group is checked', () => {
      render(() => (
        <CheckboxGroup defaultValue={['a']}>
          <Checkbox.Root value="a" aria-label="A">
            <Checkbox.Indicator data-testid="ind-a">✓</Checkbox.Indicator>
          </Checkbox.Root>
          <Checkbox.Root value="b" aria-label="B">
            <Checkbox.Indicator data-testid="ind-b">✓</Checkbox.Indicator>
          </Checkbox.Root>
        </CheckboxGroup>
      ))

      expect(screen.queryByTestId('ind-a')).not.toBeNull()
      expect(screen.queryByTestId('ind-b')).toBeNull()

      fireEvent.click(screen.getByRole('checkbox', { name: 'B' }))
      expect(screen.queryByTestId('ind-b')).not.toBeNull()

      fireEvent.click(screen.getByRole('checkbox', { name: 'A' }))
      expect(screen.queryByTestId('ind-a')).toBeNull()
    })

    it('handles empty group with no children without throwing', () => {
      render(() => <CheckboxGroup data-testid="empty-group" />)
      const group = screen.getByTestId('empty-group')
      expect(group.getAttribute('role')).toBe('group')
      expect(group.children.length).toBe(0)
    })

    it('supports nested CheckboxGroup with independent state', () => {
      render(() => (
        <CheckboxGroup defaultValue={['outer-a']}>
          <Checkbox.Root value="outer-a" aria-label="Outer A" />
          <CheckboxGroup defaultValue={['inner-b']}>
            <Checkbox.Root value="inner-a" aria-label="Inner A" />
            <Checkbox.Root value="inner-b" aria-label="Inner B" />
          </CheckboxGroup>
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'Outer A' }).getAttribute('aria-checked')).toBe(
        'true',
      )
      expect(screen.getByRole('checkbox', { name: 'Inner A' }).getAttribute('aria-checked')).toBe(
        'false',
      )
      expect(screen.getByRole('checkbox', { name: 'Inner B' }).getAttribute('aria-checked')).toBe(
        'true',
      )

      fireEvent.click(screen.getByRole('checkbox', { name: 'Inner A' }))
      expect(screen.getByRole('checkbox', { name: 'Inner A' }).getAttribute('aria-checked')).toBe(
        'true',
      )
      expect(screen.getByRole('checkbox', { name: 'Outer A' }).getAttribute('aria-checked')).toBe(
        'true',
      )
    })

    it('handles clicking the same checkbox multiple times in sequence', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup onValueChange={handleValueChange}>
          <Checkbox.Root value="a" aria-label="A" />
        </CheckboxGroup>
      ))

      const boxA = screen.getByRole('checkbox', { name: 'A' })
      fireEvent.click(boxA)
      fireEvent.click(boxA)
      fireEvent.click(boxA)

      expect(handleValueChange).toHaveBeenCalledTimes(3)
      expect(handleValueChange.mock.calls[0]![0]).toEqual(['a'])
      expect(handleValueChange.mock.calls[1]![0]).toEqual([])
      expect(handleValueChange.mock.calls[2]![0]).toEqual(['a'])
      expect(boxA.getAttribute('aria-checked')).toBe('true')
    })

    it('keeps unchecked checkboxes unaffected when another checkbox in the group is toggled', () => {
      render(() => (
        <CheckboxGroup defaultValue={['a']}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
          <Checkbox.Root value="c" aria-label="C" />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'B' }))
      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
      expect(screen.getByRole('checkbox', { name: 'C' }).getAttribute('aria-checked')).toBe('false')
    })

    it('unmounts cleanly inside Field.Root without throwing', () => {
      const { unmount } = render(() => (
        <Field.Root name="fruits">
          <CheckboxGroup defaultValue={['a']}>
            <Checkbox.Root value="a" aria-label="A" />
          </CheckboxGroup>
        </Field.Root>
      ))

      expect(() => unmount()).not.toThrow()
    })

    it('does not add duplicate entries if controlled value already contains toggled value', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup value={['a']} onValueChange={handleValueChange}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      fireEvent.click(screen.getByRole('checkbox', { name: 'B' }))
      expect(handleValueChange).toHaveBeenCalledTimes(1)
      expect(handleValueChange.mock.calls[0]![0]).toEqual(['a', 'b'])
    })

    it('sets data-valid on group after successful validation on submit', () => {
      render(() => (
        <Form>
          <Field.Root
            name="fruits"
            validate={(val) => (Array.isArray(val) && val.length > 0 ? null : 'Required')}
          >
            <CheckboxGroup defaultValue={['apple']} data-testid="group">
              <Checkbox.Root value="apple" aria-label="Apple" />
            </CheckboxGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()
      expect(screen.getByTestId('group').hasAttribute('data-valid')).toBe(true)
    })

    it('passes Field.Root state flags (filled, dirty, touched, focused) to class callback', () => {
      render(() => (
        <Field.Root>
          <CheckboxGroup
            data-testid="group"
            class={(state) =>
              [
                state.filled ? 'filled' : 'empty',
                state.dirty ? 'dirty' : 'clean',
                state.touched ? 'touched' : 'untouched',
              ].join(' ')
            }
          >
            <Checkbox.Root value="a" aria-label="A" />
          </CheckboxGroup>
        </Field.Root>
      ))

      const group = screen.getByTestId('group')
      const boxA = screen.getByRole('checkbox', { name: 'A' })
      expect(group.className).toBe('empty clean untouched')

      fireEvent.click(boxA)
      fireEvent.focus(boxA)
      fireEvent.blur(boxA)
      flush()
      expect(group.className).toBe('filled dirty touched')
    })

    it('supports Fieldset.Legend alongside CheckboxGroup', () => {
      render(() => (
        <Fieldset.Root>
          <Fieldset.Legend>Select options</Fieldset.Legend>
          <CheckboxGroup data-testid="group">
            <Checkbox.Root value="a" aria-label="A" />
            <Checkbox.Root value="b" aria-label="B" />
          </CheckboxGroup>
        </Fieldset.Root>
      ))

      expect(screen.getByText('Select options')).toBeTruthy()
      expect(screen.getByTestId('group').getAttribute('role')).toBe('group')
    })
  })

  describe('audit regressions (E8)', () => {
    it('passes logical value to validate 1st arg and eligible formValues to 2nd arg when selected item is disabled', () => {
      const validate = vi.fn<(val: unknown, formValues: Record<string, unknown>) => string | null>(
        (_val, formValues) =>
          Array.isArray(formValues.fruits) && formValues.fruits.length > 0
            ? null
            : 'Pick at least one',
      )
      const onFormSubmit = vi.fn<() => void>()
      const { container } = render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="fruits" validate={validate}>
            <CheckboxGroup defaultValue={['apple']}>
              <Checkbox.Root value="apple" disabled aria-label="Apple" />
              <Checkbox.Root value="pear" aria-label="Pear" />
            </CheckboxGroup>
            <Field.Error data-testid="err" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const form = container.querySelector('form') as HTMLFormElement
      fireEvent.submit(form)
      flush()

      expect(validate).toHaveBeenCalledWith(['apple'], expect.objectContaining({ fruits: [] }))
      expect(screen.getByTestId('err').textContent).toBe('Pick at least one')
      expect(onFormSubmit).not.toHaveBeenCalled()
    })

    it('blocks submit for unnamed Field + CheckboxGroup with unchecked required child without adding payload key', () => {
      const onFormSubmit = vi.fn<() => void>()
      const { container } = render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root>
            <CheckboxGroup>
              <Checkbox.Root value="agree" required aria-label="Agree" />
            </CheckboxGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const form = container.querySelector('form') as HTMLFormElement
      fireEvent.submit(form)
      flush()
      expect(onFormSubmit).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('checkbox', { name: 'Agree' }))
      flush()
      fireEvent.submit(form)
      flush()
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit).toHaveBeenCalledWith({}, expect.anything())
    })

    it('passes logical selection to validate 1st arg and eligible formValues to 2nd arg across change, blur, and submit (E8)', () => {
      const validateBlur = vi.fn<
        (val: unknown, formValues: Record<string, unknown>) => string | null
      >((_val, formValues) =>
        Array.isArray(formValues.blurGroup) && formValues.blurGroup.length > 0
          ? null
          : 'Pick at least one',
      )
      const validateChange = vi.fn<
        (val: unknown, formValues: Record<string, unknown>) => string | null
      >((_val, formValues) =>
        Array.isArray(formValues.changeGroup) && formValues.changeGroup.length > 0
          ? null
          : 'Pick at least one',
      )
      const onFormSubmit = vi.fn<(values: Record<string, unknown>) => void>()

      const { container } = render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="blurGroup" validationMode="onBlur" validate={validateBlur}>
            <CheckboxGroup defaultValue={['disabled-child', 'disabled-fs']}>
              <Checkbox.Root value="disabled-child" disabled aria-label="Disabled Child" />
              <fieldset disabled>
                <Checkbox.Root value="disabled-fs" aria-label="Disabled Fieldset" />
              </fieldset>
              <Checkbox.Root value="enabled-blur" aria-label="Enabled Blur" />
            </CheckboxGroup>
            <Field.Error data-testid="blur-error" />
          </Field.Root>
          <Field.Root name="changeGroup" validationMode="onChange" validate={validateChange}>
            <CheckboxGroup defaultValue={['disabled-change']}>
              <Checkbox.Root value="disabled-change" disabled aria-label="Disabled Change" />
              <Checkbox.Root value="enabled-change" aria-label="Enabled Change" />
            </CheckboxGroup>
            <Field.Error data-testid="change-error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      // Blur on enabled child passes logical selection as 1st arg and eligible [] in formValues
      const enabledBlur = screen.getByRole('checkbox', { name: 'Enabled Blur' })
      fireEvent.focus(enabledBlur)
      fireEvent.blur(enabledBlur)
      flush()
      expect(validateBlur).toHaveBeenLastCalledWith(
        ['disabled-child', 'disabled-fs'],
        expect.objectContaining({ blurGroup: [], changeGroup: [] }),
      )
      expect(screen.getByTestId('blur-error').textContent).toBe('Pick at least one')

      // Change on enabled child passes logical selection as 1st arg and eligible projection in formValues
      const enabledChange = screen.getByRole('checkbox', { name: 'Enabled Change' })
      fireEvent.click(enabledChange)
      flush()
      expect(validateChange).toHaveBeenLastCalledWith(
        ['disabled-change', 'enabled-change'],
        expect.objectContaining({ changeGroup: ['enabled-change'] }),
      )
      expect(screen.queryByTestId('change-error')).toBeNull()

      fireEvent.click(enabledChange)
      flush()
      expect(validateChange).toHaveBeenLastCalledWith(
        ['disabled-change'],
        expect.objectContaining({ changeGroup: [] }),
      )
      expect(screen.getByTestId('change-error').textContent).toBe('Pick at least one')

      // Submit blocked when only disabled choices are checked
      const form = container.querySelector('form') as HTMLFormElement
      fireEvent.submit(form)
      flush()
      expect(onFormSubmit).not.toHaveBeenCalled()

      // Negative control: checking normal enabled choices passes validation and submits eligible values
      fireEvent.click(enabledBlur)
      fireEvent.click(enabledChange)
      flush()
      fireEvent.submit(form)
      flush()
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit).toHaveBeenCalledWith(
        { blurGroup: ['enabled-blur'], changeGroup: ['enabled-change'] },
        expect.anything(),
      )
    })

    it('clears dirty on return to raw defaults [blocked, ok] after enabling group while keeping eligible projection for submit/validation (E8)', () => {
      const [groupDisabled, setGroupDisabled] = createSignal(true)
      const onFormSubmit = vi.fn<(values: Record<string, unknown>) => void>()
      const validate = vi.fn<(val: unknown) => string | null>(() => null)

      const { container } = render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="items" data-testid="items-field" validate={validate}>
            <CheckboxGroup defaultValue={['blocked', 'ok']} disabled={groupDisabled()}>
              <Checkbox.Root value="blocked" disabled aria-label="Blocked" />
              <Checkbox.Root value="ok" aria-label="Ok" />
            </CheckboxGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))
      flush()

      const fieldRoot = screen.getByTestId('items-field')
      expect(fieldRoot.hasAttribute('data-dirty')).toBe(false)

      // Enable group, toggle 'ok' off -> dirty becomes true
      setGroupDisabled(false)
      flush()
      const okBox = screen.getByRole('checkbox', { name: 'Ok' })
      fireEvent.click(okBox)
      flush()
      expect(fieldRoot.hasAttribute('data-dirty')).toBe(true)

      // Toggle 'ok' back on (returning to raw defaults ['blocked', 'ok']) -> dirty MUST clear
      fireEvent.click(okBox)
      flush()
      expect(fieldRoot.hasAttribute('data-dirty')).toBe(false)

      // Submit passes logical selection to validate 1st arg and eligible projection ['ok'] to formValues & onFormSubmit
      fireEvent.submit(container.querySelector('form') as HTMLFormElement)
      flush()
      expect(validate).toHaveBeenLastCalledWith(
        ['blocked', 'ok'],
        expect.objectContaining({ items: ['ok'] }),
      )
      expect(onFormSubmit).toHaveBeenCalledWith({ items: ['ok'] }, expect.anything())
    })
  })

  describe('named group with no registered eligible inputs (F19)', () => {
    it('submits empty array instead of non-existent defaultValue when no eligible checkbox inputs are registered', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
      const [showCheckbox, setShowCheckbox] = createSignal(false)

      const { container } = render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="items">
            <CheckboxGroup defaultValue={['ghost', 'real']}>
              <Show when={showCheckbox()}>
                <Checkbox.Root value="real" aria-label="Real" />
              </Show>
            </CheckboxGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      fireEvent.submit(form)
      flush()
      expect(onFormSubmit).toHaveBeenLastCalledWith({ items: [] }, expect.anything())

      // Mounting 'real' submits only the real eligible input, never 'ghost'
      setShowCheckbox(true)
      flush()
      fireEvent.submit(form)
      flush()
      expect(onFormSubmit).toHaveBeenLastCalledWith({ items: ['real'] }, expect.anything())
    })
  })

  describe('base UI v1.10.0 logical vs projected form value parity', () => {
    it('passes logical value to validate 1st arg across imperative actionsRef.validate(), and keeps raw value without Form context', () => {
      const validateNoForm = vi.fn<(val: unknown, formValues: Record<string, unknown>) => null>(
        () => null,
      )
      const validateWithForm = vi.fn<(val: unknown, formValues: Record<string, unknown>) => null>(
        () => null,
      )
      let actionsNoForm: { validate: () => void } | undefined
      let actionsWithForm: { validate: () => void } | undefined

      render(() => (
        <>
          <Field.Root
            name="standalone"
            actionsRef={(actions) => {
              actionsNoForm = actions
            }}
            validate={validateNoForm}
          >
            <CheckboxGroup defaultValue={['a', 'ghost']}>
              <Checkbox.Root value="a" disabled aria-label="Standalone A" />
            </CheckboxGroup>
          </Field.Root>
          <Form>
            <Field.Root
              name="inForm"
              actionsRef={(actions) => {
                actionsWithForm = actions
              }}
              validate={validateWithForm}
            >
              <CheckboxGroup defaultValue={['a', 'b', 'ghost']}>
                <Checkbox.Root value="a" disabled aria-label="Form A" />
                <Checkbox.Root value="b" aria-label="Form B" />
              </CheckboxGroup>
            </Field.Root>
          </Form>
        </>
      ))
      flush()

      actionsNoForm!.validate()
      flush()
      expect(validateNoForm).toHaveBeenLastCalledWith(['a', 'ghost'], {})

      actionsWithForm!.validate()
      flush()
      expect(validateWithForm).toHaveBeenLastCalledWith(['a', 'b', 'ghost'], {
        inForm: ['b'],
      })
    })

    it('handles duplicate values, dynamic registration/unmount, external form exclusion, and Form context portals', () => {
      const onFormSubmit = vi.fn<(values: Record<string, unknown>) => void>()
      const [showSecondDup, setShowSecondDup] = createSignal(true)
      const portalHost = document.createElement('div')
      document.body.append(portalHost)

      try {
        const { container } = render(() => (
          <>
            <Form id="main-cg-form" onFormSubmit={onFormSubmit}>
              <Field.Root name="dup">
                <CheckboxGroup defaultValue={['x', 'ext']}>
                  <Checkbox.Root value="x" disabled aria-label="Dup Disabled" />
                  <Show when={showSecondDup()}>
                    <Checkbox.Root value="x" aria-label="Dup Enabled" />
                  </Show>
                  <Checkbox.Root value="ext" form="other-cg-form" aria-label="External Form" />
                  <Checkbox.Root value="y" aria-label="Unchecked Enabled" />
                </CheckboxGroup>
              </Field.Root>
              <button type="submit">Submit</button>
            </Form>
            <Form id="other-cg-form" />
          </>
        ))
        flush()

        const form = container.querySelector('#main-cg-form') as HTMLFormElement
        // One enabled 'x' exists -> 'x' is eligible, 'ext' belongs to other-cg-form -> excluded
        fireEvent.submit(form)
        flush()
        expect(onFormSubmit).toHaveBeenLastCalledWith({ dup: ['x'] }, expect.anything())

        // Unmounting the enabled duplicate leaves only disabled 'x' -> eligible projection becomes []
        setShowSecondDup(false)
        flush()
        fireEvent.submit(form)
        flush()
        expect(onFormSubmit).toHaveBeenLastCalledWith({ dup: [] }, expect.anything())
      } finally {
        portalHost.remove()
      }
    })

    it('preserves Form context portals (no explicit form attr, input.form === null)', () => {
      const onFormSubmit = vi.fn<(values: Record<string, unknown>) => void>()
      const portalHost = document.createElement('div')
      document.body.append(portalHost)

      try {
        const { container } = render(() => (
          <Form onFormSubmit={onFormSubmit}>
            <Field.Root name="portaled">
              <CheckboxGroup defaultValue={['p1', 'p2']}>
                <Portal mount={portalHost}>
                  <Checkbox.Root value="p1" aria-label="Portaled 1" />
                  <Checkbox.Root value="p2" disabled aria-label="Portaled 2" />
                </Portal>
              </CheckboxGroup>
            </Field.Root>
            <button type="submit">Submit</button>
          </Form>
        ))
        flush()

        const form = container.querySelector('form') as HTMLFormElement
        fireEvent.submit(form)
        flush()
        expect(onFormSubmit).toHaveBeenCalledWith({ portaled: ['p1'] }, expect.anything())
      } finally {
        portalHost.remove()
      }
    })

    it('vetoing onValueChange has zero side effects and does not clear server errors', () => {
      const [errors, setErrors] = createSignal<Record<string, string>>({ fruits: 'Server error' })
      const onClearErrors = vi.fn<() => void>()
      const onValueChange = vi.fn<(next: Array<string>, details: any) => void>((_next, details) => {
        details.cancel()
      })

      render(() => (
        <Form
          errors={errors()}
          onClearErrors={(next) => {
            onClearErrors()
            setErrors(next as Record<string, string>)
          }}
        >
          <Field.Root name="fruits">
            <CheckboxGroup defaultValue={['apple']} onValueChange={onValueChange}>
              <Checkbox.Root value="apple" aria-label="Apple" />
              <Checkbox.Root value="pear" aria-label="Pear" />
            </CheckboxGroup>
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))
      flush()

      expect(screen.getByTestId('err').textContent).toBe('Server error')
      fireEvent.click(screen.getByRole('checkbox', { name: 'Pear' }))
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onClearErrors).not.toHaveBeenCalled()
      expect(screen.getByTestId('err').textContent).toBe('Server error')
      expect(screen.getByRole('checkbox', { name: 'Pear' }).getAttribute('aria-checked')).toBe(
        'false',
      )
    })

    it('parent Checkbox preserves disabled children and cycles all -> none -> restore mixed', () => {
      const onValueChange = vi.fn<(next: Array<string>) => void>()
      render(() => (
        <CheckboxGroup
          allValues={['a', 'b', 'c', 'd']}
          defaultValue={['a', 'c']}
          onValueChange={onValueChange}
        >
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root value="a" disabled aria-label="A" />
          <Checkbox.Root value="b" disabled aria-label="B" />
          <Checkbox.Root value="c" aria-label="C" />
          <Checkbox.Root value="d" aria-label="D" />
        </CheckboxGroup>
      ))
      flush()

      const parent = screen.getByRole('checkbox', { name: 'All' })
      const c = screen.getByRole('checkbox', { name: 'C' })
      const d = screen.getByRole('checkbox', { name: 'D' })

      // Initial: mixed (a disabled+checked, b disabled+unchecked, c checked, d unchecked)
      expect(parent.getAttribute('aria-checked')).toBe('mixed')

      // Click 1: select all enabled (preserving disabled a=checked, b=unchecked) -> ['a', 'c', 'd']
      fireEvent.click(parent)
      flush()
      expect(c.getAttribute('aria-checked')).toBe('true')
      expect(d.getAttribute('aria-checked')).toBe('true')
      expect(onValueChange).toHaveBeenLastCalledWith(['a', 'c', 'd'], expect.anything())

      // Click 2: uncheck all enabled (preserving disabled a=checked, b=unchecked) -> ['a']
      fireEvent.click(parent)
      flush()
      expect(c.getAttribute('aria-checked')).toBe('false')
      expect(d.getAttribute('aria-checked')).toBe('false')
      expect(onValueChange).toHaveBeenLastCalledWith(['a'], expect.anything())

      // Click 3: restore remembered mixed state -> ['a', 'c']
      fireEvent.click(parent)
      flush()
      expect(parent.getAttribute('aria-checked')).toBe('mixed')
      expect(c.getAttribute('aria-checked')).toBe('true')
      expect(d.getAttribute('aria-checked')).toBe('false')
      expect(onValueChange).toHaveBeenLastCalledWith(['a', 'c'], expect.anything())
    })
  })

  describe('upstream value edge cases', () => {
    it('supports an empty string item value', () => {
      const [value, setValue] = createSignal<Array<string>>([''])
      render(() => (
        <CheckboxGroup value={value()} onValueChange={setValue}>
          <Checkbox.Root value="" data-testid="empty" />
          <Checkbox.Root value="other" data-testid="other" />
        </CheckboxGroup>
      ))

      expect(screen.getByTestId('empty').getAttribute('aria-checked')).toBe('true')
      expect(screen.getByTestId('other').getAttribute('aria-checked')).toBe('false')

      fireEvent.click(screen.getByTestId('empty'))

      expect(screen.getByTestId('empty').getAttribute('aria-checked')).toBe('false')
    })

    it('treats a controlled value that becomes undefined as an empty array', () => {
      const [value, setValue] = createSignal<Array<string> | undefined>(['red'])
      render(() => (
        <>
          <CheckboxGroup value={value()}>
            <Checkbox.Root value="red" data-testid="red" />
          </CheckboxGroup>
          <button type="button" onClick={() => setValue(undefined)}>
            Clear
          </button>
        </>
      ))

      expect(screen.getByTestId('red').getAttribute('aria-checked')).toBe('true')

      fireEvent.click(screen.getByText('Clear'))

      expect(screen.getByTestId('red').getAttribute('aria-checked')).toBe('false')
    })

    it('treats a null defaultValue as an empty array', () => {
      // @ts-expect-error Simulates a JavaScript consumer passing an unsupported value.
      render(() => <CheckboxGroup defaultValue={null} />)

      expect(screen.getByRole('group')).toBeTruthy()
    })
  })
})
