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

      describe('repeat throttle and pointerTypes', () => {
        it('throttles repeated steps according to repeat.throttle', () => {
          vi.useFakeTimers()
          vi.setSystemTime(0)
          render(() => <TestNumberField repeat={{ delay: 100, interval: 40, throttle: 90 }} />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])

          // t = 100ms (>= 90ms): fires step 2
          vi.advanceTimersByTime(100)
          flush()
          expect(input.value).toBe(steps[2])

          // t = 140ms (40ms since t = 100ms < 90ms): skipped
          vi.advanceTimersByTime(40)
          flush()
          expect(input.value).toBe(steps[2])

          // t = 180ms (80ms since t = 100ms < 90ms): skipped
          vi.advanceTimersByTime(40)
          flush()
          expect(input.value).toBe(steps[2])

          // t = 220ms (120ms since t = 100ms >= 90ms): fires step 3 -> wait steps has 1,2,4,5; check numeric delta
          vi.advanceTimersByTime(40)
          flush()
          expect(Number(input.value)).toBe(Number(steps[1]) * 3)

          fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
        })

        it('does not auto-repeat mouse when repeat.pointerTypes is "touch", while keeping normal click and keyboard', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField repeat={{ pointerTypes: 'touch' }} />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])

          vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY + CHANGE_VALUE_TICK_DELAY * 3)
          flush()
          expect(input.value).toBe(steps[1])

          fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
          fireEvent.click(button, { detail: 1 })
          expect(input.value).toBe(steps[1])

          // Normal click without pointerdown still steps once
          fireEvent.click(button)
          expect(input.value).toBe(steps[2])

          // Keyboard stepping on input is unaffected
          fireEvent.focus(input)
          fireEvent.keyDown(input, { key: isIncrement ? 'ArrowUp' : 'ArrowDown' })
          expect(Number(input.value)).toBe(Number(steps[1]) * 3)
        })

        it.each(['touch', 'pen'] as const)(
          'supports opt-in %s repeat without blocking scroll or double-firing click',
          (pointerType) => {
            vi.useFakeTimers()
            const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
            render(() => (
              <TestNumberField
                repeat={{ pointerTypes: pointerType }}
                onValueCommitted={onValueCommitted}
              />
            ))

            const button = screen.getByRole('button')
            const input = screen.getByRole('textbox') as HTMLInputElement

            const downEvent = new PointerEvent('pointerdown', {
              bubbles: true,
              cancelable: true,
              button: 0,
              pointerId: 7,
              pointerType,
              clientX: 10,
              clientY: 10,
            })
            button.dispatchEvent(downEvent)
            expect(downEvent.defaultPrevented).toBe(false)
            expect(document.activeElement).toBe(document.body)
            expect(input.value).toBe('0')

            // After 50ms touch settle, intentional hold begins and steps once immediately
            vi.advanceTimersByTime(50)
            flush()
            expect(input.value).toBe(steps[1])
            expect(button.getAttribute('data-active')).toBe('')

            // Repeat delay + 1 interval
            vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY + CHANGE_VALUE_TICK_DELAY)
            flush()
            expect(Number(input.value)).toBe(Number(steps[1]) * 3)

            fireEvent.pointerUp(window, { button: 0, pointerId: 7, pointerType })
            // Synthesized click after touch/pen hold must be ignored
            fireEvent.click(button, { detail: 1 })
            expect(Number(input.value)).toBe(Number(steps[1]) * 3)
            expect(onValueCommitted).toHaveBeenCalledTimes(1)
          },
        )

        it('steps once on quick touch tap before settle when repeat.pointerTypes is "all"', () => {
          vi.useFakeTimers()
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
          render(() => (
            <TestNumberField repeat={{ pointerTypes: 'all' }} onValueCommitted={onValueCommitted} />
          ))

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(button, { button: 0, pointerId: 3, pointerType: 'touch' })
          vi.advanceTimersByTime(20)
          fireEvent.pointerUp(window, { button: 0, pointerId: 3, pointerType: 'touch' })
          expect(onValueCommitted).not.toHaveBeenCalled()

          fireEvent.click(button, { detail: 1 })
          expect(input.value).toBe(steps[1])
          expect(onValueCommitted).toHaveBeenCalledTimes(1)

          vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY + CHANGE_VALUE_TICK_DELAY * 2)
          flush()
          expect(input.value).toBe(steps[1])
        })

        it('cancels touch hold when pointer moves past scroll distance or pointercancel fires', () => {
          vi.useFakeTimers()
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
          render(() => (
            <TestNumberField
              repeat={{ pointerTypes: 'touch' }}
              onValueCommitted={onValueCommitted}
            />
          ))

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          // Scroll gesture (> 8px) during settle cancels repeat
          fireEvent.pointerDown(button, {
            button: 0,
            pointerId: 5,
            pointerType: 'touch',
            clientX: 10,
            clientY: 10,
          })
          fireEvent.pointerMove(button, {
            pointerId: 5,
            pointerType: 'touch',
            clientX: 10,
            clientY: 25,
          })
          vi.advanceTimersByTime(50 + START_AUTO_CHANGE_DELAY + CHANGE_VALUE_TICK_DELAY)
          flush()
          expect(input.value).toBe('0')
          expect(onValueCommitted).not.toHaveBeenCalled()

          // pointercancel during active hold stops repeat and clears data-active
          fireEvent.pointerDown(button, {
            button: 0,
            pointerId: 6,
            pointerType: 'touch',
            clientX: 10,
            clientY: 10,
          })
          vi.advanceTimersByTime(50)
          flush()
          expect(input.value).toBe(steps[1])
          expect(button.getAttribute('data-active')).toBe('')

          fireEvent.pointerCancel(button, { pointerId: 6, pointerType: 'touch' })
          expect(button.hasAttribute('data-active')).toBe(false)

          vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY + CHANGE_VALUE_TICK_DELAY * 3)
          flush()
          expect(input.value).toBe(steps[1])
        })

        it('handles re-entrant pointerdown without stacking timers or listeners', () => {
          vi.useFakeTimers()
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
          render(() => <TestNumberField onValueCommitted={onValueCommitted} />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(button, { button: 0, pointerId: 1, pointerType: 'mouse' })
          vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY)
          flush()
          expect(input.value).toBe(steps[2])

          // Re-entrant pointerdown from the same pointer before pointerup should replace previous hold cleanly
          fireEvent.pointerDown(button, { button: 0, pointerId: 1, pointerType: 'mouse' })
          expect(Number(input.value)).toBe(Number(steps[1]) * 3)

          vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY)
          flush()
          expect(input.value).toBe(steps[4])

          fireEvent.pointerUp(window, { button: 0, pointerId: 1, pointerType: 'mouse' })
          expect(onValueCommitted).toHaveBeenCalledTimes(1)
        })

        it('ignores unrelated second pointer and compatibility mouseup while cleaning up on owner release', () => {
          vi.useFakeTimers()
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
          render(() => (
            <TestNumberField
              repeat={{ pointerTypes: 'touch' }}
              onValueCommitted={onValueCommitted}
            />
          ))

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          // Finger 1 starts holding
          fireEvent.pointerDown(button, { button: 0, pointerId: 1, pointerType: 'touch' })
          vi.advanceTimersByTime(50)
          flush()
          expect(input.value).toBe(steps[1])

          // Finger 2 pointerdown must not steal the owned hold
          fireEvent.pointerDown(button, { button: 0, pointerId: 2, pointerType: 'touch' })
          expect(input.value).toBe(steps[1])

          // Finger 2 release/cancel and compatibility mouseup must not stop finger 1
          fireEvent.pointerUp(window, { button: 0, pointerId: 2, pointerType: 'touch' })
          fireEvent.pointerCancel(window, { pointerId: 2, pointerType: 'touch' })
          fireEvent.mouseUp(window, { button: 0 })
          expect(onValueCommitted).not.toHaveBeenCalled()

          vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY)
          flush()
          expect(input.value).toBe(steps[2])

          // Owner finger 1 release stops repeat and commits once
          fireEvent.pointerUp(window, { button: 0, pointerId: 1, pointerType: 'touch' })
          expect(onValueCommitted).toHaveBeenCalledTimes(1)

          vi.advanceTimersByTime(CHANGE_VALUE_TICK_DELAY * 3)
          flush()
          expect(input.value).toBe(steps[2])
        })

        it('cleans up touch settle timer on unmount and when disabled', () => {
          vi.useFakeTimers()
          const [disabled, setDisabled] = createSignal(false)
          const [mounted, setMounted] = createSignal(true)
          const onValueChange = vi.fn<(...args: Array<any>) => any>()

          render(() => (
            <Show when={mounted()}>
              <TestNumberField
                disabled={disabled()}
                repeat={{ pointerTypes: 'touch' }}
                onValueChange={onValueChange}
              />
            </Show>
          ))

          const button = screen.getByRole('button')
          fireEvent.pointerDown(button, { button: 0, pointerId: 9, pointerType: 'touch' })
          setDisabled(true)
          flush()

          vi.advanceTimersByTime(100)
          flush()
          expect(onValueChange).not.toHaveBeenCalled()

          setDisabled(false)
          flush()
          fireEvent.pointerDown(button, { button: 0, pointerId: 10, pointerType: 'touch' })
          setMounted(false)
          flush()

          vi.advanceTimersByTime(100)
          flush()
          expect(onValueChange).not.toHaveBeenCalled()
        })

        it('restricts contextmenu suppression to the active stepper and its descendants across touch hold, reentry, and release', () => {
          vi.useFakeTimers()
          const Stepper = isIncrement ? NumberField.Increment : NumberField.Decrement
          render(() => (
            <div>
              <NumberField.Root defaultValue={0} repeat={{ pointerTypes: 'all' }}>
                <NumberField.Group>
                  <Stepper data-testid="stepper">
                    <span data-testid="stepper-child">{isIncrement ? '+' : '-'}</span>
                  </Stepper>
                  <NumberField.Input />
                </NumberField.Group>
              </NumberField.Root>
              <div data-testid="outside">Outside</div>
            </div>
          ))

          const button = screen.getByTestId('stepper')
          const child = screen.getByTestId('stepper-child')
          const outside = screen.getByTestId('outside')

          const dispatchContextMenu = (target: EventTarget): Event => {
            const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
            target.dispatchEvent(event)
            return event
          }

          // Explicit touch hold
          fireEvent.pointerDown(button, { button: 0, pointerId: 1, pointerType: 'touch' })
          vi.advanceTimersByTime(50)
          flush()

          expect(dispatchContextMenu(button).defaultPrevented).toBe(true)
          expect(dispatchContextMenu(child).defaultPrevented).toBe(true)
          expect(dispatchContextMenu(outside).defaultPrevented).toBe(false)

          fireEvent.pointerUp(window, { button: 0, pointerId: 1, pointerType: 'touch' })
          expect(dispatchContextMenu(button).defaultPrevented).toBe(false)
          expect(dispatchContextMenu(child).defaultPrevented).toBe(false)

          // Mouse hold + mouseLeave pause + mouseEnter reentry
          fireEvent.pointerDown(button, { button: 0, pointerId: 2, pointerType: 'mouse' })
          expect(dispatchContextMenu(button).defaultPrevented).toBe(true)
          expect(dispatchContextMenu(child).defaultPrevented).toBe(true)
          expect(dispatchContextMenu(outside).defaultPrevented).toBe(false)

          fireEvent.mouseLeave(button)
          expect(dispatchContextMenu(button).defaultPrevented).toBe(false)

          fireEvent.mouseEnter(button)
          expect(dispatchContextMenu(button).defaultPrevented).toBe(true)
          expect(dispatchContextMenu(child).defaultPrevented).toBe(true)
          expect(dispatchContextMenu(outside).defaultPrevented).toBe(false)

          fireEvent.pointerUp(window, { button: 0, pointerId: 2, pointerType: 'mouse' })
          expect(dispatchContextMenu(button).defaultPrevented).toBe(false)
        })

        it('keeps click suppression bound to the owner gesture across concurrent permitted and excluded pointers', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          const dispatchPointerClick = (pointerId: number, pointerType: string) => {
            const clickEvent = new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              detail: 1,
            })
            Object.defineProperty(clickEvent, 'pointerId', { value: pointerId })
            Object.defineProperty(clickEvent, 'pointerType', { value: pointerType })
            fireEvent(button, clickEvent)
          }

          // Permitted mouse starts holding (steps once: 0 -> 1)
          fireEvent.pointerDown(button, { button: 0, pointerId: 1, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])

          // Excluded touch presses down while mouse holds: must not steal hold or clear mouse click suppression
          fireEvent.pointerDown(button, { button: 0, pointerId: 2, pointerType: 'touch' })
          expect(input.value).toBe(steps[1])

          // Excluded touch lifts and clicks while mouse is still held: touch click steps once (1 -> 2)
          fireEvent.pointerUp(window, { button: 0, pointerId: 2, pointerType: 'touch' })
          dispatchPointerClick(2, 'touch')
          expect(input.value).toBe(steps[2])

          // Mouse lifts and emits its trailing click: must be suppressed (stays at 2, no double step)
          fireEvent.pointerUp(window, { button: 0, pointerId: 1, pointerType: 'mouse' })
          dispatchPointerClick(1, 'mouse')
          expect(input.value).toBe(steps[2])

          // Reverse order: mouse releases first, excluded touch click arrives before mouse click
          fireEvent.pointerDown(button, { button: 0, pointerId: 3, pointerType: 'mouse' })
          expect(Number(input.value)).toBe(Number(steps[1]) * 3)
          fireEvent.pointerDown(button, { button: 0, pointerId: 4, pointerType: 'touch' })
          fireEvent.pointerUp(window, { button: 0, pointerId: 3, pointerType: 'mouse' })
          fireEvent.pointerUp(window, { button: 0, pointerId: 4, pointerType: 'touch' })

          // Touch click arrives first: steps once (3 -> 4) and does not consume mouse suppression
          dispatchPointerClick(4, 'touch')
          expect(Number(input.value)).toBe(Number(steps[1]) * 4)

          // Mouse click arrives second: still suppressed (stays at 4)
          dispatchPointerClick(3, 'mouse')
          expect(Number(input.value)).toBe(Number(steps[1]) * 4)
        })

        it('does not suppress keyboard or programmatic clicks or let them consume pointer suppression', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          const dispatchPointerClick = (pointerId: number, pointerType: string) => {
            const clickEvent = new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              detail: 1,
            })
            Object.defineProperty(clickEvent, 'pointerId', { value: pointerId })
            Object.defineProperty(clickEvent, 'pointerType', { value: pointerType })
            fireEvent(button, clickEvent)
          }

          // Mouse press + release arms suppression for pointerId 1
          fireEvent.pointerDown(button, { button: 0, pointerId: 1, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])
          fireEvent.pointerUp(window, { button: 0, pointerId: 1, pointerType: 'mouse' })

          // Programmatic / keyboard click (detail: 0, no pointerType) must still step and not consume token
          fireEvent.click(button)
          expect(input.value).toBe(steps[2])

          const keyboardClick = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            detail: 0,
          })
          Object.defineProperty(keyboardClick, 'pointerId', { value: -1 })
          Object.defineProperty(keyboardClick, 'pointerType', { value: '' })
          fireEvent(button, keyboardClick)
          expect(Number(input.value)).toBe(Number(steps[1]) * 3)

          // Mouse trailing click is still suppressed
          dispatchPointerClick(1, 'mouse')
          expect(Number(input.value)).toBe(Number(steps[1]) * 3)
        })

        it('keeps permitted touch hold and excluded mouse click isolated without double stepping', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField repeat={{ pointerTypes: 'touch' }} />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          const dispatchPointerClick = (pointerId: number, pointerType: string) => {
            const clickEvent = new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              detail: 1,
            })
            Object.defineProperty(clickEvent, 'pointerId', { value: pointerId })
            Object.defineProperty(clickEvent, 'pointerType', { value: pointerType })
            fireEvent(button, clickEvent)
          }

          // Permitted touch holds past settle (0 -> 1)
          fireEvent.pointerDown(button, { button: 0, pointerId: 1, pointerType: 'touch' })
          vi.advanceTimersByTime(50)
          flush()
          expect(input.value).toBe(steps[1])

          // Excluded mouse presses, lifts, and clicks while touch holds: must not steal hold, steps once via click (1 -> 2)
          fireEvent.pointerDown(button, { button: 0, pointerId: 2, pointerType: 'mouse' })
          fireEvent.pointerUp(window, { button: 0, pointerId: 2, pointerType: 'mouse' })
          dispatchPointerClick(2, 'mouse')
          expect(input.value).toBe(steps[2])

          // Touch lifts and emits synthesized click: suppressed (stays at 2)
          fireEvent.pointerUp(window, { button: 0, pointerId: 1, pointerType: 'touch' })
          dispatchPointerClick(1, 'touch')
          expect(input.value).toBe(steps[2])
        })

        it.each(['touch', 'pen'] as const)(
          'does not suppress a later reused-ID short %s tap after a hold releases without emitting click',
          (pointerType) => {
            vi.useFakeTimers()
            render(() => (
              <div>
                <TestNumberField repeat={{ pointerTypes: pointerType }} />
                <div data-testid="outside">Outside</div>
              </div>
            ))

            const button = screen.getByRole('button')
            const outside = screen.getByTestId('outside')
            const input = screen.getByRole('textbox') as HTMLInputElement

            const dispatchPointerClick = (pointerId: number, type: string) => {
              const clickEvent = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                detail: 1,
              })
              Object.defineProperty(clickEvent, 'pointerId', { value: pointerId })
              Object.defineProperty(clickEvent, 'pointerType', { value: type })
              fireEvent(button, clickEvent)
            }

            // 1) Hold past settle (0 -> 1) and release on an outside DOM element with no click
            fireEvent.pointerDown(button, { button: 0, pointerId: 7, pointerType })
            vi.advanceTimersByTime(50)
            flush()
            expect(input.value).toBe(steps[1])
            fireEvent.pointerUp(outside, { button: 0, pointerId: 7, pointerType })

            // Later short press (< 50ms) reusing pointerId 7 must step via its honest click (1 -> 2)
            fireEvent.pointerDown(button, { button: 0, pointerId: 7, pointerType })
            vi.advanceTimersByTime(20)
            fireEvent.pointerUp(button, { button: 0, pointerId: 7, pointerType })
            dispatchPointerClick(7, pointerType)
            expect(input.value).toBe(steps[2])

            // 2) Hold past settle (2 -> 3) and release on window with no emitted click
            fireEvent.pointerDown(button, { button: 0, pointerId: 7, pointerType })
            vi.advanceTimersByTime(50)
            flush()
            expect(Number(input.value)).toBe(Number(steps[1]) * 3)
            fireEvent.pointerUp(window, { button: 0, pointerId: 7, pointerType })

            // Immediate short press (< 50ms) reusing pointerId 7 invalidates the stale token on pointerdown (3 -> 4)
            fireEvent.pointerDown(button, { button: 0, pointerId: 7, pointerType })
            vi.advanceTimersByTime(20)
            fireEvent.pointerUp(button, { button: 0, pointerId: 7, pointerType })
            dispatchPointerClick(7, pointerType)
            expect(input.value).toBe(steps[4])
          },
        )

        it('does not let a different-ID short tap or legacy metadata-less click consume an unrelated stale token', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField repeat={{ pointerTypes: 'all' }} />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          const dispatchPointerClick = (pointerId: number, pointerType: string) => {
            const clickEvent = new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              detail: 1,
            })
            Object.defineProperty(clickEvent, 'pointerId', { value: pointerId })
            Object.defineProperty(clickEvent, 'pointerType', { value: pointerType })
            fireEvent(button, clickEvent)
          }

          // Touch pointerId 10 holds past settle (0 -> 1) and releases on window with no click yet
          fireEvent.pointerDown(button, { button: 0, pointerId: 10, pointerType: 'touch' })
          vi.advanceTimersByTime(50)
          flush()
          expect(input.value).toBe(steps[1])
          fireEvent.pointerUp(window, { button: 0, pointerId: 10, pointerType: 'touch' })

          // A different pointer (pointerId 11) performs a short tap (< 50ms) and emits a legacy metadata-less click
          fireEvent.pointerDown(button, { button: 0, pointerId: 11, pointerType: 'touch' })
          vi.advanceTimersByTime(20)
          fireEvent.pointerUp(button, { button: 0, pointerId: 11, pointerType: 'touch' })
          fireEvent.click(button, { detail: 1 })
          expect(input.value).toBe(steps[2])

          // A delayed click with pointerId 10 still matches its own token within TTL (stays at 2)
          dispatchPointerClick(10, 'touch')
          expect(input.value).toBe(steps[2])
        })

        it('expires unmatched suppression tokens and bounds accumulation across unique pointer IDs', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField repeat={{ pointerTypes: 'touch' }} />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          const dispatchPointerClick = (pointerId: number, pointerType: string) => {
            const clickEvent = new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              detail: 1,
            })
            Object.defineProperty(clickEvent, 'pointerId', { value: pointerId })
            Object.defineProperty(clickEvent, 'pointerType', { value: pointerType })
            fireEvent(button, clickEvent)
          }

          // Hold and release without click, then let TTL expire (400ms)
          fireEvent.pointerDown(button, { button: 0, pointerId: 20, pointerType: 'touch' })
          vi.advanceTimersByTime(50)
          flush()
          expect(input.value).toBe(steps[1])
          fireEvent.pointerUp(window, { button: 0, pointerId: 20, pointerType: 'touch' })

          vi.advanceTimersByTime(450)
          fireEvent.click(button, { detail: 1 })
          expect(input.value).toBe(steps[2])

          // Repeated unique-ID holds releasing without clicks at t=0 (strictly within TTL) are capped
          let expectedSteps = 2
          for (let id = 100; id < 112; id += 1) {
            fireEvent.pointerDown(button, { button: 0, pointerId: id, pointerType: 'mouse' })
            expectedSteps += 1
            fireEvent.pointerUp(window, { button: 0, pointerId: id, pointerType: 'mouse' })
          }
          expect(Number(input.value)).toBe(Number(steps[1]) * expectedSteps)

          // Oldest ID (100) was evicted by the cap even before TTL, so a click with ID 100 is not suppressed
          dispatchPointerClick(100, 'mouse')
          expectedSteps += 1
          expect(Number(input.value)).toBe(Number(steps[1]) * expectedSteps)

          // Most recent ID (111) is still suppressed until TTL expires
          dispatchPointerClick(111, 'mouse')
          expect(Number(input.value)).toBe(Number(steps[1]) * expectedSteps)
        })

        it('does not arm click suppression when a mouse hold is paused outside and released', () => {
          vi.useFakeTimers()
          render(() => <TestNumberField />)

          const button = screen.getByRole('button')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(button, { button: 0, pointerId: 30, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])

          fireEvent.mouseLeave(button)
          fireEvent.pointerUp(window, { button: 0, pointerId: 30, pointerType: 'mouse' })

          // No stale token should remain for a subsequent click
          fireEvent.click(button, { detail: 1 })
          expect(input.value).toBe(steps[2])
        })

        it.each(['open', 'closed'] as const)(
          'deduplicates mouse hold click, scopes contextmenu, and preserves outside release inside a %s ShadowRoot',
          (mode) => {
            vi.useFakeTimers()
            const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
            const host = document.createElement('div')
            const outside = document.createElement('div')
            document.body.append(host, outside)
            const shadowRoot = host.attachShadow({ mode })
            const mountPoint = document.createElement('div')
            shadowRoot.append(mountPoint)

            try {
              const { unmount } = render(
                () => (
                  <div>
                    <NumberField.Root
                      defaultValue={0}
                      repeat={{ pointerTypes: 'all' }}
                      onValueCommitted={onValueCommitted}
                    >
                      <Stepper data-testid="shadow-stepper">
                        <span data-testid="shadow-child">{isIncrement ? '+' : '-'}</span>
                      </Stepper>
                      <NumberField.Input />
                    </NumberField.Root>
                    <div data-testid="shadow-outside">Shadow Outside</div>
                  </div>
                ),
                { container: mountPoint },
              )

              try {
                const button = mountPoint.querySelector(
                  '[data-testid="shadow-stepper"]',
                ) as HTMLButtonElement
                const child = mountPoint.querySelector(
                  '[data-testid="shadow-child"]',
                ) as HTMLSpanElement
                const shadowOutside = mountPoint.querySelector(
                  '[data-testid="shadow-outside"]',
                ) as HTMLDivElement
                const input = mountPoint.querySelector('input') as HTMLInputElement

                const dispatchComposedPointer = (
                  target: EventTarget,
                  type: string,
                  init: PointerEventInit,
                ) => {
                  const event = new PointerEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                    ...init,
                  })
                  target.dispatchEvent(event)
                  flush()
                  return event
                }

                const dispatchComposedClick = (
                  target: EventTarget,
                  init: { detail?: number; pointerId?: number; pointerType?: string } = {},
                ) => {
                  const event = new MouseEvent('click', {
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                    detail: init.detail ?? 1,
                  })
                  if (init.pointerId !== undefined) {
                    Object.defineProperty(event, 'pointerId', { value: init.pointerId })
                  }
                  if (init.pointerType !== undefined) {
                    Object.defineProperty(event, 'pointerType', { value: init.pointerType })
                  }
                  target.dispatchEvent(event)
                  flush()
                  return event
                }

                const dispatchComposedContextMenu = (target: EventTarget): Event => {
                  const event = new MouseEvent('contextmenu', {
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                  })
                  target.dispatchEvent(event)
                  return event
                }

                // 1) Mouse hold on descendant: contextmenu suppressed on child, not on shadow/light outside
                dispatchComposedPointer(child, 'pointerdown', {
                  button: 0,
                  pointerId: 1,
                  pointerType: 'mouse',
                })
                expect(input.value).toBe(steps[1])
                expect(dispatchComposedContextMenu(child).defaultPrevented).toBe(true)
                expect(dispatchComposedContextMenu(button).defaultPrevented).toBe(true)
                expect(dispatchComposedContextMenu(shadowOutside).defaultPrevented).toBe(false)
                expect(dispatchComposedContextMenu(outside).defaultPrevented).toBe(false)

                // Release on child + trailing composed click must step and commit only once
                dispatchComposedPointer(child, 'pointerup', {
                  button: 0,
                  pointerId: 1,
                  pointerType: 'mouse',
                })
                expect(onValueCommitted).toHaveBeenCalledTimes(1)
                expect(dispatchComposedContextMenu(child).defaultPrevented).toBe(false)

                dispatchComposedClick(child, { detail: 1, pointerId: 1, pointerType: 'mouse' })
                expect(input.value).toBe(steps[1])
                expect(onValueCommitted).toHaveBeenCalledTimes(1)

                // 2) True outside release on a sibling inside the SAME ShadowRoot must NOT arm a stale token
                dispatchComposedPointer(child, 'pointerdown', {
                  button: 0,
                  pointerId: 2,
                  pointerType: 'touch',
                })
                vi.advanceTimersByTime(50)
                flush()
                expect(input.value).toBe(steps[2])

                dispatchComposedPointer(shadowOutside, 'pointerup', {
                  button: 0,
                  pointerId: 2,
                  pointerType: 'touch',
                })
                expect(onValueCommitted).toHaveBeenCalledTimes(2)

                // Subsequent legacy metadata-less click must NOT be suppressed (2 -> 3)
                dispatchComposedClick(child, { detail: 1 })
                expect(Number(input.value)).toBe(Number(steps[1]) * 3)
                expect(onValueCommitted).toHaveBeenCalledTimes(3)
              } finally {
                unmount()
              }
            } finally {
              host.remove()
              outside.remove()
            }
          },
        )

        it.each([
          ['default repeat', undefined],
          ['repeat pointerTypes all', { pointerTypes: 'all' as const }],
          ['repeat disabled', false],
        ] as const)(
          'retains closed ShadowRoot pointerup observer across microtask checkpoint before button capture (%s)',
          async (_label, repeat) => {
            vi.useFakeTimers()
            const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
            const host = document.createElement('div')
            document.body.append(host)
            const shadowRoot = host.attachShadow({ mode: 'closed' })
            const mountPoint = document.createElement('div')
            shadowRoot.append(mountPoint)

            try {
              const { unmount } = render(
                () => (
                  <NumberField.Root
                    defaultValue={10}
                    repeat={repeat}
                    onValueCommitted={onValueCommitted}
                  >
                    <Stepper data-testid="closed-microtask-stepper">
                      <span data-testid="closed-microtask-child">{isIncrement ? '+' : '-'}</span>
                    </Stepper>
                    <NumberField.Input />
                  </NumberField.Root>
                ),
                { container: mountPoint },
              )

              try {
                const button = mountPoint.querySelector(
                  '[data-testid="closed-microtask-stepper"]',
                ) as HTMLButtonElement
                const child = mountPoint.querySelector(
                  '[data-testid="closed-microtask-child"]',
                ) as HTMLSpanElement
                const input = mountPoint.querySelector('input') as HTMLInputElement
                const expectedOneStep = isIncrement ? '11' : '9'
                const expectedTwoSteps = isIncrement ? '12' : '8'

                const downEvent = new PointerEvent('pointerdown', {
                  bubbles: true,
                  cancelable: true,
                  composed: true,
                  button: 0,
                  pointerId: 1,
                  pointerType: 'mouse',
                })
                child.dispatchEvent(downEvent)
                flush()
                expect(input.value).toBe(expectedOneStep)

                // Simulate trusted browser dispatch across a closed ShadowRoot:
                // 1) window capture sees the retargeted host,
                // 2) browser runs a microtask checkpoint between listeners,
                // 3) the same PointerEvent reaches the button capture listener.
                const upEvent = new PointerEvent('pointerup', {
                  bubbles: true,
                  cancelable: true,
                  composed: true,
                  button: 0,
                  pointerId: 1,
                  pointerType: 'mouse',
                })
                host.dispatchEvent(upEvent)
                flush()
                await Promise.resolve()
                button.dispatchEvent(upEvent)
                flush()

                expect(onValueCommitted).toHaveBeenCalledTimes(1)

                const clickEvent = new MouseEvent('click', {
                  bubbles: true,
                  cancelable: true,
                  composed: true,
                  detail: 1,
                })
                Object.defineProperty(clickEvent, 'pointerId', { value: 1 })
                Object.defineProperty(clickEvent, 'pointerType', { value: 'mouse' })
                child.dispatchEvent(clickEvent)
                flush()

                expect(input.value).toBe(expectedOneStep)
                expect(onValueCommitted).toHaveBeenCalledTimes(1)

                // If pointerup never reaches the button (e.g. released on a shadow sibling),
                // next-task cleanup removes the observer and leaves no stale suppression token.
                const secondDown = new PointerEvent('pointerdown', {
                  bubbles: true,
                  cancelable: true,
                  composed: true,
                  button: 0,
                  pointerId: 2,
                  pointerType: 'mouse',
                })
                child.dispatchEvent(secondDown)
                flush()
                expect(input.value).toBe(expectedTwoSteps)

                const outsideUp = new PointerEvent('pointerup', {
                  bubbles: true,
                  cancelable: true,
                  composed: true,
                  button: 0,
                  pointerId: 2,
                  pointerType: 'mouse',
                })
                host.dispatchEvent(outsideUp)
                flush()
                vi.advanceTimersByTime(0)
                button.dispatchEvent(outsideUp)
                flush()

                const followUpClick = new MouseEvent('click', {
                  bubbles: true,
                  cancelable: true,
                  composed: true,
                  detail: 1,
                })
                child.dispatchEvent(followUpClick)
                flush()

                expect(input.value).toBe(isIncrement ? '13' : '7')
                expect(onValueCommitted).toHaveBeenCalledTimes(3)
              } finally {
                unmount()
              }
            } finally {
              host.remove()
            }
          },
        )

        it('deduplicates mouse hold click on a descendant and skips token on true outside release in ordinary DOM', () => {
          vi.useFakeTimers()
          const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
          render(() => (
            <div>
              <NumberField.Root defaultValue={0} onValueCommitted={onValueCommitted}>
                <Stepper data-testid="light-stepper">
                  <span data-testid="light-child">{isIncrement ? '+' : '-'}</span>
                </Stepper>
                <NumberField.Input />
              </NumberField.Root>
              <div data-testid="light-outside">Outside</div>
            </div>
          ))

          const child = screen.getByTestId('light-child')
          const outside = screen.getByTestId('light-outside')
          const input = screen.getByRole('textbox') as HTMLInputElement

          fireEvent.pointerDown(child, { button: 0, pointerId: 1, pointerType: 'mouse' })
          expect(input.value).toBe(steps[1])
          fireEvent.pointerUp(child, { button: 0, pointerId: 1, pointerType: 'mouse' })
          fireEvent.click(child, { detail: 1 })
          expect(input.value).toBe(steps[1])
          expect(onValueCommitted).toHaveBeenCalledTimes(1)

          // Release on true outside element does not arm a stale suppression token
          fireEvent.pointerDown(child, { button: 0, pointerId: 2, pointerType: 'mouse' })
          expect(input.value).toBe(steps[2])
          fireEvent.pointerUp(outside, { button: 0, pointerId: 2, pointerType: 'mouse' })
          expect(onValueCommitted).toHaveBeenCalledTimes(2)

          fireEvent.click(child, { detail: 1 })
          expect(Number(input.value)).toBe(Number(steps[1]) * 3)
          expect(onValueCommitted).toHaveBeenCalledTimes(3)
        })
      })
    },
  )
})
