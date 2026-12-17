import { fireEvent, render, screen } from '@solidjs/testing-library'
import { action, createSignal, flush, isPending } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Form } from '../../form'
import { NumberField } from '../index'

function pasteInto(input: HTMLInputElement, text: string) {
  const pasteEvent = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(pasteEvent, 'clipboardData', {
    value: {
      getData: (type: string) => (type === 'text/plain' ? text : ''),
    },
  })
  input.dispatchEvent(pasteEvent)
  flush()
}

describe('<NumberField.Root />', () => {
  describe('decimal stepping', () => {
    function stepFrom(value: number, step: number, min?: number, decrease = false) {
      const change = vi.fn<(value: number | null) => void>()
      render(() => (
        <NumberField.Root
          defaultValue={value}
          step={step}
          min={min}
          snapOnStep={min !== undefined}
          onValueChange={change}
          name="amount"
        >
          <NumberField.Input />
          <NumberField.Increment>Increase</NumberField.Increment>
          <NumberField.Decrement>Decrease</NumberField.Decrement>
        </NumberField.Root>
      ))
      const button = screen.getByText(decrease ? 'Decrease' : 'Increase')
      fireEvent.click(button)
      return { button, change }
    }
    it('cleans cancellation noise when a step leaves a small difference', () => {
      expect(stepFrom(10.1, 10, undefined, true).change.mock.lastCall?.[0]).toBe(0.1)
    })
    it('keeps a difference beyond 15 significant digits', () => {
      expect(
        stepFrom(100_000.00000000006, 100_000, undefined, true).change.mock.lastCall?.[0],
      ).toBe(5.82076609134674e-11)
    })
    it('snaps to zero from a negative min', () => {
      expect(stepFrom(-0.1, 0.1, -0.3).change.mock.lastCall?.[0]).toBe(0)
    })
    it('advances consecutive ticks from a distant min', () => {
      const { button, change } = stepFrom(0, 0.01, -10_000_000)
      fireEvent.click(button)
      expect(change.mock.calls.map((call) => call[0])).toEqual([0.01, 0.02])
      expect(document.querySelector<HTMLInputElement>('[name=amount]')?.value).toBe('0.02')
    })
    it('increments a calculated price from the displayed cent', () => {
      expect(stepFrom(19.99 - 19.95, 0.01, 0).change.mock.lastCall?.[0]).toBe(0.05)
    })
    it('advances when division lands just short of a tick', () => {
      expect(stepFrom(16_384, 0.01, 0).change.mock.lastCall?.[0]).toBe(16_384.01)
    })
  })
  it('accepts both Swiss apostrophes with grouping disabled', () => {
    const change = vi.fn<(value: number | null) => void>()
    render(() => (
      <NumberField.Root locale="de-CH" format={{ useGrouping: false }} onValueChange={change}>
        <NumberField.Input />
      </NumberField.Root>
    ))
    fireEvent.input(screen.getByRole('textbox'), { target: { value: "1'234’567" } })
    expect(change.mock.lastCall?.[0]).toBe(1_234_567)
  })
  it('reads spaces between digits as grouping in a comma grouping locale', () => {
    const change = vi.fn<(value: number | null) => void>()
    render(() => (
      <NumberField.Root locale="en-US" onValueChange={change}>
        <NumberField.Input />
      </NumberField.Root>
    ))
    pasteInto(screen.getByRole('textbox') as HTMLInputElement, '1 234.56')
    expect(change.mock.lastCall?.[0]).toBe(1234.56)
  })
  describe('prop: defaultValue', () => {
    it('renders empty input when defaultValue is undefined', () => {
      render(() => (
        <NumberField.Root>
          <NumberField.Input />
        </NumberField.Root>
      ))
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
    })

    it('renders initial defaultValue', () => {
      render(() => (
        <NumberField.Root defaultValue={5}>
          <NumberField.Input />
        </NumberField.Root>
      ))
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('5')
    })

    it('renders defaultValue={0}', () => {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
        </NumberField.Root>
      ))
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('0')
    })

    it('renders negative defaultValue', () => {
      render(() => (
        <NumberField.Root defaultValue={-42}>
          <NumberField.Input />
        </NumberField.Root>
      ))
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('-42')
    })

    it('renders decimal defaultValue formatted for locale', () => {
      render(() => (
        <NumberField.Root defaultValue={12.5} locale="en-US">
          <NumberField.Input />
        </NumberField.Root>
      ))
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('12.5')
    })

    it('updates uncontrolled defaultValue via steppers and input', () => {
      render(() => (
        <NumberField.Root defaultValue={5}>
          <NumberField.Group>
            <NumberField.Decrement>-</NumberField.Decrement>
            <NumberField.Input />
            <NumberField.Increment>+</NumberField.Increment>
          </NumberField.Group>
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toBe('5')

      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(input.value).toBe('6')

      fireEvent.click(screen.getByRole('button', { name: 'Decrease' }))
      expect(input.value).toBe('5')
    })
  })

  describe('prop: value', () => {
    it('renders controlled value', () => {
      render(() => (
        <NumberField.Root value={10}>
          <NumberField.Input />
        </NumberField.Root>
      ))
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('10')
    })

    it('renders empty string when controlled value is null', () => {
      render(() => (
        <NumberField.Root value={null}>
          <NumberField.Input />
        </NumberField.Root>
      ))
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
    })

    it('updates displayed value when controlled value signal changes', () => {
      const [value, setValue] = createSignal<number | null>(5)
      render(() => (
        <NumberField.Root value={value()}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toBe('5')

      setValue(99)
      flush()
      expect(input.value).toBe('99')

      setValue(null)
      flush()
      expect(input.value).toBe('')
    })

    it('keeps controlled value unchanged when onValueChange does not update signal', () => {
      render(() => (
        <NumberField.Root value={10}>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(input.value).toBe('10')
    })

    it('updates controlled value when onValueChange updates signal', () => {
      const [value, setValue] = createSignal<number | null>(10)
      render(() => (
        <NumberField.Root value={value()} onValueChange={setValue}>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      flush()
      expect(input.value).toBe('11')
    })

    it('supports value={0} as a valid controlled number', () => {
      render(() => (
        <NumberField.Root value={0}>
          <NumberField.Input />
        </NumberField.Root>
      ))
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('0')
    })

    it('formats large controlled values with grouping', () => {
      render(() => (
        <NumberField.Root value={1_234_567} locale="en-US">
          <NumberField.Input />
        </NumberField.Root>
      ))
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('1,234,567')
    })

    it('updates hidden input value when controlled value changes', () => {
      const [value, setValue] = createSignal<number | null>(7)
      const { container } = render(() => (
        <NumberField.Root value={value()} name="qty">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden.value).toBe('7')

      setValue(42)
      flush()
      expect(hidden.value).toBe('42')

      setValue(null)
      flush()
      expect(hidden.value).toBe('')
    })

    it('takes precedence over defaultValue when both are provided', () => {
      render(() => (
        <NumberField.Root value={20} defaultValue={5}>
          <NumberField.Input />
        </NumberField.Root>
      ))
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('20')
    })

    it('supports canceling controlled value updates via details.cancel()', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const [val, setVal] = createSignal<number | null>(10)

      render(() => (
        <NumberField.Root
          value={val()}
          onValueChange={(next, details) => {
            onValueChange(next, details)
            if (next === 11) {
              details.cancel()
              return
            }
            setVal(next)
          }}
        >
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
          <NumberField.Decrement>-</NumberField.Decrement>
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      flush()
      expect(input.value).toBe('10')
      expect(onValueChange).toHaveBeenCalledWith(11, expect.objectContaining({ isCanceled: true }))

      fireEvent.click(screen.getByRole('button', { name: 'Decrease' }))
      flush()
      expect(input.value).toBe('9')
    })
  })

  describe('prop: onValueChange', () => {
    it('fires with reason "input-change" when typing a parseable number', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '42' } })
      expect(onValueChange).toHaveBeenCalledWith(
        42,
        expect.objectContaining({ reason: 'input-change' }),
      )
    })

    it('fires with reason "input-clear" and null when input is cleared', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '' } })
      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: 'input-clear' }),
      )
    })

    it('fires with reason "input-paste" when pasting a number', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      pasteInto(screen.getByRole('textbox') as HTMLInputElement, '123')
      expect(onValueChange).toHaveBeenCalledWith(
        123,
        expect.objectContaining({ reason: 'input-paste' }),
      )
    })

    it('fires with reason "keyboard" and direction 1 on ArrowUp', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp' })
      expect(onValueChange).toHaveBeenCalledWith(
        6,
        expect.objectContaining({ reason: 'keyboard', direction: 1 }),
      )
    })

    it('fires with reason "keyboard" and direction -1 on ArrowDown', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowDown' })
      expect(onValueChange).toHaveBeenCalledWith(
        4,
        expect.objectContaining({ reason: 'keyboard', direction: -1 }),
      )
    })

    it('fires with reason "keyboard" on Home and End', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} min={0} max={10} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.keyDown(input, { key: 'Home' })
      expect(onValueChange).toHaveBeenCalledWith(0, expect.objectContaining({ reason: 'keyboard' }))

      fireEvent.keyDown(input, { key: 'End' })
      expect(onValueChange).toHaveBeenCalledWith(
        10,
        expect.objectContaining({ reason: 'keyboard' }),
      )
    })

    it('fires with reason "increment-press" and direction 1 on increment click', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(onValueChange).toHaveBeenCalledWith(
        6,
        expect.objectContaining({ reason: 'increment-press', direction: 1 }),
      )
    })

    it('fires with reason "decrement-press" and direction -1 on decrement click', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input />
          <NumberField.Decrement>-</NumberField.Decrement>
        </NumberField.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Decrease' }))
      expect(onValueChange).toHaveBeenCalledWith(
        4,
        expect.objectContaining({ reason: 'decrement-press', direction: -1 }),
      )
    })

    it('fires with reason "wheel" on wheel scrub', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} allowWheelScrub onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      input.focus()
      fireEvent.wheel(input, { deltaY: -100 })
      expect(onValueChange).toHaveBeenCalledWith(
        6,
        expect.objectContaining({ reason: 'wheel', direction: 1 }),
      )
    })

    it('fires with reason "scrub" on scrub area drag', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
          <NumberField.ScrubArea data-testid="scrub" />
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.pointerDown(screen.getByTestId('scrub'), {
        button: 0,
        pointerType: 'mouse',
        clientX: 10,
        clientY: 10,
      })
      const moveEvent = new Event('pointermove', { bubbles: true, cancelable: true })
      Object.defineProperty(moveEvent, 'movementX', { value: 2 })
      Object.defineProperty(moveEvent, 'movementY', { value: 0 })
      window.dispatchEvent(moveEvent)
      flush()

      expect(onValueChange).toHaveBeenCalledWith(
        7,
        expect.objectContaining({ reason: 'scrub', direction: 1 }),
      )
      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    })

    it('cancels uncontrolled state update when details.cancel() is called', () => {
      render(() => (
        <NumberField.Root
          defaultValue={5}
          onValueChange={(_val, details) => {
            details.cancel()
          }}
        >
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(input.value).toBe('5')
    })

    it('does not fire when stepping at max boundary', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={10} max={10} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not fire when stepping at min boundary', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={0} min={0} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowDown' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('fires with 0 when stepping an empty field', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp' })
      expect(onValueChange).toHaveBeenCalledWith(0, expect.objectContaining({ reason: 'keyboard' }))
    })
  })

  describe('typing behavior (parseable changes)', () => {
    it('accepts typing a bare minus sign without firing onValueChange yet', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '-' } })
      expect(input.value).toBe('-')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('accepts typing a bare decimal point without firing onValueChange yet', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '.' } })
      expect(input.value).toBe('.')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('parses decimal after leading dot', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root locale="en-US" onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '.5' } })
      expect(onValueChange.mock.lastCall?.[0]).toBe(0.5)
    })

    it('parses negative decimals', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root locale="en-US" onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '-3.14' } })
      expect(onValueChange.mock.lastCall?.[0]).toBe(-3.14)
    })

    it('parses Arabic-Indic digits typed into input', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '١٢٣' } })
      expect(onValueChange.mock.lastCall?.[0]).toBe(123)
    })

    it('parses Persian digits typed into input', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '۴۵۶' } })
      expect(onValueChange.mock.lastCall?.[0]).toBe(456)
    })

    it('parses Han numerals typed into input', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '一二三' } })
      expect(onValueChange.mock.lastCall?.[0]).toBe(123)
    })

    it('parses fullwidth digits typed into input', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root locale="en-US" onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '７８９．５' } })
      expect(onValueChange.mock.lastCall?.[0]).toBe(789.5)
    })

    it('parses trailing minus sign typed into input', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root locale="en-US" onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '42-' } })
      expect(onValueChange.mock.lastCall?.[0]).toBe(-42)
    })

    it('reverts invalid characters pasted or injected via input event', () => {
      render(() => (
        <NumberField.Root defaultValue={10}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '10xyz' } })
      expect(input.value).toBe('10')
    })

    it('treats whitespace-only input as clearing the field', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={10} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '   ' } })
      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: 'input-clear' }),
      )
    })

    it('preserves trailing zeros while typing until blur', () => {
      render(() => (
        <NumberField.Root locale="en-US">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '1.500' } })
      expect(input.value).toBe('1.500')

      fireEvent.blur(input)
      expect(input.value).toBe('1.5')
    })
  })

  describe('prop: onValueCommitted', () => {
    it('does not fire while typing, only on blur', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root onValueCommitted={onValueCommitted}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: '123' } })
      expect(onValueCommitted).not.toHaveBeenCalled()

      fireEvent.blur(input)
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      expect(onValueCommitted).toHaveBeenCalledWith(
        123,
        expect.objectContaining({ reason: 'input-blur' }),
      )
    })

    it('does not fire on blur when value was not edited', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueCommitted={onValueCommitted}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('fires with reason "input-clear" on blur after clearing input', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueCommitted={onValueCommitted}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: '' } })
      fireEvent.blur(input)
      expect(onValueCommitted).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: 'input-clear' }),
      )
    })

    it('fires immediately on ArrowUp and ArrowDown with reason "keyboard"', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueCommitted={onValueCommitted}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(onValueCommitted).toHaveBeenCalledWith(
        6,
        expect.objectContaining({ reason: 'keyboard' }),
      )

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(onValueCommitted).toHaveBeenCalledWith(
        5,
        expect.objectContaining({ reason: 'keyboard' }),
      )
    })

    it('fires immediately on Home and End with reason "keyboard"', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} min={0} max={10} onValueCommitted={onValueCommitted}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.keyDown(input, { key: 'Home' })
      expect(onValueCommitted).toHaveBeenCalledWith(
        0,
        expect.objectContaining({ reason: 'keyboard' }),
      )

      fireEvent.keyDown(input, { key: 'End' })
      expect(onValueCommitted).toHaveBeenCalledWith(
        10,
        expect.objectContaining({ reason: 'keyboard' }),
      )
    })

    it('fires on increment/decrement button click', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueCommitted={onValueCommitted}>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(onValueCommitted).toHaveBeenCalledWith(
        6,
        expect.objectContaining({ reason: 'increment-press' }),
      )

      fireEvent.click(screen.getByRole('button', { name: 'Decrease' }))
      expect(onValueCommitted).toHaveBeenCalledWith(
        5,
        expect.objectContaining({ reason: 'decrement-press' }),
      )
    })

    it('fires on wheel scrub with reason "wheel"', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} allowWheelScrub onValueCommitted={onValueCommitted}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      input.focus()
      fireEvent.wheel(input, { deltaY: -100 })
      expect(onValueCommitted).toHaveBeenCalledWith(6, expect.objectContaining({ reason: 'wheel' }))
    })

    it('fires on scrub release with reason "scrub"', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueCommitted={onValueCommitted}>
          <NumberField.ScrubArea data-testid="scrub" />
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.pointerDown(screen.getByTestId('scrub'), {
        button: 0,
        pointerType: 'mouse',
        clientX: 10,
        clientY: 10,
      })
      const moveEvent = new Event('pointermove', { bubbles: true, cancelable: true })
      Object.defineProperty(moveEvent, 'movementX', { value: 3 })
      Object.defineProperty(moveEvent, 'movementY', { value: 0 })
      window.dispatchEvent(moveEvent)
      flush()
      expect(onValueCommitted).not.toHaveBeenCalled()

      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
      expect(onValueCommitted).toHaveBeenCalledWith(8, expect.objectContaining({ reason: 'scrub' }))
    })

    it('does not fire when keyboard step is canceled', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root
          defaultValue={5}
          onValueChange={(_val, details) => details.cancel()}
          onValueCommitted={onValueCommitted}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp' })
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('does not fire when wheel step is canceled', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root
          defaultValue={5}
          allowWheelScrub
          onValueChange={(_val, details) => details.cancel()}
          onValueCommitted={onValueCommitted}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      input.focus()
      fireEvent.wheel(input, { deltaY: -100 })
      expect(onValueCommitted).not.toHaveBeenCalled()
    })
  })

  describe('prop: disabled', () => {
    it('disables input and stepper buttons and sets data-disabled', () => {
      render(() => (
        <NumberField.Root defaultValue={5} disabled data-testid="root">
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      expect(screen.getByTestId('root').getAttribute('data-disabled')).toBe('')
      expect((screen.getByRole('textbox') as HTMLInputElement).disabled).toBe(true)
      const inc = screen.getByRole('button', { name: 'Increase' }) as HTMLButtonElement
      const dec = screen.getByRole('button', { name: 'Decrease' }) as HTMLButtonElement
      expect(inc.disabled).toBe(false)
      expect(inc.getAttribute('aria-disabled')).toBe('true')
      expect(inc.getAttribute('data-disabled')).toBe('')
      expect(dec.disabled).toBe(false)
      expect(dec.getAttribute('aria-disabled')).toBe('true')
      expect(dec.getAttribute('data-disabled')).toBe('')
    })

    it('blocks keyboard stepping when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} disabled onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('blocks wheel scrubbing when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} disabled allowWheelScrub onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.wheel(screen.getByRole('textbox'), { deltaY: -100 })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('disables hidden input when disabled', () => {
      const { container } = render(() => (
        <NumberField.Root defaultValue={5} disabled name="count">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden.disabled).toBe(true)
    })

    it('inherits disabled state from Field.Root', () => {
      render(() => (
        <Field.Root disabled>
          <NumberField.Root defaultValue={5} data-testid="root">
            <NumberField.Input />
          </NumberField.Root>
        </Field.Root>
      ))

      expect(screen.getByTestId('root').getAttribute('data-disabled')).toBe('')
      expect((screen.getByRole('textbox') as HTMLInputElement).disabled).toBe(true)
    })
  })

  describe('prop: readOnly', () => {
    it('sets readonly attribute on input and data-readonly on root', () => {
      render(() => (
        <NumberField.Root defaultValue={5} readOnly data-testid="root">
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect(screen.getByTestId('root').getAttribute('data-readonly')).toBe('')
      expect((screen.getByRole('textbox') as HTMLInputElement).readOnly).toBe(true)
    })

    it('blocks keyboard stepping when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} readOnly onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('blocks stepper button clicks when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} readOnly onValueChange={onValueChange}>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      fireEvent.click(screen.getByRole('button', { name: 'Decrease' }))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('blocks wheel scrubbing when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} readOnly allowWheelScrub onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      input.focus()
      fireEvent.wheel(input, { deltaY: -100 })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not commit on blur when readOnly', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} readOnly onValueCommitted={onValueCommitted}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)
      expect(onValueCommitted).not.toHaveBeenCalled()
    })
  })

  describe('prop: required', () => {
    it('sets required attribute on visible and hidden inputs and data-required on root', () => {
      const { container } = render(() => (
        <NumberField.Root required data-testid="root" name="amount">
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect(screen.getByTestId('root').getAttribute('data-required')).toBe('')
      expect((screen.getByRole('textbox') as HTMLInputElement).required).toBe(true)
      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden.required).toBe(true)
    })

    it('omits data-required when required is false', () => {
      render(() => (
        <NumberField.Root data-testid="root">
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect(screen.getByTestId('root').hasAttribute('data-required')).toBe(false)
      expect((screen.getByRole('textbox') as HTMLInputElement).required).toBe(false)
    })

    it('marks hidden input invalid when required and empty', () => {
      const { container } = render(() => (
        <NumberField.Root required name="amount">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden.validity.valueMissing).toBe(true)
    })
  })

  describe('prop: name', () => {
    it('applies name only to the hidden input, not the visible textbox', () => {
      const { container } = render(() => (
        <NumberField.Root name="quantity" defaultValue={3}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const visible = screen.getByRole('textbox') as HTMLInputElement
      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(visible.getAttribute('name')).toBeNull()
      expect(hidden.getAttribute('name')).toBe('quantity')
    })

    it('submits numeric value under name in FormData', () => {
      render(() => (
        <form data-testid="form">
          <NumberField.Root name="price" defaultValue={1234.5} locale="en-US">
            <NumberField.Input />
          </NumberField.Root>
        </form>
      ))

      const formData = new FormData(screen.getByTestId('form') as HTMLFormElement)
      expect(formData.get('price')).toBe('1234.5')
    })

    it('inherits name from Field.Root', () => {
      const { container } = render(() => (
        <Field.Root name="field-qty">
          <NumberField.Root defaultValue={2}>
            <NumberField.Input />
          </NumberField.Root>
        </Field.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden.getAttribute('name')).toBe('field-qty')
    })
  })

  describe('prop: min', () => {
    it('clamps typed value below min on blur', () => {
      render(() => (
        <NumberField.Root defaultValue={5} min={2}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '0' } })
      fireEvent.blur(input)
      expect(input.value).toBe('2')
    })

    it('clamps ArrowDown at min', () => {
      render(() => (
        <NumberField.Root defaultValue={2} min={2}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(input.value).toBe('2')
    })

    it('sets value to min on Home key', () => {
      render(() => (
        <NumberField.Root defaultValue={8} min={3}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'Home' })
      expect(input.value).toBe('3')
    })

    it('disables Decrement button when value equals min', () => {
      render(() => (
        <NumberField.Root defaultValue={1} min={0}>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const dec = screen.getByRole('button', { name: 'Decrease' }) as HTMLButtonElement
      expect(dec.getAttribute('aria-disabled')).toBeNull()
      fireEvent.click(dec)
      expect(dec.disabled).toBe(false)
      expect(dec.getAttribute('aria-disabled')).toBe('true')
      expect(dec.getAttribute('data-disabled')).toBe('')
    })

    it('forwards min attribute to the hidden input', () => {
      const { container } = render(() => (
        <NumberField.Root min={-10}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden.getAttribute('min')).toBe('-10')
    })

    it('blocks typing minus sign on keydown when min >= 0 and allowOutOfRange is false', () => {
      render(() => (
        <NumberField.Root min={0}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      const ev = new KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(true)
    })
  })

  describe('prop: max', () => {
    it('clamps typed value above max on blur', () => {
      render(() => (
        <NumberField.Root defaultValue={5} max={10}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '50' } })
      fireEvent.blur(input)
      expect(input.value).toBe('10')
    })

    it('clamps ArrowUp at max', () => {
      render(() => (
        <NumberField.Root defaultValue={10} max={10}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(input.value).toBe('10')
    })

    it('sets value to max on End key', () => {
      render(() => (
        <NumberField.Root defaultValue={2} max={15}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'End' })
      expect(input.value).toBe('15')
    })

    it('disables Increment button when value equals max', () => {
      render(() => (
        <NumberField.Root defaultValue={9} max={10}>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      const inc = screen.getByRole('button', { name: 'Increase' }) as HTMLButtonElement
      expect(inc.getAttribute('aria-disabled')).toBeNull()
      fireEvent.click(inc)
      expect(inc.disabled).toBe(false)
      expect(inc.getAttribute('aria-disabled')).toBe('true')
      expect(inc.getAttribute('data-disabled')).toBe('')
    })

    it('forwards max attribute to the hidden input', () => {
      const { container } = render(() => (
        <NumberField.Root max={99}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden.getAttribute('max')).toBe('99')
    })

    it('supports negative max bounds', () => {
      render(() => (
        <NumberField.Root defaultValue={-6} max={-5}>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(input.value).toBe('-5')
      const inc = screen.getByRole('button', { name: 'Increase' }) as HTMLButtonElement
      expect(inc.disabled).toBe(false)
      expect(inc.getAttribute('aria-disabled')).toBe('true')
    })
  })

  describe('prop: allowOutOfRange', () => {
    it('allows typing values above max without clamping on blur', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root
          defaultValue={5}
          min={0}
          max={10}
          allowOutOfRange
          onValueCommitted={onValueCommitted}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '25' } })
      fireEvent.blur(input)
      expect(input.value).toBe('25')
      expect(onValueCommitted.mock.lastCall?.[0]).toBe(25)
    })

    it('allows typing values below min without clamping on blur', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root
          defaultValue={5}
          min={0}
          max={10}
          allowOutOfRange
          onValueCommitted={onValueCommitted}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '-5' } })
      fireEvent.blur(input)
      expect(input.value).toBe('-5')
      expect(onValueCommitted.mock.lastCall?.[0]).toBe(-5)
    })

    it('allows typing minus sign on keydown even when min >= 0', () => {
      render(() => (
        <NumberField.Root min={0} allowOutOfRange>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      const ev = new KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(false)
    })

    it('still clamps keyboard stepping back into range', () => {
      render(() => (
        <NumberField.Root defaultValue={5} min={0} max={10} allowOutOfRange>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '25' } })
      fireEvent.blur(input)
      expect(input.value).toBe('25')

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(input.value).toBe('10')
    })

    it('still clamps stepper button clicks back into range', () => {
      render(() => (
        <NumberField.Root defaultValue={5} min={0} max={10} allowOutOfRange>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '50' } })
      fireEvent.blur(input)
      fireEvent.click(screen.getByRole('button', { name: 'Decrease' }))
      expect(input.value).toBe('10')
    })

    it('allows pasting out-of-range values without clamping', () => {
      render(() => (
        <NumberField.Root min={0} max={10} allowOutOfRange>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      pasteInto(input, '99')
      expect(input.value).toBe('99')
    })
  })

  describe('prop: step', () => {
    it('defaults to step 1', () => {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(input.value).toBe('1')
    })

    it('increments and decrements by custom integer step', () => {
      render(() => (
        <NumberField.Root defaultValue={0} step={5}>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(input.value).toBe('5')
      fireEvent.click(screen.getByRole('button', { name: 'Decrease' }))
      expect(input.value).toBe('0')
    })

    it('increments cleanly by fractional step without floating point drift', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root
          defaultValue={0.1}
          step={0.2}
          locale="en-US"
          onValueChange={onValueChange}
        >
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(onValueChange.mock.lastCall?.[0]).toBe(0.3)
    })

    it('supports step="any" and uses base interactive step of 1', () => {
      const { container } = render(() => (
        <NumberField.Root defaultValue={2.5} step="any" locale="en-US">
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden.getAttribute('step')).toBe('any')

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(input.value).toBe('3.5')
    })

    it('forwards numeric step attribute to the hidden input', () => {
      const { container } = render(() => (
        <NumberField.Root step={0.25}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden.getAttribute('step')).toBe('0.25')
    })

    it('snaps to step multiples when snapOnStep is true', () => {
      render(() => (
        <NumberField.Root defaultValue={2.3} step={1} smallStep={0.1} largeStep={10} snapOnStep>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(input.value).toBe('3')
    })
  })

  describe('prop: largeStep', () => {
    it('steps by largeStep on Shift+ArrowUp and Shift+ArrowDown', () => {
      render(() => (
        <NumberField.Root defaultValue={0} largeStep={25}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true })
      expect(input.value).toBe('25')
      fireEvent.keyDown(input, { key: 'ArrowDown', shiftKey: true })
      expect(input.value).toBe('0')
    })

    it('defaults largeStep to 10', () => {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true })
      expect(input.value).toBe('10')
    })

    it('uses largeStep when Shift is held during stepper button click', () => {
      render(() => (
        <NumberField.Root defaultValue={10} largeStep={5}>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }), { shiftKey: true })
      expect(input.value).toBe('15')
      fireEvent.click(screen.getByRole('button', { name: 'Decrease' }), { shiftKey: true })
      expect(input.value).toBe('10')
    })

    it('uses largeStep when Shift is held during wheel scrub', () => {
      render(() => (
        <NumberField.Root defaultValue={0} largeStep={20} allowWheelScrub>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()
      fireEvent.wheel(input, { deltaY: -100, shiftKey: true })
      expect(input.value).toBe('20')
    })

    it('snaps to largeStep multiples when snapOnStep is true', () => {
      render(() => (
        <NumberField.Root defaultValue={3} largeStep={10} snapOnStep>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true })
      expect(input.value).toBe('10')
    })
  })

  describe('prop: smallStep', () => {
    it('steps by smallStep on Alt+ArrowUp and Alt+ArrowDown', () => {
      render(() => (
        <NumberField.Root defaultValue={1} smallStep={0.25} locale="en-US">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp', altKey: true })
      expect(input.value).toBe('1.25')
      fireEvent.keyDown(input, { key: 'ArrowDown', altKey: true })
      expect(input.value).toBe('1')
    })

    it('defaults smallStep to 0.1', () => {
      render(() => (
        <NumberField.Root defaultValue={0} locale="en-US">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp', altKey: true })
      expect(input.value).toBe('0.1')
    })

    it('uses smallStep when Alt is held during stepper button click', () => {
      render(() => (
        <NumberField.Root defaultValue={1} smallStep={0.5} locale="en-US">
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }), { altKey: true })
      expect(input.value).toBe('1.5')
      fireEvent.click(screen.getByRole('button', { name: 'Decrease' }), { altKey: true })
      expect(input.value).toBe('1')
    })

    it('uses smallStep when Alt is held during wheel scrub', () => {
      render(() => (
        <NumberField.Root defaultValue={1} smallStep={0.2} allowWheelScrub locale="en-US">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()
      fireEvent.wheel(input, { deltaY: -100, altKey: true })
      expect(input.value).toBe('1.2')
    })

    it('snaps to nearest smallStep multiple when snapOnStep is true', () => {
      render(() => (
        <NumberField.Root defaultValue={10} smallStep={0.1} snapOnStep locale="en-US">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp', altKey: true })
      expect(input.value).toBe('10.1')
    })
  })

  describe('prop: format', () => {
    it('formats currency values in en-US USD', () => {
      render(() => (
        <NumberField.Root
          defaultValue={1234.5}
          locale="en-US"
          format={{ style: 'currency', currency: 'USD' }}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('$1,234.50')
    })

    it('formats currency values in de-DE EUR', () => {
      render(() => (
        <NumberField.Root
          defaultValue={1234.5}
          locale="de-DE"
          format={{ style: 'currency', currency: 'EUR' }}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toContain('1.234,50')
      expect(input.value).toContain('€')
    })

    it('formats percentage values', () => {
      render(() => (
        <NumberField.Root defaultValue={0.5} locale="en-US" format={{ style: 'percent' }}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('50%')
    })

    it('formats unit values', () => {
      render(() => (
        <NumberField.Root
          defaultValue={12}
          locale="en-US"
          format={{ style: 'unit', unit: 'kilogram' }}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('12 kg')
    })

    it('formats accounting negative currency values', () => {
      render(() => (
        <NumberField.Root
          defaultValue={-42}
          locale="en-US"
          format={{ style: 'currency', currency: 'USD', currencySign: 'accounting' }}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('($42.00)')
    })

    it('respects useGrouping: false', () => {
      render(() => (
        <NumberField.Root defaultValue={1_000_000} locale="en-US" format={{ useGrouping: false }}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('1000000')
    })

    it('respects minimumFractionDigits and maximumFractionDigits', () => {
      render(() => (
        <NumberField.Root
          defaultValue={5}
          locale="en-US"
          format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('5.00')
    })

    it('re-formats visible input reactively when format prop changes', () => {
      const [fmt, setFmt] = createSignal<Intl.NumberFormatOptions>({
        style: 'currency',
        currency: 'USD',
      })
      render(() => (
        <NumberField.Root defaultValue={50} locale="en-US" format={fmt()}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toBe('$50.00')

      setFmt({ style: 'unit', unit: 'meter' })
      flush()
      expect(input.value).toBe('50 m')
    })
  })

  describe('prop: allowWheelScrub', () => {
    it('does not scrub on wheel by default', () => {
      render(() => (
        <NumberField.Root defaultValue={5}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()
      fireEvent.wheel(input, { deltaY: -100 })
      expect(input.value).toBe('5')
    })

    it('increments on wheel up and decrements on wheel down when focused', () => {
      render(() => (
        <NumberField.Root defaultValue={5} allowWheelScrub>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()

      fireEvent.wheel(input, { deltaY: -100 })
      expect(input.value).toBe('6')

      fireEvent.wheel(input, { deltaY: 100 })
      expect(input.value).toBe('5')
    })

    it('ignores wheel events when input is not focused', () => {
      render(() => (
        <NumberField.Root defaultValue={5} allowWheelScrub>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.wheel(input, { deltaY: -100 })
      expect(input.value).toBe('5')
    })

    it('ignores wheel events when ctrlKey is held (pinch-to-zoom)', () => {
      render(() => (
        <NumberField.Root defaultValue={5} allowWheelScrub>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()
      fireEvent.wheel(input, { deltaY: -100, ctrlKey: true })
      expect(input.value).toBe('5')
    })

    it('ignores horizontal wheel events when shiftKey is not held', () => {
      render(() => (
        <NumberField.Root defaultValue={5} allowWheelScrub>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()
      fireEvent.wheel(input, { deltaX: 100, deltaY: 0 })
      expect(input.value).toBe('5')
    })

    it('uses horizontal deltaX when shiftKey is held', () => {
      render(() => (
        <NumberField.Root defaultValue={5} allowWheelScrub largeStep={10}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()
      fireEvent.wheel(input, { deltaX: -100, deltaY: 0, shiftKey: true })
      expect(input.value).toBe('15')
    })

    it('ignores zero-delta wheel events', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} allowWheelScrub onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()
      fireEvent.wheel(input, { deltaY: 0 })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('prevents default scroll on active wheel scrub', () => {
      render(() => (
        <NumberField.Root defaultValue={5} allowWheelScrub>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()
      const wheelEvent = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true })
      input.dispatchEvent(wheelEvent)
      expect(wheelEvent.defaultPrevented).toBe(true)
    })
  })

  describe('form', () => {
    it('submits empty string in FormData when value is null', () => {
      render(() => (
        <form data-testid="form">
          <NumberField.Root name="amount">
            <NumberField.Input />
          </NumberField.Root>
        </form>
      ))

      const formData = new FormData(screen.getByTestId('form') as HTMLFormElement)
      expect(formData.get('amount')).toBe('')
    })

    it('resets uncontrolled value on native form reset', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <form data-testid="form">
          <NumberField.Root defaultValue={4} name="count" onValueChange={onValueChange}>
            <NumberField.Input />
            <NumberField.Increment>+</NumberField.Increment>
          </NumberField.Root>
        </form>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(input.value).toBe('5')

      const form = screen.getByTestId('form') as HTMLFormElement
      form.reset()
      fireEvent(form, new Event('reset'))

      expect(input.value).toBe('4')
      expect(onValueChange).toHaveBeenLastCalledWith(4, expect.objectContaining({ reason: 'none' }))
    })

    it('resets uncontrolled value to empty when no defaultValue was set', () => {
      render(() => (
        <form data-testid="form">
          <NumberField.Root name="count">
            <NumberField.Input />
          </NumberField.Root>
        </form>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '12' } })
      expect(input.value).toBe('12')

      const form = screen.getByTestId('form') as HTMLFormElement
      form.reset()
      fireEvent(form, new Event('reset'))
      expect(input.value).toBe('')
    })

    it('allows canceling form reset via details.cancel()', () => {
      render(() => (
        <form data-testid="form">
          <NumberField.Root
            defaultValue={4}
            name="count"
            onValueChange={(_val, details) => {
              if (details.reason === 'none') {
                details.cancel()
              }
            }}
          >
            <NumberField.Input />
            <NumberField.Increment>+</NumberField.Increment>
          </NumberField.Root>
        </form>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      expect(input.value).toBe('5')

      const form = screen.getByTestId('form') as HTMLFormElement
      fireEvent(form, new Event('reset', { cancelable: true }))
      expect(input.value).toBe('5')
    })

    it('does not reset controlled value on form reset', () => {
      render(() => (
        <form data-testid="form">
          <NumberField.Root value={10} name="count">
            <NumberField.Input />
          </NumberField.Root>
        </form>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      const form = screen.getByTestId('form') as HTMLFormElement
      form.reset()
      fireEvent(form, new Event('reset'))
      expect(input.value).toBe('10')
    })

    it('associates hidden input with external form via form prop', () => {
      const { container } = render(() => (
        <div>
          <form id="ext-form" />
          <NumberField.Root form="ext-form" name="ext-qty" defaultValue={8}>
            <NumberField.Input />
          </NumberField.Root>
        </div>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden.getAttribute('form')).toBe('ext-form')
    })

    it('clears Form external errors when value changes', () => {
      const [errors, setErrors] = createSignal<Record<string, string | Array<string>>>({
        amount: 'Server error',
      })
      render(() => (
        <Form errors={errors()} onClearErrors={setErrors}>
          <Field.Root name="amount">
            <NumberField.Root defaultValue={5}>
              <NumberField.Input />
              <NumberField.Increment>+</NumberField.Increment>
            </NumberField.Root>
            <Field.Error />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByText('Server error')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
      flush()
      expect(screen.queryByText('Server error')).toBeNull()
    })
  })

  describe('field', () => {
    it('sets data-filled, data-focused, data-dirty, and data-touched with Field.Root', () => {
      render(() => (
        <Form>
          <Field.Root name="amount">
            <Field.Label>Amount</Field.Label>
            <NumberField.Root defaultValue={10} data-testid="root">
              <NumberField.Input />
            </NumberField.Root>
          </Field.Root>
        </Form>
      ))

      const input = screen.getByRole('textbox')
      const root = screen.getByTestId('root')
      expect(root.getAttribute('data-filled')).toBe('')

      fireEvent.focus(input)
      expect(root.getAttribute('data-focused')).toBe('')

      fireEvent.input(input, { target: { value: '20' } })
      expect(root.getAttribute('data-dirty')).toBe('')

      fireEvent.blur(input)
      expect(root.getAttribute('data-touched')).toBe('')
      expect(root.hasAttribute('data-focused')).toBe(false)
    })

    it('associates Field.Label and Field.Description with NumberField.Input', () => {
      render(() => (
        <Field.Root name="age">
          <Field.Label>Age</Field.Label>
          <NumberField.Root>
            <NumberField.Input />
          </NumberField.Root>
          <Field.Description>Enter your age in years</Field.Description>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      expect(input.getAttribute('aria-labelledby')).toBeTruthy()
      expect(input.getAttribute('aria-describedby')).toBeTruthy()
    })

    it('removes data-filled when value is cleared to null', () => {
      render(() => (
        <Field.Root name="amount">
          <NumberField.Root defaultValue={10} data-testid="root">
            <NumberField.Input />
          </NumberField.Root>
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.getAttribute('data-filled')).toBe('')

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '' } })
      expect(root.hasAttribute('data-filled')).toBe(false)
    })

    it('sets data-filled when value becomes 0', () => {
      render(() => (
        <Field.Root name="amount">
          <NumberField.Root data-testid="root">
            <NumberField.Input />
          </NumberField.Root>
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.hasAttribute('data-filled')).toBe(false)

      fireEvent.input(screen.getByRole('textbox'), { target: { value: '0' } })
      expect(root.getAttribute('data-filled')).toBe('')
    })
  })

  describe('prop: validationMode', () => {
    it('validates on blur when validationMode="onBlur"', () => {
      render(() => (
        <Field.Root
          validationMode="onBlur"
          validate={(val) => (val === null ? 'Required number' : null)}
        >
          <NumberField.Root data-testid="root">
            <NumberField.Input />
          </NumberField.Root>
          <Field.Error />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      expect(screen.queryByText('Required number')).toBeNull()

      fireEvent.focus(input)
      fireEvent.blur(input)
      flush()
      expect(screen.getByText('Required number')).toBeTruthy()
      expect(screen.getByTestId('root').getAttribute('data-invalid')).toBe('')
    })

    it('validates on change when validationMode="onChange"', () => {
      render(() => (
        <Field.Root
          validationMode="onChange"
          validate={(val) => (typeof val === 'number' && val < 5 ? 'Must be at least 5' : null)}
        >
          <NumberField.Root defaultValue={10} data-testid="root">
            <NumberField.Input />
          </NumberField.Root>
          <Field.Error />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: '2' } })
      flush()
      expect(screen.getByText('Must be at least 5')).toBeTruthy()
      expect(screen.getByTestId('root').getAttribute('data-invalid')).toBe('')

      fireEvent.input(input, { target: { value: '8' } })
      flush()
      expect(screen.queryByText('Must be at least 5')).toBeNull()
      expect(screen.getByTestId('root').getAttribute('data-valid')).toBe('')
    })

    it('defers validation until submit when validationMode="onSubmit"', () => {
      render(() => (
        <Form>
          <Field.Root
            name="score"
            validationMode="onSubmit"
            validate={(val) => (val === null ? 'Score is required' : null)}
          >
            <NumberField.Root>
              <NumberField.Input />
            </NumberField.Root>
            <Field.Error />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)
      flush()
      expect(screen.queryByText('Score is required')).toBeNull()

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      flush()
      expect(screen.getByText('Score is required')).toBeTruthy()
    })

    it('revalidates on change after an invalid onBlur submission', () => {
      render(() => (
        <Field.Root
          validationMode="onBlur"
          validate={(val) => (typeof val === 'number' && val >= 10 ? null : 'Min 10')}
        >
          <NumberField.Root defaultValue={5}>
            <NumberField.Input />
          </NumberField.Root>
          <Field.Error />
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)
      flush()
      expect(screen.getByText('Min 10')).toBeTruthy()

      fireEvent.input(input, { target: { value: '12' } })
      flush()
      expect(screen.queryByText('Min 10')).toBeNull()
    })

    it('exposes aria-invalid on input when field is invalid', () => {
      render(() => (
        <Field.Root validationMode="onBlur" validate={() => 'Invalid value'}>
          <NumberField.Root defaultValue={5}>
            <NumberField.Input />
          </NumberField.Root>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      fireEvent.blur(input)
      flush()
      expect(input.getAttribute('aria-invalid')).toBe('true')
    })
  })

  describe('prop: inputMode', () => {
    it('sets inputmode="numeric" by default on non-iOS platforms', () => {
      render(() => (
        <NumberField.Root>
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect(screen.getByRole('textbox').getAttribute('inputmode')).toBe('numeric')
    })

    it('allows overriding inputmode directly on NumberField.Input', () => {
      render(() => (
        <NumberField.Root>
          <NumberField.Input inputmode="decimal" />
        </NumberField.Root>
      ))

      expect(screen.getByRole('textbox').getAttribute('inputmode')).toBe('decimal')
    })
  })

  describe('hidden input', () => {
    it('renders a visually hidden type="number" input with aria-hidden and tabindex="-1"', () => {
      const { container } = render(() => (
        <NumberField.Root defaultValue={7}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      expect(hidden).toBeTruthy()
      expect(hidden.getAttribute('aria-hidden')).toBe('true')
      expect(hidden.getAttribute('tabindex')).toBe('-1')
      expect(hidden.value).toBe('7')
    })

    it('redirects focus from the hidden input to the visible input', () => {
      const { container } = render(() => (
        <NumberField.Root defaultValue={7}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      const visible = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.focus(hidden)
      expect(document.activeElement).toBe(visible)
    })

    it('handles browser autofill change events on the hidden input', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => (
        <NumberField.Root onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      const visible = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.change(hidden, { target: { value: '77' } })
      flush()
      expect(visible.value).toBe('77')
      expect(onValueChange).toHaveBeenCalledWith(77, expect.objectContaining({ reason: 'none' }))
    })

    it('attaches inputRef to the hidden input element', () => {
      let capturedRef: HTMLInputElement | undefined
      render(() => (
        <NumberField.Root
          inputRef={(el) => {
            capturedRef = el
          }}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect(capturedRef).toBeInstanceOf(HTMLInputElement)
      expect(capturedRef?.type).toBe('number')
    })
  })

  describe('pasting at the caret', () => {
    it('inserts pasted text at the beginning of the input', () => {
      render(() => (
        <NumberField.Root defaultValue={23}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.setSelectionRange(0, 0)
      pasteInto(input, '1')
      expect(input.value).toBe('123')
    })

    it('inserts pasted text in the middle of the input', () => {
      render(() => (
        <NumberField.Root defaultValue={13}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.setSelectionRange(1, 1)
      pasteInto(input, '2')
      expect(input.value).toBe('123')
    })

    it('inserts pasted text at the end of the input', () => {
      render(() => (
        <NumberField.Root defaultValue={12}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.setSelectionRange(2, 2)
      pasteInto(input, '3')
      expect(input.value).toBe('123')
    })

    it('replaces a partial selection on paste', () => {
      render(() => (
        <NumberField.Root defaultValue={199}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      input.setSelectionRange(1, 3)
      pasteInto(input, '23')
      expect(input.value).toBe('123')
    })
  })

  describe('prop: locale', () => {
    it('formats and parses de-DE numbers', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={1234.5} locale="de-DE" onValueCommitted={onValueCommitted}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toBe('1.234,5')

      fireEvent.input(input, { target: { value: '2.500,75' } })
      fireEvent.blur(input)
      expect(onValueCommitted.mock.lastCall?.[0]).toBe(2500.75)
    })

    it('formats and parses fr-FR numbers', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={1234.5} locale="fr-FR" onValueCommitted={onValueCommitted}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toBe(new Intl.NumberFormat('fr-FR').format(1234.5))

      fireEvent.input(input, { target: { value: '3 456,25' } })
      fireEvent.blur(input)
      expect(onValueCommitted.mock.lastCall?.[0]).toBe(3456.25)
    })

    it('formats and parses de-CH numbers', () => {
      render(() => (
        <NumberField.Root defaultValue={1234.5} locale="de-CH">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toBe(new Intl.NumberFormat('de-CH').format(1234.5))
    })

    it('formats and parses ar-EG numbers', () => {
      render(() => (
        <NumberField.Root defaultValue={1234.5} locale="ar-EG">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toBe(new Intl.NumberFormat('ar-EG').format(1234.5))
    })

    it('formats and parses fa-IR numbers', () => {
      render(() => (
        <NumberField.Root defaultValue={1234.5} locale="fa-IR">
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toBe(new Intl.NumberFormat('fa-IR').format(1234.5))
    })

    it('re-formats visible input reactively when locale prop changes', () => {
      const [locale, setLocale] = createSignal<string>('en-US')
      render(() => (
        <NumberField.Root defaultValue={1234.5} locale={locale()}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toBe('1,234.5')

      setLocale('de-DE')
      flush()
      expect(input.value).toBe('1.234,5')
    })

    it('supports custom class and style callbacks receiving NumberFieldRootState', () => {
      render(() => (
        <NumberField.Root
          defaultValue={5}
          data-testid="root"
          class={(state) => (state.value === 5 ? 'is-filled' : 'is-empty')}
          style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.className).toBe('is-filled')
      expect(root.style.opacity).toBe('1')
    })

    it('supports render prop as function', () => {
      render(() => (
        <NumberField.Root render={(p) => <section {...p} />} data-testid="root">
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect(screen.getByTestId('root').tagName).toBe('SECTION')
    })

    it('formats and parses pt-BR currency numbers', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root
          defaultValue={1234.5}
          locale="pt-BR"
          format={{ style: 'currency', currency: 'BRL' }}
          onValueCommitted={onValueCommitted}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toContain('1.234,50')
      fireEvent.input(input, { target: { value: '-R$ 50,25' } })
      fireEvent.blur(input)
      expect(onValueCommitted.mock.lastCall?.[0]).toBe(-50.25)
    })

    it('formats and parses ja-JP JPY currency without fractional digits', () => {
      render(() => (
        <NumberField.Root
          defaultValue={1500}
          locale="ja-JP"
          format={{ style: 'currency', currency: 'JPY' }}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      expect(input.value).toContain('1,500')
    })

    it('formats scientific notation values', () => {
      render(() => (
        <NumberField.Root
          defaultValue={12_345}
          locale="en-US"
          format={{ notation: 'scientific', maximumFractionDigits: 2 }}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('1.23E4')
    })

    it('formats compact notation values', () => {
      render(() => (
        <NumberField.Root defaultValue={1500} locale="en-US" format={{ notation: 'compact' }}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('1.5K')
    })

    it('supports step="any" with Shift (largeStep) and Alt (smallStep)', () => {
      render(() => (
        <NumberField.Root
          defaultValue={1}
          step="any"
          smallStep={0.25}
          largeStep={10}
          locale="en-US"
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true })
      expect(input.value).toBe('11')
      fireEvent.keyDown(input, { key: 'ArrowDown', altKey: true })
      expect(input.value).toBe('10.75')
    })

    it('forwards custom id prop to NumberField.Input and stepper aria-controls', () => {
      render(() => (
        <NumberField.Root id="custom-number-id">
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Root>
      ))

      expect(screen.getByRole('textbox').id).toBe('custom-number-id')
      expect(screen.getByRole('button', { name: 'Increase' }).getAttribute('aria-controls')).toBe(
        'custom-number-id',
      )
      expect(screen.getByRole('button', { name: 'Decrease' }).getAttribute('aria-controls')).toBe(
        'custom-number-id',
      )
    })

    it('supports render prop as a function receiving props and state', () => {
      render(() => (
        <NumberField.Root
          defaultValue={7}
          render={(props, state) => (
            <article {...props} data-testid="custom-root" data-val={String(state.value)} />
          )}
        >
          <NumberField.Input />
        </NumberField.Root>
      ))

      const root = screen.getByTestId('custom-root')
      expect(root.tagName).toBe('ARTICLE')
      expect(root.getAttribute('data-val')).toBe('7')
    })

    it('ignores hidden input autofill change when disabled or readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => (
        <NumberField.Root defaultValue={5} readOnly onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      fireEvent.change(hidden, { target: { value: '99' } })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('handles clearing hidden input autofill to empty string as null', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const { container } = render(() => (
        <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const hidden = container.querySelector('input[type="number"]') as HTMLInputElement
      fireEvent.change(hidden, { target: { value: '' } })
      expect(onValueChange).toHaveBeenCalledWith(null, expect.objectContaining({ reason: 'none' }))
    })

    it('exposes Field.Validity state accurately on validation', () => {
      render(() => (
        <Field.Root
          validationMode="onChange"
          validate={(val) => (typeof val === 'number' && val > 10 ? 'Too high' : null)}
        >
          <NumberField.Root defaultValue={5}>
            <NumberField.Input />
          </NumberField.Root>
          <Field.Validity>
            {(state) => <span data-testid="validity">{state.validity.valid ? 'ok' : 'bad'}</span>}
          </Field.Validity>
        </Field.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.input(input, { target: { value: '20' } })
      flush()
      expect(screen.getByTestId('validity').textContent).toBe('bad')

      fireEvent.input(input, { target: { value: '5' } })
      flush()
      expect(screen.getByTestId('validity').textContent).toBe('ok')
    })
  })
})

describe('grouped clipboard amounts', () => {
  const clipboardCases: Array<{
    name: string
    locale: string
    display?: Intl.NumberFormatOptions
    source?: Intl.NumberFormatOptions
    amount?: number
  }> = [
    { name: 'comma grouping', locale: 'en-US' },
    {
      name: 'a percentage with one thousands group',
      locale: 'de-DE',
      display: { style: 'percent' },
      source: { style: 'percent' },
      amount: 12.34,
    },
    { name: 'space grouping', locale: 'fr-FR' },
    { name: 'apostrophe grouping', locale: 'de-CH' },
    { name: 'scientific display', locale: 'en-US', display: { notation: 'scientific' } },
    { name: 'engineering display', locale: 'fr-FR', display: { notation: 'engineering' } },
    { name: 'compact display', locale: 'de-CH', display: { notation: 'compact' } },
    {
      name: 'a plain Belgian amount with English currency formatting',
      locale: 'en-BE',
      display: { style: 'currency', currency: 'EUR' },
    },
    {
      name: 'a Belgian currency amount with English formatting',
      locale: 'en-BE',
      display: { style: 'currency', currency: 'EUR' },
      source: { style: 'currency', currency: 'EUR' },
    },
    {
      name: 'a plain Austrian amount in a currency field',
      locale: 'de-AT',
      display: { style: 'currency', currency: 'EUR' },
    },
    {
      name: 'an Austrian currency amount',
      locale: 'de-AT',
      display: { style: 'currency', currency: 'EUR' },
      source: { style: 'currency', currency: 'EUR' },
    },
    {
      name: 'Cape Verdean monetary cents',
      locale: 'pt-CV',
      display: { style: 'currency', currency: 'CVE' },
      source: { style: 'currency', currency: 'CVE' },
    },
    {
      name: 'a native amount with a numbering-system override',
      locale: 'bn-BD-u-nu-beng',
      display: { style: 'currency', currency: 'EUR', numberingSystem: 'arab' },
    },
  ]

  it.each(clipboardCases)(
    'pastes and submits $name with grouping disabled',
    ({ locale, source, display, amount = 12_345.67 }) => {
      const onValueChange = vi.fn<(value: number | null) => void>()
      const onValueCommitted = vi.fn<(value: number | null) => void>()
      const format = { ...display, useGrouping: false }

      render(() => (
        <form aria-label="Amount">
          <NumberField.Root
            name="amount"
            locale={locale}
            format={format}
            onValueChange={onValueChange}
            onValueCommitted={onValueCommitted}
          >
            <NumberField.Input />
          </NumberField.Root>
        </form>
      ))
      const input = screen.getByRole('textbox') as HTMLInputElement
      input.focus()
      pasteInto(input, new Intl.NumberFormat(locale, source).format(amount))
      expect(onValueChange.mock.lastCall?.[0]).toBe(amount)
      input.blur()
      flush()
      expect(input.value).toBe(new Intl.NumberFormat(locale, format).format(amount))
      expect(onValueCommitted.mock.lastCall?.[0]).toBe(amount)
      expect(new FormData(screen.getByRole('form') as HTMLFormElement).get('amount')).toBe(
        String(amount),
      )
    },
  )
  describe('audit regressions (E3, E4, E6)', () => {
    it('submits correct magnitude for 1,234.56 in de-DE with useGrouping: false (E3)', () => {
      const committedSpy = vi.fn<(value: number | null) => void>()

      render(() => (
        <form data-testid="form">
          <NumberField.Root
            name="amount"
            locale="de-DE"
            format={{ useGrouping: false }}
            onValueCommitted={(val) => committedSpy(val)}
          >
            <NumberField.Input />
          </NumberField.Root>
        </form>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '1,234.56' } })
      fireEvent.blur(input)

      expect(committedSpy).toHaveBeenCalledWith(1234.56)
      const formData = new FormData(screen.getByTestId('form') as HTMLFormElement)
      expect(formData.get('amount')).toBe('1234.56')
    })

    it('rebinds form reset listener when form prop changes (E4)', () => {
      const [formId, setFormId] = createSignal('form-a')

      render(() => (
        <>
          <form id="form-a" data-testid="form-a" />
          <form id="form-b" data-testid="form-b" />
          <NumberField.Root name="qty" defaultValue={5} form={formId()}>
            <NumberField.Input />
            <NumberField.Increment>+</NumberField.Increment>
          </NumberField.Root>
        </>
      ))

      const increment = screen.getByRole('button', { name: 'Increase' })
      const input = screen.getByRole('textbox') as HTMLInputElement

      fireEvent.click(increment)
      expect(input.value).toBe('6')

      setFormId('form-b')
      flush()

      ;(screen.getByTestId('form-a') as HTMLFormElement).reset()
      flush()
      expect(input.value).toBe('6')

      ;(screen.getByTestId('form-b') as HTMLFormElement).reset()
      flush()
      expect(input.value).toBe('5')
      expect(new FormData(screen.getByTestId('form-b') as HTMLFormElement).get('qty')).toBe('5')

      fireEvent.click(increment)
      expect(input.value).toBe('6')
    })

    it('restores accepted native value and skips error clearing when hidden input change is canceled or ignored (E6)', () => {
      const clearErrorsSpy = vi.fn<() => void>()

      render(() => (
        <Form errors={{ qty: 'Server error' }} onClearErrors={clearErrorsSpy} data-testid="form">
          <Field.Root name="qty">
            <NumberField.Root
              defaultValue={12}
              onValueChange={(_val, details) => {
                details.cancel()
              }}
            >
              <NumberField.Input />
            </NumberField.Root>
          </Field.Root>
        </Form>
      ))

      const form = screen.getByTestId('form') as HTMLFormElement
      const hidden = form.querySelector('input[type="number"]') as HTMLInputElement
      hidden.value = '45'
      fireEvent.change(hidden)

      expect(hidden.value).toBe('12')
      expect(new FormData(form).get('qty')).toBe('12')
      expect(clearErrorsSpy).not.toHaveBeenCalled()
    })

    it('restores controlled and clamped native hidden input values on autofill change (E6)', () => {
      render(() => (
        <form data-testid="form-controlled">
          <NumberField.Root name="controlled" value={12}>
            <NumberField.Input />
          </NumberField.Root>
          <NumberField.Root name="clamped" defaultValue={12} max={100}>
            <NumberField.Input />
          </NumberField.Root>
        </form>
      ))

      const form = screen.getByTestId('form-controlled') as HTMLFormElement
      const [controlledHidden, clampedHidden] = Array.from(
        form.querySelectorAll('input[type="number"]'),
      ) as Array<HTMLInputElement>

      controlledHidden!.value = '45'
      fireEvent.change(controlledHidden!)
      expect(controlledHidden!.value).toBe('12')
      expect(new FormData(form).get('controlled')).toBe('12')

      clampedHidden!.value = '200'
      fireEvent.change(clampedHidden!)
      expect(clampedHidden!.value).toBe('100')
      expect(new FormData(form).get('clamped')).toBe('100')
    })

    it('preserves same-task accepted FormData on 12 -> 19 native edit while retaining clamping and callback counts (E6)', () => {
      const onChange = vi.fn<(val: number | null) => void>()
      const onReadOnlyChange = vi.fn<(val: number | null) => void>()

      render(() => (
        <form data-testid="same-task-form">
          <NumberField.Root name="qty" defaultValue={12} max={50} onValueChange={onChange}>
            <NumberField.Input data-testid="qty-visible" />
          </NumberField.Root>
          <NumberField.Root name="ro" defaultValue={12} readOnly onValueChange={onReadOnlyChange}>
            <NumberField.Input />
          </NumberField.Root>
        </form>
      ))

      const form = screen.getByTestId('same-task-form') as HTMLFormElement
      const visible = screen.getByTestId('qty-visible') as HTMLInputElement
      const [qtyHidden, roHidden] = Array.from(
        form.querySelectorAll('input[type="number"]'),
      ) as Array<HTMLInputElement>

      // Visible input edit 12 -> 19 updates FormData in the SAME task (before flush)
      fireEvent.input(visible, { target: { value: '19' } })
      expect(onChange).toHaveBeenCalledTimes(1)
      expect(onChange).toHaveBeenLastCalledWith(19, expect.anything())
      expect(new FormData(form).get('qty')).toBe('19')

      // Native hidden input change 19 -> 25 preserves '25' in the SAME task
      qtyHidden!.value = '25'
      fireEvent.change(qtyHidden!)
      expect(onChange).toHaveBeenCalledTimes(2)
      expect(onChange).toHaveBeenLastCalledWith(25, expect.anything())
      expect(qtyHidden!.value).toBe('25')
      expect(new FormData(form).get('qty')).toBe('25')

      // Unchanged native change does not fire extra callbacks
      qtyHidden!.value = '25'
      fireEvent.change(qtyHidden!)
      expect(onChange).toHaveBeenCalledTimes(2)

      // ReadOnly restores immediately and fires 0 callbacks
      roHidden!.value = '19'
      fireEvent.change(roHidden!)
      expect(roHidden!.value).toBe('12')
      expect(new FormData(form).get('ro')).toBe('12')
      expect(onReadOnlyChange).not.toHaveBeenCalled()
    })

    it('preserves immediate FormData before flush for accepted/normalized controlled NumberField, never submits optimistic ignored proposals, and preserves server errors/validation (E6)', () => {
      const [acceptedVal, setAcceptedVal] = createSignal<number | null>(12)
      const [normalizedVal, setNormalizedVal] = createSignal<number | null>(12)
      const [ignoredErrors, setIgnoredErrors] = createSignal<Record<string, string>>({
        qty: 'Server error',
      })
      const [acceptedErrors, setAcceptedErrors] = createSignal<Record<string, string>>({
        qty: 'Server error',
      })
      const [acceptedFormVal, setAcceptedFormVal] = createSignal<number | null>(12)
      const onIgnoredClear = vi.fn<() => void>()
      const onIgnoredValidate = vi.fn<(val: unknown) => string | null>(() => null)
      const onIgnoredSubmit = vi.fn<() => void>()
      const onAcceptedValidate = vi.fn<(val: unknown) => string | null>(() => null)
      const onAcceptedSubmit = vi.fn<(vals: Record<string, unknown>) => void>()

      render(() => (
        <>
          <form data-testid="raw-nf-form">
            <NumberField.Root
              name="accepted"
              value={acceptedVal()}
              onValueChange={(next) => setAcceptedVal(next)}
            >
              <NumberField.Input />
            </NumberField.Root>
            <NumberField.Root
              name="normalized"
              value={normalizedVal()}
              onValueChange={(next) => setNormalizedVal(next === 19 ? 18 : next)}
            >
              <NumberField.Input />
            </NumberField.Root>
            <NumberField.Root
              name="canceled"
              value={12}
              onValueChange={(_, details) => details.cancel()}
            >
              <NumberField.Input />
            </NumberField.Root>
            <NumberField.Root name="ignored" value={12} onValueChange={() => {}}>
              <NumberField.Input />
            </NumberField.Root>
          </form>
          <Form
            data-testid="ignored-err-form"
            errors={ignoredErrors()}
            onClearErrors={(next) => {
              onIgnoredClear()
              setIgnoredErrors(next as Record<string, string>)
            }}
            onFormSubmit={onIgnoredSubmit}
          >
            <Field.Root name="qty" validationMode="onChange" validate={onIgnoredValidate}>
              <NumberField.Root value={12} onValueChange={() => {}}>
                <NumberField.Input />
              </NumberField.Root>
              <Field.Error data-testid="ignored-nf-err" />
            </Field.Root>
          </Form>
          <Form
            data-testid="accepted-err-form"
            errors={acceptedErrors()}
            onClearErrors={(next) => setAcceptedErrors(next as Record<string, string>)}
            onFormSubmit={onAcceptedSubmit}
          >
            <Field.Root name="qty" validationMode="onChange" validate={onAcceptedValidate}>
              <NumberField.Root
                value={acceptedFormVal()}
                onValueChange={(next) => setAcceptedFormVal(next)}
              >
                <NumberField.Input />
              </NumberField.Root>
              <Field.Error data-testid="accepted-nf-err" />
            </Field.Root>
          </Form>
        </>
      ))
      flush()

      const form = screen.getByTestId('raw-nf-form') as HTMLFormElement
      const [acceptedInput, normalizedInput, canceledInput, ignoredInput] = Array.from(
        form.querySelectorAll('input[type="number"]'),
      ) as Array<HTMLInputElement>

      // Raw dispatchEvent BEFORE any flush: accepted controlled value is preserved immediately
      acceptedInput!.value = '19'
      acceptedInput!.dispatchEvent(new Event('change', { bubbles: true }))
      expect(acceptedInput!.value).toBe('19')
      expect(new FormData(form).get('accepted')).toBe('19')

      // Sync normalized parent (19 -> 18) submits 18 immediately before flush, not 19
      normalizedInput!.value = '19'
      normalizedInput!.dispatchEvent(new Event('change', { bubbles: true }))
      expect(normalizedInput!.value).toBe('18')
      expect(new FormData(form).get('normalized')).toBe('18')

      // Canceled restores immediately before flush
      canceledInput!.value = '19'
      canceledInput!.dispatchEvent(new Event('change', { bubbles: true }))
      expect(canceledInput!.value).toBe('12')
      expect(new FormData(form).get('canceled')).toBe('12')

      // Ignored controlled restores immediately BEFORE any flush (no optimistic proposal)
      ignoredInput!.value = '19'
      ignoredInput!.dispatchEvent(new Event('change', { bubbles: true }))
      expect(ignoredInput!.value).toBe('12')
      expect(new FormData(form).get('ignored')).toBe('12')

      // Ignored proposal inside Form must NOT clear server error, validate 19, or allow submit
      const ignoredErrForm = screen.getByTestId('ignored-err-form') as HTMLFormElement
      const ignoredHidden = ignoredErrForm.querySelector('input[type="number"]') as HTMLInputElement
      ignoredHidden.value = '19'
      ignoredHidden.dispatchEvent(new Event('change', { bubbles: true }))
      expect(ignoredHidden.value).toBe('12')
      expect(new FormData(ignoredErrForm).get('qty')).toBe('12')
      expect(onIgnoredClear).not.toHaveBeenCalled()
      expect(onIgnoredValidate).not.toHaveBeenCalled()
      expect(screen.getByTestId('ignored-nf-err').textContent).toBe('Server error')
      fireEvent.submit(ignoredErrForm)
      flush()
      expect(onIgnoredSubmit).not.toHaveBeenCalled()

      // Negative control: truly accepted controlled change clears server error, validates once with 19, and submits
      const acceptedErrForm = screen.getByTestId('accepted-err-form') as HTMLFormElement
      const acceptedHidden = acceptedErrForm.querySelector(
        'input[type="number"]',
      ) as HTMLInputElement
      acceptedHidden.value = '19'
      acceptedHidden.dispatchEvent(new Event('change', { bubbles: true }))
      expect(acceptedHidden.value).toBe('19')
      expect(new FormData(acceptedErrForm).get('qty')).toBe('19')
      expect(onAcceptedValidate).toHaveBeenCalledTimes(1)
      expect(onAcceptedValidate).toHaveBeenCalledWith(19, expect.anything())
      expect(screen.queryByTestId('accepted-nf-err')).toBeNull()
      fireEvent.submit(acceptedErrForm)
      flush()
      expect(onAcceptedSubmit).toHaveBeenCalledWith({ qty: 19 }, expect.anything())
    })

    it('does not throw FLUSH_IN_ACTION when a Solid generator action dispatches a controlled NumberField native change and preserves action pending semantics', async () => {
      const [val, setVal] = createSignal<number | null>(12)
      let releaseAction!: () => void
      const gate = new Promise<void>((resolve) => {
        releaseAction = resolve
      })
      let formEl!: HTMLFormElement
      let actionError: unknown

      const triggerNumberAction = action(function* () {
        const hidden = formEl.querySelector('input[type="number"]') as HTMLInputElement
        hidden.value = '19'
        hidden.dispatchEvent(new Event('change', { bubbles: true }))
        yield gate
      })

      render(() => (
        <div>
          <span data-testid="nf-pending">{String(isPending(() => val()))}</span>
          <span data-testid="nf-val">{String(val())}</span>
          <button
            type="button"
            data-testid="nf-action-btn"
            onClick={() => {
              void triggerNumberAction().catch((error) => {
                actionError = error
              })
            }}
          >
            Run
          </button>
          <form ref={formEl}>
            <NumberField.Root
              name="actNf"
              value={val()}
              onValueChange={(next) => setVal(next === 19 ? 18 : next)}
            >
              <NumberField.Input />
            </NumberField.Root>
          </form>
        </div>
      ))
      flush()

      fireEvent.click(screen.getByTestId('nf-action-btn'))
      await Promise.resolve()
      flush()

      expect(actionError).toBeUndefined()
      expect(screen.getByTestId('nf-pending').textContent).toBe('true')
      expect(screen.getByTestId('nf-val').textContent).toBe('12')

      releaseAction()
      await gate
      await Promise.resolve()
      flush()

      expect(actionError).toBeUndefined()
      expect(screen.getByTestId('nf-pending').textContent).toBe('false')
      expect(screen.getByTestId('nf-val').textContent).toBe('18')
      expect((formEl.querySelector('input[type="number"]') as HTMLInputElement).value).toBe('18')
    })
  })
})
