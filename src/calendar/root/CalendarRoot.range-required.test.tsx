import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Calendar } from '../index'
import type { CalendarDateRange } from '../index'

function SimpleDayGrid() {
  return (
    <Calendar.Grid view="day" monthIndex={0}>
      <Calendar.GridBody>
        {(weekIndex) => (
          <Calendar.GridRow weekIndex={weekIndex()}>
            {(date) => (
              <Calendar.GridBodyCell date={date()}>
                <Calendar.GridBodyCellTrigger />
              </Calendar.GridBodyCell>
            )}
          </Calendar.GridRow>
        )}
      </Calendar.GridBody>
    </Calendar.Grid>
  )
}

function renderRangeCalendar(props: {
  required?: boolean
  minSpan?: number
  maxSpan?: number
  disabled?: boolean
  readOnly?: boolean
  defaultValue?: CalendarDateRange | null
  value?: CalendarDateRange | null
  onValueChange?: (value: CalendarDateRange | null) => void
}) {
  return render(() => (
    <form data-testid="form">
      <Field.Root>
        <Calendar.Root
          mode="range"
          name="stay"
          defaultVisibleMonth={{ year: 2026, month: 6 }}
          required={props.required}
          minSpan={props.minSpan}
          maxSpan={props.maxSpan}
          disabled={props.disabled}
          readOnly={props.readOnly}
          defaultValue={props.defaultValue}
          value={props.value}
          onValueChange={(val) => props.onValueChange?.(val)}
          data-testid="cal-root"
        >
          <SimpleDayGrid />
        </Calendar.Root>
      </Field.Root>
    </form>
  ))
}

describe('calendar required incomplete range serialization (F2)', () => {
  it('serializes required incomplete range as empty until both endpoints are selected while keeping draft UI state', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => void>()
    renderRangeCalendar({ required: true, onValueChange })
    flush()

    const root = screen.getByTestId('cal-root')
    const form = screen.getByTestId('form') as HTMLFormElement
    const hiddenInput = form.querySelector('input[name="stay"]') as HTMLInputElement

    expect(hiddenInput.value).toBe('')
    expect(hiddenInput.validity.valueMissing).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /June 10, 2026/i }))
    flush()

    expect(onValueChange).toHaveBeenLastCalledWith({
      start: { year: 2026, month: 6, day: 10 },
      end: null,
    })
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(true)
    expect(hiddenInput.value).toBe('')
    expect(hiddenInput.checkValidity()).toBe(false)
    expect(hiddenInput.validity.valueMissing).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /June 14, 2026/i }))
    flush()

    expect(onValueChange).toHaveBeenLastCalledWith({
      start: { year: 2026, month: 6, day: 10 },
      end: { year: 2026, month: 6, day: 14 },
    })
    expect(hiddenInput.value).toBe('2026-06-10/2026-06-14')
    expect(hiddenInput.checkValidity()).toBe(true)
  })

  it('clears native value on invalid-span restart and completes on valid span', () => {
    renderRangeCalendar({ required: true, maxSpan: 3 })
    flush()

    const form = screen.getByTestId('form') as HTMLFormElement
    const hiddenInput = form.querySelector('input[name="stay"]') as HTMLInputElement

    fireEvent.click(screen.getByRole('button', { name: /June 10, 2026/i }))
    flush()
    fireEvent.click(screen.getByRole('button', { name: /June 15, 2026/i }))
    flush()
    expect(hiddenInput.value).toBe('')
    expect(hiddenInput.validity.valueMissing).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /June 16, 2026/i }))
    flush()
    expect(hiddenInput.value).toBe('2026-06-15/2026-06-16')
    expect(hiddenInput.checkValidity()).toBe(true)
  })

  it('preserves optional incomplete range serialization as negative control', () => {
    renderRangeCalendar({ required: false })
    flush()

    const form = screen.getByTestId('form') as HTMLFormElement
    const hiddenInput = form.querySelector('input[name="stay"]') as HTMLInputElement

    fireEvent.click(screen.getByRole('button', { name: /June 10, 2026/i }))
    flush()
    expect(hiddenInput.value).toBe('2026-06-10')
  })

  it('handles controlled incomplete drafts, form reset, and readOnly guards', () => {
    const [val, setVal] = createSignal<CalendarDateRange | null>({
      start: { year: 2026, month: 6, day: 5 },
      end: null,
    })
    render(() => (
      <form data-testid="controlled-form">
        <Calendar.Root
          mode="range"
          name="controlled-stay"
          required
          defaultVisibleMonth={{ year: 2026, month: 6 }}
          value={val()}
          onValueChange={(next) => setVal(next)}
        >
          <SimpleDayGrid />
        </Calendar.Root>
      </form>
    ))
    flush()

    const cForm = screen.getByTestId('controlled-form') as HTMLFormElement
    const cInput = cForm.querySelector('input[name="controlled-stay"]') as HTMLInputElement
    expect(cInput.value).toBe('')
    expect(cInput.validity.valueMissing).toBe(true)

    fireEvent.reset(cForm)
    flush()
    expect(cInput.value).toBe('')

    const onReadOnlyChange = vi.fn<(...args: Array<any>) => void>()
    render(() => (
      <form data-testid="ro-form">
        <Calendar.Root
          mode="range"
          name="ro-stay"
          required
          readOnly
          defaultVisibleMonth={{ year: 2026, month: 6 }}
          defaultValue={{ start: { year: 2026, month: 6, day: 5 }, end: null }}
          onValueChange={onReadOnlyChange}
        >
          <SimpleDayGrid />
        </Calendar.Root>
      </form>
    ))
    flush()

    const roForm = screen.getByTestId('ro-form') as HTMLFormElement
    const roInput = roForm.querySelector('input[name="ro-stay"]') as HTMLInputElement
    expect(roInput.value).toBe('')
    const day8Buttons = screen.getAllByRole('button', { name: /June 8, 2026/i })
    fireEvent.click(day8Buttons.at(-1)!)
    flush()
    expect(onReadOnlyChange).not.toHaveBeenCalled()
    expect(roInput.value).toBe('')
  })
})
