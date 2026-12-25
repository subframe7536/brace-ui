import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, For } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { CheckboxGroup } from '../../checkbox-group'
import { Field } from '../../field'
import { Fieldset } from '../../fieldset'
import { Form } from '../../form'
import { REASONS } from '../../internals/reasons'
import { Checkbox, CheckboxRootDataAttributes } from '../index'

describe('<Checkbox.Root />', () => {
  describe('rendering and ARIA', () => {
    it('renders a span with role="checkbox" and a hidden checkbox input by default', () => {
      const { container } = render(() => <Checkbox.Root aria-label="Accept terms" />)
      const box = screen.getByRole('checkbox', { name: 'Accept terms' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      expect(box.tagName).toBe('SPAN')
      expect(box.getAttribute('role')).toBe('checkbox')
      expect(box.getAttribute('tabindex')).toBe('0')
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(input).toBeTruthy()
      expect(input.getAttribute('aria-hidden')).toBe('true')
      expect(input.getAttribute('tabindex')).toBe('-1')
      expect(input.checked).toBe(false)
    })

    it('sets data-unchecked initially and swaps to data-checked when checked', () => {
      render(() => <Checkbox.Root aria-label="Subscribe" />)
      const box = screen.getByRole('checkbox', { name: 'Subscribe' })

      expect(box.hasAttribute(CheckboxRootDataAttributes.unchecked)).toBe(true)
      expect(box.hasAttribute(CheckboxRootDataAttributes.checked)).toBe(false)

      fireEvent.click(box)
      flush()
      expect(box.hasAttribute(CheckboxRootDataAttributes.checked)).toBe(true)
      expect(box.hasAttribute(CheckboxRootDataAttributes.unchecked)).toBe(false)
    })

    it('forwards ref to the root element and inputRef to the hidden input', () => {
      let rootEl: HTMLSpanElement | undefined
      let inputEl: HTMLInputElement | undefined

      const { container } = render(() => (
        <Checkbox.Root
          aria-label="Refs"
          ref={(el) => {
            rootEl = el
          }}
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))

      expect(rootEl).toBe(screen.getByRole('checkbox', { name: 'Refs' }))
      expect(inputEl).toBe(container.querySelector('input[type="checkbox"]'))
    })

    it('supports custom render function with props and state', () => {
      render(() => (
        <Checkbox.Root
          aria-label="Custom render"
          defaultChecked
          render={(props, state) => <div {...props} data-state-checked={String(state.checked)} />}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Custom render' })
      expect(box.tagName).toBe('DIV')
      expect(box.getAttribute('data-state-checked')).toBe('true')
    })

    it('supports nativeButton=true with render={(p) => <button {...p} />}', () => {
      const { container } = render(() => (
        <Checkbox.Root aria-label="Native button" render={(p) => <button {...p} />} nativeButton />
      ))
      const box = screen.getByRole<HTMLButtonElement>('checkbox', { name: 'Native button' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      expect(box.tagName).toBe('BUTTON')
      expect(box.type).toBe('button')
      expect(input.getAttribute('id')).toBeNull()
    })

    it('supports class callback receiving CheckboxRootState', () => {
      render(() => (
        <Checkbox.Root
          aria-label="Class fn"
          class={(state) => (state.checked ? 'checked-cls' : 'unchecked-cls')}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Class fn' })
      expect(box.classList.contains('unchecked-cls')).toBe(true)

      fireEvent.click(box)
      flush()
      expect(box.classList.contains('checked-cls')).toBe(true)
    })

    it('supports style callback receiving CheckboxRootState', () => {
      render(() => (
        <Checkbox.Root
          aria-label="Style fn"
          style={(state) => ({
            'background-color': state.checked ? 'rgb(0, 128, 0)' : 'rgb(255, 0, 0)',
          })}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Style fn' })
      expect(box.style.backgroundColor).toBe('rgb(255, 0, 0)')

      fireEvent.click(box)
      flush()
      expect(box.style.backgroundColor).toBe('rgb(0, 128, 0)')
    })

    it('forwards custom id to hidden input and keeps a distinct visual root id', () => {
      const { container } = render(() => <Checkbox.Root id="custom-cb" aria-label="Custom ID" />)
      const box = screen.getByRole('checkbox', { name: 'Custom ID' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      expect(input.id).toBe('custom-cb')
      expect(box.id).toBeTruthy()
      expect(box.id).not.toBe('custom-cb')
    })

    it('forwards extra attributes like data-* and aria-describedby', () => {
      render(() => (
        <Checkbox.Root
          aria-label="Extra"
          aria-describedby="desc-id"
          aria-controls="panel-id"
          data-custom="hello"
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Extra' })
      expect(box.getAttribute('aria-describedby')).toBe('desc-id')
      expect(box.getAttribute('aria-controls')).toBe('panel-id')
      expect(box.getAttribute('data-custom')).toBe('hello')
    })

    it('respects custom tabindex prop', () => {
      render(() => <Checkbox.Root aria-label="Custom tab" tabindex={-1} />)
      const box = screen.getByRole('checkbox', { name: 'Custom tab' })
      expect(box.getAttribute('tabindex')).toBe('-1')
    })

    it('focuses root when hidden input receives focus', () => {
      const { container } = render(() => <Checkbox.Root aria-label="Focus redirect" />)
      const box = screen.getByRole('checkbox', { name: 'Focus redirect' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      fireEvent.focus(input)
      expect(document.activeElement).toBe(box)
    })

    it('sets aria-invalid when aria-invalid prop is passed', () => {
      render(() => <Checkbox.Root aria-label="Invalid" aria-invalid="true" />)
      const box = screen.getByRole('checkbox', { name: 'Invalid' })
      expect(box.getAttribute('aria-invalid')).toBe('true')
    })
  })

  describe('uncontrolled and controlled state', () => {
    it('toggles uncontrolled state via click and Space, while Enter does not toggle', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root aria-label="Accept terms" onCheckedChange={onCheckedChange}>
          <Checkbox.Indicator data-testid="indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
      ))

      const box = screen.getByRole('checkbox', { name: 'Accept terms' })
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(screen.queryByTestId('indicator')).toBeNull()

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
      expect(screen.getByTestId('indicator')).toBeTruthy()
      expect(onCheckedChange).toHaveBeenCalledTimes(1)
      expect(onCheckedChange.mock.calls[0]?.[0]).toBe(true)
      expect(onCheckedChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.none)

      fireEvent.keyDown(box, { key: 'Enter' })
      expect(box.getAttribute('aria-checked')).toBe('true')

      fireEvent.keyDown(box, { key: ' ' })
      fireEvent.keyUp(box, { key: ' ' })
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
    })

    it('starts checked when defaultChecked is true', () => {
      const { container } = render(() => (
        <Checkbox.Root aria-label="Default checked" defaultChecked />
      ))
      const box = screen.getByRole('checkbox', { name: 'Default checked' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      expect(box.getAttribute('aria-checked')).toBe('true')
      expect(box.hasAttribute(CheckboxRootDataAttributes.checked)).toBe(true)
      expect(input.checked).toBe(true)
      expect(input.defaultChecked).toBe(true)
    })

    it('unchecks uncontrolled checkbox when defaultChecked is true and clicked', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root
          aria-label="Default checked"
          defaultChecked
          onCheckedChange={onCheckedChange}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Default checked' })
      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(onCheckedChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: REASONS.none }),
      )
    })

    it('does not change state when controlled checked prop does not update', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => (
        <Checkbox.Root
          aria-label="Controlled fixed"
          checked={false}
          onCheckedChange={onCheckedChange}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Controlled fixed' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      fireEvent.click(box)
      flush()
      expect(onCheckedChange).toHaveBeenCalledTimes(1)
      expect(onCheckedChange.mock.calls[0]?.[0]).toBe(true)
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(input.checked).toBe(false)
    })

    it('updates when controlled checked signal changes', () => {
      const [checked, setChecked] = createSignal(false)
      const { container } = render(() => (
        <Checkbox.Root
          aria-label="Controlled dynamic"
          checked={checked()}
          onCheckedChange={(next) => setChecked(next)}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Controlled dynamic' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(input.checked).toBe(false)

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
      expect(input.checked).toBe(true)

      setChecked(false)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(input.checked).toBe(false)
    })

    it('cancels state change when eventDetails.cancel() is called in onCheckedChange', () => {
      const { container } = render(() => (
        <Checkbox.Root
          aria-label="Cancelable"
          onCheckedChange={(_next, details) => {
            details.cancel()
          }}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Cancelable' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(input.checked).toBe(false)
    })

    it('provides native event in eventDetails.event on change', () => {
      let receivedEvent: Event | undefined
      render(() => (
        <Checkbox.Root
          aria-label="Event details"
          onCheckedChange={(_next, details) => {
            receivedEvent = details.event
          }}
        />
      ))
      fireEvent.click(screen.getByRole('checkbox', { name: 'Event details' }))
      expect(receivedEvent).toBeInstanceOf(Event)
    })

    it('allows multiple toggles in uncontrolled mode', () => {
      const calls: Array<boolean> = []
      render(() => (
        <Checkbox.Root
          aria-label="Multi"
          onCheckedChange={(next) => {
            calls.push(next)
          }}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Multi' })
      fireEvent.click(box)
      fireEvent.click(box)
      fireEvent.click(box)
      flush()
      expect(calls).toEqual([true, false, true])
      expect(box.getAttribute('aria-checked')).toBe('true')
    })

    it('supports controlled checked=true starting state', () => {
      const [checked, setChecked] = createSignal(true)
      render(() => (
        <Checkbox.Root
          aria-label="Start true"
          checked={checked()}
          onCheckedChange={(next) => setChecked(next)}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Start true' })
      expect(box.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
    })
  })

  describe('prop: disabled', () => {
    it('sets aria-disabled and data-disabled and disables hidden input', () => {
      const { container } = render(() => <Checkbox.Root aria-label="Disabled" disabled />)
      const box = screen.getByRole('checkbox', { name: 'Disabled' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      expect(box.getAttribute('aria-disabled')).toBe('true')
      expect(box.hasAttribute(CheckboxRootDataAttributes.disabled)).toBe(true)
      expect(box.getAttribute('tabindex')).toBe('-1')
      expect(input.disabled).toBe(true)
    })

    it('does not toggle or call onCheckedChange when clicked while disabled', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root aria-label="Disabled click" disabled onCheckedChange={onCheckedChange} />
      ))
      const box = screen.getByRole('checkbox', { name: 'Disabled click' })

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('does not toggle on Space key when disabled', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root aria-label="Disabled key" disabled onCheckedChange={onCheckedChange} />
      ))
      const box = screen.getByRole('checkbox', { name: 'Disabled key' })

      fireEvent.keyDown(box, { key: ' ' })
      fireEvent.keyUp(box, { key: ' ' })
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('does not toggle on direct hidden input change event when disabled', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => (
        <Checkbox.Root aria-label="Disabled input" disabled onCheckedChange={onCheckedChange} />
      ))
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      input.checked = true
      fireEvent.change(input)
      flush()
      expect(onCheckedChange).not.toHaveBeenCalled()
      expect(input.checked).toBe(false)
    })

    it('keeps hidden input unchecked on click when disabled', () => {
      const { container } = render(() => <Checkbox.Root aria-label="Disabled inp click" disabled />)
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      fireEvent.click(input)
      flush()
      expect(input.checked).toBe(false)
    })

    it('sets native disabled attribute when nativeButton is true', () => {
      render(() => (
        <Checkbox.Root
          aria-label="Disabled btn"
          render={(p) => <button {...p} />}
          nativeButton
          disabled
        />
      ))
      const box = screen.getByRole<HTMLButtonElement>('checkbox', { name: 'Disabled btn' })
      expect(box.disabled).toBe(true)
      expect(box.hasAttribute(CheckboxRootDataAttributes.disabled)).toBe(true)
    })

    it('does not submit value in form when disabled', () => {
      const { container } = render(() => (
        <form>
          <Checkbox.Root name="opt" value="yes" defaultChecked disabled />
        </form>
      ))
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).get('opt')).toBeNull()
    })

    it('does not submit uncheckedValue in form when disabled', () => {
      const { container } = render(() => (
        <form>
          <Checkbox.Root name="opt" uncheckedValue="no" disabled />
        </form>
      ))
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).get('opt')).toBeNull()
    })

    it('dynamically responds to reactive disabled signal', () => {
      const [disabled, setDisabled] = createSignal(true)
      render(() => <Checkbox.Root aria-label="Reactive disabled" disabled={disabled()} />)
      const box = screen.getByRole('checkbox', { name: 'Reactive disabled' })

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')

      setDisabled(false)
      flush()
      expect(box.hasAttribute(CheckboxRootDataAttributes.disabled)).toBe(false)
      expect(box.getAttribute('tabindex')).toBe('0')

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
    })

    it('inherits disabled from Field.Root', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Field.Root disabled>
          <Checkbox.Root aria-label="Field disabled" onCheckedChange={onCheckedChange} />
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Field disabled' })
      expect(box.hasAttribute(CheckboxRootDataAttributes.disabled)).toBe(true)
      expect(box.getAttribute('aria-disabled')).toBe('true')

      fireEvent.click(box)
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('inherits disabled from Field.Item', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Field.Root>
          <Field.Item disabled>
            <Checkbox.Root aria-label="Item disabled" onCheckedChange={onCheckedChange} />
          </Field.Item>
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Item disabled' })
      expect(box.hasAttribute(CheckboxRootDataAttributes.disabled)).toBe(true)

      fireEvent.click(box)
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('inherits disabled from CheckboxGroup', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup disabled>
          <Checkbox.Root value="a" aria-label="Group disabled" onCheckedChange={onCheckedChange} />
        </CheckboxGroup>
      ))
      const box = screen.getByRole('checkbox', { name: 'Group disabled' })
      expect(box.hasAttribute(CheckboxRootDataAttributes.disabled)).toBe(true)

      fireEvent.click(box)
      expect(onCheckedChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: indeterminate', () => {
    it('sets aria-checked="mixed" and data-indeterminate when indeterminate is true', () => {
      const { container } = render(() => <Checkbox.Root aria-label="Mixed" indeterminate />)
      const box = screen.getByRole('checkbox', { name: 'Mixed' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      expect(box.getAttribute('aria-checked')).toBe('mixed')
      expect(box.hasAttribute(CheckboxRootDataAttributes.indeterminate)).toBe(true)
      expect(box.hasAttribute(CheckboxRootDataAttributes.checked)).toBe(false)
      expect(box.hasAttribute(CheckboxRootDataAttributes.unchecked)).toBe(false)
      expect(input.indeterminate).toBe(true)
    })

    it('prioritizes aria-checked="mixed" even when checked is true', () => {
      render(() => <Checkbox.Root aria-label="Mixed checked" checked indeterminate />)
      const box = screen.getByRole('checkbox', { name: 'Mixed checked' })

      expect(box.getAttribute('aria-checked')).toBe('mixed')
      expect(box.hasAttribute(CheckboxRootDataAttributes.indeterminate)).toBe(true)
      expect(box.hasAttribute(CheckboxRootDataAttributes.checked)).toBe(false)
      expect(box.hasAttribute(CheckboxRootDataAttributes.unchecked)).toBe(false)
    })

    it('updates DOM and hidden input when indeterminate toggles reactively', () => {
      const [indeterminate, setIndeterminate] = createSignal(true)
      const { container } = render(() => (
        <Checkbox.Root aria-label="Reactive mixed" indeterminate={indeterminate()} />
      ))
      const box = screen.getByRole('checkbox', { name: 'Reactive mixed' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      expect(box.getAttribute('aria-checked')).toBe('mixed')
      expect(input.indeterminate).toBe(true)

      setIndeterminate(false)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(box.hasAttribute(CheckboxRootDataAttributes.indeterminate)).toBe(false)
      expect(box.hasAttribute(CheckboxRootDataAttributes.unchecked)).toBe(true)
      expect(input.indeterminate).toBe(false)
    })

    it('mounts Checkbox.Indicator when indeterminate is true', () => {
      render(() => (
        <Checkbox.Root aria-label="Mixed indicator" indeterminate>
          <Checkbox.Indicator data-testid="ind">-</Checkbox.Indicator>
        </Checkbox.Root>
      ))
      expect(screen.getByTestId('ind')).toBeTruthy()
    })

    it('passes indeterminate=true to class and style callbacks', () => {
      render(() => (
        <Checkbox.Root
          aria-label="Mixed style"
          indeterminate
          class={(s) => (s.indeterminate ? 'is-mixed' : 'not-mixed')}
          style={(s) => ({ opacity: s.indeterminate ? '0.5' : '1' })}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Mixed style' })
      expect(box.classList.contains('is-mixed')).toBe(true)
      expect(box.style.opacity).toBe('0.5')
    })

    it('supports controlled indeterminate cleared on click with cancelable onCheckedChange', () => {
      const [checked, setChecked] = createSignal(false)
      const [indeterminate, setIndeterminate] = createSignal(true)
      let cancelNext = true

      render(() => (
        <Checkbox.Root
          aria-label="Select"
          checked={checked()}
          indeterminate={indeterminate()}
          onCheckedChange={(next, details) => {
            if (cancelNext) {
              details.cancel()
              return
            }
            setIndeterminate(false)
            setChecked(next)
          }}
        >
          <Checkbox.Indicator data-testid="indicator" />
        </Checkbox.Root>
      ))

      const box = screen.getByRole('checkbox', { name: 'Select' })
      expect(box.getAttribute('aria-checked')).toBe('mixed')

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('mixed')

      cancelNext = false
      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
      expect(box.hasAttribute(CheckboxRootDataAttributes.indeterminate)).toBe(false)
    })

    it('fires onCheckedChange when clicking an indeterminate checkbox', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root aria-label="Click mixed" indeterminate onCheckedChange={onCheckedChange} />
      ))
      fireEvent.click(screen.getByRole('checkbox', { name: 'Click mixed' }))
      flush()
      expect(onCheckedChange).toHaveBeenCalledTimes(1)
      expect(onCheckedChange.mock.calls[0]?.[0]).toBe(true)
    })
  })

  describe('prop: onClick', () => {
    it('invokes user onClick handler when clicked', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => <Checkbox.Root aria-label="Click handler" onClick={onClick} />)
      const box = screen.getByRole('checkbox', { name: 'Click handler' })

      fireEvent.click(box)
      flush()
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(box.getAttribute('aria-checked')).toBe('true')
    })

    it('passes the MouseEvent to onClick', () => {
      let received: MouseEvent | undefined
      render(() => (
        <Checkbox.Root
          aria-label="Click event"
          onClick={(e) => {
            received = e
          }}
        />
      ))
      fireEvent.click(screen.getByRole('checkbox', { name: 'Click event' }))
      expect(received).toBeInstanceOf(MouseEvent)
    })

    it('forwards modifier keys (shiftKey, altKey, ctrlKey, metaKey) to hidden input click', () => {
      const inputClickSpy = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => <Checkbox.Root aria-label="Modifiers" />)
      const box = screen.getByRole('checkbox', { name: 'Modifiers' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement
      input.addEventListener('click', inputClickSpy)

      fireEvent.click(box, { shiftKey: true, altKey: true, ctrlKey: true, metaKey: true })
      flush()

      expect(inputClickSpy).toHaveBeenCalledTimes(1)
      const forwarded = inputClickSpy.mock.calls[0]?.[0] as MouseEvent
      expect(forwarded.shiftKey).toBe(true)
      expect(forwarded.altKey).toBe(true)
      expect(forwarded.ctrlKey).toBe(true)
      expect(forwarded.metaKey).toBe(true)
      expect(box.getAttribute('aria-checked')).toBe('true')
    })

    it('does not bubble hidden input click back to root onClick', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => <Checkbox.Root aria-label="No double click" onClick={onClick} />)
      const box = screen.getByRole('checkbox', { name: 'No double click' })

      fireEvent.click(box)
      flush()
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('invokes onClick even when readOnly, without toggling checked state', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root
          aria-label="Readonly click"
          readOnly
          onClick={onClick}
          onCheckedChange={onCheckedChange}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Readonly click' })

      fireEvent.click(box)
      flush()
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onCheckedChange).not.toHaveBeenCalled()
      expect(box.getAttribute('aria-checked')).toBe('false')
    })

    it('triggers onClick via Space key activation', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => <Checkbox.Root aria-label="Space click" onClick={onClick} />)
      const box = screen.getByRole('checkbox', { name: 'Space click' })

      fireEvent.keyDown(box, { key: ' ' })
      fireEvent.keyUp(box, { key: ' ' })
      flush()
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(box.getAttribute('aria-checked')).toBe('true')
    })

    it('calls onClick before internal toggle handler', () => {
      const order: Array<string> = []
      render(() => (
        <Checkbox.Root
          aria-label="Order"
          onClick={() => order.push('onClick')}
          onCheckedChange={() => order.push('onCheckedChange')}
        />
      ))
      fireEvent.click(screen.getByRole('checkbox', { name: 'Order' }))
      flush()
      expect(order).toEqual(['onClick', 'onCheckedChange'])
    })
  })

  describe('prop: readOnly', () => {
    it('sets aria-readonly="true" and data-readonly', () => {
      render(() => <Checkbox.Root aria-label="Readonly" readOnly />)
      const box = screen.getByRole('checkbox', { name: 'Readonly' })

      expect(box.getAttribute('aria-readonly')).toBe('true')
      expect(box.hasAttribute(CheckboxRootDataAttributes.readonly)).toBe(true)
    })

    it('omits aria-readonly and data-readonly when readOnly is false', () => {
      render(() => <Checkbox.Root aria-label="Writable" />)
      const box = screen.getByRole('checkbox', { name: 'Writable' })

      expect(box.getAttribute('aria-readonly')).toBeNull()
      expect(box.hasAttribute(CheckboxRootDataAttributes.readonly)).toBe(false)
    })

    it('ignores click and does not call onCheckedChange when readOnly', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root aria-label="RO click" readOnly onCheckedChange={onCheckedChange} />
      ))
      const box = screen.getByRole('checkbox', { name: 'RO click' })

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('ignores Space key when readOnly', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root aria-label="RO space" readOnly onCheckedChange={onCheckedChange} />
      ))
      const box = screen.getByRole('checkbox', { name: 'RO space' })

      fireEvent.keyDown(box, { key: ' ' })
      fireEvent.keyUp(box, { key: ' ' })
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('ignores direct hidden input change event when readOnly', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => (
        <Checkbox.Root aria-label="RO input" readOnly onCheckedChange={onCheckedChange} />
      ))
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      input.checked = true
      fireEvent.change(input)
      flush()
      expect(onCheckedChange).not.toHaveBeenCalled()
      expect(input.checked).toBe(false)
    })

    it('prevents default on hidden input click when readOnly', () => {
      const { container } = render(() => <Checkbox.Root aria-label="RO inp click" readOnly />)
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      const ev = new MouseEvent('click', { bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(true)
    })

    it('remains focusable when readOnly', () => {
      render(() => <Checkbox.Root aria-label="RO focus" readOnly />)
      const box = screen.getByRole('checkbox', { name: 'RO focus' })
      expect(box.getAttribute('tabindex')).toBe('0')
      box.focus()
      expect(document.activeElement).toBe(box)
    })

    it('still submits checked value in a form when readOnly', () => {
      const { container } = render(() => (
        <form>
          <Checkbox.Root name="agreed" value="yes" defaultChecked readOnly />
        </form>
      ))
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).get('agreed')).toBe('yes')
    })

    it('dynamically updates readOnly behavior when reactive signal changes', () => {
      const [readOnly, setReadOnly] = createSignal(true)
      render(() => <Checkbox.Root aria-label="Reactive RO" readOnly={readOnly()} />)
      const box = screen.getByRole('checkbox', { name: 'Reactive RO' })

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')

      setReadOnly(false)
      flush()
      expect(box.getAttribute('aria-readonly')).toBeNull()
      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('keyboard interactions', () => {
    it('toggles on Space keyDown + keyUp', () => {
      render(() => <Checkbox.Root aria-label="Space toggle" />)
      const box = screen.getByRole('checkbox', { name: 'Space toggle' })

      fireEvent.keyDown(box, { key: ' ' })
      expect(box.getAttribute('aria-checked')).toBe('false')

      fireEvent.keyUp(box, { key: ' ' })
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
    })

    it('does not toggle on Enter key', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <Checkbox.Root aria-label="Enter no toggle" onCheckedChange={onCheckedChange} />)
      const box = screen.getByRole('checkbox', { name: 'Enter no toggle' })

      fireEvent.keyDown(box, { key: 'Enter' })
      fireEvent.keyUp(box, { key: 'Enter' })
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('clicks default form submit button when Enter is pressed inside a form', async () => {
      const onSubmit = vi.fn<(...args: Array<any>) => any>((e: Event) => e.preventDefault())
      render(() => (
        <form onSubmit={onSubmit}>
          <Checkbox.Root aria-label="In form" />
          <button type="submit">Submit</button>
        </form>
      ))
      const box = screen.getByRole('checkbox', { name: 'In form' })

      fireEvent.keyDown(box, { key: 'Enter' })
      await Promise.resolve()
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it('clicks input[type="submit"] when Enter is pressed inside a form', async () => {
      const onSubmit = vi.fn<(...args: Array<any>) => any>((e: Event) => e.preventDefault())
      render(() => (
        <form onSubmit={onSubmit}>
          <Checkbox.Root aria-label="In form input" />
          <input type="submit" value="Go" />
        </form>
      ))
      const box = screen.getByRole('checkbox', { name: 'In form input' })

      fireEvent.keyDown(box, { key: 'Enter' })
      await Promise.resolve()
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it('skips disabled submit buttons when finding default submitter on Enter', async () => {
      const secondClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <form onSubmit={(e) => e.preventDefault()}>
          <Checkbox.Root aria-label="Skip disabled" />
          <button type="submit" disabled>
            Disabled Submit
          </button>
          <button type="submit" onClick={secondClick}>
            Enabled Submit
          </button>
        </form>
      ))
      const box = screen.getByRole('checkbox', { name: 'Skip disabled' })

      fireEvent.keyDown(box, { key: 'Enter' })
      await Promise.resolve()
      expect(secondClick).toHaveBeenCalledTimes(1)
    })

    it('does not submit form on Enter when user onKeyDown calls preventDefault', async () => {
      const onSubmit = vi.fn<(...args: Array<any>) => any>((e: Event) => e.preventDefault())
      render(() => (
        <form onSubmit={onSubmit}>
          <Checkbox.Root
            aria-label="Prevent enter"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
              }
            }}
          />
          <button type="submit">Submit</button>
        </form>
      ))
      const box = screen.getByRole('checkbox', { name: 'Prevent enter' })

      fireEvent.keyDown(box, { key: 'Enter' })
      await Promise.resolve()
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('calls user onKeyDown and onKeyUp handlers', () => {
      const onKeyDown = vi.fn<(...args: Array<any>) => any>()
      const onKeyUp = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root aria-label="Key handlers" onKeyDown={onKeyDown} onKeyUp={onKeyUp} />
      ))
      const box = screen.getByRole('checkbox', { name: 'Key handlers' })

      fireEvent.keyDown(box, { key: 'a' })
      fireEvent.keyUp(box, { key: 'a' })
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(onKeyUp).toHaveBeenCalledTimes(1)
    })
  })

  describe('form integration', () => {
    it('submits "on" by default when checked and omits when unchecked', () => {
      const { container } = render(() => (
        <form>
          <Checkbox.Root name="terms" aria-label="Terms" />
        </form>
      ))
      const formEl = container.querySelector('form')!
      const box = screen.getByRole('checkbox', { name: 'Terms' })

      expect(new FormData(formEl).get('terms')).toBeNull()

      fireEvent.click(box)
      flush()
      expect(new FormData(formEl).get('terms')).toBe('on')
    })

    it('submits custom value when checked', () => {
      const { container } = render(() => (
        <form>
          <Checkbox.Root name="plan" value="pro" defaultChecked aria-label="Pro" />
        </form>
      ))
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).get('plan')).toBe('pro')
    })

    it('submits uncheckedValue when unchecked and value when checked, and preserves managed state on form reset', () => {
      const { container } = render(() => (
        <form>
          <Checkbox.Root name="newsletter" value="subscribed" uncheckedValue="unsubscribed" />
        </form>
      ))

      const formEl = container.querySelector('form')!
      const box = screen.getByRole('checkbox')

      expect(new FormData(formEl).get('newsletter')).toBe('unsubscribed')

      fireEvent.click(box)
      flush()
      expect(new FormData(formEl).get('newsletter')).toBe('subscribed')

      formEl.reset()
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
    })

    it('preserves uncontrolled checkbox managed state on form.reset()', () => {
      const { container } = render(() => (
        <form>
          <Checkbox.Root name="opt" defaultChecked aria-label="Opt" />
        </form>
      ))
      const formEl = container.querySelector('form')!
      const box = screen.getByRole('checkbox', { name: 'Opt' })

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')

      formEl.reset()
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
    })

    it('does not call onCheckedChange during form.reset()', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => (
        <form>
          <Checkbox.Root name="opt" aria-label="Opt" onCheckedChange={onCheckedChange} />
        </form>
      ))
      const formEl = container.querySelector('form')!
      const box = screen.getByRole('checkbox', { name: 'Opt' })

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
      onCheckedChange.mockClear()

      formEl.reset()
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('does not reset controlled checkbox on form.reset()', () => {
      const [checked, setChecked] = createSignal(true)
      const { container } = render(() => (
        <form>
          <Checkbox.Root
            name="ctrl"
            checked={checked()}
            onCheckedChange={(v) => setChecked(v)}
            aria-label="Ctrl"
          />
        </form>
      ))
      const formEl = container.querySelector('form')!
      const box = screen.getByRole('checkbox', { name: 'Ctrl' })

      formEl.reset()
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
    })

    it('associates checkbox with external form via form prop', () => {
      const { container } = render(() => (
        <div>
          <form id="ext-form" />
          <Checkbox.Root form="ext-form" name="ext" value="yes" defaultChecked aria-label="Ext" />
        </div>
      ))
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement
      expect(input.getAttribute('form')).toBe('ext-form')
    })

    it('forwards form prop to uncheckedValue hidden input', () => {
      const { container } = render(() => (
        <div>
          <form id="ext-form-2" />
          <Checkbox.Root
            form="ext-form-2"
            name="ext"
            uncheckedValue="no"
            aria-label="Ext unchecked"
          />
        </div>
      ))
      const hidden = container.querySelector('input[type="hidden"]') as HTMLInputElement
      expect(hidden).toBeTruthy()
      expect(hidden.getAttribute('form')).toBe('ext-form-2')
      expect(hidden.value).toBe('no')
    })

    it('sets aria-required, data-required, and input.required when required is true', () => {
      const { container } = render(() => <Checkbox.Root aria-label="Req" required />)
      const box = screen.getByRole('checkbox', { name: 'Req' })
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement

      expect(box.getAttribute('aria-required')).toBe('true')
      expect(box.hasAttribute(CheckboxRootDataAttributes.required)).toBe(true)
      expect(input.required).toBe(true)
    })

    it('clears Form errors for the field when checked changes', () => {
      render(() => (
        <Form errors={{ tos: 'Must accept' }}>
          <Field.Root name="tos">
            <Field.Label>TOS</Field.Label>
            <Checkbox.Root />
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('err').textContent).toBe('Must accept')
      const box = screen.getByRole('checkbox', { name: 'TOS' })
      fireEvent.click(box)
      flush()
      expect(screen.queryByTestId('err')).toBeNull()
    })

    it('validates required checkbox on Form submit', () => {
      const onSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onSubmit={onSubmit}>
          <Field.Root name="agree">
            <Field.Label>Agree</Field.Label>
            <Checkbox.Root required />
            <Field.Error data-testid="err" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()
      expect(onSubmit).not.toHaveBeenCalled()
      const box = screen.getByRole('checkbox', { name: 'Agree' })
      expect(box.getAttribute('aria-invalid')).toBe('true')
      expect(box.hasAttribute(CheckboxRootDataAttributes.invalid)).toBe(true)

      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-invalid')).toBeNull()
      expect(box.hasAttribute(CheckboxRootDataAttributes.valid)).toBe(true)
    })

    it('prevents native invalid popup on hidden input', () => {
      const { container } = render(() => <Checkbox.Root aria-label="Inv" required />)
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement
      const ev = new Event('invalid', { cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(true)
    })
  })

  describe('label integration', () => {
    it('toggles when clicking a wrapping native <label>', () => {
      render(() => (
        <label>
          <Checkbox.Root />
          Accept policy
        </label>
      ))
      const box = screen.getByRole('checkbox')
      fireEvent.click(screen.getByText('Accept policy'))
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
    })

    it('toggles when clicking a native <label for={id}> with nativeButton', () => {
      render(() => (
        <div>
          <label for="cb-for">Click label</label>
          <Checkbox.Root id="cb-for" render={(p) => <button {...p} />} nativeButton />
        </div>
      ))
      const box = screen.getByRole('checkbox')
      fireEvent.click(screen.getByText('Click label'))
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
    })

    it('associates aria-labelledby automatically with Field.Label', () => {
      render(() => (
        <Field.Root>
          <Field.Label data-testid="lbl">Marketing emails</Field.Label>
          <Checkbox.Root />
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Marketing emails' })
      const lbl = screen.getByTestId('lbl')
      expect(box.getAttribute('aria-labelledby')).toBe(lbl.id)
    })

    it('uses explicit aria-labelledby over Field.Label', () => {
      render(() => (
        <Field.Root>
          <span id="custom-lbl">Custom label</span>
          <Field.Label>Field label</Field.Label>
          <Checkbox.Root aria-labelledby="custom-lbl" />
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox')
      expect(box.getAttribute('aria-labelledby')).toBe('custom-lbl')
    })

    it('does not set aria-labelledby when aria-label is provided', () => {
      render(() => (
        <Field.Root>
          <Field.Label>Field label</Field.Label>
          <Checkbox.Root aria-label="Explicit label" />
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Explicit label' })
      expect(box.getAttribute('aria-labelledby')).toBeNull()
    })
  })

  describe('field integration', () => {
    it('tracks data-focused, data-filled, data-dirty, and data-touched', () => {
      render(() => (
        <Field.Root name="terms">
          <Field.Label>Agree to terms</Field.Label>
          <Checkbox.Root />
        </Field.Root>
      ))

      const terms = screen.getByRole('checkbox', { name: 'Agree to terms' })
      expect(terms.hasAttribute(CheckboxRootDataAttributes.focused)).toBe(false)
      expect(terms.hasAttribute(CheckboxRootDataAttributes.filled)).toBe(false)
      expect(terms.hasAttribute(CheckboxRootDataAttributes.dirty)).toBe(false)
      expect(terms.hasAttribute(CheckboxRootDataAttributes.touched)).toBe(false)

      fireEvent.focus(terms)
      flush()
      expect(terms.hasAttribute(CheckboxRootDataAttributes.focused)).toBe(true)

      fireEvent.click(terms)
      flush()
      expect(terms.hasAttribute(CheckboxRootDataAttributes.filled)).toBe(true)
      expect(terms.hasAttribute(CheckboxRootDataAttributes.dirty)).toBe(true)

      fireEvent.blur(terms)
      flush()
      expect(terms.hasAttribute(CheckboxRootDataAttributes.focused)).toBe(false)
      expect(terms.hasAttribute(CheckboxRootDataAttributes.touched)).toBe(true)
    })

    it('resets data-dirty when toggled back to initial defaultChecked value', () => {
      render(() => (
        <Field.Root name="opt">
          <Field.Label>Opt</Field.Label>
          <Checkbox.Root />
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Opt' })

      fireEvent.click(box)
      flush()
      expect(box.hasAttribute(CheckboxRootDataAttributes.dirty)).toBe(true)

      fireEvent.click(box)
      flush()
      expect(box.hasAttribute(CheckboxRootDataAttributes.dirty)).toBe(false)
      expect(box.hasAttribute(CheckboxRootDataAttributes.filled)).toBe(false)
    })

    it('inherits name from Field.Root when Checkbox.Root omits name', () => {
      const { container } = render(() => (
        <form>
          <Field.Root name="field-name">
            <Checkbox.Root defaultChecked aria-label="Named" />
          </Field.Root>
        </form>
      ))
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).get('field-name')).toBe('on')
    })

    it('associates aria-describedby with Field.Description', () => {
      render(() => (
        <Field.Root>
          <Field.Label>Updates</Field.Label>
          <Checkbox.Root />
          <Field.Description data-testid="desc">Weekly digest</Field.Description>
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Updates' })
      const desc = screen.getByTestId('desc')
      expect(box.getAttribute('aria-describedby')).toContain(desc.id)
    })

    it('runs Field.Root validate on blur when validationMode="onBlur"', () => {
      const validate = vi.fn<(value: unknown) => string | null>((val) =>
        val ? null : 'Required checkbox',
      )
      render(() => (
        <Field.Root validationMode="onBlur" validate={validate}>
          <Field.Label>Confirm</Field.Label>
          <Checkbox.Root />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Confirm' })

      fireEvent.focus(box)
      fireEvent.blur(box)
      flush()
      expect(validate).toHaveBeenCalledWith(false, expect.anything())
      expect(screen.getByTestId('err').textContent).toBe('Required checkbox')
      expect(box.getAttribute('aria-invalid')).toBe('true')
      expect(box.hasAttribute(CheckboxRootDataAttributes.invalid)).toBe(true)

      fireEvent.click(box)
      fireEvent.blur(box)
      flush()
      expect(screen.queryByTestId('err')).toBeNull()
      expect(box.hasAttribute(CheckboxRootDataAttributes.valid)).toBe(true)
    })

    it('runs Field.Root validate on change when validationMode="onChange"', () => {
      const validate = vi.fn<(value: unknown) => string | null>((val) =>
        val ? null : 'Must stay checked',
      )
      render(() => (
        <Field.Root validationMode="onChange" validate={validate}>
          <Field.Label>Stay</Field.Label>
          <Checkbox.Root defaultChecked />
          <Field.Error data-testid="err" />
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Stay' })

      fireEvent.click(box)
      flush()
      expect(validate).toHaveBeenCalled()
      expect(screen.getByTestId('err').textContent).toBe('Must stay checked')
    })

    it('sets data-invalid when Field.Root has invalid={true}', () => {
      render(() => (
        <Field.Root invalid>
          <Checkbox.Root aria-label="Forced invalid" />
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Forced invalid' })
      expect(box.hasAttribute(CheckboxRootDataAttributes.invalid)).toBe(true)
      expect(box.getAttribute('aria-invalid')).toBe('true')
    })

    it('calls user onFocus and onBlur alongside Field focus/blur tracking', () => {
      const onFocus = vi.fn<(...args: Array<any>) => any>()
      const onBlur = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Field.Root>
          <Checkbox.Root aria-label="Focus cb" onFocus={onFocus} onBlur={onBlur} />
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Focus cb' })

      fireEvent.focus(box)
      flush()
      expect(onFocus).toHaveBeenCalledTimes(1)
      expect(box.hasAttribute(CheckboxRootDataAttributes.focused)).toBe(true)

      fireEvent.blur(box)
      flush()
      expect(onBlur).toHaveBeenCalledTimes(1)
      expect(box.hasAttribute(CheckboxRootDataAttributes.touched)).toBe(true)
    })
  })

  describe('CheckboxGroup integration', () => {
    it('reflects CheckboxGroup defaultValue and updates group on click', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup defaultValue={['a']} onValueChange={onValueChange}>
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const a = screen.getByRole('checkbox', { name: 'A' })
      const b = screen.getByRole('checkbox', { name: 'B' })
      expect(a.getAttribute('aria-checked')).toBe('true')
      expect(b.getAttribute('aria-checked')).toBe('false')

      fireEvent.click(b)
      flush()
      expect(b.getAttribute('aria-checked')).toBe('true')
      expect(onValueChange).toHaveBeenCalledWith(['a', 'b'], expect.anything())

      fireEvent.click(a)
      flush()
      expect(a.getAttribute('aria-checked')).toBe('false')
      expect(onValueChange).toHaveBeenCalledWith(['b'], expect.anything())
    })

    it('falls back to name prop when value is omitted inside CheckboxGroup', () => {
      render(() => (
        <CheckboxGroup defaultValue={['apple']}>
          <Checkbox.Root name="apple" aria-label="Apple" />
          <Checkbox.Root name="banana" aria-label="Banana" />
        </CheckboxGroup>
      ))

      expect(screen.getByRole('checkbox', { name: 'Apple' }).getAttribute('aria-checked')).toBe(
        'true',
      )
      expect(screen.getByRole('checkbox', { name: 'Banana' }).getAttribute('aria-checked')).toBe(
        'false',
      )
    })

    it('supports parent checkbox with allValues: unchecked -> indeterminate -> checked', () => {
      render(() => (
        <CheckboxGroup allValues={['a', 'b']}>
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const all = screen.getByRole('checkbox', { name: 'All' })
      const a = screen.getByRole('checkbox', { name: 'A' })
      const b = screen.getByRole('checkbox', { name: 'B' })

      expect(all.hasAttribute('data-parent')).toBe(true)
      expect(all.getAttribute('aria-checked')).toBe('false')

      fireEvent.click(a)
      flush()
      expect(all.getAttribute('aria-checked')).toBe('mixed')
      expect(all.hasAttribute(CheckboxRootDataAttributes.indeterminate)).toBe(true)

      fireEvent.click(b)
      flush()
      expect(all.getAttribute('aria-checked')).toBe('true')
      expect(all.hasAttribute(CheckboxRootDataAttributes.checked)).toBe(true)
    })

    it('toggles all child checkboxes when parent checkbox is clicked', () => {
      render(() => (
        <CheckboxGroup allValues={['a', 'b']}>
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root value="a" aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const all = screen.getByRole('checkbox', { name: 'All' })
      const a = screen.getByRole('checkbox', { name: 'A' })
      const b = screen.getByRole('checkbox', { name: 'B' })

      fireEvent.click(all)
      flush()
      expect(a.getAttribute('aria-checked')).toBe('true')
      expect(b.getAttribute('aria-checked')).toBe('true')
      expect(all.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(all)
      flush()
      expect(a.getAttribute('aria-checked')).toBe('false')
      expect(b.getAttribute('aria-checked')).toBe('false')
      expect(all.getAttribute('aria-checked')).toBe('false')
    })

    it('sets aria-controls on parent checkbox referencing child checkbox ids', () => {
      render(() => (
        <CheckboxGroup allValues={['a', 'b']}>
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root id="child-a" value="a" aria-label="A" />
          <Checkbox.Root id="child-b" value="b" aria-label="B" />
        </CheckboxGroup>
      ))
      flush()

      const all = screen.getByRole('checkbox', { name: 'All' })
      const boxA = screen.getByRole('checkbox', { name: 'A' })
      const boxB = screen.getByRole('checkbox', { name: 'B' })
      const controls = all.getAttribute('aria-controls') ?? ''
      expect(controls).toContain(boxA.id)
      expect(controls).toContain(boxB.id)
    })

    it('omits name from parent checkbox hidden input', () => {
      const { container } = render(() => (
        <form>
          <CheckboxGroup allValues={['a']}>
            <Checkbox.Root parent name="parent-name" aria-label="All" />
            <Checkbox.Root value="a" name="items" aria-label="A" />
          </CheckboxGroup>
        </form>
      ))
      const inputs = container.querySelectorAll('input[type="checkbox"]')
      expect(inputs[0]?.getAttribute('name')).toBeNull()
      expect(inputs[1]?.getAttribute('name')).toBe('items')
    })

    it('preserves disabled child state when parent checkbox toggles', () => {
      render(() => (
        <CheckboxGroup allValues={['a', 'b']} defaultValue={['a']}>
          <Checkbox.Root parent aria-label="All" />
          <Checkbox.Root value="a" disabled aria-label="A" />
          <Checkbox.Root value="b" aria-label="B" />
        </CheckboxGroup>
      ))

      const all = screen.getByRole('checkbox', { name: 'All' })
      const a = screen.getByRole('checkbox', { name: 'A' })
      const b = screen.getByRole('checkbox', { name: 'B' })

      fireEvent.click(all)
      flush()
      expect(a.getAttribute('aria-checked')).toBe('true')
      expect(b.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(all)
      flush()
      expect(a.getAttribute('aria-checked')).toBe('true')
      expect(b.getAttribute('aria-checked')).toBe('false')
    })

    it('does not emit uncheckedValue hidden input inside a CheckboxGroup', () => {
      const { container } = render(() => (
        <CheckboxGroup>
          <Checkbox.Root name="grp" value="a" uncheckedValue="none" aria-label="A" />
        </CheckboxGroup>
      ))
      expect(container.querySelector('input[type="hidden"]')).toBeNull()
    })

    it('cancels CheckboxGroup change when checkbox onCheckedChange calls details.cancel()', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <CheckboxGroup defaultValue={[]} onValueChange={onValueChange}>
          <Checkbox.Root
            value="a"
            aria-label="A"
            onCheckedChange={(_next, details) => details.cancel()}
          />
        </CheckboxGroup>
      ))
      fireEvent.click(screen.getByRole('checkbox', { name: 'A' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('checkbox', { name: 'A' }).getAttribute('aria-checked')).toBe('false')
    })

    it('submits checked group values in FormData', () => {
      const { container } = render(() => (
        <form>
          <CheckboxGroup defaultValue={['a', 'c']}>
            <Checkbox.Root name="fruits" value="a" aria-label="A" />
            <Checkbox.Root name="fruits" value="b" aria-label="B" />
            <Checkbox.Root name="fruits" value="c" aria-label="C" />
          </CheckboxGroup>
        </form>
      ))
      const formEl = container.querySelector('form')!
      expect(new FormData(formEl).getAll('fruits')).toEqual(['a', 'c'])
    })
  })

  describe('edge cases and state completeness', () => {
    it('does not set data-checked when unchecked', () => {
      render(() => <Checkbox.Root aria-label="Edge 1" />)
      const box = screen.getByRole('checkbox', { name: 'Edge 1' })
      expect(box.hasAttribute(CheckboxRootDataAttributes.checked)).toBe(false)
      expect(box.hasAttribute(CheckboxRootDataAttributes.unchecked)).toBe(true)
    })

    it('does not set data-indeterminate when indeterminate is false', () => {
      render(() => <Checkbox.Root aria-label="Edge 2" indeterminate={false} />)
      const box = screen.getByRole('checkbox', { name: 'Edge 2' })
      expect(box.hasAttribute(CheckboxRootDataAttributes.indeterminate)).toBe(false)
    })

    it('does not set data-required when required is false', () => {
      render(() => <Checkbox.Root aria-label="Edge 3" required={false} />)
      const box = screen.getByRole('checkbox', { name: 'Edge 3' })
      expect(box.hasAttribute(CheckboxRootDataAttributes.required)).toBe(false)
      expect(box.getAttribute('aria-required')).toBeNull()
    })

    it('does not set data-parent when parent is false', () => {
      render(() => <Checkbox.Root aria-label="Edge 4" parent={false} />)
      const box = screen.getByRole('checkbox', { name: 'Edge 4' })
      expect(box.hasAttribute('data-parent')).toBe(false)
    })

    it('preserves controlled checked value when defaultChecked differs', () => {
      render(() => <Checkbox.Root aria-label="Precedence" checked={false} defaultChecked />)
      const box = screen.getByRole('checkbox', { name: 'Precedence' })
      expect(box.getAttribute('aria-checked')).toBe('false')
    })

    it('ignores input change event when event.defaultPrevented is true', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => (
        <Checkbox.Root aria-label="Default prevented" onCheckedChange={onCheckedChange} />
      ))
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement
      const ev = new Event('change', { bubbles: true, cancelable: true })
      ev.preventDefault()
      input.dispatchEvent(ev)
      flush()
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('updates hidden input checked property when controlled checked changes without user click', () => {
      const [checked, setChecked] = createSignal(false)
      const { container } = render(() => (
        <Checkbox.Root aria-label="Sync input" checked={checked()} />
      ))
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement
      expect(input.checked).toBe(false)

      setChecked(true)
      flush()
      expect(input.checked).toBe(true)

      setChecked(false)
      flush()
      expect(input.checked).toBe(false)
    })

    it('does not render hidden uncheckedValue input when name is omitted', () => {
      const { container } = render(() => (
        <Checkbox.Root aria-label="No name" uncheckedValue="off" />
      ))
      expect(container.querySelector('input[type="hidden"]')).toBeNull()
    })

    it('removes hidden uncheckedValue input once checked', () => {
      const { container } = render(() => (
        <Checkbox.Root aria-label="Remove hidden" name="flag" uncheckedValue="0" value="1" />
      ))
      expect(container.querySelector('input[type="hidden"]')).toBeTruthy()

      fireEvent.click(screen.getByRole('checkbox', { name: 'Remove hidden' }))
      flush()
      expect(container.querySelector('input[type="hidden"]')).toBeNull()
    })

    it('restores hidden uncheckedValue input when unchecked again', () => {
      const { container } = render(() => (
        <Checkbox.Root aria-label="Restore hidden" name="flag" uncheckedValue="0" defaultChecked />
      ))
      expect(container.querySelector('input[type="hidden"]')).toBeNull()

      fireEvent.click(screen.getByRole('checkbox', { name: 'Restore hidden' }))
      flush()
      const hidden = container.querySelector('input[type="hidden"]') as HTMLInputElement
      expect(hidden).toBeTruthy()
      expect(hidden.value).toBe('0')
    })

    it('exposes complete CheckboxRootState in class callback', () => {
      let captured: Checkbox.Root.State | undefined
      render(() => (
        <Checkbox.Root
          aria-label="State check"
          defaultChecked
          readOnly
          required
          class={(s) => {
            captured = s
            return ''
          }}
        />
      ))
      expect(captured).toBeDefined()
      expect(captured?.checked).toBe(true)
      expect(captured?.readOnly).toBe(true)
      expect(captured?.required).toBe(true)
      expect(captured?.disabled).toBe(false)
      expect(captured?.indeterminate).toBe(false)
    })

    it('unregisters cleanly on unmount without throwing', () => {
      const { unmount } = render(() => (
        <Field.Root name="cleanup">
          <Checkbox.Root aria-label="Cleanup" />
        </Field.Root>
      ))
      expect(() => unmount()).not.toThrow()
    })

    it('handles multiple independent checkboxes without cross-talk', () => {
      render(() => (
        <div>
          <Checkbox.Root aria-label="First" />
          <Checkbox.Root aria-label="Second" />
        </div>
      ))
      const first = screen.getByRole('checkbox', { name: 'First' })
      const second = screen.getByRole('checkbox', { name: 'Second' })

      fireEvent.click(first)
      flush()
      expect(first.getAttribute('aria-checked')).toBe('true')
      expect(second.getAttribute('aria-checked')).toBe('false')
    })

    it('handles nested Checkbox.Indicator mounting and unmounting via controlled checked', () => {
      const [checked, setChecked] = createSignal(false)
      render(() => (
        <Checkbox.Root aria-label="Ctrl ind" checked={checked()}>
          <Checkbox.Indicator data-testid="ctrl-ind">✓</Checkbox.Indicator>
        </Checkbox.Root>
      ))
      expect(screen.queryByTestId('ctrl-ind')).toBeNull()

      setChecked(true)
      flush()
      expect(screen.getByTestId('ctrl-ind')).toBeTruthy()

      setChecked(false)
      flush()
      expect(screen.queryByTestId('ctrl-ind')).toBeNull()
    })

    it('supports static class string and static style object', () => {
      render(() => (
        <Checkbox.Root
          aria-label="Static styling"
          class="my-cb"
          style={{ 'border-width': '2px' }}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Static styling' })
      expect(box.classList.contains('my-cb')).toBe(true)
      expect(box.style.borderWidth).toBe('2px')
    })

    it('forwards aria-label to root element', () => {
      render(() => <Checkbox.Root aria-label="My Label" />)
      const box = screen.getByRole('checkbox', { name: 'My Label' })
      expect(box.getAttribute('aria-label')).toBe('My Label')
    })

    it('renders children inside the checkbox root', () => {
      render(() => (
        <Checkbox.Root aria-label="With child">
          <span data-testid="inner">icon</span>
        </Checkbox.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'With child' })
      expect(box.querySelector('[data-testid="inner"]')?.textContent).toBe('icon')
    })

    it('renders hidden input with empty string value when group item is unchecked and value prop is set', () => {
      const { container } = render(() => (
        <CheckboxGroup defaultValue={[]}>
          <Checkbox.Root value="alpha" aria-label="Alpha" />
        </CheckboxGroup>
      ))
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement
      expect(input.value).toBe('')

      fireEvent.click(screen.getByRole('checkbox', { name: 'Alpha' }))
      flush()
      expect(input.value).toBe('alpha')
    })

    it('supports Space key toggling back and forth multiple times', () => {
      render(() => <Checkbox.Root aria-label="Space loop" />)
      const box = screen.getByRole('checkbox', { name: 'Space loop' })

      fireEvent.keyDown(box, { key: ' ' })
      fireEvent.keyUp(box, { key: ' ' })
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')

      fireEvent.keyDown(box, { key: ' ' })
      fireEvent.keyUp(box, { key: ' ' })
      flush()
      expect(box.getAttribute('aria-checked')).toBe('false')
    })

    it('clears data-focused when checkbox becomes disabled while focused', () => {
      const [disabled, setDisabled] = createSignal(false)
      render(() => (
        <Field.Root>
          <Checkbox.Root aria-label="Focus disable" disabled={disabled()} />
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'Focus disable' })
      fireEvent.focus(box)
      flush()
      expect(box.hasAttribute(CheckboxRootDataAttributes.focused)).toBe(true)

      setDisabled(true)
      flush()
      expect(box.hasAttribute(CheckboxRootDataAttributes.focused)).toBe(false)
    })

    it('does not throw when Enter is pressed outside of a form', async () => {
      render(() => <Checkbox.Root aria-label="No form enter" />)
      const box = screen.getByRole('checkbox', { name: 'No form enter' })
      expect(() => fireEvent.keyDown(box, { key: 'Enter' })).not.toThrow()
      await Promise.resolve()
      expect(box.getAttribute('aria-checked')).toBe('false')
    })

    it('supports numeric tabindex=0 explicitly', () => {
      render(() => <Checkbox.Root aria-label="Tab 0" tabindex={0} />)
      expect(screen.getByRole('checkbox', { name: 'Tab 0' }).getAttribute('tabindex')).toBe('0')
    })

    it('renders hidden input outside of root span as sibling', () => {
      const { container } = render(() => <Checkbox.Root aria-label="Sibling" />)
      const box = screen.getByRole('checkbox', { name: 'Sibling' })
      const input = container.querySelector('input[type="checkbox"]')!
      expect(box.contains(input)).toBe(false)
      expect(input.parentElement).toBe(box.parentElement)
    })

    it('generates unique ids for multiple checkboxes without explicit id', () => {
      render(() => (
        <div>
          <Checkbox.Root aria-label="One" />
          <Checkbox.Root aria-label="Two" />
        </div>
      ))
      const one = screen.getByRole('checkbox', { name: 'One' })
      const two = screen.getByRole('checkbox', { name: 'Two' })
      expect(one.id).toBeTruthy()
      expect(two.id).toBeTruthy()
      expect(one.id).not.toBe(two.id)
    })

    it('does not call onCheckedChange on initial mount', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root
          aria-label="No mount call"
          defaultChecked
          onCheckedChange={onCheckedChange}
        />
      ))
      flush()
      expect(onCheckedChange).not.toHaveBeenCalled()
    })

    it('handles toggling when nativeButton is true', () => {
      const onCheckedChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Checkbox.Root
          aria-label="Native toggle"
          render={(p) => <button {...p} />}
          nativeButton
          onCheckedChange={onCheckedChange}
        />
      ))
      const box = screen.getByRole('checkbox', { name: 'Native toggle' })
      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
      expect(onCheckedChange).toHaveBeenCalledTimes(1)
    })

    it('works with Field.Validity render prop', () => {
      render(() => (
        <Field.Root name="v" validationMode="onBlur">
          <Checkbox.Root required aria-label="Valid test" />
          <Field.Validity>
            {(state) => <span data-testid="validity">{String(state.validity.valid)}</span>}
          </Field.Validity>
        </Field.Root>
      ))
      expect(screen.getByTestId('validity').textContent).toBe('null')
      const box = screen.getByRole('checkbox', { name: 'Valid test' })
      fireEvent.click(box)
      fireEvent.blur(box)
      flush()
      expect(screen.getByTestId('validity').textContent).toBe('true')
    })

    it('passes aria-invalid to hidden input as well as root', () => {
      const { container } = render(() => (
        <Field.Root invalid>
          <Checkbox.Root aria-label="Hidden invalid" />
        </Field.Root>
      ))
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement
      expect(input.getAttribute('aria-invalid')).toBe('true')
    })

    it('passes aria-describedby to hidden input as well as root', () => {
      const { container } = render(() => (
        <Checkbox.Root aria-label="Hidden desc" aria-describedby="my-desc" />
      ))
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement
      expect(input.getAttribute('aria-describedby')).toBe('my-desc')
    })

    it('does not mark Field filled when inside a CheckboxGroup', () => {
      render(() => (
        <Field.Root>
          <CheckboxGroup>
            <Checkbox.Root value="x" aria-label="X" />
          </CheckboxGroup>
        </Field.Root>
      ))
      const box = screen.getByRole('checkbox', { name: 'X' })
      fireEvent.click(box)
      flush()
      expect(box.getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('audit regressions (E7, E11)', () => {
    it('E7: toggles non-native Checkbox with explicit id via native <label for> and Field.Label', () => {
      const { container } = render(() => (
        <div>
          <label for="consent">Native Consent</label>
          <Checkbox.Root id="consent" />
          <Field.Root>
            <Field.Label>Field Consent</Field.Label>
            <Checkbox.Root id="field-consent" />
          </Field.Root>
        </div>
      ))

      const nativeLabel = screen.getByText<HTMLLabelElement>('Native Consent')
      const nativeInput = container.querySelector('#consent') as HTMLInputElement
      expect(nativeLabel.control).toBe(nativeInput)

      const boxes = screen.getAllByRole('checkbox')
      expect(boxes[0]!.id).not.toBe('consent')
      fireEvent.click(nativeLabel)
      flush()
      expect(boxes[0]!.getAttribute('aria-checked')).toBe('true')

      const fieldLabel = screen.getByText<HTMLLabelElement>('Field Consent')
      const fieldInput = container.querySelector('#field-consent') as HTMLInputElement
      expect(fieldLabel.control).toBe(fieldInput)
      expect(boxes[1]!.id).not.toBe('field-consent')
      fireEvent.click(fieldLabel)
      flush()
      expect(boxes[1]!.getAttribute('aria-checked')).toBe('true')
    })

    it('E11: inherits Fieldset.Root disabled while respecting native <legend> exception', () => {
      const { container } = render(() => (
        <Fieldset.Root disabled>
          <legend>
            <Checkbox.Root aria-label="In legend" />
          </legend>
          <Checkbox.Root aria-label="In body" />
        </Fieldset.Root>
      ))
      flush()

      const inLegend = screen.getByRole('checkbox', { name: 'In legend' })
      const inBody = screen.getByRole('checkbox', { name: 'In body' })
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

describe('<Checkbox.Root /> grouped parent forced indeterminate', () => {
  const allValues = ['a', 'b', 'c']

  function getCheckedValues() {
    return allValues.filter(
      (value) => screen.getByTestId(value).getAttribute('aria-checked') === 'true',
    )
  }

  function App(props: { disabledValue?: string }) {
    const [value, setValue] = createSignal<Array<string>>([])
    const [indeterminate, setIndeterminate] = createSignal(false)
    return (
      <div>
        <button onClick={() => setIndeterminate(true)}>force</button>
        <button onClick={() => setIndeterminate(false)}>unforce</button>
        <CheckboxGroup value={value()} onValueChange={setValue} allValues={allValues}>
          <Checkbox.Root parent indeterminate={indeterminate()} data-testid="parent" />
          <For each={allValues}>
            {(v) => (
              <Checkbox.Root value={v} disabled={v === props.disabledValue} data-testid={v} />
            )}
          </For>
        </CheckboxGroup>
      </div>
    )
  }

  function cycleToNone() {
    const parent = screen.getByTestId('parent')

    fireEvent.click(screen.getByTestId('a'))
    fireEvent.click(parent)
    expect(getCheckedValues()).toEqual(allValues)

    fireEvent.click(parent)
    expect(getCheckedValues()).toEqual([])

    fireEvent.click(screen.getByRole('button', { name: 'force' }))
    expect(parent.getAttribute('aria-checked')).toBe('mixed')

    return parent
  }

  it('returns to the mixed value once no longer forced after a full cycle', () => {
    render(() => <App />)
    const parent = cycleToNone()

    fireEvent.click(screen.getByRole('button', { name: 'unforce' }))
    expect(parent.getAttribute('aria-checked')).toBe('false')

    fireEvent.click(parent)
    expect(getCheckedValues()).toEqual(['a'])
  })

  it('checks every child while forced indeterminate after a full cycle', () => {
    render(() => <App />)
    const parent = cycleToNone()

    fireEvent.click(parent)
    expect(getCheckedValues()).toEqual(allValues)
  })

  it('keeps the cycle when forced indeterminate while already mixed', () => {
    // An unchecked disabled child keeps the group mixed once all others are checked.
    render(() => <App disabledValue="a" />)

    const parent = screen.getByTestId('parent')

    fireEvent.click(screen.getByTestId('b'))
    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
    expect(getCheckedValues()).toEqual(['b', 'c'])

    fireEvent.click(screen.getByRole('button', { name: 'force' }))
    fireEvent.click(parent)
    expect(getCheckedValues()).toEqual([])

    fireEvent.click(screen.getByRole('button', { name: 'unforce' }))
    fireEvent.click(parent)
    expect(getCheckedValues()).toEqual(['b'])
  })

  it('ignores a hidden input click canceled before it is handled', () => {
    const handleCheckedChange = vi.fn<(...args: Array<any>) => any>()
    render(() => <Checkbox.Root onCheckedChange={handleCheckedChange} />)

    const checkbox = screen.getByRole('checkbox')
    const input = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    event.preventDefault()
    fireEvent(input, event)

    expect(handleCheckedChange).not.toHaveBeenCalled()
    expect(checkbox.getAttribute('aria-checked')).toBe('false')
  })
})

describe('<Checkbox.Root /> change event details', () => {
  it('should report keyboard modifier event properties when calling onCheckedChange', () => {
    const handleChange = vi.fn<(checked: boolean, eventDetails: any) => any>(
      (_checked, eventDetails) => eventDetails,
    )
    render(() => <Checkbox.Root onCheckedChange={handleChange} />)

    fireEvent.click(screen.getByRole('checkbox'), { shiftKey: true })

    expect(handleChange.mock.calls.length).toBe(1)
    expect(handleChange.mock.results[0]?.value.event.shiftKey).toBe(true)
    expect(handleChange.mock.results[0]?.value.event.type).toBe('click')
  })

  it('reports the change event when the hidden input changes without a click', () => {
    const handleChange = vi.fn<(checked: boolean, eventDetails: any) => any>(
      (_checked, eventDetails) => eventDetails,
    )
    render(() => <Checkbox.Root onCheckedChange={handleChange} />)

    const input = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    input.checked = true
    fireEvent.change(input)

    expect(handleChange.mock.results[0]?.value.event.type).toBe('change')
  })

  it('preserves indeterminate property when a change is canceled on an indeterminate checkbox', () => {
    render(() => (
      <Checkbox.Root
        checked={false}
        indeterminate
        onCheckedChange={(_checked, details) => {
          details.cancel()
        }}
      />
    ))
    flush()

    const input = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    expect(input.indeterminate).toBe(true)

    fireEvent.click(screen.getByRole('checkbox'))
    flush()

    expect(input.checked).toBe(false)
    expect(input.indeterminate).toBe(true)
  })
})
