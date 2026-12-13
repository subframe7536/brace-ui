import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { NumberField } from '../index'
import { CHANGE_VALUE_TICK_DELAY, START_AUTO_CHANGE_DELAY } from '../utils/constants'

interface StepperCase {
  name: string
  isIncrement: boolean
  label: string
  reason: 'increment-press' | 'decrement-press'
  steps: { 1: string; 2: string; 4: string; 5: string }
  fromDirty100: string
  fromFractional: [number, number]
  boundary: { props: Partial<NumberField.Root.Props>; value: number }
  snappedDirtyStep: number
  shiftStep: string
  altStep: string
}

const cases: Array<StepperCase> = [
  {
    name: 'NumberField.Increment',
    isIncrement: true,
    label: 'Increase',
    reason: 'increment-press',
    steps: { 1: '1', 2: '2', 4: '4', 5: '5' },
    fromDirty100: '101',
    fromFractional: [2.23456, 3.23456],
    boundary: { props: { defaultValue: 9, max: 10 }, value: 10 },
    snappedDirtyStep: 8,
    shiftStep: '15',
    altStep: '10.5',
  },
  {
    name: 'NumberField.Decrement',
    isIncrement: false,
    label: 'Decrease',
    reason: 'decrement-press',
    steps: { 1: '-1', 2: '-2', 4: '-4', 5: '-5' },
    fromDirty100: '99',
    fromFractional: [0.23456, -0.76544],
    boundary: { props: { defaultValue: -9, min: -10 }, value: -10 },
    snappedDirtyStep: 6,
    shiftStep: '5',
    altStep: '9.5',
  },
]

describe('useNumberFieldStepperButton', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  describe.each(cases)(
    '<$name />',
    ({
      isIncrement,
      label,
      reason,
      steps,
      fromDirty100,
      fromFractional,
      boundary,
      snappedDirtyStep,
      shiftStep,
      altStep,
    }) => {
      const Stepper = isIncrement ? NumberField.Increment : NumberField.Decrement

      function TestNumberField(props: NumberField.Root.Props) {
        return (
          <NumberField.Root defaultValue={0} {...props}>
            <Stepper />
            <NumberField.Input />
          </NumberField.Root>
        )
      }

      describe('aRIA attributes', () => {
        it(`has the ${label} label`, () => {
          render(() => (
            <NumberField.Root>
              <Stepper />
            </NumberField.Root>
          ))
          const button = screen.getByRole('button')
          expect(button.getAttribute('aria-label')).toBe(label)
        })

        it('exposes aria-controls on the stepper', () => {
          render(() => <TestNumberField readOnly />)
          const input = screen.getByRole('textbox')
          expect(screen.getByRole('button').getAttribute('aria-controls')).toBe(input.id)
        })
      })

      describe('click', () => {
        it('seeds an empty field with 0', () => {
          render(() => <TestNumberField defaultValue={undefined} />)
          fireEvent.click(screen.getByRole('button'))
          expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('0')
        })

        it('steps once from defaultValue=0', () => {
          render(() => <TestNumberField />)
          fireEvent.click(screen.getByRole('button'))
          expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe(steps[1])
        })

        it('seeds an empty fully-negative range in range on the first step', () => {
          render(() => <TestNumberField defaultValue={undefined} min={-10} max={-5} />)
          fireEvent.click(screen.getByRole('button'))
          expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('-5')
        })

        it('seeds an empty field in range without directional snapping', () => {
          render(() => (
            <TestNumberField defaultValue={undefined} min={-10} max={-5} step={2} snapOnStep />
          ))
          fireEvent.click(screen.getByRole('button'))
          expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('-5')
        })

        it('only calls onValueChange once per step', () => {
          const handleValueChange = vi.fn<(...args: Array<any>) => any>()
          render(() => (
            <TestNumberField defaultValue={undefined} onValueChange={handleValueChange} />
          ))

          const button = screen.getByRole('button')
          fireEvent.click(button)
          expect(handleValueChange).toHaveBeenCalledTimes(1)

          fireEvent.click(button)
          expect(handleValueChange).toHaveBeenCalledTimes(2)
        })

        it('steps from the value set by an external controlled update', () => {
          const [value, setValue] = createSignal<number | null>(null)
          render(() => (
            <NumberField.Root value={value()} onValueChange={setValue}>
              <NumberField.Input />
              <Stepper />
              <button type="button" onClick={() => setValue(1.23456)}>
                external
              </button>
            </NumberField.Root>
          ))

          const input = screen.getByRole('textbox') as HTMLInputElement
          fireEvent.click(screen.getByText('external'))
          flush()
          expect(input.value).toBe((1.23456).toLocaleString())

          fireEvent.click(screen.getByLabelText(label))
          flush()
          expect(input.value).toBe(fromFractional[0].toLocaleString())
        })

        it('steps uncontrolled defaultValue from numeric state, not rounded display text', () => {
          const onValueChange = vi.fn<(...args: Array<any>) => any>()
          render(() => <TestNumberField defaultValue={1.23456} onValueChange={onValueChange} />)

          const input = screen.getByRole('textbox') as HTMLInputElement
          expect(input.value).toBe((1.23456).toLocaleString())

          fireEvent.click(screen.getByLabelText(label))
          expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([fromFractional[0]])
          expect(input.value).toBe(fromFractional[0].toLocaleString())
        })

        it('steps from numeric state after typed precision is formatted on blur', () => {
          const onValueChange = vi.fn<(...args: Array<any>) => any>()
          render(() => <TestNumberField defaultValue={undefined} onValueChange={onValueChange} />)

          const input = screen.getByRole('textbox') as HTMLInputElement
          const button = screen.getByLabelText(label)

          fireEvent.focus(input)
          fireEvent.input(input, { target: { value: '1.23456' } })
          fireEvent.blur(input)
          expect(input.value).toBe((1.23456).toLocaleString())

          fireEvent.click(button)
          expect(input.value).toBe(fromFractional[0].toLocaleString())

          fireEvent.click(button)
          expect(onValueChange.mock.lastCall?.[0]).toBe(fromFractional[1])
          expect(input.value).toBe(fromFractional[1].toLocaleString())
        })

        it('does not commit a stale value when a synced step is canceled after an external change', () => {
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
          let cancelNextChange = false
          const [value, setValue] = createSignal<number | null>(0)

          render(() => (
            <NumberField.Root
              value={value()}
              onValueChange={(val, details) => {
                if (cancelNextChange) {
                  details.cancel()
                  return
                }
                setValue(val)
              }}
              onValueCommitted={onValueCommitted}
            >
              <NumberField.Input />
              <Stepper />
              <button type="button" onClick={() => setValue(10)}>
                external
              </button>
            </NumberField.Root>
          ))

          const button = screen.getByLabelText(label)
          fireEvent.click(button)
          flush()
          expect(onValueCommitted).toHaveBeenCalledTimes(1)
          expect(onValueCommitted.mock.lastCall?.[0]).toBe(Number(steps[1]))

          fireEvent.click(screen.getByText('external'))
          flush()

          cancelNextChange = true
          fireEvent.click(button)
          flush()
          expect(onValueCommitted).toHaveBeenCalledTimes(1)
        })

        it('respects shiftKey and altKey modifiers on click', () => {
          render(() => <TestNumberField defaultValue={10} step={1} smallStep={0.5} largeStep={5} />)
          const input = screen.getByRole('textbox') as HTMLInputElement
          const button = screen.getByRole('button')

          fireEvent.click(button, { shiftKey: true })
          expect(input.value).toBe(shiftStep)

          fireEvent.input(input, { target: { value: '10' } })
          fireEvent.click(button, { altKey: true })
          expect(input.value).toBe(altStep)
        })
      })

      describe('dirty input', () => {
        it('steps when input is dirty but not blurred (click)', () => {
          render(() => <TestNumberField />)
          const input = screen.getByRole('textbox') as HTMLInputElement
          input.focus()
          fireEvent.input(input, { target: { value: '100' } })
          fireEvent.click(screen.getByRole('button'))
          expect(input.value).toBe(fromDirty100)
        })

        it('steps when input is dirty but not blurred (pointerdown)', () => {
          render(() => <TestNumberField />)
          const input = screen.getByRole('textbox') as HTMLInputElement
          input.focus()
          fireEvent.input(input, { target: { value: '100' } })
          fireEvent.pointerDown(screen.getByRole('button'), { button: 0, pointerType: 'mouse' })
          expect(input.value).toBe(fromDirty100)
        })

        it('ignores non-primary pointer buttons', () => {
          const onValueChange = vi.fn<(...args: Array<any>) => any>()
          render(() => (
            <TestNumberField defaultValue={undefined} value={0} onValueChange={onValueChange} />
          ))

          const input = screen.getByRole('textbox') as HTMLInputElement
          input.focus()
          fireEvent.input(input, { target: { value: '100' } })
          onValueChange.mockClear()

          fireEvent.pointerDown(screen.getByRole('button'), { button: 1, pointerType: 'mouse' })
          expect(onValueChange).not.toHaveBeenCalled()
          expect(input.value).toBe('100')
        })

        it('does not commit when the dirty-input sync and step are canceled', () => {
          const onValueChange = vi.fn<(...args: Array<any>) => any>((_value, details) =>
            details.cancel(),
          )
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()

          render(() => (
            <TestNumberField onValueChange={onValueChange} onValueCommitted={onValueCommitted} />
          ))

          const input = screen.getByRole('textbox') as HTMLInputElement
          input.focus()
          fireEvent.input(input, { target: { value: '100' } })
          fireEvent.click(screen.getByRole('button'))

          expect(input.value).toBe('100')
          expect(onValueCommitted).not.toHaveBeenCalled()
        })

        it('does not emit a snapped intermediate when committing dirty text before a step', () => {
          const onValueChange = vi.fn<(...args: Array<any>) => any>()
          render(() => <TestNumberField step={2} snapOnStep onValueChange={onValueChange} />)

          const input = screen.getByRole('textbox') as HTMLInputElement
          input.focus()
          fireEvent.input(input, { target: { value: '7' } })
          onValueChange.mockClear()
          fireEvent.click(screen.getByRole('button'))

          expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([snappedDirtyStep])
          expect(input.value).toBe(String(snappedDirtyStep))
        })
      })

      describe('touch', () => {
        it('treats pen pointer as touch-like and leaves focus alone', () => {
          render(() => <TestNumberField />)
          fireEvent.pointerDown(screen.getByRole('button'), { pointerType: 'pen', button: 0 })
          expect(document.activeElement).toBe(document.body)
        })

        it.each([
          { order: 'click before touchend', clickFirst: true },
          { order: 'touchend before click', clickFirst: false },
        ])('steps on quick touch ($order)', ({ clickFirst }) => {
          render(() => <TestNumberField />)
          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          function tap() {
            fireEvent.pointerDown(button, { pointerType: 'touch', button: 0 })
            if (clickFirst) {
              fireEvent.click(button, { detail: 1 })
              fireEvent.touchEnd(button)
            } else {
              fireEvent.touchEnd(button)
              fireEvent.click(button, { detail: 1 })
            }
          }

          fireEvent.touchStart(button)
          fireEvent.mouseEnter(button)
          tap()
          expect(input.value).toBe(steps[1])

          fireEvent.touchStart(button)
          tap()
          expect(input.value).toBe(steps[2])
        })

        it('fires onValueCommitted once on touch tap', () => {
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
          render(() => <TestNumberField onValueCommitted={onValueCommitted} />)
          const button = screen.getByLabelText(label)

          fireEvent.touchStart(button)
          fireEvent.pointerDown(button, { pointerType: 'touch', button: 0 })
          fireEvent.touchEnd(button)
          fireEvent.mouseEnter(button)
          fireEvent.click(button, { detail: 1 })

          expect(onValueCommitted).toHaveBeenCalledTimes(1)
          expect(onValueCommitted.mock.calls[0]?.[0]).toBe(Number(steps[1]))
        })
      })

      describe('press and hold', () => {
        function holdForThreeTicks() {
          vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY)
          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY)
          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY)
          flush()
        }

        it('steps continuously when holding pointerdown and commits on pointerup', () => {
          vi.useFakeTimers()
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
          render(() => <TestNumberField onValueCommitted={onValueCommitted} />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])
          expect(onValueCommitted).not.toHaveBeenCalled()

          holdForThreeTicks()
          expect(input.value).toBe(steps[4])

          fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY)
          flush()

          expect(input.value).toBe(steps[4])
          expect(onValueCommitted).toHaveBeenCalledTimes(1)
          expect(onValueCommitted).toHaveBeenCalledWith(
            Number(steps[4]),
            expect.objectContaining({ reason }),
          )
        })

        it('does not step twice with pointerdown and click', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField />)

          const button = screen.getByRole('button')
          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          fireEvent.pointerUp(button, { button: 0, pointerType: 'mouse' })
          fireEvent.click(button, { detail: 1 })

          expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe(steps[1])
        })

        it('stops calling onValueChange once the boundary is reached', () => {
          vi.useFakeTimers()
          const handleValueChange = vi.fn<(...args: Array<any>) => any>()
          render(() => <TestNumberField {...boundary.props} onValueChange={handleValueChange} />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          expect(input.value).toBe(String(boundary.value))
          expect(handleValueChange).toHaveBeenCalledTimes(1)

          vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY + CHANGE_VALUE_TICK_DELAY * 2)
          flush()
          expect(input.value).toBe(String(boundary.value))
          expect(handleValueChange).toHaveBeenCalledTimes(1)

          fireEvent.pointerUp(button, { button: 0, pointerType: 'mouse' })
        })

        it('commits on release after a hold reaches the boundary', () => {
          vi.useFakeTimers()
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
          render(() => <TestNumberField {...boundary.props} onValueCommitted={onValueCommitted} />)

          const button = screen.getByRole('button')
          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY + CHANGE_VALUE_TICK_DELAY * 2)
          flush()

          expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe(
            String(boundary.value),
          )
          expect(onValueCommitted).not.toHaveBeenCalled()

          fireEvent.pointerUp(button, { button: 0, pointerType: 'mouse' })
          expect(onValueCommitted).toHaveBeenCalledTimes(1)
          expect(onValueCommitted.mock.lastCall?.[0]).toBe(boundary.value)
        })

        it('does not commit a stale value when the first hold tick is canceled after dirty input', () => {
          vi.useFakeTimers()
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
          let cancelNextChange = false
          const [value, setValue] = createSignal<number | null>(0)

          render(() => (
            <NumberField.Root
              value={value()}
              onValueChange={(nextValue, details) => {
                if (cancelNextChange) {
                  details.cancel()
                  cancelNextChange = false
                  return
                }
                setValue(nextValue)
              }}
              onValueCommitted={onValueCommitted}
            >
              <NumberField.Input />
              <Stepper />
              <button type="button" onClick={() => setValue(10)}>
                external
              </button>
            </NumberField.Root>
          ))

          const button = screen.getByLabelText(label)
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.click(button)
          flush()
          expect(onValueCommitted.mock.lastCall?.[0]).toBe(Number(steps[1]))

          fireEvent.click(screen.getByText('external'))
          flush()
          expect(input.value).toBe('10')

          fireEvent.focus(input)
          fireEvent.input(input, { target: { value: '-' } })
          expect(input.value).toBe('-')

          cancelNextChange = true
          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          fireEvent.pointerUp(button, { button: 0, pointerType: 'mouse' })

          expect(onValueCommitted).toHaveBeenCalledTimes(2)
          expect(onValueCommitted.mock.lastCall?.[0]).toBe(10)
        })

        it('stops stepping after mouseleave', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])

          holdForThreeTicks()
          expect(input.value).toBe(steps[4])

          fireEvent.mouseLeave(button)
          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY)
          flush()
          expect(input.value).toBe(steps[4])
        })

        it('starts stepping again after mouseleave then mouseenter', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])

          holdForThreeTicks()
          expect(input.value).toBe(steps[4])

          fireEvent.mouseLeave(button)
          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY)
          flush()
          expect(input.value).toBe(steps[4])

          fireEvent.mouseEnter(button)
          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY)
          flush()
          expect(input.value).toBe(steps[5])

          fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
        })

        it('does not start stepping again after mouseleave then mouseenter after pointerup', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])

          holdForThreeTicks()
          expect(input.value).toBe(steps[4])

          fireEvent.pointerUp(button, { button: 0, pointerType: 'mouse' })
          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY)
          flush()
          expect(input.value).toBe(steps[4])

          fireEvent.mouseLeave(button)
          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY)
          flush()
          expect(input.value).toBe(steps[4])

          fireEvent.mouseEnter(button)
          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY)
          flush()
          expect(input.value).toBe(steps[4])
        })

        it('cancels an active mouse press-and-hold interaction when disabled', () => {
          vi.useFakeTimers()
          const [disabled, setDisabled] = createSignal(false)
          render(() => <TestNumberField disabled={disabled()} />)

          const input = screen.getByRole('textbox') as HTMLInputElement
          const button = screen.getByRole('button', { name: label })

          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])

          setDisabled(true)
          flush()

          vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY + CHANGE_VALUE_TICK_DELAY * 2)
          flush()
          expect(input.value).toBe(steps[1])

          setDisabled(false)
          flush()
          fireEvent.mouseLeave(button)
          fireEvent.mouseEnter(button)
          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY)
          flush()
          expect(input.value).toBe(steps[1])
        })

        it('removes the global release listener when unmounted during a hold', () => {
          vi.useFakeTimers()
          const addEventListener = vi.spyOn(window, 'addEventListener')
          const removeEventListener = vi.spyOn(window, 'removeEventListener')
          const [mounted, setMounted] = createSignal(true)

          try {
            render(() => <Show when={mounted()}>{<TestNumberField />}</Show>)
            fireEvent.pointerDown(screen.getByRole('button'), { button: 0, pointerType: 'mouse' })

            const pointerUpListener = addEventListener.mock.calls.find(
              ([type]) => type === 'pointerup',
            )
            expect(pointerUpListener).toBeDefined()

            setMounted(false)
            flush()

            expect(removeEventListener).toHaveBeenCalledWith(
              'pointerup',
              pointerUpListener?.[1],
              true,
            )
          } finally {
            addEventListener.mockRestore()
            removeEventListener.mockRestore()
          }
        })
      })

      describe('disabled and read-only states', () => {
        it('does not step when readOnly', () => {
          render(() => <TestNumberField defaultValue={undefined} readOnly />)
          fireEvent.click(screen.getByRole('button'))
          expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
        })

        it('does not step when root is disabled', () => {
          const handleValueChange = vi.fn<(...args: Array<any>) => any>()
          render(() => (
            <TestNumberField defaultValue={undefined} disabled onValueChange={handleValueChange} />
          ))

          fireEvent.click(screen.getByRole('button'))
          expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
          expect(handleValueChange).not.toHaveBeenCalled()
        })

        it('does not step when the button is disabled', () => {
          const handleValueChange = vi.fn<(...args: Array<any>) => any>()
          render(() => (
            <NumberField.Root defaultValue={0} onValueChange={handleValueChange}>
              <Stepper disabled />
              <NumberField.Input />
            </NumberField.Root>
          ))

          const input = screen.getByRole('textbox') as HTMLInputElement
          const button = screen.getByRole('button') as HTMLButtonElement
          expect(button.disabled).toBe(false)
          expect(button.getAttribute('aria-disabled')).toBe('true')
          expect(button.getAttribute('tabindex')).toBe('-1')
          button.focus()
          expect(document.activeElement).toBe(button)
          expect(input.value).toBe('0')

          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          expect(handleValueChange).not.toHaveBeenCalled()
          expect(input.value).toBe('0')
        })

        it.each([
          { scenario: 'root is disabled', rootDisabled: true, buttonDisabled: false },
          { scenario: 'button is disabled', rootDisabled: false, buttonDisabled: true },
        ])('passes disabled state to class when $scenario', ({ rootDisabled, buttonDisabled }) => {
          const classSpy = vi.fn<(...args: Array<any>) => string>(() => 'stepper')
          render(() => (
            <NumberField.Root disabled={rootDisabled}>
              <Stepper disabled={buttonDisabled} class={classSpy} />
              <NumberField.Input />
            </NumberField.Root>
          ))

          expect(classSpy.mock.lastCall?.[0]).toHaveProperty('disabled', true)
        })
      })
    },
  )
})
