import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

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

describe('<NumberField.Input />', () => {
  it('allows composition key events (IME) without preventing default', () => {
    render(() => (
      <NumberField.Root>
        <NumberField.Input />
      </NumberField.Root>
    ))
    const input = screen.getByRole('textbox')
    input.focus()

    // keyCode 229 indicates a composition key event. Use a single-character key that would
    // otherwise be blocked, so only the composition bypass can let it through.
    expect(fireEvent.keyDown(input, { key: 'a', keyCode: 229 })).toBe(true)
    expect(fireEvent.keyDown(input, { key: 'a', isComposing: true })).toBe(true)
    expect(fireEvent.keyDown(input, { key: 'a' })).toBe(false)
  })

  it('should allow navigation keys and not prevent their default behavior', () => {
    render(() => (
      <NumberField.Root>
        <NumberField.Input />
      </NumberField.Root>
    ))
    const input = screen.getByRole<HTMLInputElement>('textbox')
    input.focus()
    fireEvent.input(input, { target: { value: '123' } })

    for (const key of ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter']) {
      expect(fireEvent.keyDown(input, { key })).toBe(true)
    }
  })

  it('allows a selected minus to be replaced by a plus but rejects a second sign', () => {
    render(() => (
      <NumberField.Root defaultValue={-12}>
        <NumberField.Input />
      </NumberField.Root>
    ))
    const input = screen.getByRole<HTMLInputElement>('textbox')
    input.setSelectionRange(1, 1)
    expect(fireEvent.keyDown(input, { key: '+' })).toBe(false)
    input.setSelectionRange(0, 1)
    expect(fireEvent.keyDown(input, { key: '+' })).toBe(true)
  })
  it('throws a descriptive error when rendered outside <NumberField.Root>', () => {
    expect(() => render(() => <NumberField.Input />)).toThrow(
      /brace-ui: NumberFieldRootContext is missing/,
    )
  })

  it('has textbox role and default attributes', () => {
    render(() => (
      <NumberField.Root defaultValue={42}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    expect(input.getAttribute('type')).toBe('text')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.getAttribute('autocorrect')).toBe('off')
    expect(input.getAttribute('spellcheck')).toBe('false')
    expect(input.getAttribute('aria-roledescription')).toBe('Number field')
    expect(input.value).toBe('42')
  })

  it('allows overriding aria-roledescription', () => {
    render(() => (
      <NumberField.Root>
        <NumberField.Input aria-roledescription="Currency amount" />
      </NumberField.Root>
    ))

    expect(screen.getByRole('textbox').getAttribute('aria-roledescription')).toBe('Currency amount')
  })

  it('allows overriding the form attribute provided by the root', () => {
    render(() => (
      <NumberField.Root form="root-form">
        <NumberField.Input form="input-form" />
      </NumberField.Root>
    ))

    expect(screen.getByRole('textbox').getAttribute('form')).toBe('input-form')
  })

  it('inherits form attribute from the root when not overridden', () => {
    render(() => (
      <NumberField.Root form="root-form">
        <NumberField.Input />
      </NumberField.Root>
    ))

    expect(screen.getByRole('textbox').getAttribute('form')).toBe('root-form')
  })

  it('does not allow non-numeric characters on input', () => {
    render(() => (
      <NumberField.Root>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: 'abc' } })
    expect(input.value).toBe('')
  })

  it('blocks non-numeric characters on keydown', () => {
    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    const keyEvent = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })
    input.dispatchEvent(keyEvent)
    expect(keyEvent.defaultPrevented).toBe(true)
  })

  it('allows navigation and shortcut keys on keydown', () => {
    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    for (const key of [
      'Backspace',
      'Delete',
      'ArrowLeft',
      'ArrowRight',
      'Tab',
      'Enter',
      'Escape',
    ]) {
      const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(false)
    }

    const ctrlA = new KeyboardEvent('keydown', {
      key: 'a',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    })
    input.dispatchEvent(ctrlA)
    expect(ctrlA.defaultPrevented).toBe(false)
  })

  it('allows numeric characters on input', () => {
    render(() => (
      <NumberField.Root>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1234' } })
    expect(input.value).toBe('1234')
  })

  it('increments on keydown ArrowUp', () => {
    render(() => (
      <NumberField.Root defaultValue={0}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input.value).toBe('1')
  })

  it('decrements on keydown ArrowDown', () => {
    render(() => (
      <NumberField.Root defaultValue={0}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input.value).toBe('-1')
  })

  it('sets the value to min on keydown Home', () => {
    render(() => (
      <NumberField.Root defaultValue={5} min={0}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.keyDown(input, { key: 'Home' })
    expect(input.value).toBe('0')
  })

  it('sets the value to max on keydown End', () => {
    render(() => (
      <NumberField.Root defaultValue={5} max={10}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.keyDown(input, { key: 'End' })
    expect(input.value).toBe('10')
  })

  it('does not prevent Home/End when min/max are not defined', () => {
    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    const homeEv = new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true })
    const endEv = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })
    input.dispatchEvent(homeEv)
    input.dispatchEvent(endEv)
    expect(homeEv.defaultPrevented).toBe(false)
    expect(endEv.defaultPrevented).toBe(false)
  })

  it('uses smallStep and snapOnStep when holding Alt with ArrowUp/ArrowDown', () => {
    render(() => (
      <NumberField.Root defaultValue={0} smallStep={0.1} snapOnStep>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.keyDown(input, { key: 'ArrowUp', altKey: true })
    expect(input.value).toBe('0.1')
    fireEvent.keyDown(input, { key: 'ArrowDown', altKey: true })
    expect(input.value).toBe('0')
  })

  it('uses largeStep when holding Shift with ArrowUp/ArrowDown', () => {
    render(() => (
      <NumberField.Root defaultValue={0} largeStep={10}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true })
    expect(input.value).toBe('10')
    fireEvent.keyDown(input, { key: 'ArrowDown', shiftKey: true })
    expect(input.value).toBe('0')
  })

  it('uses largeStep on PageUp and PageDown and respects min/max clamping', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        defaultValue={5}
        min={0}
        max={20}
        largeStep={10}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.keyDown(input, { key: 'PageUp' })
    expect(input.value).toBe('15')
    expect(onValueCommitted).toHaveBeenLastCalledWith(
      15,
      expect.objectContaining({ reason: 'keyboard' }),
    )

    fireEvent.keyDown(input, { key: 'PageUp' })
    expect(input.value).toBe('20')

    fireEvent.keyDown(input, { key: 'PageDown' })
    expect(input.value).toBe('10')

    fireEvent.keyDown(input, { key: 'PageDown' })
    expect(input.value).toBe('0')
  })

  it('advances by a smallStep finer than 3 fraction digits', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root defaultValue={0} smallStep={0.0005} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.keyDown(input, { key: 'ArrowUp', altKey: true })
    expect(onValueChange.mock.lastCall?.[0]).toBe(0.0005)
    fireEvent.keyDown(input, { key: 'ArrowUp', altKey: true })
    expect(onValueChange.mock.lastCall?.[0]).toBe(0.001)
  })

  it('increments with keyboard from numeric state, not rounded display text', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root defaultValue={1.23456} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(onValueChange.mock.lastCall?.[0]).toBe(2.23456)
    expect(input.value).toBe((2.23456).toLocaleString())
  })

  it('decrements with keyboard from numeric state, not rounded display text', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root defaultValue={1.23456} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(onValueChange.mock.lastCall?.[0]).toBe(0.23456)
    expect(input.value).toBe((0.23456).toLocaleString())
  })

  it('increments with keyboard from numeric state after a no-edit blur cycle', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root defaultValue={1.23456} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.focus(input)
    fireEvent.blur(input)
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(onValueChange.mock.lastCall?.[0]).toBe(2.23456)
  })

  it('steps keyboard from dirty input text when controlled value lags onValueChange', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root value={5} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '20' } })
    onValueChange.mockClear()

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(onValueChange).toHaveBeenCalledWith(21, expect.objectContaining({ reason: 'keyboard' }))
  })

  it('does not commit a stale value when a synced keyboard step is canceled after an external change', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    let cancelNext = false
    const [value, setValue] = createSignal<number | null>(0)

    render(() => (
      <NumberField.Root
        value={value()}
        onValueChange={(next, details) => {
          if (cancelNext) {
            details.cancel()
            return
          }
          setValue(next)
        }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    flush()
    expect(onValueCommitted).toHaveBeenCalledTimes(1)

    setValue(10)
    flush()

    cancelNext = true
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    flush()
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
  })

  it('keeps dirty-input authority after a non-mutating key so the next keyboard step uses dirty text', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root value={5} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.input(input, { target: { value: '30' } })
    fireEvent.keyDown(input, { key: 'ArrowLeft' })
    onValueChange.mockClear()

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(onValueChange).toHaveBeenCalledWith(31, expect.objectContaining({ reason: 'keyboard' }))
  })

  it('keeps dirty-input authority after a non-mutating key so a button step uses dirty text', () => {
    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
        <NumberField.Increment>+</NumberField.Increment>
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '40' } })
    fireEvent.keyDown(input, { key: 'ArrowRight' })
    fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
    expect(input.value).toBe('41')
  })

  it('commits dirty text on blur after a cursor key when controlled value does not mirror it', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root value={5} onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.input(input, { target: { value: '25' } })
    fireEvent.keyDown(input, { key: 'ArrowLeft' })
    fireEvent.blur(input)
    expect(onValueCommitted).toHaveBeenCalledWith(
      25,
      expect.objectContaining({ reason: 'input-blur' }),
    )
  })

  it('allows unicode plus/minus, permille and fullwidth digits on keydown when formatted as percent', () => {
    render(() => (
      <NumberField.Root format={{ style: 'percent' }}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    for (const key of ['＋', '−', '‰', '％', '５']) {
      const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(false)
    }
  })

  it('blocks percent and permille symbols on keydown when not formatted as percent', () => {
    render(() => (
      <NumberField.Root>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    for (const key of ['%', '‰', '٪', '％']) {
      const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(true)
    }
  })

  it.each([
    { name: 'en-US USD', locale: 'en-US', format: { style: 'currency', currency: 'USD' } as const },
    { name: 'de-DE EUR', locale: 'de-DE', format: { style: 'currency', currency: 'EUR' } as const },
    { name: 'fr-FR EUR', locale: 'fr-FR', format: { style: 'currency', currency: 'EUR' } as const },
    { name: 'pl-PL celsius', locale: 'pl-PL', format: { style: 'unit', unit: 'celsius' } as const },
    {
      name: 'en-US scientific',
      locale: 'en-US',
      format: { notation: 'scientific' } as const,
    },
  ])('allows typing formatter characters for $name', ({ locale, format }) => {
    render(() => (
      <NumberField.Root locale={locale} format={format}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    const formatted = new Intl.NumberFormat(locale, format).format(12.5)
    fireEvent.input(input, { target: { value: formatted } })
    expect(input.value).toBe(formatted)
  })

  it('applies locale-aware decimal/group gating (de-DE)', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="de-DE" onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1.234,56' } })
    expect(input.value).toBe('1.234,56')
    expect(onValueChange.mock.lastCall?.[0]).toBe(1234.56)
  })

  it('allows space key when locale uses space-like grouping (fr-FR)', () => {
    render(() => (
      <NumberField.Root locale="fr-FR">
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    const ev = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    input.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(false)
  })

  it('commits formatted value only on blur', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root defaultValue={0} onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1000' } })
    expect(input.value).toBe('1000')
    expect(onValueCommitted).not.toHaveBeenCalled()

    fireEvent.blur(input)
    expect(input.value).toBe((1000).toLocaleString())
    expect(onValueCommitted).toHaveBeenCalledWith(
      1000,
      expect.objectContaining({ reason: 'input-blur' }),
    )
  })

  it('commits validated number on blur (min)', () => {
    render(() => (
      <NumberField.Root defaultValue={5} min={2}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1' } })
    fireEvent.blur(input)
    expect(input.value).toBe('2')
  })

  it('commits validated number on blur (max)', () => {
    render(() => (
      <NumberField.Root defaultValue={5} max={10}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '50' } })
    fireEvent.blur(input)
    expect(input.value).toBe('10')
  })

  it('does not snap number to step on blur', () => {
    render(() => (
      <NumberField.Root defaultValue={0} step={5} snapOnStep>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '7' } })
    fireEvent.blur(input)
    expect(input.value).toBe('7')
  })

  it('commits validated number on blur (step and min)', () => {
    render(() => (
      <NumberField.Root defaultValue={5} min={2} step={3}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1' } })
    fireEvent.blur(input)
    expect(input.value).toBe('2')
  })

  it('preserves default formatting on first blur after external value change', () => {
    const [value, setValue] = createSignal<number | null>(1000)
    render(() => (
      <NumberField.Root value={value()} onValueChange={setValue}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    setValue(2500)
    flush()
    expect(input.value).toBe((2500).toLocaleString())

    fireEvent.focus(input)
    fireEvent.blur(input)
    expect(input.value).toBe((2500).toLocaleString())
  })

  it('updates input value after increment followed by external value change', () => {
    const [value, setValue] = createSignal<number | null>(1)
    render(() => (
      <NumberField.Root value={value()} onValueChange={setValue}>
        <NumberField.Input />
        <NumberField.Increment>+</NumberField.Increment>
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
    flush()
    expect(input.value).toBe('2')

    setValue(10)
    flush()
    expect(input.value).toBe('10')
  })

  it('updates input value after decrement followed by external value change', () => {
    const [value, setValue] = createSignal<number | null>(5)
    render(() => (
      <NumberField.Root value={value()} onValueChange={setValue}>
        <NumberField.Input />
        <NumberField.Decrement>-</NumberField.Decrement>
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.click(screen.getByRole('button', { name: 'Decrease' }))
    flush()
    expect(input.value).toBe('4')

    setValue(20)
    flush()
    expect(input.value).toBe('20')
  })

  it('allows typing after default formatting on blur', () => {
    render(() => (
      <NumberField.Root defaultValue={1000}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.focus(input)
    fireEvent.blur(input)
    expect(input.value).toBe((1000).toLocaleString())

    fireEvent.focus(input)
    fireEvent.input(input, { target: { value: '2000' } })
    expect(input.value).toBe('2000')
    fireEvent.blur(input)
    expect(input.value).toBe((2000).toLocaleString())
  })

  it('formats to default canonical representation on blur', () => {
    render(() => (
      <NumberField.Root>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '00042.500' } })
    fireEvent.blur(input)
    expect(input.value).toBe((42.5).toLocaleString())
  })

  it('handles multiple blur cycles with default formatting', () => {
    render(() => (
      <NumberField.Root defaultValue={1234}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    for (let i = 0; i < 3; i += 1) {
      fireEvent.focus(input)
      fireEvent.blur(input)
      expect(input.value).toBe((1234).toLocaleString())
    }
  })

  it('handles edge case where parsed value equals current value but input text differs', () => {
    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '05' } })
    expect(input.value).toBe('05')
    fireEvent.blur(input)
    expect(input.value).toBe('5')
  })

  it('applies default formatting after external change during typing', () => {
    const [value, setValue] = createSignal<number | null>(1)
    render(() => (
      <NumberField.Root value={value()} onValueChange={setValue}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1000' } })
    setValue(5000)
    flush()
    fireEvent.blur(input)
    expect(input.value).toBe((1000).toLocaleString())
  })

  it('rounds to explicit maximumFractionDigits on blur', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root format={{ maximumFractionDigits: 2 }} onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1.236' } })
    fireEvent.blur(input)
    expect(input.value).toBe('1.24')
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(1.24)
  })

  it.each([
    { mode: 'floor', inputText: '1.239', expected: 1.23 },
    { mode: 'ceil', inputText: '1.231', expected: 1.24 },
    { mode: 'trunc', inputText: '-1.239', expected: -1.23 },
    { mode: 'halfEven', inputText: '1.245', expected: 1.24 },
  ] as const)('commits roundingMode "$mode" on blur', ({ mode, inputText, expected }) => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        locale="en-US"
        format={{ maximumFractionDigits: 2, roundingMode: mode }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: inputText } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(expected)
  })

  it('does not throw on blur when format uses roundingIncrement with fixed fraction digits', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        locale="en-US"
        format={{
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
          roundingIncrement: 5,
        }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1.26' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(1.5)
    expect(input.value).toBe('1.5')
  })

  it('commits significant digit rounded values on blur', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        locale="en-US"
        format={{ maximumSignificantDigits: 3 }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '12345' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(12_300)
  })

  it('preserves tiny percent significant digit rounded values on blur', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        locale="en-US"
        format={{ style: 'percent', maximumSignificantDigits: 2 }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '0.0001234%' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(0.0000012)
  })

  it('commits roundingMode values on blur without explicit precision', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        locale="en-US"
        format={{ minimumIntegerDigits: 1, roundingMode: 'floor' }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1.2399' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(1.239)
  })

  it('formats controlled values with rounding options after external value changes', () => {
    const [value, setValue] = createSignal<number | null>(1.234)
    render(() => (
      <NumberField.Root locale="en-US" value={value()} format={{ maximumFractionDigits: 2 }}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    expect(input.value).toBe('1.23')

    setValue(9.876)
    flush()
    expect(input.value).toBe('9.88')
  })

  it('parses locale prefix percent values on blur (tr-TR)', () => {
    const format = { style: 'percent', maximumFractionDigits: 2 } as const
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="tr-TR" format={format} onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    const formatted = new Intl.NumberFormat('tr-TR', format).format(0.0123)
    fireEvent.input(input, { target: { value: formatted } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(0.0123)
  })

  it('preserves exact percent precision boundaries with directional roundingMode on blur', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        locale="en-US"
        format={{
          style: 'percent',
          maximumFractionDigits: 2,
          roundingMode: 'floor',
        }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '0.46%' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(0.0046)
  })

  it('commits the clamped value when blur rounding crosses a boundary', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        locale="en-US"
        max={0.01235}
        format={{ style: 'percent', maximumFractionDigits: 2 }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1.236%' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(0.01235)
  })

  it('rounds currency values on blur without percent scaling', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        locale="en-US"
        format={{ style: 'currency', currency: 'USD', maximumFractionDigits: 2 }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '$1.236' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(1.24)
    expect(input.value).toBe('$1.24')
  })

  it('does not commit values that overflow while parsing on blur', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        locale="en-US"
        defaultValue={5}
        format={{ style: 'percent' }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '-' } })
    fireEvent.blur(input)
    expect(onValueCommitted).not.toHaveBeenCalled()
  })

  it('does not commit a canceled blur change', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        locale="en-US"
        value={1.236}
        format={{ maximumFractionDigits: 2 }}
        onValueChange={(_val, details) => {
          if (details.reason === 'input-blur') {
            details.cancel()
          }
        }}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1.236' } })
    fireEvent.blur(input)
    expect(onValueCommitted).not.toHaveBeenCalled()
  })

  it('preserves default numeric precision while formatting display on blur', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="en-US" onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1.23456' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(1.23456)
    expect(input.value).toBe('1.235')
  })

  it('preserves values typed with more than 15 significant digits', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="en-US" onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1.234567890123456' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(1.234567890123456)
  })

  it('keeps full numeric precision across no-edit focus/blur cycles and subsequent stepping', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="en-US" defaultValue={1.23456} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.focus(input)
    fireEvent.blur(input)
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(onValueChange.mock.lastCall?.[0]).toBe(2.23456)
  })

  it('commits parsed value on blur and normalizes display for fr-FR', () => {
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="fr-FR" onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '1 234,5' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(1234.5)
    expect(input.value).toBe(new Intl.NumberFormat('fr-FR').format(1234.5))
  })

  it('commits an edited negative pt-BR currency value on blur', () => {
    const format = { style: 'currency', currency: 'BRL' } as const
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="pt-BR" format={format} onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '-R$ 14,00' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(-14)
  })

  it('commits an edited value whose unit label contains a period (pl-PL)', () => {
    const format = { style: 'unit', unit: 'celsius' } as const
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="pl-PL" format={format} onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '21,7 st. C' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(21.7)
  })

  it('commits an edited grouped compact value (de-DE)', () => {
    const format = { notation: 'compact' } as const
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="de-DE" format={format} onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    const formatted = new Intl.NumberFormat('de-DE', format).format(10_001)
    fireEvent.input(input, { target: { value: formatted } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(10_001)
  })

  it('commits an edited accounting negative on blur', () => {
    const format = { style: 'currency', currency: 'USD', currencySign: 'accounting' } as const
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="en-US" format={format} onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '($14.00)' } })
    fireEvent.blur(input)
    expect(onValueCommitted.mock.lastCall?.[0]).toBe(-14)
  })

  it('reads an accounting negative as negative after its closing parenthesis is deleted', () => {
    const format = { style: 'currency', currency: 'USD', currencySign: 'accounting' } as const
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root locale="en-US" format={format} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole<HTMLInputElement>('textbox')
    fireEvent.input(input, { target: { value: '($14.00' } })
    expect(onValueChange.mock.lastCall?.[0]).toBe(-14)
  })

  it('clears value to null when emptied and commits input-clear on blur', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root
        defaultValue={5}
        onValueChange={onValueChange}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input />
      </NumberField.Root>
    ))

    const input = screen.getByRole('textbox')
    fireEvent.input(input, { target: { value: '' } })
    expect(onValueChange).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ reason: 'input-clear' }),
    )

    fireEvent.blur(input)
    expect(onValueCommitted).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ reason: 'input-clear' }),
    )
  })

  describe('paste handling', () => {
    it('splices pasted numeric text at the caret position', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={12} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.setSelectionRange(2, 2)
      pasteInto(input, '3')

      expect(input.value).toBe('123')
      expect(onValueChange).toHaveBeenCalledWith(
        123,
        expect.objectContaining({ reason: 'input-paste' }),
      )
    })

    it('replaces selected text on paste', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={123} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.setSelectionRange(0, 3)
      pasteInto(input, '456')

      expect(input.value).toBe('456')
      expect(onValueChange.mock.lastCall?.[0]).toBe(456)
    })

    it('ignores unparseable pasted text', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={12} onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.setSelectionRange(0, 2)
      pasteInto(input, 'not-a-number')

      expect(input.value).toBe('12')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('ignores paste when disabled or readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={12} readOnly onValueChange={onValueChange}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      pasteInto(input, '99')
      expect(input.value).toBe('12')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('single sign character', () => {
    it('blocks a second minus sign when the existing one is not selected', () => {
      render(() => (
        <NumberField.Root defaultValue={-5}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.setSelectionRange(2, 2)
      const ev = new KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(true)
    })

    it('allows a minus sign that replaces the selected existing sign', () => {
      render(() => (
        <NumberField.Root defaultValue={-5}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.setSelectionRange(0, 1)
      const ev = new KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(false)
    })

    it('allows a minus sign when the whole value is selected', () => {
      render(() => (
        <NumberField.Root defaultValue={-5}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.setSelectionRange(0, 2)
      const ev = new KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(false)
    })

    it('blocks a second decimal separator when existing decimal is not selected', () => {
      render(() => (
        <NumberField.Root locale="en-US" defaultValue={1.5}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.setSelectionRange(3, 3)
      const ev = new KeyboardEvent('keydown', { key: '.', bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(true)
    })

    it('allows a decimal separator when replacing the selected decimal', () => {
      render(() => (
        <NumberField.Root locale="en-US" defaultValue={1.5}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.setSelectionRange(1, 2)
      const ev = new KeyboardEvent('keydown', { key: '.', bubbles: true, cancelable: true })
      input.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(false)
    })
  })

  describe('focus selection', () => {
    it('keeps the selection set when focus moves into the input', () => {
      render(() => (
        <NumberField.Root defaultValue={123}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.focus()
      input.setSelectionRange(1, 2)
      expect(input.selectionStart).toBe(1)
      expect(input.selectionEnd).toBe(2)
    })
  })

  describe('consumer-prevented defaults', () => {
    it('does not mark the field focused when the focus default is prevented', () => {
      render(() => (
        <NumberField.Root data-testid="root">
          <NumberField.Input
            onFocus={(event) => {
              event.preventDefault()
            }}
          />
        </NumberField.Root>
      ))

      const input = screen.getByRole('textbox')
      fireEvent.focus(input)
      expect(screen.getByTestId('root').hasAttribute('data-focused')).toBe(false)
    })

    it('does not reformat, touch, or commit on blur when the blur default is prevented', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root data-testid="root" onValueCommitted={onValueCommitted}>
          <NumberField.Input
            onBlur={(event) => {
              event.preventDefault()
            }}
          />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      fireEvent.input(input, { target: { value: '005' } })
      input.dispatchEvent(new FocusEvent('blur', { bubbles: true, cancelable: true }))
      expect(input.value).toBe('005')
      expect(screen.getByTestId('root').hasAttribute('data-touched')).toBe(false)
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('ignores an input event whose default was already prevented', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input
            onInput={(event) => {
              event.preventDefault()
            }}
          />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.value = '9'
      input.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true }))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not step when the keydown default is prevented', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input
            onKeyDown={(event) => {
              event.preventDefault()
            }}
          />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(input.value).toBe('5')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('ignores paste when the paste default is prevented', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input
            onPaste={(event) => {
              event.preventDefault()
            }}
          />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      pasteInto(input, '99')
      expect(input.value).toBe('5')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('collapses selection when pasting text that produces the same input value (F24)', () => {
      render(() => (
        <NumberField.Root defaultValue={123}>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      input.focus()
      input.setSelectionRange(0, 3)
      pasteInto(input, '123')
      flush()

      expect(input.value).toBe('123')
      expect(input.selectionStart).toBe(3)
      expect(input.selectionEnd).toBe(3)

      input.setSelectionRange(1, 2)
      pasteInto(input, '2')
      flush()

      expect(input.value).toBe('123')
      expect(input.selectionStart).toBe(2)
      expect(input.selectionEnd).toBe(2)
    })
  })
})
