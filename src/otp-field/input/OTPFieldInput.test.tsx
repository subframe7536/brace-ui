import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Field } from '../../field'
import { REASONS } from '../../internals/reasons'
import { OTPField, OTPFieldInputDataAttributes } from '../index'

function pasteText(target: HTMLElement, text: string): void {
  const pasteEvent = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(pasteEvent, 'clipboardData', {
    value: {
      getData: (type: string) => (type === 'text/plain' ? text : ''),
    },
  })
  fireEvent(target, pasteEvent)
}

function pasteWithError(target: HTMLElement, error: Error): void {
  const pasteEvent = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(pasteEvent, 'clipboardData', {
    value: {
      getData() {
        throw error
      },
    },
  })
  fireEvent(target, pasteEvent)
}

function OTPFieldTest(props: Omit<OTPField.Root.Props, 'children' | 'length'> = {}) {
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

describe('<OTPField.Input />', () => {
  it('renders one textbox per slot', () => {
    render(() => <OTPFieldTest />)
    flush()

    expect(screen.getAllByRole('textbox')).toHaveLength(6)
  })

  it('throws a descriptive error when rendered outside <OTPField.Root>', () => {
    expect(() => render(() => <OTPField.Input />)).toThrow(/OTPField/)
  })

  it('moves focus with arrow keys in LTR', () => {
    render(() => <OTPFieldTest defaultValue="12" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[1]!.focus()
    flush()

    fireEvent.keyDown(inputs[1]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(inputs[2])

    fireEvent.keyDown(inputs[2]!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(inputs[1])
  })

  it('moves focus with arrow keys in RTL', () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <OTPFieldTest defaultValue="12" />
      </DirectionProvider>
    ))
    flush()

    const rtlInputs = screen.getAllByRole<HTMLInputElement>('textbox')
    rtlInputs[1]!.focus()
    flush()

    fireEvent.keyDown(rtlInputs[1]!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(rtlInputs[2])

    fireEvent.keyDown(rtlInputs[2]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(rtlInputs[1])
  })

  it('clamps ArrowLeft at slot 0 in LTR', () => {
    render(() => <OTPFieldTest defaultValue="12" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[0]!.focus()
    flush()

    fireEvent.keyDown(inputs[0]!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(inputs[0])
  })

  it('clamps ArrowRight at last slot when complete', () => {
    render(() => <OTPFieldTest defaultValue="123456" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[5]!.focus()
    flush()

    fireEvent.keyDown(inputs[5]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(inputs[5])
  })

  it('redirects focus to the first empty slot when a later empty slot is focused', () => {
    render(() => <OTPFieldTest defaultValue="12" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[4]!.focus()
    flush()

    expect(document.activeElement).toBe(inputs[2])
  })

  it('moves focus to the next slot after typing', () => {
    render(() => <OTPFieldTest defaultValue="1234" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[4]!.focus()
    flush()

    fireEvent.change(inputs[4]!, { target: { value: '5' } })
    expect(document.activeElement).toBe(inputs[5])
  })

  it('selects the last slot after typing into it for the first time', () => {
    render(() => <OTPFieldTest defaultValue="12345" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[5]!.focus()
    flush()

    fireEvent.change(inputs[5]!, { target: { value: '6' } })
    expect(document.activeElement).toBe(inputs[5])
    expect(inputs[5]!.selectionStart).toBe(0)
    expect(inputs[5]!.selectionEnd).toBe(1)
  })

  it('keeps focus in place when typing is canceled', () => {
    render(() => (
      <OTPFieldTest
        onValueChange={(_, details) => {
          details.cancel()
        }}
      />
    ))
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[0]!.focus()
    flush()

    fireEvent.change(inputs[0]!, { target: { value: '1' } })

    expect(inputs.map((i) => i.value)).toEqual(['', '', '', '', '', ''])
    expect(document.activeElement).toBe(inputs[0])
  })

  it('keeps the filled slot selected when typing an invalid character', () => {
    render(() => <OTPFieldTest defaultValue="1" />)
    flush()

    const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox')
    firstInput!.focus()
    flush()

    fireEvent.change(firstInput!, { target: { value: 'a' } })

    expect(firstInput!.value).toBe('1')
    expect(document.activeElement).toBe(firstInput)
    expect(firstInput!.selectionStart).toBe(0)
    expect(firstInput!.selectionEnd).toBe(1)
  })

  it('clears empty slot value when typing an invalid character into an empty slot', () => {
    const onValueInvalid = vi.fn<(...args: Array<any>) => any>()
    render(() => <OTPFieldTest onValueInvalid={onValueInvalid} />)
    flush()

    const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox')
    firstInput!.focus()
    flush()

    fireEvent.change(firstInput!, { target: { value: 'x' } })
    expect(firstInput!.value).toBe('')
    expect(onValueInvalid).toHaveBeenCalledTimes(1)
  })

  it('commits an IME composition once on compositionend instead of per intermediate change', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => <OTPFieldTest validationType="alphanumeric" onValueChange={onValueChange} />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    const firstInput = inputs[0]!
    firstInput.focus()
    flush()

    fireEvent.compositionStart(firstInput)
    fireEvent.change(firstInput, { target: { value: 'd' } })
    fireEvent.change(firstInput, { target: { value: 'dd' } })
    fireEvent.change(firstInput, { target: { value: 'ddd' } })

    expect(onValueChange).not.toHaveBeenCalled()
    expect(inputs.map((i) => i.value)).toEqual(['ddd', '', '', '', '', ''])

    fireEvent.compositionEnd(firstInput, { target: { value: 'ddd' } })

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenLastCalledWith('ddd', expect.anything())
    expect(inputs.map((i) => i.value)).toEqual(['d', 'd', 'd', '', '', ''])
    expect(document.activeElement).toBe(inputs[3])
  })

  it('reports characters rejected from a committed IME composition', () => {
    const onValueInvalid = vi.fn<(...args: Array<any>) => any>()
    render(() => <OTPFieldTest validationType="numeric" onValueInvalid={onValueInvalid} />)
    flush()

    const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox')
    firstInput!.focus()
    flush()

    fireEvent.compositionStart(firstInput!)
    fireEvent.change(firstInput!, { target: { value: '1a2' } })
    expect(onValueInvalid).not.toHaveBeenCalled()

    fireEvent.compositionEnd(firstInput!, { target: { value: '1a2' } })
    expect(onValueInvalid).toHaveBeenCalledTimes(1)
    expect(onValueInvalid.mock.calls[0]![0]).toBe('1a2')
  })

  it('ignores keyboard commands while a composition is buffered', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <OTPFieldTest validationType="alphanumeric" defaultValue="12" onValueChange={onValueChange} />
    ))
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    const thirdInput = inputs[2]!
    thirdInput.focus()
    flush()

    fireEvent.compositionStart(thirdInput)
    fireEvent.change(thirdInput, { target: { value: 'a' } })
    fireEvent.keyDown(thirdInput, { key: 'Backspace' })

    expect(onValueChange).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(thirdInput)
    expect(inputs.map((i) => i.value)).toEqual(['1', '2', 'a', '', '', ''])

    fireEvent.compositionEnd(thirdInput, { target: { value: '' } })
    expect(onValueChange).not.toHaveBeenCalled()
    expect(inputs.map((i) => i.value)).toEqual(['1', '2', '', '', '', ''])
  })

  it('does not commit a composition that ends after becoming disabled', () => {
    const [isDisabled, setIsDisabled] = createSignal(false)
    const onValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <OTPFieldTest
        validationType="alphanumeric"
        disabled={isDisabled()}
        onValueChange={onValueChange}
      />
    ))
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    const firstInput = inputs[0]!
    firstInput.focus()
    flush()

    fireEvent.compositionStart(firstInput)
    fireEvent.change(firstInput, { target: { value: 'abc' } })

    setIsDisabled(true)
    flush()

    fireEvent.compositionEnd(firstInput, { target: { value: 'abc' } })
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('does not commit a composition that ends after becoming readOnly', () => {
    const [isReadOnly, setIsReadOnly] = createSignal(false)
    const onValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <OTPFieldTest
        validationType="alphanumeric"
        readOnly={isReadOnly()}
        onValueChange={onValueChange}
      />
    ))
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    const firstInput = inputs[0]!
    firstInput.focus()
    flush()

    fireEvent.compositionStart(firstInput)
    fireEvent.change(firstInput, { target: { value: 'abc' } })

    setIsReadOnly(true)
    flush()

    fireEvent.compositionEnd(firstInput, { target: { value: 'abc' } })
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('ignores stray compositionEnd without a preceding compositionStart', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => <OTPFieldTest onValueChange={onValueChange} />)
    flush()

    const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox')
    fireEvent.compositionEnd(firstInput!, { target: { value: '123' } })
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('selects the slot value on mousedown', () => {
    render(() => <OTPFieldTest defaultValue="123" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    fireEvent.mouseDown(inputs[1]!)

    expect(document.activeElement).toBe(inputs[1])
    expect(inputs[1]!.selectionStart).toBe(0)
    expect(inputs[1]!.selectionEnd).toBe(1)
  })

  it('ignores mousedown when disabled', () => {
    render(() => <OTPFieldTest defaultValue="123" disabled />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    expect(fireEvent.mouseDown(inputs[0]!)).toBe(true)
  })

  it('allows a composed mousedown handler to prevent focus', () => {
    render(() => (
      <OTPField.Root length={1}>
        <OTPField.Input onMouseDown={(e) => e.preventDefault()} />
      </OTPField.Root>
    ))
    flush()

    const input = screen.getByRole<HTMLInputElement>('textbox')
    expect(fireEvent.mouseDown(input)).toBe(false)
    expect(document.activeElement).not.toBe(input)
  })

  it('allows a composed focus handler to prevent internal focus state', () => {
    render(() => (
      <OTPField.Root data-testid="root" length={1}>
        <OTPField.Input onFocus={(e) => (e as any).preventBaseUIHandler()} />
      </OTPField.Root>
    ))
    flush()

    const root = screen.getByTestId('root')
    const input = screen.getByRole<HTMLInputElement>('textbox')
    input.focus()
    flush()
    expect(root.hasAttribute('data-focused')).toBe(false)
  })

  it('allows a composed blur handler to preserve internal focus state', () => {
    render(() => (
      <div>
        <OTPField.Root data-testid="root" length={1}>
          <OTPField.Input onBlur={(e) => (e as any).preventBaseUIHandler()} />
        </OTPField.Root>
        <button type="button" data-testid="outside">
          Outside
        </button>
      </div>
    ))
    flush()

    const root = screen.getByTestId('root')
    const input = screen.getByRole<HTMLInputElement>('textbox')
    input.focus()
    flush()
    expect(root.hasAttribute('data-focused')).toBe(true)

    fireEvent.blur(input, { relatedTarget: screen.getByTestId('outside') })
    flush()
    expect(root.hasAttribute('data-focused')).toBe(true)
  })

  it('moves focus to the next slot when typing the same character into a filled slot', () => {
    render(() => <OTPFieldTest defaultValue="12" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[1]!.focus()
    flush()
    inputs[1]!.setSelectionRange(0, 1)

    fireEvent.keyDown(inputs[1]!, { key: '2' })
    expect(document.activeElement).toBe(inputs[2])
  })

  it('keeps focus on the final slot when typing the same character into it', () => {
    render(() => <OTPFieldTest defaultValue="123456" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[5]!.focus()
    flush()
    inputs[5]!.setSelectionRange(0, 1)

    fireEvent.keyDown(inputs[5]!, { key: '6' })
    expect(document.activeElement).toBe(inputs[5])
  })

  it('moves focus to the first slot with Home', () => {
    render(() => <OTPFieldTest defaultValue="1234" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[3]!.focus()
    flush()

    fireEvent.keyDown(inputs[3]!, { key: 'Home' })
    expect(document.activeElement).toBe(inputs[0])
  })

  it('moves focus to the empty end slot with End', () => {
    render(() => <OTPFieldTest defaultValue="1234" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[0]!.focus()
    flush()

    fireEvent.keyDown(inputs[0]!, { key: 'End' })
    expect(document.activeElement).toBe(inputs[4])
  })

  it('moves focus to the first slot with ArrowUp', () => {
    render(() => <OTPFieldTest defaultValue="1234" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[3]!.focus()
    flush()

    fireEvent.keyDown(inputs[3]!, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(inputs[0])
  })

  it('moves focus to the empty end slot with ArrowDown and stops propagation', () => {
    const onParentKeyDown = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <div onKeyDown={onParentKeyDown}>
        <OTPFieldTest defaultValue="1234" />
      </div>
    ))
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[0]!.focus()
    flush()

    fireEvent.keyDown(inputs[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(inputs[4])
    expect(onParentKeyDown).not.toHaveBeenCalled()
  })

  it('keeps focus on the empty end slot with ArrowDown', () => {
    render(() => <OTPFieldTest defaultValue="1234" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[4]!.focus()
    flush()

    fireEvent.keyDown(inputs[4]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(inputs[4])
  })

  it('keeps focus on the final slot with ArrowDown when the value is complete', () => {
    render(() => <OTPFieldTest defaultValue="123456" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[5]!.focus()
    flush()

    fireEvent.keyDown(inputs[5]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(inputs[5])
  })

  it('supports Ctrl+ArrowLeft and Meta+ArrowRight boundary jumps', () => {
    render(() => <OTPFieldTest defaultValue="1234" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[4]!.focus()
    flush()

    fireEvent.keyDown(inputs[4]!, { key: 'ArrowLeft', ctrlKey: true })
    expect(document.activeElement).toBe(inputs[0])

    fireEvent.keyDown(inputs[0]!, { key: 'ArrowRight', metaKey: true })
    expect(document.activeElement).toBe(inputs[4])
  })

  it('does not treat Alt+Ctrl+ArrowLeft as a boundary jump', () => {
    render(() => <OTPFieldTest defaultValue="1234" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[3]!.focus()
    flush()

    fireEvent.keyDown(inputs[3]!, { key: 'ArrowLeft', ctrlKey: true, altKey: true })
    expect(document.activeElement).toBe(inputs[2])
  })

  it('keeps arrow and Home/End navigation working in readonly mode', () => {
    render(() => <OTPFieldTest defaultValue="1234" readOnly />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[1]!.focus()
    flush()

    fireEvent.keyDown(inputs[1]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(inputs[2])

    fireEvent.keyDown(inputs[2]!, { key: 'Home' })
    expect(document.activeElement).toBe(inputs[0])

    fireEvent.keyDown(inputs[0]!, { key: 'End' })
    expect(document.activeElement).toBe(inputs[4])
  })

  it('leaves vertical arrow navigation unhandled in disabled mode', () => {
    const onParentKeyDown = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <div onKeyDown={onParentKeyDown}>
        <OTPFieldTest defaultValue="1234" disabled />
      </div>
    ))
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    fireEvent.keyDown(inputs[0]!, { key: 'ArrowDown' })
    expect(onParentKeyDown).toHaveBeenCalledTimes(1)
  })

  it('blocks Delete and Backspace from changing the value in readonly mode', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => <OTPFieldTest defaultValue="1234" readOnly onValueChange={onValueChange} />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[1]!.focus()
    flush()

    fireEvent.keyDown(inputs[1]!, { key: 'Delete' })
    fireEvent.keyDown(inputs[1]!, { key: 'Backspace' })
    fireEvent.keyDown(inputs[1]!, { key: 'Backspace', ctrlKey: true })

    expect(onValueChange).not.toHaveBeenCalled()
    expect(inputs.map((i) => i.value)).toEqual(['1', '2', '3', '4', '', ''])
  })

  it('blocks paste from changing the value in readonly mode', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => <OTPFieldTest defaultValue="12" readOnly onValueChange={onValueChange} />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    pasteText(inputs[0]!, '999999')

    expect(onValueChange).not.toHaveBeenCalled()
    expect(inputs.map((i) => i.value)).toEqual(['1', '2', '', '', '', ''])
  })

  it('ignores paste when clipboard text throws an error', () => {
    render(() => <OTPFieldTest defaultValue="123456" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    pasteWithError(inputs[0]!, new Error('Clipboard blocked'))
    expect(inputs.map((i) => i.value)).toEqual(['1', '2', '3', '4', '5', '6'])
  })

  it('ignores a paste event when clipboard text is empty', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => <OTPFieldTest defaultValue="12" onValueChange={onValueChange} />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    pasteText(inputs[0]!, '')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(inputs.map((i) => i.value)).toEqual(['1', '2', '', '', '', ''])
  })

  it('sets tabindex="0" only on the active slot for roving tab stop', () => {
    render(() => <OTPFieldTest defaultValue="12" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    // Active slot defaults to first empty slot (index 2)
    expect(inputs.map((i) => i.getAttribute('tabindex'))).toEqual([
      '-1',
      '-1',
      '0',
      '-1',
      '-1',
      '-1',
    ])

    inputs[1]!.focus()
    flush()
    expect(inputs.map((i) => i.getAttribute('tabindex'))).toEqual([
      '-1',
      '0',
      '-1',
      '-1',
      '-1',
      '-1',
    ])
  })

  it('deletes the current character and moves focus to the previous slot on Backspace', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => <OTPFieldTest defaultValue="1234" onValueChange={onValueChange} />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[2]!.focus()
    flush()

    fireEvent.keyDown(inputs[2]!, { key: 'Backspace' })
    expect(inputs.map((i) => i.value)).toEqual(['1', '2', '4', '', '', ''])
    expect(document.activeElement).toBe(inputs[1])
    expect(onValueChange).toHaveBeenLastCalledWith(
      '124',
      expect.objectContaining({ reason: REASONS.keyboard }),
    )
  })

  it('deletes the previous filled slot when backspacing on an empty non-first slot', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => <OTPFieldTest defaultValue="1234" onValueChange={onValueChange} />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[4]!.focus()
    flush()

    fireEvent.keyDown(inputs[4]!, { key: 'Backspace' })
    expect(inputs.map((i) => i.value)).toEqual(['1', '2', '3', '', '', ''])
    expect(document.activeElement).toBe(inputs[3])
  })

  it('clears all slots and focuses slot 0 with Ctrl+Backspace', () => {
    render(() => <OTPFieldTest defaultValue="1234" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[2]!.focus()
    flush()

    fireEvent.keyDown(inputs[2]!, { key: 'Backspace', ctrlKey: true })
    expect(inputs.map((i) => i.value)).toEqual(['', '', '', '', '', ''])
    expect(document.activeElement).toBe(inputs[0])
  })

  it('keeps focus in place when Backspace is canceled', () => {
    render(() => (
      <OTPFieldTest
        defaultValue="123"
        onValueChange={(_, details) => {
          details.cancel()
        }}
      />
    ))
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[2]!.focus()
    flush()

    fireEvent.keyDown(inputs[2]!, { key: 'Backspace' })
    expect(inputs.map((i) => i.value)).toEqual(['1', '2', '3', '', '', ''])
    expect(document.activeElement).toBe(inputs[2])
  })

  it('deletes the current character with Delete without moving focus', () => {
    render(() => <OTPFieldTest defaultValue="1234" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[1]!.focus()
    flush()

    fireEvent.keyDown(inputs[1]!, { key: 'Delete' })
    expect(inputs.map((i) => i.value)).toEqual(['1', '3', '4', '', '', ''])
    expect(document.activeElement).toBe(inputs[1])
  })

  it('selects the previous slot value after backspacing into the first slot', () => {
    render(() => <OTPFieldTest defaultValue="12" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[1]!.focus()
    flush()

    fireEvent.keyDown(inputs[1]!, { key: 'Backspace' })
    expect(document.activeElement).toBe(inputs[0])
    expect(inputs[0]!.selectionStart).toBe(0)
    expect(inputs[0]!.selectionEnd).toBe(1)
  })

  it('keeps focus in place when paste is canceled', () => {
    render(() => (
      <OTPFieldTest
        onValueChange={(_, details) => {
          details.cancel()
        }}
      />
    ))
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[0]!.focus()
    flush()

    pasteText(inputs[0]!, '123456')
    expect(inputs.map((i) => i.value)).toEqual(['', '', '', '', '', ''])
    expect(document.activeElement).toBe(inputs[0])
  })

  it('replaces values from the middle when pasting into a later slot', () => {
    render(() => <OTPFieldTest defaultValue="12" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[2]!.focus()
    flush()

    pasteText(inputs[2]!, '34 56')
    expect(inputs.map((i) => i.value)).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(document.activeElement).toBe(inputs[5])
  })

  it('marks each input as complete when all slots are filled', () => {
    render(() => <OTPFieldTest defaultValue="123456" />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    for (const input of inputs) {
      expect(input.hasAttribute(OTPFieldInputDataAttributes.complete)).toBe(true)
      expect(input.hasAttribute(OTPFieldInputDataAttributes.filled)).toBe(true)
    }
  })

  it('adds disabled and readonly state attributes to each slot', () => {
    render(() => <OTPFieldTest disabled readOnly />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    for (const input of inputs) {
      expect(input.disabled).toBe(true)
      expect(input.readOnly).toBe(true)
      expect(input.hasAttribute(OTPFieldInputDataAttributes.disabled)).toBe(true)
      expect(input.hasAttribute(OTPFieldInputDataAttributes.readonly)).toBe(true)
    }
  })

  it('applies the Field.Label aria-labelledby to every slot', () => {
    render(() => (
      <Field.Root>
        <Field.Label>One-time code</Field.Label>
        <OTPFieldTest />
      </Field.Root>
    ))
    flush()

    const label = screen.getByText('One-time code')
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    for (const input of inputs) {
      expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    }
  })

  it('keeps the shared label on the first slot even if aria-label is provided on slot 0', () => {
    render(() => (
      <Field.Root>
        <Field.Label>Code</Field.Label>
        <OTPField.Root length={2}>
          <OTPField.Input aria-label="Digit 1" />
          <OTPField.Input aria-label="Digit 2" />
        </OTPField.Root>
      </Field.Root>
    ))
    flush()

    const label = screen.getByText('Code')
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    expect(inputs[0]!.getAttribute('aria-label')).toBeNull()
    expect(inputs[0]!.getAttribute('aria-labelledby')).toBe(label.id)
    expect(inputs[1]!.getAttribute('aria-label')).toBe('Digit 2')
    expect(inputs[1]!.getAttribute('aria-labelledby')).toBeNull()
  })

  it('sets enterkeyhint="next" on non-last slots and "done" on the last slot', () => {
    render(() => <OTPFieldTest />)
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    for (const input of inputs.slice(0, -1)) {
      expect(input.getAttribute('enterkeyhint')).toBe('next')
    }
    expect(inputs[5]!.getAttribute('enterkeyhint')).toBe('done')
  })

  it('avoids double-committing when input and change fire with the same value', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => <OTPFieldTest onValueChange={onValueChange} />)
    flush()

    const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox')
    fireEvent.input(firstInput!, { target: { value: '7' } })
    fireEvent.change(firstInput!, { target: { value: '7' } })

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith('7', expect.anything())
  })

  it('supports function class, style, ref, and render prop on OTPField.Input', () => {
    let capturedRef: HTMLInputElement | undefined

    render(() => (
      <OTPField.Root length={2} defaultValue="9">
        <OTPField.Input
          ref={(el) => {
            capturedRef = el
          }}
          class={(s) => (s.filled ? `slot-${s.index}-filled` : 'empty')}
          style={(s) => ({ 'font-weight': s.filled ? 'bold' : 'normal' })}
          render={(p, s) => <input {...(p as Record<string, unknown>)} data-slot-val={s.value} />}
        />
        <OTPField.Input />
      </OTPField.Root>
    ))
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    expect(inputs[0]!.classList.contains('slot-0-filled')).toBe(true)
    expect(inputs[0]!.getAttribute('data-slot-val')).toBe('9')
    expect(capturedRef).toBe(inputs[0])
  })

  it('preserves aria-label on slot 0 when no shared Field.Label is present', () => {
    render(() => (
      <OTPField.Root length={2}>
        <OTPField.Input aria-label="Digit 1" />
        <OTPField.Input aria-label="Digit 2" />
      </OTPField.Root>
    ))
    flush()

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    expect(inputs[0]!.getAttribute('aria-label')).toBe('Digit 1')
    expect(inputs[1]!.getAttribute('aria-label')).toBe('Digit 2')
  })

  it('assigns unique sequential slot ids and values before DOM registration completes', () => {
    render(() => (
      <OTPField.Root length={3} defaultValue="456">
        <OTPField.Input />
        <OTPField.Input />
        <OTPField.Input />
      </OTPField.Root>
    ))

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    expect(new Set(inputs.map((el) => el.id)).size).toBe(3)
    expect(inputs.map((el) => el.value)).toEqual(['4', '5', '6'])
    expect(inputs.map((el) => el.getAttribute('tabindex'))).toEqual(['-1', '-1', '0'])
  })
})
