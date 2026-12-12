import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Avatar } from '../avatar'
import { Checkbox } from '../checkbox'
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
    it('supports vertical orientation and exposes percentage CSS variable while keeping NVDA span', () => {
      render(() => (
        <Progress.Root value={40} orientation="vertical">
          <Progress.Track>
            <Progress.Indicator data-testid="indicator" />
          </Progress.Track>
        </Progress.Root>
      ))

      const bar = screen.getByRole('progressbar')
      const indicator = screen.getByTestId('indicator')

      expect(bar.getAttribute('data-orientation')).toBe('vertical')
      expect(bar.style.getPropertyValue('--progress-percentage')).toBe('40%')
      expect(indicator.getAttribute('data-orientation')).toBe('vertical')
      expect(indicator.style.height).toBe('40%')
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

  describe('switch / Checkbox / Radio inputProps & RadioGroup orientation/loop', () => {
    it('forwards safe inputProps to hidden inputs without clobbering protected attributes', () => {
      const { container } = render(() => (
        <div>
          <Switch.Root
            name="sw"
            inputProps={{
              'data-custom': 'switch-input',
              ...({ type: 'text', name: 'hijacked' } as Record<string, unknown>),
            }}
          />
          <Checkbox.Root
            name="cb"
            inputProps={{
              'data-custom': 'checkbox-input',
              ...({ type: 'text', name: 'hijacked' } as Record<string, unknown>),
            }}
          />
          <RadioGroup name="rg" defaultValue="a" orientation="vertical" loop={false}>
            <Radio.Root
              value="a"
              inputProps={{
                'data-custom': 'radio-input',
                ...({ type: 'text', name: 'hijacked' } as Record<string, unknown>),
              }}
            />
            <Radio.Root value="b" />
          </RadioGroup>
        </div>
      ))

      const swInput = container.querySelector(
        'input[data-custom="switch-input"]',
      ) as HTMLInputElement
      const cbInput = container.querySelector(
        'input[data-custom="checkbox-input"]',
      ) as HTMLInputElement
      const rgInput = container.querySelector(
        'input[data-custom="radio-input"]',
      ) as HTMLInputElement

      expect(swInput.type).toBe('checkbox')
      expect(swInput.name).toBe('sw')
      expect(cbInput.type).toBe('checkbox')
      expect(cbInput.name).toBe('cb')
      expect(rgInput.type).toBe('radio')
      expect(rgInput.name).toBe('rg')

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
    it('supports spinbutton ARIA attributes, offset metadata, data-active, step timing, and visibleInputRef', () => {
      vi.useFakeTimers()
      try {
        const onValueChange = vi.fn<(...args: Array<any>) => void>()
        let visibleEl: HTMLInputElement | null = null
        let hiddenEl: HTMLInputElement | null = null

        render(() => (
          <NumberField.Root
            defaultValue={10}
            min={0}
            max={20}
            step={2}
            stepDelay={100}
            stepInterval={50}
            onValueChange={onValueChange}
            inputRef={(el) => {
              hiddenEl = el
            }}
            visibleInputRef={(el) => {
              visibleEl = el
            }}
          >
            <NumberField.Group>
              <NumberField.Decrement data-testid="dec">-</NumberField.Decrement>
              <NumberField.Input role="spinbutton" />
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
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('oTPField', () => {
    it('reports structured invalid reasons (patternMismatch vs tooLong), focusedIndex state, and stripWhitespace', () => {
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

    it('preserves whitespace when stripWhitespace is false with validationType none', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <OTPField.Root
          length={4}
          validationType="none"
          stripWhitespace={false}
          onValueChange={onValueChange}
        >
          <OTPField.Input data-testid="ws-slot-0" />
          <OTPField.Input data-testid="ws-slot-1" />
          <OTPField.Input data-testid="ws-slot-2" />
          <OTPField.Input data-testid="ws-slot-3" />
        </OTPField.Root>
      ))

      const slot0 = screen.getByTestId('ws-slot-0') as HTMLInputElement
      fireEvent.paste(slot0, {
        clipboardData: { getData: () => 'a b ' },
      })
      flush()
      expect(onValueChange).toHaveBeenCalledWith('a b ', expect.anything())
    })
  })

  describe('slider', () => {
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

      // readOnly prevents keyboard value changes
      fireEvent.keyDown(inputs[0]!, { key: 'ArrowRight' })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()

      // Reversed indicator uses inset-inline-end
      const indicator = screen.getByTestId('slider-indicator')
      expect(indicator.hasAttribute('data-reversed')).toBe(true)
      expect(indicator.hasAttribute('data-readonly')).toBe(true)
    })
  })

  describe('fileField', () => {
    it('supports multi-reason rejection reporting and nativeButton Dropzone semantics', () => {
      const onReject = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <FileField.Root accept="image/*" maxSize={5} collectAllRejectionReasons onReject={onReject}>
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
      const [rejections] = onReject.mock.calls[0]!
      expect(rejections[0].reason).toBe('file-invalid-type')
      expect(rejections[0].reasons).toEqual(['file-invalid-type', 'file-too-large'])
    })
  })
})
