import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Form } from '../../form'
import { REASONS } from '../../internals/reasons'
import { OTPField, OTPFieldInputDataAttributes, OTPFieldRootDataAttributes } from '../index'

function pasteText(target: HTMLElement, text: string): void {
  const pasteEvent = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(pasteEvent, 'clipboardData', {
    value: {
      getData: (type: string) => (type === 'text/plain' ? text : ''),
    },
  })
  fireEvent(target, pasteEvent)
}

function OTPFieldSix(props: Omit<OTPField.Root.Props, 'children' | 'length'> = {}) {
  return (
    <OTPField.Root length={6} {...props}>
      <OTPField.Input />
      <OTPField.Input />
      <OTPField.Input />
      <OTPField.Input />
      <OTPField.Input />
      <OTPField.Input />
    </OTPField.Root>
  )
}

function getSlotValues(): string {
  return (screen.getAllByRole('textbox') as Array<HTMLInputElement>)
    .map((input) => input.value)
    .join('')
}

describe('<OTPField.Root />', () => {
  describe('value handling', () => {
    it('renders empty slots by default', () => {
      render(() => <OTPFieldSix />)
      flush()
      expect(getSlotValues()).toBe('')
    })

    it('splits the default value across inputs', () => {
      render(() => <OTPFieldSix defaultValue="123456" name="otp" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp"]')

      expect(inputs.map((i) => i.value)).toEqual(['1', '2', '3', '4', '5', '6'])
      expect(hiddenInput?.value).toBe('123456')
    })

    it('clamps overlong default values and strips invalid characters', () => {
      render(() => <OTPFieldSix defaultValue="12a34b56c789" name="otp" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp"]')

      expect(inputs.map((i) => i.value)).toEqual(['1', '2', '3', '4', '5', '6'])
      expect(inputs[0]!.getAttribute('maxlength')).toBe('6')
      for (const input of inputs.slice(1)) {
        expect(input.hasAttribute('maxlength')).toBe(false)
      }
      expect(hiddenInput?.value).toBe('123456')
    })

    it('supports grouped layouts with Separator without affecting slot ordering', () => {
      render(() => (
        <OTPField.Root defaultValue="123456" length={6}>
          <div data-testid="first-group">
            <OTPField.Input />
            <OTPField.Input />
            <OTPField.Input />
          </div>
          <OTPField.Separator>-</OTPField.Separator>
          <div data-testid="second-group">
            <OTPField.Input />
            <OTPField.Input />
            <OTPField.Input />
          </div>
        </OTPField.Root>
      ))
      flush()

      const root = screen.getByRole('group')
      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>

      expect(root.contains(screen.getByTestId('first-group'))).toBe(true)
      expect(root.contains(screen.getByTestId('second-group'))).toBe(true)
      expect(screen.getByText('-')).toBeTruthy()
      expect(inputs.map((i) => i.value)).toEqual(['1', '2', '3', '4', '5', '6'])
    })

    it('updates rendered value in controlled mode', () => {
      const [val, setVal] = createSignal('123456')

      render(() => <OTPFieldSix value={val()} />)
      flush()
      expect(getSlotValues()).toBe('123456')

      setVal('654321')
      flush()
      expect(getSlotValues()).toBe('654321')
    })

    it('normalizes controlled value changes', () => {
      const [val, setVal] = createSignal('1a2b3c')

      render(() => <OTPFieldSix value={val()} />)
      flush()
      expect(getSlotValues()).toBe('123')

      setVal('99x88y77z66')
      flush()
      expect(getSlotValues()).toBe('998877')
    })

    it('redirects focus when controlled value shrinks externally', () => {
      const [val, setVal] = createSignal('123456')

      render(() => <OTPFieldSix value={val()} />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[5]!.focus()
      flush()
      expect(document.activeElement).toBe(inputs[5])

      setVal('12')
      flush()
      expect(document.activeElement).toBe(inputs[2])
    })

    it('keeps focus on a slot that is still reachable after a controlled value shrinks', () => {
      const [val, setVal] = createSignal('123456')

      render(() => <OTPFieldSix value={val()} />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[1]!.focus()
      flush()
      expect(document.activeElement).toBe(inputs[1])

      setVal('123')
      flush()
      expect(document.activeElement).toBe(inputs[1])
    })

    it('does not move focus into the field when controlled value is cleared while focus is outside', () => {
      const [val, setVal] = createSignal('123456')

      render(() => (
        <div>
          <OTPFieldSix value={val()} />
          <button type="button" data-testid="outside">
            Outside
          </button>
        </div>
      ))
      flush()

      const outside = screen.getByTestId('outside')
      outside.focus()
      expect(document.activeElement).toBe(outside)

      setVal('')
      flush()
      expect(document.activeElement).toBe(outside)
    })

    it('accepts typing and Backspace after a controlled clear while focused', () => {
      const [val, setVal] = createSignal('123')

      render(() => <OTPFieldSix value={val()} onValueChange={setVal} />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[3]!.focus()
      flush()

      setVal('')
      flush()
      expect(document.activeElement).toBe(inputs[0])

      fireEvent.change(inputs[0]!, { target: { value: '9' } })
      flush()
      expect(val()).toBe('9')
      expect(document.activeElement).toBe(inputs[1])

      fireEvent.keyDown(inputs[1]!, { key: 'Backspace' })
      flush()
      expect(val()).toBe('')
      expect(document.activeElement).toBe(inputs[0])
    })

    it('supports custom length=4', () => {
      render(() => (
        <OTPField.Root length={4} defaultValue="12345" name="pin">
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
        </OTPField.Root>
      ))
      flush()

      expect(getSlotValues()).toBe('1234')
      const hidden = document.querySelector<HTMLInputElement>('input[name="pin"]')
      expect(hidden?.getAttribute('minlength')).toBe('4')
      expect(hidden?.getAttribute('maxlength')).toBe('4')
    })

    it('omits hidden input when length is 0 or non-positive', () => {
      const { container } = render(() => <OTPField.Root length={0} name="empty-otp" />)
      flush()

      expect(container.querySelector('input[name="empty-otp"]')).toBeNull()
    })
  })

  describe('prop: validationType', () => {
    it('defaults to numeric validation with numeric inputMode and digit patterns', () => {
      render(() => <OTPFieldSix defaultValue="1a2b3" name="otp-num" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-num"]')

      expect(getSlotValues()).toBe('123')
      expect(inputs[0]!.getAttribute('pattern')).toBe(String.raw`\d{1}`)
      expect(inputs[0]!.getAttribute('inputmode')).toBe('numeric')
      expect(hidden?.getAttribute('pattern')).toBe(String.raw`\d{6}`)
      expect(hidden?.getAttribute('inputmode')).toBe('numeric')
    })

    it('supports alphabetic values when set to alpha', () => {
      render(() => <OTPFieldSix defaultValue="1a2b3Cd4" validationType="alpha" name="otp-alpha" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-alpha"]')

      expect(inputs.map((i) => i.value)).toEqual(['a', 'b', 'C', 'd', '', ''])
      expect(inputs[0]!.getAttribute('pattern')).toBe('[a-zA-Z]{1}')
      expect(inputs[0]!.getAttribute('inputmode')).toBe('text')
      expect(hidden?.getAttribute('pattern')).toBe('[a-zA-Z]{6}')
    })

    it('supports typing alphabetic values when set to alpha', () => {
      render(() => <OTPFieldSix validationType="alpha" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[0]!, { target: { value: 'a1B2c' } })
      expect(getSlotValues()).toBe('aBc')
    })

    it('supports alphanumeric values when set to alphanumeric', () => {
      render(() => <OTPFieldSix validationType="alphanumeric" name="otp-alnum" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-alnum"]')

      fireEvent.change(inputs[0]!, { target: { value: 'A1-B2c3' } })
      expect(getSlotValues()).toBe('A1B2c3')
      expect(inputs[0]!.getAttribute('pattern')).toBe('[a-zA-Z0-9]{1}')
      expect(hidden?.getAttribute('pattern')).toBe('[a-zA-Z0-9]{6}')
    })

    it('applies single-character validation pattern to every visible slot', () => {
      render(() => <OTPFieldSix validationType="alphanumeric" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      for (const input of inputs) {
        expect(input.getAttribute('pattern')).toBe('[a-zA-Z0-9]{1}')
      }
    })

    it('omits pattern when validationType is none', () => {
      render(() => <OTPFieldSix name="otp-none" validationType="none" />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp-none"]')

      expect(firstInput!.hasAttribute('pattern')).toBe(false)
      expect(hiddenInput?.hasAttribute('pattern')).toBe(false)
    })

    it('allows custom inputMode when validationType is none', () => {
      render(() => <OTPFieldSix name="otp-none" validationType="none" inputMode="numeric" />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp-none"]')

      expect(firstInput!.getAttribute('inputmode')).toBe('numeric')
      expect(hiddenInput?.getAttribute('inputmode')).toBe('numeric')
    })

    it('allows overriding built-in inputMode when needed', () => {
      render(() => <OTPFieldSix name="otp-tel" validationType="numeric" inputMode="tel" />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp-tel"]')

      expect(firstInput!.getAttribute('inputmode')).toBe('tel')
      expect(hiddenInput?.getAttribute('inputmode')).toBe('tel')
    })
  })

  describe('prop: normalizeValue', () => {
    it('supports custom normalization when validationType is none', () => {
      render(() => (
        <OTPFieldSix
          validationType="none"
          normalizeValue={(v) => v.replaceAll('-', '').toUpperCase()}
        />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[0]!, { target: { value: 'a-b-c' } })
      expect(getSlotValues()).toBe('ABC')
    })

    it('composes with built-in validation and advances focus', () => {
      render(() => (
        <OTPFieldSix
          validationType="alphanumeric"
          normalizeValue={(value) => value.toUpperCase()}
        />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[0]!.focus()
      flush()

      fireEvent.change(inputs[0]!, { target: { value: 'a!' } })
      expect(getSlotValues()).toBe('A')
      expect(document.activeElement).toBe(inputs[1])
    })

    it('composes built-in validation and custom normalization for pasted values', () => {
      render(() => (
        <OTPFieldSix
          validationType="alphanumeric"
          normalizeValue={(value) => value.toUpperCase()}
        />
      ))
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, 'ab-12 cd!')
      expect(getSlotValues()).toBe('AB12CD')
    })

    it('composes built-in validation and custom normalization from a non-first slot', () => {
      render(() => (
        <OTPFieldSix
          defaultValue="AB"
          validationType="alphanumeric"
          normalizeValue={(value) => value.toUpperCase()}
        />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[2]!.focus()
      flush()

      fireEvent.change(inputs[2]!, { target: { value: 'cd!' } })
      expect(getSlotValues()).toBe('ABCD')
      expect(document.activeElement).toBe(inputs[4])
    })

    it('normalizes initial defaultValue with normalizeValue', () => {
      render(() => (
        <OTPFieldSix
          defaultValue="ab12"
          validationType="alphanumeric"
          normalizeValue={(v) => v.toUpperCase()}
        />
      ))
      flush()

      expect(getSlotValues()).toBe('AB12')
    })

    it('re-filters characters returned by normalizeValue against validationType', () => {
      render(() => <OTPFieldSix validationType="numeric" normalizeValue={(v) => `${v}abc`} />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(firstInput!, { target: { value: '42' } })
      expect(getSlotValues()).toBe('42')
    })
  })

  describe('prop: onValueChange', () => {
    it('fires input-change reason when typing', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix onValueChange={onValueChange} />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(firstInput!, { target: { value: '5' } })

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenCalledWith(
        '5',
        expect.objectContaining({ reason: REASONS.inputChange }),
      )
    })

    it('fires input-clear reason when clearing a slot by input', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix defaultValue="123" onValueChange={onValueChange} />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[1]!, { target: { value: '' } })

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenCalledWith(
        '13',
        expect.objectContaining({ reason: REASONS.inputClear }),
      )
    })

    it('fires input-paste reason when pasting', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix onValueChange={onValueChange} />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, '987')

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenCalledWith(
        '987',
        expect.objectContaining({ reason: 'input-paste' }),
      )
    })

    it('fires keyboard reason when deleting via Backspace or Delete', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix defaultValue="123" onValueChange={onValueChange} />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.keyDown(inputs[2]!, { key: 'Backspace' })

      expect(onValueChange).toHaveBeenCalledWith(
        '12',
        expect.objectContaining({ reason: REASONS.keyboard }),
      )
    })

    it('does not fire when normalized value equals current value', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix defaultValue="12" onValueChange={onValueChange} />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, '12')

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('prevents uncontrolled value update when details.cancel() is called', () => {
      render(() => (
        <OTPFieldSix
          defaultValue="12"
          onValueChange={(_, details) => {
            details.cancel()
          }}
        />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[2]!, { target: { value: '3' } })
      expect(getSlotValues()).toBe('12')
    })
  })

  describe('prop: onValueInvalid', () => {
    it('fires when typing is normalized before the OTP value updates', () => {
      const order: Array<string> = []
      const onValueInvalid = vi.fn<(...args: Array<any>) => any>(() => order.push('invalid'))
      const onValueChange = vi.fn<(...args: Array<any>) => any>(() => order.push('change'))

      render(() => <OTPFieldSix onValueChange={onValueChange} onValueInvalid={onValueInvalid} />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(firstInput!, { target: { value: '1a' } })

      expect(order).toEqual(['invalid', 'change'])
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0]![0]).toBe('1a')
      expect(onValueInvalid.mock.calls[0]![1].reason).toBe(REASONS.inputChange)
    })

    it('fires when custom normalization removes characters', () => {
      const onValueInvalid = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <OTPFieldSix
          validationType="none"
          normalizeValue={(v) => v.replaceAll('x', '')}
          onValueInvalid={onValueInvalid}
        />
      ))
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(firstInput!, { target: { value: '1x2' } })

      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0]![0]).toBe('1x2')
      expect(getSlotValues()).toBe('12')
    })

    it('fires when custom normalization removes characters after built-in validation', () => {
      const onValueInvalid = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <OTPFieldSix
          validationType="numeric"
          normalizeValue={(v) => v.replaceAll('0', '')}
          onValueInvalid={onValueInvalid}
        />
      ))
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(firstInput!, { target: { value: '102' } })

      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0]![0]).toBe('102')
      expect(getSlotValues()).toBe('12')
    })

    it('fires when custom normalization removes all characters after built-in validation', () => {
      const onValueInvalid = vi.fn<(...args: Array<any>) => any>()
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <OTPFieldSix
          validationType="numeric"
          normalizeValue={(v) => v.replaceAll('0', '')}
          onValueChange={onValueChange}
          onValueInvalid={onValueInvalid}
        />
      ))
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(firstInput!, { target: { value: '00' } })

      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('fires input-paste when pasted text is normalized before the OTP value updates', () => {
      const onValueInvalid = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix onValueInvalid={onValueInvalid} />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, '12ab34')

      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0]![0]).toBe('12ab34')
      expect(onValueInvalid.mock.calls[0]![1].reason).toBe('input-paste')
      expect(getSlotValues()).toBe('1234')
    })

    it('fires input-paste when custom normalization removes characters after built-in validation', () => {
      const onValueInvalid = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <OTPFieldSix
          validationType="alphanumeric"
          normalizeValue={(v) => v.replaceAll('z', '')}
          onValueInvalid={onValueInvalid}
        />
      ))
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, 'a1z2')

      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0]![0]).toBe('a1z2')
      expect(onValueInvalid.mock.calls[0]![1].reason).toBe('input-paste')
      expect(getSlotValues()).toBe('a12')
    })

    it('does not fire when all entered characters are valid', () => {
      const onValueInvalid = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix onValueInvalid={onValueInvalid} />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(firstInput!, { target: { value: '123' } })
      pasteText(firstInput!, '456')

      expect(onValueInvalid).not.toHaveBeenCalled()
    })
  })

  describe('prop: onValueComplete', () => {
    it('fires when typing completes the OTP', () => {
      const onValueComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix defaultValue="12345" onValueComplete={onValueComplete} />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[5]!, { target: { value: '6' } })

      expect(onValueComplete).toHaveBeenCalledTimes(1)
      expect(onValueComplete.mock.calls[0]![0]).toBe('123456')
      expect(onValueComplete.mock.calls[0]![1].reason).toBe(REASONS.inputChange)
    })

    it('fires input-paste when pasting completes the OTP', () => {
      const onValueComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix onValueComplete={onValueComplete} />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, '123456')

      expect(onValueComplete).toHaveBeenCalledTimes(1)
      expect(onValueComplete.mock.calls[0]![0]).toBe('123456')
      expect(onValueComplete.mock.calls[0]![1].reason).toBe('input-paste')
    })

    it('fires input-paste when a complete paste replaces a complete OTP with the same value', () => {
      const onValueComplete = vi.fn<(...args: Array<any>) => any>()
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <OTPFieldSix
          defaultValue="123456"
          onValueChange={onValueChange}
          onValueComplete={onValueComplete}
        />
      ))
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, '123456')

      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueComplete).toHaveBeenCalledTimes(1)
      expect(onValueComplete.mock.calls[0]![0]).toBe('123456')
      expect(onValueComplete.mock.calls[0]![1].reason).toBe('input-paste')
    })

    it('fires input-paste when pasting into a middle slot completes the OTP', () => {
      const onValueComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix defaultValue="12" onValueComplete={onValueComplete} />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(inputs[2]!, '3456')

      expect(onValueComplete).toHaveBeenCalledTimes(1)
      expect(onValueComplete.mock.calls[0]![0]).toBe('123456')
      expect(onValueComplete.mock.calls[0]![1].reason).toBe('input-paste')
    })

    it('does not fire when a completion-making paste is canceled', () => {
      const onValueComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <OTPFieldSix
          onValueChange={(_, details) => details.cancel()}
          onValueComplete={onValueComplete}
        />
      ))
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, '123456')

      expect(onValueComplete).not.toHaveBeenCalled()
    })

    it('does not fire before the OTP becomes complete', () => {
      const onValueComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix onValueComplete={onValueComplete} />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, '12345')

      expect(onValueComplete).not.toHaveBeenCalled()
    })

    it('runs after onValueChange when completing', () => {
      const order: Array<string> = []
      render(() => (
        <OTPFieldSix
          defaultValue="12345"
          onValueChange={() => order.push('change')}
          onValueComplete={() => order.push('complete')}
        />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[5]!, { target: { value: '6' } })
      flush()

      expect(order).toEqual(['change', 'complete'])
    })

    it('does not fire again when a controlled value changes from one complete value to another', () => {
      const [val, setVal] = createSignal('123456')
      const onValueComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <OTPFieldSix value={val()} onValueChange={setVal} onValueComplete={onValueComplete} />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[0]!, { target: { value: '9' } })
      flush()

      expect(val()).toBe('923456')
      expect(onValueComplete).not.toHaveBeenCalled()
    })

    it('fires after an asynchronously accepted controlled completion', () => {
      const [val, setVal] = createSignal('12345')
      const onValueComplete = vi.fn<(...args: Array<any>) => any>()
      let nextPending = ''

      render(() => (
        <OTPFieldSix
          value={val()}
          onValueChange={(v) => {
            nextPending = v
          }}
          onValueComplete={onValueComplete}
        />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[5]!, { target: { value: '6' } })
      expect(onValueComplete).not.toHaveBeenCalled()

      setVal(nextPending)
      flush()
      expect(onValueComplete).toHaveBeenCalledTimes(1)
      expect(onValueComplete.mock.calls[0]![0]).toBe('123456')
    })

    it('does not fire later for a stale controlled completion attempt', () => {
      const [val, setVal] = createSignal('12345')
      const onValueComplete = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <OTPFieldSix
          value={val()}
          onValueChange={() => {
            // reject first completion
          }}
          onValueComplete={onValueComplete}
        />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[5]!, { target: { value: '6' } })
      flush()

      // External update to a different value clears the stale pending completion
      setVal('999999')
      flush()
      expect(onValueComplete).not.toHaveBeenCalled()
    })
  })

  describe('prop: autoComplete', () => {
    it('applies default one-time-code autocomplete to the first slot and hidden input only', () => {
      render(() => <OTPFieldSix name="otp-ac" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-ac"]')

      expect(inputs[0]!.getAttribute('autocomplete')).toBe('one-time-code')
      for (const input of inputs.slice(1)) {
        expect(input.getAttribute('autocomplete')).toBe('off')
      }
      expect(hidden?.getAttribute('autocomplete')).toBe('one-time-code')
    })

    it('allows overriding the autocomplete attribute on first slot and hidden input', () => {
      render(() => <OTPFieldSix name="otp-ac-custom" autoComplete="off" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-ac-custom"]')

      expect(inputs[0]!.getAttribute('autocomplete')).toBe('off')
      expect(hidden?.getAttribute('autocomplete')).toBe('off')
    })
  })

  describe('prop: disabled', () => {
    it('disables every slot and hidden input and prevents value changes', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <OTPFieldSix name="otp-dis" disabled defaultValue="12" onValueChange={onValueChange} />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-dis"]')

      for (const input of inputs) {
        expect(input.disabled).toBe(true)
        expect(input.hasAttribute(OTPFieldInputDataAttributes.disabled)).toBe(true)
      }
      expect(hidden?.disabled).toBe(true)

      pasteText(inputs[0]!, '999999')
      fireEvent.keyDown(inputs[1]!, { key: 'Backspace' })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(getSlotValues()).toBe('12')
      expect(hidden?.value).toBe('12')
    })

    it('sets data-disabled on root when disabled', () => {
      render(() => <OTPFieldSix data-testid="root" disabled />)
      flush()

      expect(screen.getByTestId('root').hasAttribute(OTPFieldRootDataAttributes.disabled)).toBe(
        true,
      )
    })

    it('inherits disabled state from Field.Root', () => {
      render(() => (
        <Field.Root disabled>
          <OTPFieldSix data-testid="root" />
        </Field.Root>
      ))
      flush()

      expect(screen.getByTestId('root').hasAttribute(OTPFieldRootDataAttributes.disabled)).toBe(
        true,
      )
      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      for (const input of inputs) {
        expect(input.disabled).toBe(true)
      }
    })
  })

  describe('prop: readOnly', () => {
    it('marks every slot and hidden input as readonly and prevents value changes', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <OTPFieldSix name="otp-ro" readOnly defaultValue="12" onValueChange={onValueChange} />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-ro"]')

      for (const input of inputs) {
        expect(input.readOnly).toBe(true)
        expect(input.hasAttribute(OTPFieldInputDataAttributes.readonly)).toBe(true)
      }
      expect(hidden?.readOnly).toBe(true)

      pasteText(inputs[0]!, '999999')
      fireEvent.keyDown(inputs[1]!, { key: 'Backspace' })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(getSlotValues()).toBe('12')
      expect(hidden?.value).toBe('12')
    })

    it('tracks focus state when a readonly slot receives focus', () => {
      render(() => <OTPFieldSix data-testid="root" readOnly defaultValue="12" />)
      flush()

      const root = screen.getByTestId('root')
      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[0]!.focus()
      flush()

      expect(root.hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(true)
      expect(root.hasAttribute(OTPFieldRootDataAttributes.readonly)).toBe(true)
    })

    it('ignores hidden-input autofill when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix name="otp-ro-auto" readOnly onValueChange={onValueChange} />)
      flush()

      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-ro-auto"]')!
      fireEvent.change(hidden, { target: { value: '123456' } })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(getSlotValues()).toBe('')
    })
  })

  describe('prop: mask', () => {
    it('renders password slot inputs when mask is true', () => {
      const { container } = render(() => <OTPFieldSix mask defaultValue="12" />)
      flush()

      const passwordInputs = container.querySelectorAll('input[type="password"]')
      expect(passwordInputs).toHaveLength(6)
    })

    it('renders text slot inputs when mask is false (default)', () => {
      render(() => <OTPFieldSix defaultValue="12" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      for (const input of inputs) {
        expect(input.type).toBe('text')
      }
    })

    it('allows overriding the input type on individual slots', () => {
      const { container } = render(() => (
        <OTPField.Root length={3} mask>
          <OTPField.Input />
          <OTPField.Input type="text" />
          <OTPField.Input />
        </OTPField.Root>
      ))
      flush()

      const slotInputs = Array.from(container.querySelectorAll('input:not([aria-hidden="true"])'))
      expect((slotInputs[0] as HTMLInputElement).type).toBe('password')
      expect((slotInputs[1] as HTMLInputElement).type).toBe('text')
      expect((slotInputs[2] as HTMLInputElement).type).toBe('password')
    })
  })

  describe('prop: autoSubmit', () => {
    it('does not auto-submit the owning form when the OTP becomes complete by default', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <form onSubmit={handleSubmit}>
          <OTPFieldSix defaultValue="12345" />
        </form>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[5]!, { target: { value: '6' } })
      flush()

      expect(handleSubmit).not.toHaveBeenCalled()
    })

    it('submits the completed named OTP value from the owning form when enabled', () => {
      let submittedCode: FormDataEntryValue | null = null
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) => {
        e.preventDefault()
        submittedCode = new FormData(e.currentTarget as HTMLFormElement).get('code')
      })

      render(() => (
        <form onSubmit={handleSubmit}>
          <OTPFieldSix name="code" defaultValue="12345" autoSubmit />
        </form>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[5]!, { target: { value: '6' } })
      flush()

      expect(handleSubmit).toHaveBeenCalledTimes(1)
      expect(submittedCode).toBe('123456')
    })

    it('runs onValueComplete immediately before auto-submitting the form', () => {
      const order: Array<string> = []
      render(() => (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            order.push('submit')
          }}
        >
          <OTPFieldSix
            defaultValue="12345"
            autoSubmit
            onValueComplete={() => order.push('complete')}
          />
        </form>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[5]!, { target: { value: '6' } })
      flush()

      expect(order).toEqual(['complete', 'submit'])
    })

    it('does not submit the owning form before the OTP becomes complete when enabled', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <form onSubmit={handleSubmit}>
          <OTPFieldSix autoSubmit />
        </form>
      ))
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, '12345')
      flush()

      expect(handleSubmit).not.toHaveBeenCalled()
    })

    it('keeps the completed value when the owning form has no requestSubmit method', () => {
      render(() => (
        <form data-testid="form">
          <OTPFieldSix defaultValue="12345" autoSubmit />
        </form>
      ))
      flush()

      const form = screen.getByTestId('form') as HTMLFormElement
      Object.defineProperty(form, 'requestSubmit', { value: undefined, configurable: true })

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[5]!, { target: { value: '6' } })
      flush()

      expect(getSlotValues()).toBe('123456')
    })

    it('submits on complete paste when autoSubmit is enabled', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <form onSubmit={handleSubmit}>
          <OTPFieldSix autoSubmit />
        </form>
      ))
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, '654321')
      flush()

      expect(handleSubmit).toHaveBeenCalledTimes(1)
    })
  })

  describe('prop: form', () => {
    it('sets form attribute on every visible slot and hidden input', () => {
      render(() => (
        <div>
          <form id="ext-otp-form" />
          <OTPFieldSix form="ext-otp-form" name="code" />
        </div>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="code"]')

      for (const input of inputs) {
        expect(input.getAttribute('form')).toBe('ext-otp-form')
      }
      expect(hidden?.getAttribute('form')).toBe('ext-otp-form')
    })

    it('submits an associated external form when used with autoSubmit', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <div>
          <form id="external-form" onSubmit={handleSubmit} />
          <OTPFieldSix form="external-form" defaultValue="12345" autoSubmit />
        </div>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[5]!, { target: { value: '6' } })
      flush()

      expect(handleSubmit).toHaveBeenCalledTimes(1)
    })

    it('does not submit an ancestor form when the explicit form id is not a form element', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <form onSubmit={handleSubmit}>
          <div id="not-a-form" />
          <OTPFieldSix form="not-a-form" defaultValue="12345" autoSubmit />
        </form>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[5]!, { target: { value: '6' } })
      flush()

      // Hidden input has form="not-a-form" so hiddenEl.form is null, and associatedElement is a DIV
      expect(handleSubmit).not.toHaveBeenCalled()
    })
  })

  describe('interactions', () => {
    it('fills consecutive slots when typing multiple characters into the first input', () => {
      render(() => <OTPFieldSix />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[0]!, { target: { value: '1234' } })

      expect(inputs.map((i) => i.value)).toEqual(['1', '2', '3', '4', '', ''])
      expect(document.activeElement).toBe(inputs[4])
    })

    it('replaces consecutive slots when typing multiple characters into a later input', () => {
      render(() => <OTPFieldSix defaultValue="123456" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[2]!.focus()
      flush()

      fireEvent.change(inputs[2]!, { target: { value: '98' } })
      expect(inputs.map((i) => i.value)).toEqual(['1', '2', '9', '8', '5', '6'])
      expect(document.activeElement).toBe(inputs[4])
    })

    it('fills consecutive slots when pasting a code', () => {
      render(() => <OTPFieldSix />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(inputs[0]!, '456789')
      expect(inputs.map((i) => i.value)).toEqual(['4', '5', '6', '7', '8', '9'])
      expect(document.activeElement).toBe(inputs[5])
    })

    it('does not fire onValueChange for Delete on an empty slot', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix defaultValue="12" onValueChange={onValueChange} />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[2]!.focus()
      flush()

      fireEvent.keyDown(inputs[2]!, { key: 'Delete' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not fire onValueChange for Backspace on an already-empty first slot', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix onValueChange={onValueChange} />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[0]!.focus()
      flush()

      fireEvent.keyDown(inputs[0]!, { key: 'Backspace' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('moves focus after an asynchronously accepted controlled change', () => {
      const [val, setVal] = createSignal('')
      let pending = ''

      render(() => (
        <OTPFieldSix
          value={val()}
          onValueChange={(next) => {
            pending = next
          }}
        />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[0]!.focus()
      flush()

      fireEvent.change(inputs[0]!, { target: { value: '7' } })
      expect(document.activeElement).toBe(inputs[0])

      setVal(pending)
      flush()
      expect(document.activeElement).toBe(inputs[1])
    })

    it('does not move focus later for a stale controlled change', () => {
      const [val, setVal] = createSignal('')

      render(() => (
        <OTPFieldSix
          value={val()}
          onValueChange={() => {
            // reject
          }}
        />
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[0]!.focus()
      flush()

      fireEvent.change(inputs[0]!, { target: { value: '7' } })
      setVal('99')
      flush()
      expect(document.activeElement).toBe(inputs[0])
    })
  })

  describe('form integration', () => {
    it('renders hidden validation input with the provided name', () => {
      render(() => <OTPFieldSix name="otp-code" defaultValue="123456" />)
      flush()

      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-code"]')
      expect(hidden).toBeTruthy()
      expect(hidden?.value).toBe('123456')
      expect(hidden?.getAttribute('aria-hidden')).toBe('true')
      expect(hidden?.getAttribute('tabindex')).toBe('-1')
    })

    it('renders a fallback hidden input id when name is not provided', () => {
      render(() => <OTPFieldSix id="my-otp" />)
      flush()

      const hidden = document.getElementById('my-otp-hidden-input') as HTMLInputElement | null
      expect(hidden).toBeTruthy()
      expect(hidden?.tagName).toBe('INPUT')
    })

    it('redirects hidden validation input focus to the first visible slot', () => {
      render(() => <OTPFieldSix name="otp-focus" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-focus"]')!
      fireEvent.focus(hidden)

      expect(document.activeElement).toBe(inputs[0])
    })

    it('redirects hidden input invalid event to focus the first visible slot', () => {
      render(() => <OTPFieldSix name="otp-inv" required />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-inv"]')!
      fireEvent.invalid(hidden)

      expect(document.activeElement).toBe(inputs[0])
    })

    it('handles autofill through the hidden input', () => {
      render(() => <OTPFieldSix name="otp-auto" />)
      flush()

      const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp-auto"]')!
      fireEvent.change(hiddenInput, { target: { value: '987654' } })

      expect(getSlotValues()).toBe('987654')
    })

    it('composes validation and custom normalization during hidden input autofill', () => {
      const onValueInvalid = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <OTPFieldSix
          name="otp-auto-norm"
          validationType="alphanumeric"
          normalizeValue={(v) => v.toUpperCase()}
          onValueInvalid={onValueInvalid}
        />
      ))
      flush()

      const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp-auto-norm"]')!
      fireEvent.change(hiddenInput, { target: { value: 'ab-12!cd' } })

      expect(getSlotValues()).toBe('AB12CD')
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
    })

    it('preserves uncontrolled value on native form reset (matching Base UI)', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form data-testid="form">
          <OTPFieldSix name="code" defaultValue="12" onValueChange={onValueChange} />
        </Form>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[2]!, { target: { value: '34' } })
      expect(getSlotValues()).toBe('1234')
      onValueChange.mockClear()

      const form = screen.getByTestId('form') as HTMLFormElement
      form.reset()
      flush()
      expect(getSlotValues()).toBe('1234')
      expect(new FormData(form).get('code')).toBe('1234')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('prevents native form reset when onValueChange cancels reset', () => {
      render(() => (
        <Form data-testid="form">
          <OTPFieldSix
            name="code"
            defaultValue="12"
            onValueChange={(next, details) => {
              if (next === '12') {
                details.cancel()
              }
            }}
          />
        </Form>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(inputs[2]!, { target: { value: '3' } })
      expect(getSlotValues()).toBe('123')

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()
      expect(getSlotValues()).toBe('123')
    })

    it('does not reset controlled value on native form reset', () => {
      render(() => (
        <Form data-testid="form">
          <OTPFieldSix name="code" value="999" />
        </Form>
      ))
      flush()

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()
      expect(getSlotValues()).toBe('999')
    })

    it('submits the hidden input value in native FormData', () => {
      let submitted: FormDataEntryValue | null = null
      render(() => (
        <form
          data-testid="form"
          onSubmit={(e) => {
            e.preventDefault()
            submitted = new FormData(e.currentTarget).get('otp')
          }}
        >
          <OTPFieldSix name="otp" defaultValue="424242" />
        </form>
      ))
      flush()

      fireEvent.submit(screen.getByTestId('form'))
      expect(submitted).toBe('424242')
    })

    it('sets required attribute on slots and hidden input when required is true', () => {
      render(() => <OTPFieldSix name="otp-req" required />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-req"]')!
      for (const input of inputs) {
        expect(input.required).toBe(true)
        expect(input.hasAttribute(OTPFieldInputDataAttributes.required)).toBe(true)
      }
      expect(hidden.required).toBe(true)
    })
  })

  describe('field integration', () => {
    it('associates Field.Label with the root and slots', () => {
      render(() => (
        <Field.Root name="code">
          <Field.Label>Verification code</Field.Label>
          <OTPFieldSix data-testid="otp-root" />
        </Field.Root>
      ))
      flush()

      const root = screen.getByTestId('otp-root')
      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const label = screen.getByText('Verification code')

      expect(root.getAttribute('aria-labelledby')).toBe(label.id)
      expect(inputs[0]!.getAttribute('aria-labelledby')).toBe(label.id)
    })

    it('applies Field.Description aria-describedby to the group', () => {
      render(() => (
        <Field.Root name="code">
          <Field.Description>Enter the 6-digit code</Field.Description>
          <OTPFieldSix data-testid="otp-root" />
        </Field.Root>
      ))
      flush()

      const root = screen.getByTestId('otp-root')
      const description = screen.getByText('Enter the 6-digit code')
      expect(root.getAttribute('aria-describedby')).toContain(description.id)
    })

    it('tracks dirty, touched, filled, and focused states with Field.Root', () => {
      render(() => (
        <Form data-testid="form">
          <Field.Root name="code">
            <Field.Label>Verification code</Field.Label>
            <OTPFieldSix data-testid="otp-root" defaultValue="12" />
          </Field.Root>
        </Form>
      ))
      flush()

      const root = screen.getByTestId('otp-root')
      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>

      expect(root.hasAttribute(OTPFieldRootDataAttributes.filled)).toBe(true)
      expect(root.hasAttribute(OTPFieldRootDataAttributes.dirty)).toBe(false)

      inputs[2]!.focus()
      flush()
      expect(root.hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(true)

      fireEvent.change(inputs[2]!, { target: { value: '3' } })
      expect(root.hasAttribute(OTPFieldRootDataAttributes.dirty)).toBe(true)

      fireEvent.blur(inputs[3]!)
      expect(root.hasAttribute(OTPFieldRootDataAttributes.touched)).toBe(true)
      expect(root.hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(false)
    })

    it('validates the latest value only after focus leaves the OTP field in onBlur mode', () => {
      const validate = vi.fn<(val: unknown) => string | null>((val) =>
        String(val) === '123456' ? 'Invalid verification code' : null,
      )

      render(() => (
        <Field.Root name="code" validationMode="onBlur" validate={validate}>
          <OTPFieldSix data-testid="otp-root" defaultValue="123456" />
          <Field.Error />
        </Field.Root>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[0]!.focus()
      flush()
      // Moving focus to sibling slot does not trigger blur validation
      fireEvent.blur(inputs[0]!, { relatedTarget: inputs[1]! })
      flush()
      expect(validate).not.toHaveBeenCalled()

      // Blurring outside the root triggers validation
      fireEvent.blur(inputs[1]!, { relatedTarget: null })
      flush()
      expect(validate).toHaveBeenCalledTimes(1)
      expect(screen.getByText('Invalid verification code')).toBeTruthy()
    })

    it('sets aria-invalid on slots when Field.Root is invalid', () => {
      render(() => (
        <Field.Root invalid>
          <OTPFieldSix data-testid="otp-root" />
        </Field.Root>
      ))
      flush()

      const root = screen.getByTestId('otp-root')
      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      expect(root.hasAttribute(OTPFieldRootDataAttributes.invalid)).toBe(true)
      for (const input of inputs) {
        expect(input.getAttribute('aria-invalid')).toBe('true')
      }
    })
  })

  describe('accessibility & state attributes', () => {
    it('renders role="group" on root', () => {
      render(() => <OTPFieldSix />)
      flush()
      expect(screen.getByRole('group')).toBeTruthy()
    })

    it('forwards root aria-describedby to the group', () => {
      render(() => (
        <div>
          <span id="hint">Hint text</span>
          <OTPFieldSix aria-describedby="hint" />
        </div>
      ))
      flush()
      expect(screen.getByRole('group').getAttribute('aria-describedby')).toBe('hint')
    })

    it('forwards root aria-labelledby to the group only', () => {
      render(() => (
        <div>
          <span id="heading">OTP Heading</span>
          <OTPFieldSix aria-labelledby="heading" />
        </div>
      ))
      flush()

      expect(screen.getByRole('group').getAttribute('aria-labelledby')).toBe('heading')
      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      for (const input of inputs) {
        expect(input.getAttribute('aria-labelledby')).toBeNull()
      }
    })

    it('derives sequential slot ids from root id prop', () => {
      render(() => <OTPFieldSix id="otp" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      expect(inputs.map((i) => i.id)).toEqual(['otp', 'otp-2', 'otp-3', 'otp-4', 'otp-5', 'otp-6'])
    })

    it('sets data-complete when all slots are filled and removes it when incomplete', () => {
      const [val, setVal] = createSignal('12345')
      render(() => <OTPFieldSix data-testid="root" value={val()} />)
      flush()

      const root = screen.getByTestId('root')
      expect(root.hasAttribute(OTPFieldRootDataAttributes.complete)).toBe(false)

      setVal('123456')
      flush()
      expect(root.hasAttribute(OTPFieldRootDataAttributes.complete)).toBe(true)

      setVal('123')
      flush()
      expect(root.hasAttribute(OTPFieldRootDataAttributes.complete)).toBe(false)
    })

    it('updates standalone filled and focused state on the root', () => {
      render(() => <OTPFieldSix data-testid="root" />)
      flush()

      const root = screen.getByTestId('root')
      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      expect(root.hasAttribute(OTPFieldRootDataAttributes.filled)).toBe(false)
      expect(root.hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(false)

      inputs[0]!.focus()
      flush()
      expect(root.hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(true)

      fireEvent.change(inputs[0]!, { target: { value: '1' } })
      flush()
      expect(root.hasAttribute(OTPFieldRootDataAttributes.filled)).toBe(true)

      fireEvent.blur(inputs[1]!)
      flush()
      expect(root.hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(false)
    })

    it('supports function class, style, ref, and render prop on root', () => {
      let capturedRef: HTMLDivElement | undefined

      render(() => (
        <OTPField.Root
          length={2}
          defaultValue="12"
          ref={(el) => {
            capturedRef = el
          }}
          class={(s) => (s.complete ? 'is-complete' : 'incomplete')}
          style={(s) => ({ opacity: s.complete ? 1 : 0.5 })}
          render={(p, s) => <section {...(p as Record<string, unknown>)} data-len={s.length} />}
        >
          <OTPField.Input />
          <OTPField.Input />
        </OTPField.Root>
      ))
      flush()

      const root = screen.getByRole('group')
      expect(root.tagName).toBe('SECTION')
      expect(root.classList.contains('is-complete')).toBe(true)
      expect(root.getAttribute('data-len')).toBe('2')
      expect(capturedRef).toBe(root)
    })

    it('removes data-focused when the focused field becomes disabled', () => {
      const [isDisabled, setIsDisabled] = createSignal(false)
      render(() => <OTPFieldSix data-testid="root" disabled={isDisabled()} />)
      flush()

      const root = screen.getByTestId('root')
      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      firstInput!.focus()
      flush()
      expect(root.hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(true)

      setIsDisabled(true)
      flush()
      expect(root.hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(false)
    })

    it('keeps data-focused when focus moves between sibling slots', () => {
      render(() => <OTPFieldSix data-testid="root" defaultValue="12" />)
      flush()

      const root = screen.getByTestId('root')
      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[0]!.focus()
      flush()
      expect(root.hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(true)

      fireEvent.blur(inputs[0]!, { relatedTarget: inputs[1]! })
      inputs[1]!.focus()
      flush()
      expect(root.hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(true)
    })

    it('unmounts cleanly when OTPField.Root is removed while focused', () => {
      const [mounted, setMounted] = createSignal(true)
      render(() => (
        <Show when={mounted()}>
          <OTPFieldSix data-testid="root" />
        </Show>
      ))
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      firstInput!.focus()
      flush()
      expect(screen.getByTestId('root').hasAttribute(OTPFieldRootDataAttributes.focused)).toBe(true)

      setMounted(false)
      flush()
      expect(screen.queryByTestId('root')).toBeNull()
    })

    it('applies all root data attributes simultaneously when complete, disabled, readOnly, and required', () => {
      render(() => (
        <OTPFieldSix data-testid="root" defaultValue="123456" disabled readOnly required />
      ))
      flush()

      const root = screen.getByTestId('root')
      expect(root.hasAttribute(OTPFieldRootDataAttributes.complete)).toBe(true)
      expect(root.hasAttribute(OTPFieldRootDataAttributes.filled)).toBe(true)
      expect(root.hasAttribute(OTPFieldRootDataAttributes.disabled)).toBe(true)
      expect(root.hasAttribute(OTPFieldRootDataAttributes.readonly)).toBe(true)
      expect(root.hasAttribute(OTPFieldRootDataAttributes.required)).toBe(true)
    })

    it('sets autocorrect="off" and spellcheck="false" on every slot input', () => {
      render(() => <OTPFieldSix />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      for (const input of inputs) {
        expect(input.getAttribute('autocorrect')).toBe('off')
        expect(input.getAttribute('spellcheck')).toBe('false')
      }
    })

    it('keeps hidden input value synchronized with controlled value updates', () => {
      const [val, setVal] = createSignal('12')
      render(() => <OTPFieldSix name="sync-otp" value={val()} />)
      flush()

      const hidden = document.querySelector<HTMLInputElement>('input[name="sync-otp"]')!
      expect(hidden.value).toBe('12')

      setVal('5678')
      flush()
      expect(hidden.value).toBe('5678')
    })

    it('keeps hidden input value synchronized after uncontrolled edits', () => {
      render(() => <OTPFieldSix name="sync-uncontrolled" />)
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      const hidden = document.querySelector<HTMLInputElement>('input[name="sync-uncontrolled"]')!

      fireEvent.change(inputs[0]!, { target: { value: '345' } })
      flush()
      expect(hidden.value).toBe('345')
    })

    it('ignores hidden input autofill when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <OTPFieldSix name="otp-dis-auto" disabled onValueChange={onValueChange} />)
      flush()

      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-dis-auto"]')!
      fireEvent.change(hidden, { target: { value: '123456' } })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(getSlotValues()).toBe('')
    })

    it('restores hidden input value when hidden-input autofill is canceled', () => {
      render(() => (
        <OTPFieldSix
          name="otp-cancel-auto"
          defaultValue="12"
          onValueChange={(_, details) => details.cancel()}
        />
      ))
      flush()

      const hidden = document.querySelector<HTMLInputElement>('input[name="otp-cancel-auto"]')!
      fireEvent.change(hidden, { target: { value: '999999' } })
      expect(hidden.value).toBe('12')
    })

    it('supports numeric validation stripping whitespace from pasted codes', () => {
      render(() => <OTPFieldSix />)
      flush()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      pasteText(firstInput!, ' 123 456 ')
      expect(getSlotValues()).toBe('123456')
    })

    it('supports Separator with custom attributes', () => {
      render(() => (
        <OTPField.Root length={2}>
          <OTPField.Input />
          <OTPField.Separator data-testid="sep">·</OTPField.Separator>
          <OTPField.Input />
        </OTPField.Root>
      ))
      flush()

      const sep = screen.getByTestId('sep')
      expect(sep.textContent).toBe('·')
      expect(sep.getAttribute('role')).toBe('separator')
    })

    it('exposes data-dirty on slots when edited inside Field.Root', () => {
      render(() => (
        <Field.Root name="otp">
          <OTPFieldSix defaultValue="1" />
        </Field.Root>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      expect(inputs[0]!.hasAttribute(OTPFieldInputDataAttributes.dirty)).toBe(false)

      fireEvent.change(inputs[1]!, { target: { value: '2' } })
      flush()
      expect(inputs[0]!.hasAttribute(OTPFieldInputDataAttributes.dirty)).toBe(true)
    })

    it('exposes data-touched on slots after blurring outside Field.Root', () => {
      render(() => (
        <Field.Root name="otp">
          <OTPFieldSix />
        </Field.Root>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[0]!.focus()
      fireEvent.blur(inputs[0]!)
      flush()

      expect(inputs[0]!.hasAttribute(OTPFieldInputDataAttributes.touched)).toBe(true)
    })

    it('marks field valid on blur when validation passes', () => {
      render(() => (
        <Field.Root
          name="otp"
          validationMode="onBlur"
          validate={(v) => (String(v).length === 6 ? null : 'Incomplete')}
        >
          <OTPFieldSix data-testid="root" defaultValue="123456" />
        </Field.Root>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      inputs[0]!.focus()
      fireEvent.blur(inputs[0]!)
      flush()

      expect(screen.getByTestId('root').hasAttribute(OTPFieldRootDataAttributes.valid)).toBe(true)
      expect(inputs[0]!.hasAttribute(OTPFieldInputDataAttributes.valid)).toBe(true)
    })

    it('clears form errors when OTP value changes', () => {
      render(() => (
        <Form errors={{ code: 'Invalid OTP' }}>
          <Field.Root name="code">
            <OTPFieldSix />
            <Field.Error />
          </Field.Root>
        </Form>
      ))
      flush()

      expect(screen.getByText('Invalid OTP')).toBeTruthy()

      const [firstInput] = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      fireEvent.change(firstInput!, { target: { value: '1' } })
      flush()

      expect(screen.queryByText('Invalid OTP')).toBeNull()
    })

    it('does not expose aria-invalid when field is both invalid and disabled', () => {
      render(() => (
        <Field.Root invalid disabled>
          <OTPFieldSix />
        </Field.Root>
      ))
      flush()

      const inputs = screen.getAllByRole('textbox') as Array<HTMLInputElement>
      for (const input of inputs) {
        expect(input.getAttribute('aria-invalid')).toBeNull()
      }
    })
  })

  describe('audit regressions (E12)', () => {
    it('sets aria-invalid on OTP slots when required Form submit fails and preserves explicit overrides', () => {
      const { container } = render(() => (
        <Form>
          <Field.Root name="code">
            <OTPField.Root length={2} required>
              <OTPField.Input aria-label="Digit 1" />
              <OTPField.Input aria-label="Digit 2" />
            </OTPField.Root>
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))

      const form = container.querySelector('form') as HTMLFormElement
      fireEvent.submit(form)
      flush()

      const slot1 = screen.getByRole('textbox', { name: 'Digit 1' })
      const slot2 = screen.getByRole('textbox', { name: 'Digit 2' })
      expect(slot1.hasAttribute('data-invalid')).toBe(true)
      expect(slot1.getAttribute('aria-invalid')).toBe('true')
      expect(slot2.getAttribute('aria-invalid')).toBe('true')
    })
  })
})
