import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Avatar } from '../avatar'
import { Field } from '../field'
import { FileField } from '../file-field'
import { NumberField } from '../number-field'
import { OTPField } from '../otp-field'
import { Progress } from '../progress'
import { Radio } from '../radio'
import { RadioGroup } from '../radio-group'
import { Slider } from '../slider'
import { Switch } from '../switch'

describe('p1 Core Display & Form Controls', () => {
  describe('progress', () => {
    it('exposes percentage state and CSS variable while keeping NVDA compatibility span', () => {
      const percentages: Array<number | null> = []
      render(() => (
        <Progress.Root
          value={40}
          class={(state) => {
            percentages.push(state.percentage)
            return 'progress-root'
          }}
        >
          <Progress.Track>
            <Progress.Indicator data-testid="indicator" />
          </Progress.Track>
        </Progress.Root>
      ))

      const bar = screen.getByRole('progressbar')
      const indicator = screen.getByTestId('indicator')

      expect(percentages.at(-1)).toBe(40)
      expect(bar.style.getPropertyValue('--progress-percentage')).toBe('40%')
      expect(indicator.style.width).toBe('40%')
      expect(indicator.style.getPropertyValue('--progress-percentage')).toBe('40%')
      expect(bar.querySelector('span[role="presentation"]')).not.toBeNull()
    })
  })

  describe('avatar', () => {
    it('supports AvatarFallback keepMounted hidden while image is loaded', () => {
      const { container } = render(() => (
        <Avatar.Root>
          <Avatar.Image keepMounted src="https://example.com/a.png" alt="Alice" />
          <Avatar.Fallback keepMounted data-testid="fallback">
            AL
          </Avatar.Fallback>
        </Avatar.Root>
      ))

      const fallback = screen.getByTestId('fallback')
      expect(fallback.hidden).toBe(false)

      const img = container.querySelector('img')!
      fireEvent.load(img)
      flush()

      expect(screen.getByTestId('fallback').hidden).toBe(true)
    })
  })

  describe('radioGroup orientation and loop', () => {
    it('supports vertical orientation and loop={false}', () => {
      render(() => (
        <RadioGroup name="rg" defaultValue="a" orientation="vertical" loop={false}>
          <Radio.Root value="a" />
          <Radio.Root value="b" />
        </RadioGroup>
      ))

      const group = screen.getByRole('radiogroup')
      expect(group.getAttribute('data-orientation')).toBe('vertical')
      expect(group.getAttribute('aria-orientation')).toBe('vertical')

      const radios = screen.getAllByRole('radio')
      radios[1]!.focus()
      fireEvent.keyDown(group, { key: 'ArrowDown' })
      flush()
      // loop={false} should not wrap back to index 0
      expect(document.activeElement).toBe(radios[1])
    })
  })

  describe('numberField', () => {
    it('supports spinbutton ARIA attributes, offset metadata, data-active, and repeat timing/disable', () => {
      vi.useFakeTimers()
      try {
        const onValueChange = vi.fn<(...args: Array<any>) => void>()
        let visibleEl: HTMLInputElement | null = null
        let hiddenEl: HTMLInputElement | null = null

        const first = render(() => (
          <NumberField.Root
            defaultValue={10}
            min={0}
            max={20}
            step={2}
            repeat={{ delay: 100, interval: 50 }}
            onValueChange={onValueChange}
            inputRef={(el) => {
              hiddenEl = el
            }}
          >
            <NumberField.Group>
              <NumberField.Decrement data-testid="dec">-</NumberField.Decrement>
              <NumberField.Input
                role="spinbutton"
                ref={(el) => {
                  visibleEl = el
                }}
              />
              <NumberField.Increment data-testid="inc">+</NumberField.Increment>
            </NumberField.Group>
          </NumberField.Root>
        ))

        const spinbutton = screen.getByRole('spinbutton') as HTMLInputElement
        expect(visibleEl).toBe(spinbutton)
        expect(hiddenEl).not.toBe(spinbutton)
        expect(spinbutton.getAttribute('aria-valuemin')).toBe('0')
        expect(spinbutton.getAttribute('aria-valuemax')).toBe('20')
        expect(spinbutton.getAttribute('aria-valuenow')).toBe('10')
        expect(spinbutton.getAttribute('aria-valuetext')).toBe('10')

        const inc = screen.getByTestId('inc')
        fireEvent.pointerDown(inc, { button: 0, pointerType: 'mouse' })
        flush()
        expect(inc.hasAttribute('data-active')).toBe(true)
        expect(onValueChange).toHaveBeenCalledWith(
          12,
          expect.objectContaining({ direction: 1, offset: 2 }),
        )

        vi.advanceTimersByTime(100)
        flush()
        expect(onValueChange).toHaveBeenLastCalledWith(
          14,
          expect.objectContaining({ direction: 1, offset: 2 }),
        )

        fireEvent.pointerUp(window)
        flush()
        expect(inc.hasAttribute('data-active')).toBe(false)
        first.unmount()

        // repeat={false} fires once on pointer down without auto-repeating while held
        const onNoRepeatChange = vi.fn<(...args: Array<any>) => void>()
        render(() => (
          <NumberField.Root
            defaultValue={5}
            step={1}
            repeat={false}
            onValueChange={onNoRepeatChange}
          >
            <NumberField.Group>
              <NumberField.Input />
              <NumberField.Increment data-testid="no-repeat-inc">+</NumberField.Increment>
            </NumberField.Group>
          </NumberField.Root>
        ))

        const noRepeatInc = screen.getByTestId('no-repeat-inc')
        fireEvent.pointerDown(noRepeatInc, { button: 0, pointerType: 'mouse' })
        flush()
        expect(onNoRepeatChange).toHaveBeenCalledTimes(1)
        expect(onNoRepeatChange).toHaveBeenLastCalledWith(6, expect.anything())

        vi.advanceTimersByTime(1000)
        flush()
        expect(onNoRepeatChange).toHaveBeenCalledTimes(1)
        fireEvent.pointerUp(window)
      } finally {
        vi.useRealTimers()
      }
    })

    it('falls back on non-finite/negative repeat timings, stops repeating if repeat becomes false while held, and clears active state on blur', () => {
      vi.useFakeTimers()
      try {
        const onValueChange = vi.fn<(...args: Array<any>) => void>()
        const [repeat, setRepeat] = createSignal<boolean | { delay?: number; interval?: number }>({
          delay: -50,
          interval: Number.NaN,
        })

        render(() => (
          <NumberField.Root
            defaultValue={10}
            step={1}
            repeat={repeat()}
            onValueChange={onValueChange}
          >
            <NumberField.Group>
              <NumberField.Input />
              <NumberField.Increment data-testid="inc-hardened">+</NumberField.Increment>
            </NumberField.Group>
          </NumberField.Root>
        ))

        const inc = screen.getByTestId('inc-hardened')
        fireEvent.pointerDown(inc, { button: 0, pointerType: 'mouse' })
        flush()
        expect(inc.hasAttribute('data-active')).toBe(true)
        expect(onValueChange).toHaveBeenCalledTimes(1)

        // Negative/NaN timings fall back to defaults (400ms delay, 60ms interval) rather than firing immediately at 10ms.
        vi.advanceTimersByTime(100)
        flush()
        expect(onValueChange).toHaveBeenCalledTimes(1)

        // Switching repeat to false while held stops future auto-repeat ticks.
        setRepeat(false)
        flush()
        vi.advanceTimersByTime(600)
        flush()
        expect(onValueChange).toHaveBeenCalledTimes(1)

        // Window blur clears active state and detaches hold listeners.
        fireEvent(window, new Event('blur'))
        flush()
        expect(inc.hasAttribute('data-active')).toBe(false)
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('oTPField', () => {
    it('reports structured invalid reasons (patternMismatch vs tooLong) and focusedIndex state', () => {
      const onInvalid = vi.fn<(...args: Array<any>) => void>()
      const states: Array<number | null> = []

      render(() => (
        <OTPField.Root
          length={4}
          validationType="numeric"
          onValueInvalid={onInvalid}
          class={(state) => {
            states.push(state.focusedIndex)
            return 'otp-root'
          }}
        >
          <OTPField.Input data-testid="slot-0" />
          <OTPField.Input data-testid="slot-1" />
          <OTPField.Input data-testid="slot-2" />
          <OTPField.Input data-testid="slot-3" />
        </OTPField.Root>
      ))

      const slot0 = screen.getByTestId('slot-0') as HTMLInputElement
      fireEvent.focus(slot0)
      flush()
      expect(states.at(-1)).toBe(0)

      fireEvent.input(slot0, { target: { value: 'a' } })
      flush()
      expect(onInvalid).toHaveBeenLastCalledWith(
        'a',
        expect.objectContaining({ patternMismatch: true, tooLong: false }),
      )

      fireEvent.paste(slot0, {
        clipboardData: { getData: () => '123456' },
      })
      flush()
      expect(onInvalid).toHaveBeenLastCalledWith(
        '123456',
        expect.objectContaining({ patternMismatch: false, tooLong: true }),
      )
    })
  })

  describe('slider', () => {
    it('terminates active pointer drag when readOnly flips true mid-drag while preserving focus and managed value on form reset', () => {
      const [readOnly, setReadOnly] = createSignal(false)
      const onValueChange = vi.fn<(...args: Array<any>) => void>()
      const onValueCommitted = vi.fn<(...args: Array<any>) => void>()

      render(() => (
        <form data-testid="slider-form">
          <Slider.Root
            name="volume"
            defaultValue={20}
            min={0}
            max={100}
            readOnly={readOnly()}
            onValueChange={onValueChange}
            onValueCommitted={onValueCommitted}
          >
            <Slider.Control data-testid="slider-control">
              <Slider.Track>
                <Slider.Indicator />
                <Slider.Thumb data-testid="slider-thumb" />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))

      const control = screen.getByTestId('slider-control') as HTMLDivElement
      const thumb = screen.getByTestId('slider-thumb') as HTMLDivElement
      const rangeInput = thumb.querySelector('input[type="range"]') as HTMLInputElement
      const form = screen.getByTestId('slider-form') as HTMLFormElement

      vi.spyOn(control, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        right: 100,
        top: 0,
        bottom: 20,
        width: 100,
        height: 20,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      } as DOMRect)

      let capturedPointerId: number | null = null
      const setPointerCapture = vi.fn<(id: number) => void>((id) => {
        capturedPointerId = id
      })
      const releasePointerCapture = vi.fn<(id: number) => void>((id) => {
        if (capturedPointerId === id) {
          capturedPointerId = null
        }
      })
      const hasPointerCapture = vi.fn<(id: number) => boolean>((id) => capturedPointerId === id)
      Object.defineProperty(control, 'setPointerCapture', {
        value: setPointerCapture,
        configurable: true,
      })
      Object.defineProperty(control, 'releasePointerCapture', {
        value: releasePointerCapture,
        configurable: true,
      })
      Object.defineProperty(control, 'hasPointerCapture', {
        value: hasPointerCapture,
        configurable: true,
      })

      fireEvent.pointerDown(control, {
        button: 0,
        buttons: 1,
        clientX: 50,
        clientY: 10,
        pointerId: 7,
      })
      flush()
      expect(control.hasAttribute('data-dragging')).toBe(true)
      expect(setPointerCapture).toHaveBeenCalledWith(7)
      expect(onValueChange).toHaveBeenLastCalledWith(50, expect.anything())
      expect(new FormData(form).get('volume')).toBe('50')

      const callsBeforeReadOnly = onValueChange.mock.calls.length
      setReadOnly(true)
      flush()

      expect(control.hasAttribute('data-dragging')).toBe(false)
      expect(releasePointerCapture).toHaveBeenCalledWith(7)

      // Subsequent pointer move and up must not mutate value, FormData, or fire onValueCommitted.
      fireEvent.pointerMove(document, { buttons: 1, clientX: 90, clientY: 10, pointerId: 7 })
      fireEvent.pointerUp(document, { buttons: 0, clientX: 90, clientY: 10, pointerId: 7 })
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(callsBeforeReadOnly)
      expect(onValueCommitted).not.toHaveBeenCalled()
      expect(new FormData(form).get('volume')).toBe('50')

      // Native range input remains focusable and preserves managed value on native form reset (Base UI parity).
      rangeInput.focus()
      expect(document.activeElement).toBe(rangeInput)
      form.reset()
      flush()
      expect(new FormData(form).get('volume')).toBe('50')
    })

    it('supports readOnly, reversed, step="any", and per-thumb accessible min/max under collision', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <Slider.Root
          defaultValue={[20, 60]}
          min={0}
          max={100}
          step="any"
          minStepsBetweenValues={10}
          thumbCollisionBehavior="none"
          readOnly
          reversed
          onValueChange={onValueChange}
        >
          <Slider.Control>
            <Slider.Track>
              <Slider.Indicator data-testid="slider-indicator" />
              <Slider.Thumb index={0} data-testid="thumb-0" />
              <Slider.Thumb index={1} data-testid="thumb-1" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const inputs = screen.getAllByRole('slider') as Array<HTMLInputElement>
      expect(inputs[0]!.getAttribute('step')).toBe('any')
      expect(inputs[0]!.getAttribute('aria-readonly')).toBe('true')
      expect(inputs[0]!.getAttribute('aria-valuemin')).toBe('0')
      expect(inputs[0]!.getAttribute('aria-valuemax')).toBe('50')
      expect(inputs[1]!.getAttribute('aria-valuemin')).toBe('30')
      expect(inputs[1]!.getAttribute('aria-valuemax')).toBe('100')

      // readOnly preserves focusability and blocks native value-changing key defaults
      const input0 = inputs[0]! as HTMLInputElement
      input0.focus()
      expect(document.activeElement).toBe(input0)
      const kd = new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
      })
      input0.dispatchEvent(kd)
      flush()
      expect(kd.defaultPrevented).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input0.value).toBe('20')

      // Unexpected native input/change mutations are reconciled back to the reactive value
      input0.value = '80'
      fireEvent.input(input0)
      flush()
      expect(input0.value).toBe('20')

      input0.value = '90'
      fireEvent.change(input0)
      flush()
      expect(input0.value).toBe('20')
      expect(onValueChange).not.toHaveBeenCalled()

      // Reversed indicator uses inset-inline-end
      const indicator = screen.getByTestId('slider-indicator')
      expect(indicator.hasAttribute('data-reversed')).toBe(true)
      expect(indicator.hasAttribute('data-readonly')).toBe(true)
    })
  })

  describe('fileField', () => {
    it('supports nativeButton Dropzone semantics while preserving rejection contract', () => {
      const onReject = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <FileField.Root accept="image/*" maxSize={5} onReject={onReject}>
          <FileField.Dropzone
            nativeButton
            render={(props) => <button {...props} data-testid="drop-btn" />}
          >
            Drop here
          </FileField.Dropzone>
          <FileField.HiddenInput />
        </FileField.Root>
      ))

      const btn = screen.getByTestId('drop-btn')
      expect(btn.getAttribute('role')).toBeNull()
      expect(btn.getAttribute('type')).toBe('button')

      const badFile = new File(['hello world!'], 'notes.txt', { type: 'text/plain' })
      fireEvent.drop(btn, {
        dataTransfer: {
          types: ['Files'],
          files: [badFile],
        },
      })
      flush()

      expect(onReject).toHaveBeenCalledTimes(1)
      expect(onReject.mock.calls[0]![0]).toEqual([{ file: badFile, reason: 'file-invalid-type' }])
    })
  })

  describe('slider native form.reset defaultValue sync', () => {
    it('syncs native range input defaultValue so immediate FormData after form.reset() preserves defaultValue and controlled value', () => {
      const [controlled, setControlled] = createSignal(72)
      render(() => (
        <form data-testid="slider-reset-form">
          <Slider.Root name="uncontrolled" defaultValue={25} min={0} max={100}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Indicator />
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root
            name="controlled"
            value={controlled()}
            onValueChange={(v) => setControlled(Array.isArray(v) ? v[0]! : v)}
            min={0}
            max={100}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Indicator />
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))
      flush()

      const form = screen.getByTestId('slider-reset-form') as HTMLFormElement
      const inputs = form.querySelectorAll<HTMLInputElement>('input[type="range"]')
      expect(inputs[0]!.defaultValue).toBe('25')
      expect(inputs[1]!.defaultValue).toBe('72')

      form.reset()
      const fd = new FormData(form)
      expect(fd.get('uncontrolled')).toBe('25')
      expect(fd.get('controlled')).toBe('72')
    })
  })

  describe('switch Enter-key form behavior', () => {
    it('toggles Switch on Enter inside a form without triggering implicit form submission', () => {
      const onSubmit = vi.fn<(e: SubmitEvent) => void>((e) => e.preventDefault())
      render(() => (
        <form onSubmit={onSubmit}>
          <Switch.Root aria-label="Notifications" />
          <button type="submit">Submit</button>
        </form>
      ))
      flush()

      const sw = screen.getByRole('switch', { name: 'Notifications' })
      expect(sw.getAttribute('aria-checked')).toBe('false')

      const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      sw.dispatchEvent(ev)
      flush()
      expect(ev.defaultPrevented).toBe(true)
      expect(sw.getAttribute('aria-checked')).toBe('true')
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('updates Switch inside Field.Root synchronously with zero EFFECT_RELAY_TEAR warnings', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      try {
        render(() => (
          <Field.Root name="notifications" data-testid="switch-field">
            <Field.Label>Notifications</Field.Label>
            <Switch.Root data-testid="field-switch" />
          </Field.Root>
        ))
        flush()

        const field = screen.getByTestId('switch-field')
        const sw = screen.getByTestId('field-switch')

        expect(sw.hasAttribute('data-checked')).toBe(false)
        expect(field.hasAttribute('data-dirty')).toBe(false)
        expect(field.hasAttribute('data-filled')).toBe(false)

        fireEvent.click(sw)
        flush()

        expect(sw.hasAttribute('data-checked')).toBe(true)
        expect(field.hasAttribute('data-dirty')).toBe(true)
        expect(field.hasAttribute('data-filled')).toBe(true)

        const warningText = [
          ...warnSpy.mock.calls.flat().map(String),
          ...errorSpy.mock.calls.flat().map(String),
        ].join('\n')
        expect(warningText).not.toContain('EFFECT_RELAY_TEAR')
        expect(warnSpy).not.toHaveBeenCalled()
        expect(errorSpy).not.toHaveBeenCalled()
      } finally {
        warnSpy.mockRestore()
        errorSpy.mockRestore()
      }
    })
  })
})
