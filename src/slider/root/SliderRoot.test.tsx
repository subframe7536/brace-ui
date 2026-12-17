import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { action, createSignal, flush, isPending } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Field } from '../../field'
import { Fieldset } from '../../fieldset'
import { Form } from '../../form'
import { Slider } from '../index'

function mockRect(el: Element, rect: Partial<DOMRect>) {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: 100,
    bottom: 20,
    width: 100,
    height: 20,
    x: 0,
    y: 0,
    toJSON: () => ({}),
    ...rect,
  })
}

function dispatchPointerEvent(
  target: EventTarget,
  type: 'pointermove' | 'pointerup' | 'pointercancel',
  coords: { clientX: number; clientY: number; buttons?: number },
) {
  const evt = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(evt, 'clientX', { value: coords.clientX })
  Object.defineProperty(evt, 'clientY', { value: coords.clientY })
  if (coords.buttons !== undefined) {
    Object.defineProperty(evt, 'buttons', { value: coords.buttons })
  }
  target.dispatchEvent(evt)
  flush()
}

function dispatchTouchEvent(
  target: EventTarget,
  type: 'touchstart' | 'touchmove' | 'touchend',
  touch: { identifier: number; clientX: number; clientY: number },
) {
  const evt = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(evt, 'changedTouches', { value: [touch] })
  target.dispatchEvent(evt)
  flush()
}

function renderBasicSlider(props: Slider.Root.Props = {}) {
  return render(() => (
    <Slider.Root data-testid="root" {...props}>
      <Slider.Label data-testid="label">Slider</Slider.Label>
      <Slider.Value data-testid="value" />
      <Slider.Control data-testid="control">
        <Slider.Track data-testid="track">
          <Slider.Indicator data-testid="indicator" />
          <Slider.Thumb data-testid="thumb" />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  ))
}

function renderRangeSlider(props: Slider.Root.Props<ReadonlyArray<number>> = {}) {
  return render(() => (
    <Slider.Root data-testid="root" {...props}>
      <Slider.Label data-testid="label">Range</Slider.Label>
      <Slider.Value data-testid="value" />
      <Slider.Control data-testid="control">
        <Slider.Track data-testid="track">
          <Slider.Indicator data-testid="indicator" />
          <Slider.Thumb data-testid="thumb-0" index={0} />
          <Slider.Thumb data-testid="thumb-1" index={1} />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  ))
}

describe('<Slider.Root />', () => {
  describe('core rendering and value modes', () => {
    it('renders single-thumb slider with role="group" and default horizontal orientation', () => {
      renderBasicSlider({ defaultValue: 25 })

      const root = screen.getByTestId('root')
      const input = screen.getByRole('slider') as HTMLInputElement
      expect(root.getAttribute('role')).toBe('group')
      expect(root.getAttribute('data-orientation')).toBe('horizontal')
      expect(input.value).toBe('25')
    })

    it('defaults uncontrolled value to min when defaultValue is omitted', () => {
      renderBasicSlider({ min: 10, max: 50 })
      const input = screen.getByRole('slider') as HTMLInputElement
      expect(input.value).toBe('10')
    })

    it('initializes uncontrolled value with defaultValue', () => {
      renderBasicSlider({ defaultValue: 64 })
      expect((screen.getByRole('slider') as HTMLInputElement).value).toBe('64')
    })

    it('initializes uncontrolled range slider with defaultValue array', () => {
      renderRangeSlider({ defaultValue: [20, 80] })
      const [low, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      expect(low!.value).toBe('20')
      expect(high!.value).toBe('80')
    })

    it('supports single-element array defaultValue', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: [40], onValueChange })
      const input = screen.getByRole('slider') as HTMLInputElement
      expect(input.value).toBe('40')

      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(onValueChange).toHaveBeenCalledWith([41], expect.anything())
    })

    it('supports three-thumb range slider', () => {
      render(() => (
        <Slider.Root defaultValue={[10, 50, 90]}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Indicator />
              <Slider.Thumb index={0} />
              <Slider.Thumb index={1} />
              <Slider.Thumb index={2} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const sliders = screen.getAllByRole('slider') as Array<HTMLInputElement>
      expect(sliders).toHaveLength(3)
      expect(sliders.map((s) => s.value)).toEqual(['10', '50', '90'])
    })

    it('sorts unsorted array defaultValue in ascending order', () => {
      renderRangeSlider({ defaultValue: [80, 20] })
      const [low, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      expect(low!.value).toBe('20')
      expect(high!.value).toBe('80')
    })

    it('clamps defaultValue below min and above max', () => {
      renderRangeSlider({ defaultValue: [-50, 200], min: 0, max: 100 })
      const [low, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      expect(low!.value).toBe('0')
      expect(high!.value).toBe('100')
    })

    it('supports controlled single value and updates DOM when signal changes', () => {
      const [val, setVal] = createSignal(30)
      render(() => (
        <Slider.Root value={val()} onValueChange={(v) => setVal(v as number)}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const input = screen.getByRole('slider') as HTMLInputElement
      expect(input.value).toBe('30')

      setVal(70)
      flush()
      expect(input.value).toBe('70')
    })

    it('supports controlled range value and updates all thumbs when signal changes', () => {
      const [vals, setVals] = createSignal<Array<number>>([15, 85])
      render(() => (
        <Slider.Root value={vals()} onValueChange={(v) => setVals(v as Array<number>)}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb index={0} />
              <Slider.Thumb index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const [low, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      expect(low!.value).toBe('15')
      expect(high!.value).toBe('85')

      setVals([35, 65])
      flush()
      expect(low!.value).toBe('35')
      expect(high!.value).toBe('65')
    })

    it('clamps controlled value outside min and max', () => {
      const [val, setVal] = createSignal(150)
      render(() => (
        <Slider.Root value={val()} min={10} max={90}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const input = screen.getByRole('slider') as HTMLInputElement
      expect(input.value).toBe('90')

      setVal(-10)
      flush()
      expect(input.value).toBe('10')
    })

    it('uses custom id prop and generates a default id when omitted', () => {
      render(() => (
        <>
          <Slider.Root id="custom-slider" data-testid="custom" defaultValue={10}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root data-testid="auto" defaultValue={10}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </>
      ))

      expect(screen.getByTestId('custom').id).toBe('custom-slider')
      expect(screen.getByTestId('auto').id).toBeTruthy()
    })

    it('respects explicit aria-labelledby on Slider.Root over Slider.Label', () => {
      render(() => (
        <Slider.Root defaultValue={50} aria-labelledby="ext-label" data-testid="root">
          <Slider.Label>Inner Label</Slider.Label>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByTestId('root').getAttribute('aria-labelledby')).toBe('ext-label')
      expect(screen.getByRole('slider').getAttribute('aria-labelledby')).toBe('ext-label')
    })

    it('supports render prop, function class, and function style on Slider.Root', () => {
      render(() => (
        <Slider.Root
          defaultValue={40}
          orientation="vertical"
          data-testid="root"
          render={(props, state) => <section {...props} data-min={String(state.min)} />}
          class={(state) => `slider-${state.orientation}`}
          style={(state) => ({ 'min-height': state.orientation === 'vertical' ? '200px' : '20px' })}
        >
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.tagName).toBe('SECTION')
      expect(root.getAttribute('data-min')).toBe('0')
      expect(root.className).toBe('slider-vertical')
      expect(root.style.minHeight).toBe('200px')
    })
  })

  describe('prop: disabled', () => {
    it('sets data-disabled on all slider parts when disabled', () => {
      renderBasicSlider({ defaultValue: 50, disabled: true })

      expect(screen.getByTestId('root').getAttribute('data-disabled')).toBe('')
      expect(screen.getByTestId('label').getAttribute('data-disabled')).toBe('')
      expect(screen.getByTestId('value').getAttribute('data-disabled')).toBe('')
      expect(screen.getByTestId('control').getAttribute('data-disabled')).toBe('')
      expect(screen.getByTestId('track').getAttribute('data-disabled')).toBe('')
      expect(screen.getByTestId('indicator').getAttribute('data-disabled')).toBe('')
      expect(screen.getByTestId('thumb').getAttribute('data-disabled')).toBe('')
    })

    it('disables nested range inputs for single and range sliders', () => {
      renderRangeSlider({ defaultValue: [20, 80], disabled: true })
      const sliders = screen.getAllByRole('slider') as Array<HTMLInputElement>
      expect(sliders[0]!.disabled).toBe(true)
      expect(sliders[1]!.disabled).toBe(true)
    })

    it('ignores keyboard navigation when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 50, disabled: true, onValueChange })

      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      fireEvent.keyDown(input, { key: 'PageUp' })
      fireEvent.keyDown(input, { key: 'End' })
      expect(input.value).toBe('50')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('ignores pointer track press and drag when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 50, disabled: true, onValueChange })

      const control = screen.getByTestId('control')
      mockRect(control, { left: 0, right: 100, width: 100 })

      fireEvent.pointerDown(control, { button: 0, clientX: 80, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 90, clientY: 10, buttons: 1 })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('ignores touch interactions when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 50, disabled: true, onValueChange })

      const control = screen.getByTestId('control')
      mockRect(control, { left: 0, right: 100, width: 100 })

      dispatchTouchEvent(control, 'touchstart', { identifier: 1, clientX: 75, clientY: 10 })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('blurs focused thumb input when dynamically toggled to disabled', () => {
      const [disabled, setDisabled] = createSignal(false)
      render(() => (
        <Slider.Root defaultValue={50} disabled={disabled()}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const input = screen.getByRole('slider')
      input.focus()
      expect(document.activeElement).toBe(input)

      setDisabled(true)
      flush()
      expect(document.activeElement).not.toBe(input)
    })

    it('clears active thumb z-index when dynamically toggled to disabled', () => {
      const [disabled, setDisabled] = createSignal(false)
      render(() => (
        <Slider.Root defaultValue={50} disabled={disabled()}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="thumb" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumb = screen.getByTestId('thumb')
      const input = screen.getByRole('slider')
      fireEvent.focus(input)
      expect(thumb.style.zIndex).toBe('1')

      setDisabled(true)
      flush()
      expect(thumb.style.zIndex).toBe('')
    })

    it('inherits disabled state from parent Field.Root', () => {
      render(() => (
        <Field.Root disabled>
          <Slider.Root defaultValue={50} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ))

      expect(screen.getByTestId('root').getAttribute('data-disabled')).toBe('')
      expect((screen.getByRole('slider') as HTMLInputElement).disabled).toBe(true)
    })

    it('inherits disabled state from parent Fieldset.Root', () => {
      render(() => (
        <Fieldset.Root disabled>
          <Slider.Root defaultValue={50} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Fieldset.Root>
      ))

      expect(screen.getByTestId('root').getAttribute('data-disabled')).toBe('')
      expect((screen.getByRole('slider') as HTMLInputElement).disabled).toBe(true)
    })

    it('re-enables interaction when disabled toggles from true to false', () => {
      const [disabled, setDisabled] = createSignal(true)
      render(() => (
        <Slider.Root defaultValue={50} disabled={disabled()}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('50')

      setDisabled(false)
      flush()
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('51')
    })
  })

  describe('prop: format', () => {
    it('formats single value as currency in Slider.Value', () => {
      renderBasicSlider({
        defaultValue: 45,
        locale: 'en-US',
        format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 },
      })
      expect(screen.getByTestId('value').textContent).toBe('$45')
    })

    it('formats range values as currency in Slider.Value', () => {
      renderRangeSlider({
        defaultValue: [10, 90],
        locale: 'en-US',
        format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 },
      })
      expect(screen.getByTestId('value').textContent).toBe('$10 – $90')
    })

    it('formats value as percentage', () => {
      renderBasicSlider({
        defaultValue: 0.75,
        min: 0,
        max: 1,
        step: 0.05,
        locale: 'en-US',
        format: { style: 'percent' },
      })
      expect(screen.getByTestId('value').textContent).toBe('75%')
    })

    it('formats value with minimumFractionDigits and maximumFractionDigits', () => {
      renderBasicSlider({
        defaultValue: 12.5,
        step: 0.5,
        locale: 'en-US',
        format: { minimumFractionDigits: 2, maximumFractionDigits: 2 },
      })
      expect(screen.getByTestId('value').textContent).toBe('12.50')
    })

    it('formats value with unit style', () => {
      renderBasicSlider({
        defaultValue: 25,
        locale: 'en-US',
        format: { style: 'unit', unit: 'kilometer' },
      })
      expect(screen.getByTestId('value').textContent).toBe('25 km')
    })

    it('propagates formatted value to aria-valuetext on single thumb', () => {
      renderBasicSlider({
        defaultValue: 50,
        locale: 'en-US',
        format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 },
      })
      expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('$50')
    })

    it('propagates formatted values to aria-valuetext on range thumbs', () => {
      renderRangeSlider({
        defaultValue: [20, 80],
        locale: 'en-US',
        format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 },
      })
      const [low, high] = screen.getAllByRole('slider')
      expect(low!.getAttribute('aria-valuetext')).toBe('$20 start range')
      expect(high!.getAttribute('aria-valuetext')).toBe('$80 end range')
    })

    it('updates formatted output reactively when format prop changes', () => {
      const [fmt, setFmt] = createSignal<Intl.NumberFormatOptions>({
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      })

      render(() => (
        <Slider.Root defaultValue={50} locale="en-US" format={fmt()}>
          <Slider.Value data-testid="value" />
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByTestId('value').textContent).toBe('$50')

      setFmt({ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
      flush()
      expect(screen.getByTestId('value').textContent).toBe('€50')
    })
  })

  describe('prop: locale', () => {
    it('formats decimal numbers using en-US locale', () => {
      renderBasicSlider({
        defaultValue: 12.5,
        step: 0.5,
        locale: 'en-US',
        format: { minimumFractionDigits: 1 },
      })
      expect(screen.getByTestId('value').textContent).toBe('12.5')
    })

    it('formats decimal numbers using de-DE locale', () => {
      renderBasicSlider({
        defaultValue: 12.5,
        step: 0.5,
        locale: 'de-DE',
        format: { minimumFractionDigits: 1 },
      })
      expect(screen.getByTestId('value').textContent).toBe('12,5')
    })

    it('formats currency using de-DE locale', () => {
      renderBasicSlider({
        defaultValue: 50,
        locale: 'de-DE',
        format: { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 },
      })
      const expected = new Intl.NumberFormat('de-DE', {
        style: 'currency',
        currency: 'EUR',
        maximumFractionDigits: 0,
      }).format(50)
      expect(screen.getByTestId('value').textContent).toBe(expected)
    })

    it('formats large numbers with locale-specific grouping separators', () => {
      renderBasicSlider({
        defaultValue: 1500,
        min: 0,
        max: 5000,
        locale: 'en-US',
      })
      expect(screen.getByTestId('value').textContent).toBe('1,500')
    })

    it('formats range values with specified locale', () => {
      renderRangeSlider({
        defaultValue: [1.5, 2.5],
        min: 0,
        max: 10,
        step: 0.5,
        locale: 'de-DE',
        format: { minimumFractionDigits: 1 },
      })
      expect(screen.getByTestId('value').textContent).toBe('1,5 – 2,5')
    })

    it('applies locale to thumb aria-valuetext when format is provided', () => {
      renderBasicSlider({
        defaultValue: 12.5,
        step: 0.5,
        locale: 'de-DE',
        format: { minimumFractionDigits: 1 },
      })
      expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('12,5')
    })

    it('supports array of fallback locales', () => {
      renderBasicSlider({
        defaultValue: 12.5,
        step: 0.5,
        locale: ['de-DE', 'en-US'],
        format: { minimumFractionDigits: 1 },
      })
      expect(screen.getByTestId('value').textContent).toBe('12,5')
    })
  })

  describe('prop: min', () => {
    it('defaults min to 0 on nested input', () => {
      renderBasicSlider({ defaultValue: 50 })
      expect(screen.getByRole('slider').getAttribute('min')).toBe('0')
    })

    it('applies custom positive min to nested input and default value', () => {
      renderBasicSlider({ min: 20, max: 100 })
      const input = screen.getByRole('slider') as HTMLInputElement
      expect(input.min).toBe('20')
      expect(input.value).toBe('20')
    })

    it('applies negative min and allows stepping into negative values', () => {
      renderBasicSlider({ min: -50, max: 50, defaultValue: 0, step: 10 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expect(input.value).toBe('-10')
      fireEvent.keyDown(input, { key: 'Home' })
      expect(input.value).toBe('-50')
    })

    it('clamps defaultValue below min to min', () => {
      renderBasicSlider({ min: 25, max: 100, defaultValue: 5 })
      expect((screen.getByRole('slider') as HTMLInputElement).value).toBe('25')
    })

    it('clamps keyboard ArrowDown and ArrowLeft at min', () => {
      renderBasicSlider({ min: 10, max: 100, defaultValue: 11 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expect(input.value).toBe('10')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(input.value).toBe('10')
    })

    it('clamps Home key to custom min', () => {
      renderBasicSlider({ min: 15, max: 100, defaultValue: 80 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'Home' })
      expect(input.value).toBe('15')
    })

    it('clamps pointer press to the left of control to custom min', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ min: 20, max: 100, defaultValue: 60, onValueChange })

      const control = screen.getByTestId('control')
      mockRect(control, { left: 50, right: 150, width: 100 })

      fireEvent.pointerDown(control, { button: 0, clientX: 0, clientY: 10, pointerType: 'mouse' })
      expect(onValueChange).toHaveBeenCalledWith(20, expect.anything())
      dispatchPointerEvent(document, 'pointerup', { clientX: 0, clientY: 10 })
    })

    it('computes indicator width and thumb position relative to custom min', () => {
      renderBasicSlider({ min: 50, max: 100, defaultValue: 75 })
      expect(screen.getByTestId('indicator').style.width).toBe('50%')
      expect(screen.getByTestId('thumb').style.insetInlineStart).toBe('50%')
    })
  })

  describe('prop: max', () => {
    it('defaults max to 100 on nested input', () => {
      renderBasicSlider({ defaultValue: 50 })
      expect(screen.getByRole('slider').getAttribute('max')).toBe('100')
    })

    it('applies custom max to nested input', () => {
      renderBasicSlider({ min: 0, max: 250, defaultValue: 100 })
      expect((screen.getByRole('slider') as HTMLInputElement).max).toBe('250')
    })

    it('supports negative max values', () => {
      renderBasicSlider({ min: -100, max: -20, defaultValue: -50 })
      const input = screen.getByRole('slider') as HTMLInputElement
      expect(input.max).toBe('-20')
      fireEvent.keyDown(input, { key: 'End' })
      expect(input.value).toBe('-20')
    })

    it('clamps defaultValue above max to max', () => {
      renderBasicSlider({ min: 0, max: 50, defaultValue: 80 })
      expect((screen.getByRole('slider') as HTMLInputElement).value).toBe('50')
    })

    it('clamps keyboard ArrowUp and ArrowRight at max', () => {
      renderBasicSlider({ min: 0, max: 50, defaultValue: 49 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('50')
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(input.value).toBe('50')
    })

    it('clamps End key to custom max', () => {
      renderBasicSlider({ min: 0, max: 75, defaultValue: 20 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'End' })
      expect(input.value).toBe('75')
    })

    it('clamps pointer press to the right of control to custom max', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ min: 0, max: 60, defaultValue: 20, onValueChange })

      const control = screen.getByTestId('control')
      mockRect(control, { left: 0, right: 100, width: 100 })

      fireEvent.pointerDown(control, { button: 0, clientX: 180, clientY: 10, pointerType: 'mouse' })
      expect(onValueChange).toHaveBeenCalledWith(60, expect.anything())
      dispatchPointerEvent(document, 'pointerup', { clientX: 180, clientY: 10 })
    })

    it('computes indicator width and thumb position relative to custom max', () => {
      renderBasicSlider({ min: 0, max: 200, defaultValue: 50 })
      expect(screen.getByTestId('indicator').style.width).toBe('25%')
      expect(screen.getByTestId('thumb').style.insetInlineStart).toBe('25%')
    })
  })

  describe('prop: minStepsBetweenValues', () => {
    it('defaults to 0 allowing range thumbs to meet at the same value', () => {
      renderRangeSlider({ defaultValue: [49, 50] })
      const [low, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      fireEvent.keyDown(low!, { key: 'ArrowRight' })
      expect(low!.value).toBe('50')
      expect(high!.value).toBe('50')
    })

    it('enforces minimum gap via keyboard ArrowRight on lower thumb', () => {
      renderRangeSlider({ defaultValue: [40, 50], minStepsBetweenValues: 10 })
      const [low] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      fireEvent.keyDown(low!, { key: 'ArrowRight' })
      expect(low!.value).toBe('40')
    })

    it('enforces minimum gap via keyboard ArrowLeft on upper thumb', () => {
      renderRangeSlider({ defaultValue: [40, 50], minStepsBetweenValues: 10 })
      const [, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      fireEvent.keyDown(high!, { key: 'ArrowLeft' })
      expect(high!.value).toBe('50')
    })

    it('enforces minimum gap with PageUp and PageDown', () => {
      renderRangeSlider({ defaultValue: [30, 50], largeStep: 15, minStepsBetweenValues: 10 })
      const [low, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      // 30 + 15 = 45 violates gap 10 from 50
      fireEvent.keyDown(low!, { key: 'PageUp' })
      expect(low!.value).toBe('30')
      // 50 - 15 = 35 violates gap 10 from 30
      fireEvent.keyDown(high!, { key: 'PageDown' })
      expect(high!.value).toBe('50')
    })

    it('restricts End key on lower thumb to upperValue - step * minStepsBetweenValues', () => {
      renderRangeSlider({ defaultValue: [10, 70], step: 5, minStepsBetweenValues: 3 })
      const [low] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      fireEvent.keyDown(low!, { key: 'End' })
      expect(low!.value).toBe('55')
    })

    it('restricts Home key on upper thumb to lowerValue + step * minStepsBetweenValues', () => {
      renderRangeSlider({ defaultValue: [20, 80], step: 5, minStepsBetweenValues: 3 })
      const [, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      fireEvent.keyDown(high!, { key: 'Home' })
      expect(high!.value).toBe('35')
    })

    it('multiplies minStepsBetweenValues by custom step size', () => {
      renderRangeSlider({ defaultValue: [20, 40], step: 5, minStepsBetweenValues: 3 })
      const [low] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      // Gap is 20, min gap is 15 -> one step of 5 brings low to 25 (gap 15, valid)
      fireEvent.keyDown(low!, { key: 'ArrowRight' })
      expect(low!.value).toBe('25')
      // Next step to 30 (gap 10, invalid)
      fireEvent.keyDown(low!, { key: 'ArrowRight' })
      expect(low!.value).toBe('25')
    })

    it('enforces minimum gap across three thumbs', () => {
      render(() => (
        <Slider.Root defaultValue={[20, 50, 80]} step={5} minStepsBetweenValues={4}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb index={0} />
              <Slider.Thumb index={1} />
              <Slider.Thumb index={2} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const [, mid] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      // min gap = 20 -> mid can move between 40 and 60
      fireEvent.keyDown(mid!, { key: 'Home' })
      expect(mid!.value).toBe('40')
      fireEvent.keyDown(mid!, { key: 'End' })
      expect(mid!.value).toBe('60')
    })

    it('enforces minimum gap during pointer drag with push collision behavior', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderRangeSlider({
        defaultValue: [20, 40],
        minStepsBetweenValues: 10,
        thumbCollisionBehavior: 'push',
        onValueChange,
      })

      const control = screen.getByTestId('control')
      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb0, { left: 15, right: 25, width: 10 })
      mockRect(thumb1, { left: 35, right: 45, width: 10 })

      fireEvent.pointerDown(thumb0, { button: 0, clientX: 20, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 50, clientY: 10, buttons: 1 })
      expect(onValueChange).toHaveBeenCalledWith([50, 60], expect.anything())
      dispatchPointerEvent(document, 'pointerup', { clientX: 50, clientY: 10 })
    })

    it('enforces minimum gap during pointer drag with none collision behavior', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderRangeSlider({
        defaultValue: [20, 50],
        minStepsBetweenValues: 10,
        thumbCollisionBehavior: 'none',
        onValueChange,
      })

      const control = screen.getByTestId('control')
      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb0, { left: 15, right: 25, width: 10 })
      mockRect(thumb1, { left: 45, right: 55, width: 10 })

      fireEvent.pointerDown(thumb0, { button: 0, clientX: 20, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 80, clientY: 10, buttons: 1 })
      expect(onValueChange).toHaveBeenCalledWith([40, 50], expect.anything())
      dispatchPointerEvent(document, 'pointerup', { clientX: 80, clientY: 10 })
    })
  })

  describe('prop: onValueChange', () => {
    it('fires with new value and reason "keyboard" on ArrowRight', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 25, onValueChange })

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(onValueChange).toHaveBeenCalledWith(
        26,
        expect.objectContaining({ reason: 'keyboard', activeThumbIndex: 0 }),
      )
    })

    it('reports activeThumbIndex for each thumb in a range slider', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderRangeSlider({ defaultValue: [20, 80], onValueChange })
      const [low, high] = screen.getAllByRole('slider')

      fireEvent.keyDown(low!, { key: 'ArrowRight' })
      expect(onValueChange).toHaveBeenLastCalledWith(
        [21, 80],
        expect.objectContaining({ activeThumbIndex: 0 }),
      )

      fireEvent.keyDown(high!, { key: 'ArrowLeft' })
      expect(onValueChange).toHaveBeenLastCalledWith(
        [21, 79],
        expect.objectContaining({ activeThumbIndex: 1 }),
      )
    })

    it('fires with reason "input-change" on native range input change', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 25, onValueChange })

      const input = screen.getByRole('slider') as HTMLInputElement
      input.value = '72'
      fireEvent.change(input)
      expect(onValueChange).toHaveBeenCalledWith(
        72,
        expect.objectContaining({ reason: 'input-change', activeThumbIndex: 0 }),
      )
    })

    it('fires with reason "track-press" on track pointerdown', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 20, onValueChange })

      const control = screen.getByTestId('control')
      mockRect(control, { left: 0, right: 100, width: 100 })

      fireEvent.pointerDown(control, { button: 0, clientX: 60, clientY: 10, pointerType: 'mouse' })
      expect(onValueChange).toHaveBeenCalledWith(
        60,
        expect.objectContaining({ reason: 'track-press', activeThumbIndex: 0 }),
      )
      dispatchPointerEvent(document, 'pointerup', { clientX: 60, clientY: 10 })
    })

    it('fires with reason "drag" on pointermove during drag', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 20, onValueChange })

      const control = screen.getByTestId('control')
      const thumb = screen.getByTestId('thumb')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb, { left: 15, right: 25, width: 10 })

      fireEvent.pointerDown(thumb, { button: 0, clientX: 20, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 45, clientY: 10, buttons: 1 })
      expect(onValueChange).toHaveBeenCalledWith(
        45,
        expect.objectContaining({ reason: 'drag', activeThumbIndex: 0 }),
      )
      dispatchPointerEvent(document, 'pointerup', { clientX: 45, clientY: 10 })
    })

    it('does not fire when pressing ArrowLeft at min', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 0, min: 0, onValueChange })

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowLeft' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not fire when pressing ArrowRight at max', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 100, max: 100, onValueChange })

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('prevents uncontrolled value update when details.cancel() is called', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>((_, details) => {
        details.cancel()
      })
      renderBasicSlider({ defaultValue: 50, onValueChange })

      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(onValueChange).toHaveBeenCalledWith(51, expect.objectContaining({ isCanceled: true }))
      expect(input.value).toBe('50')
    })

    it('supports cancelable onValueChange on controlled range slider', () => {
      const [val, setVal] = createSignal<Array<number>>([20, 80])
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root
          value={val()}
          onValueChange={(next, details) => {
            onValueChange(next, details)
            if (Array.isArray(next) && next[0] === 21) {
              details.cancel()
              return
            }
            setVal(next as Array<number>)
          }}
        >
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb index={0} />
              <Slider.Thumb index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const [low, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      fireEvent.keyDown(low!, { key: 'ArrowRight' })
      expect(low!.value).toBe('20')
      expect(onValueChange).toHaveBeenCalledWith(
        [21, 80],
        expect.objectContaining({ isCanceled: true }),
      )

      fireEvent.keyDown(high!, { key: 'ArrowLeft' })
      expect(high!.value).toBe('79')
    })

    it('provides cloned event with target.value and target.name', () => {
      let capturedTarget: { value?: unknown; name?: unknown } | undefined
      renderBasicSlider({
        defaultValue: 30,
        name: 'volume',
        onValueChange: (_val, details) => {
          capturedTarget = details.event.target as unknown as { value?: unknown; name?: unknown }
        },
      })

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(capturedTarget?.value).toBe(31)
      expect(capturedTarget?.name).toBe('volume')
    })

    it('fires with array value for single-element array slider', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: [20], onValueChange })

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(onValueChange).toHaveBeenCalledWith(
        [21],
        expect.objectContaining({ reason: 'keyboard', activeThumbIndex: 0 }),
      )
    })

    it('does not fire on native form reset (matching Base UI)', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <form data-testid="form">
          <Slider.Root defaultValue={30} name="volume" onValueChange={onValueChange}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      onValueChange.mockClear()
      const form = screen.getByTestId('form') as HTMLFormElement
      form.reset()
      fireEvent(form, new Event('reset'))

      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: onValueCommitted', () => {
    it('fires on keyboard ArrowRight with reason "keyboard"', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 25, onValueCommitted })

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(onValueCommitted).toHaveBeenCalledWith(
        26,
        expect.objectContaining({ reason: 'keyboard' }),
      )
    })

    it('fires on keyboard Home, End, PageUp, and PageDown', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 50, onValueCommitted })
      const input = screen.getByRole('slider')

      fireEvent.keyDown(input, { key: 'PageUp' })
      expect(onValueCommitted).toHaveBeenLastCalledWith(
        60,
        expect.objectContaining({ reason: 'keyboard' }),
      )

      fireEvent.keyDown(input, { key: 'PageDown' })
      expect(onValueCommitted).toHaveBeenLastCalledWith(
        50,
        expect.objectContaining({ reason: 'keyboard' }),
      )

      fireEvent.keyDown(input, { key: 'Home' })
      expect(onValueCommitted).toHaveBeenLastCalledWith(
        0,
        expect.objectContaining({ reason: 'keyboard' }),
      )

      fireEvent.keyDown(input, { key: 'End' })
      expect(onValueCommitted).toHaveBeenLastCalledWith(
        100,
        expect.objectContaining({ reason: 'keyboard' }),
      )
    })

    it('fires on native input change with reason "input-change"', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 25, onValueCommitted })

      const input = screen.getByRole('slider') as HTMLInputElement
      input.value = '80'
      fireEvent.change(input)
      expect(onValueCommitted).toHaveBeenCalledWith(
        80,
        expect.objectContaining({ reason: 'input-change' }),
      )
    })

    it('fires on pointerup after track press with reason "track-press"', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 20, onValueCommitted })

      const control = screen.getByTestId('control')
      mockRect(control, { left: 0, right: 100, width: 100 })

      fireEvent.pointerDown(control, { button: 0, clientX: 65, clientY: 10, pointerType: 'mouse' })
      expect(onValueCommitted).not.toHaveBeenCalled()

      dispatchPointerEvent(document, 'pointerup', { clientX: 65, clientY: 10 })
      expect(onValueCommitted).toHaveBeenCalledWith(
        65,
        expect.objectContaining({ reason: 'track-press' }),
      )
    })

    it('fires once on pointerup after drag with final value and reason "drag"', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 20, onValueCommitted })

      const control = screen.getByTestId('control')
      const thumb = screen.getByTestId('thumb')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb, { left: 15, right: 25, width: 10 })

      fireEvent.pointerDown(thumb, { button: 0, clientX: 20, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 40, clientY: 10, buttons: 1 })
      dispatchPointerEvent(document, 'pointermove', { clientX: 80, clientY: 10, buttons: 1 })
      expect(onValueCommitted).not.toHaveBeenCalled()

      dispatchPointerEvent(document, 'pointerup', { clientX: 80, clientY: 10 })
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      expect(onValueCommitted).toHaveBeenCalledWith(80, expect.objectContaining({ reason: 'drag' }))
    })

    it('does not fire during pointermove while drag is in progress', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 20, onValueCommitted })

      const control = screen.getByTestId('control')
      mockRect(control, { left: 0, right: 100, width: 100 })

      fireEvent.pointerDown(control, { button: 0, clientX: 40, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 60, clientY: 10, buttons: 1 })
      expect(onValueCommitted).not.toHaveBeenCalled()
      dispatchPointerEvent(document, 'pointerup', { clientX: 60, clientY: 10 })
    })

    it('does not fire on pointerup when thumb was pressed without moving', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 50, onValueCommitted })

      const control = screen.getByTestId('control')
      const thumb = screen.getByTestId('thumb')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb, { left: 45, right: 55, width: 10 })

      fireEvent.pointerDown(thumb, { button: 0, clientX: 50, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointerup', { clientX: 50, clientY: 10 })
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('does not fire when onValueChange cancels a keyboard change', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({
        defaultValue: 50,
        onValueChange: (_v, details) => details.cancel(),
        onValueCommitted,
      })

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('does not fire when onValueChange cancels a pointer change', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({
        defaultValue: 50,
        onValueChange: (_v, details) => details.cancel(),
        onValueCommitted,
      })

      const control = screen.getByTestId('control')
      mockRect(control, { left: 0, right: 100, width: 100 })

      fireEvent.pointerDown(control, { button: 0, clientX: 80, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointerup', { clientX: 80, clientY: 10 })
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('fires with array value for range slider on commit', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderRangeSlider({ defaultValue: [20, 80], onValueCommitted })

      const [, high] = screen.getAllByRole('slider')
      fireEvent.keyDown(high!, { key: 'ArrowLeft' })
      expect(onValueCommitted).toHaveBeenCalledWith(
        [20, 79],
        expect.objectContaining({ reason: 'keyboard' }),
      )
    })

    it('fires on pointercancel when value changed before cancel', () => {
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 20, onValueCommitted })

      const control = screen.getByTestId('control')
      mockRect(control, { left: 0, right: 100, width: 100 })

      fireEvent.pointerDown(control, { button: 0, clientX: 70, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointercancel', { clientX: 70, clientY: 10 })
      expect(onValueCommitted).toHaveBeenCalledWith(
        70,
        expect.objectContaining({ reason: 'track-press' }),
      )
    })
  })

  describe('prop: orientation', () => {
    it('defaults to horizontal data-orientation and aria-orientation', () => {
      renderBasicSlider({ defaultValue: 50 })
      expect(screen.getByTestId('root').getAttribute('data-orientation')).toBe('horizontal')
      expect(screen.getByRole('slider').getAttribute('aria-orientation')).toBe('horizontal')
    })

    it('sets data-orientation="vertical" on all slider parts', () => {
      renderBasicSlider({ defaultValue: 50, orientation: 'vertical' })
      expect(screen.getByTestId('root').getAttribute('data-orientation')).toBe('vertical')
      expect(screen.getByTestId('label').getAttribute('data-orientation')).toBe('vertical')
      expect(screen.getByTestId('value').getAttribute('data-orientation')).toBe('vertical')
      expect(screen.getByTestId('control').getAttribute('data-orientation')).toBe('vertical')
      expect(screen.getByTestId('track').getAttribute('data-orientation')).toBe('vertical')
      expect(screen.getByTestId('indicator').getAttribute('data-orientation')).toBe('vertical')
      expect(screen.getByTestId('thumb').getAttribute('data-orientation')).toBe('vertical')
    })

    it('sets aria-orientation="vertical" on nested range inputs', () => {
      renderRangeSlider({ defaultValue: [20, 80], orientation: 'vertical' })
      const [low, high] = screen.getAllByRole('slider')
      expect(low!.getAttribute('aria-orientation')).toBe('vertical')
      expect(high!.getAttribute('aria-orientation')).toBe('vertical')
    })

    it('sets vertical single indicator styles (bottom: 0, height: X%)', () => {
      renderBasicSlider({ defaultValue: 35, orientation: 'vertical' })
      const indicator = screen.getByTestId('indicator')
      expect(indicator.style.position).toBe('absolute')
      expect(indicator.style.bottom).toBe('0px')
      expect(indicator.style.height).toBe('35%')
    })

    it('sets vertical range indicator styles (bottom: start%, height: diff%)', () => {
      renderRangeSlider({ defaultValue: [20, 75], orientation: 'vertical' })
      const indicator = screen.getByTestId('indicator')
      expect(indicator.style.position).toBe('absolute')
      expect(indicator.style.bottom).toBe('20%')
      expect(indicator.style.height).toBe('55%')
    })

    it('sets horizontal single indicator styles (inset-inline-start: 0, width: X%)', () => {
      renderBasicSlider({ defaultValue: 60, orientation: 'horizontal' })
      const indicator = screen.getByTestId('indicator')
      expect(indicator.style.position).toBe('relative')
      expect(indicator.style.insetInlineStart).toBe('0px')
      expect(indicator.style.width).toBe('60%')
    })

    it('sets horizontal range indicator styles (inset-inline-start: start%, width: diff%)', () => {
      renderRangeSlider({ defaultValue: [25, 75], orientation: 'horizontal' })
      const indicator = screen.getByTestId('indicator')
      expect(indicator.style.position).toBe('relative')
      expect(indicator.style.insetInlineStart).toBe('25%')
      expect(indicator.style.width).toBe('50%')
    })

    it('calculates pointer drag from bottom to top in vertical mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 20, orientation: 'vertical', onValueChange })

      const control = screen.getByTestId('control')
      mockRect(control, { top: 0, bottom: 100, height: 100, width: 20 })

      fireEvent.pointerDown(control, { button: 0, clientX: 10, clientY: 30, pointerType: 'mouse' })
      expect(onValueChange).toHaveBeenCalledWith(
        70,
        expect.objectContaining({ reason: 'track-press' }),
      )

      dispatchPointerEvent(document, 'pointermove', { clientX: 10, clientY: 10, buttons: 1 })
      expect(onValueChange).toHaveBeenLastCalledWith(
        90,
        expect.objectContaining({ reason: 'drag' }),
      )
      dispatchPointerEvent(document, 'pointerup', { clientX: 10, clientY: 10 })
    })

    it('handles ArrowUp and ArrowDown in vertical mode', () => {
      renderBasicSlider({ defaultValue: 50, orientation: 'vertical' })
      const input = screen.getByRole('slider') as HTMLInputElement

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(input.value).toBe('51')

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(input.value).toBe('50')
    })

    it('sets writing-mode on vertical thumb input in LTR and RTL', () => {
      render(() => (
        <>
          <DirectionProvider direction="ltr">
            <Slider.Root defaultValue={50} orientation="vertical">
              <Slider.Control>
                <Slider.Track>
                  <Slider.Thumb aria-label="ltr-v" />
                </Slider.Track>
              </Slider.Control>
            </Slider.Root>
          </DirectionProvider>
          <DirectionProvider direction="rtl">
            <Slider.Root defaultValue={50} orientation="vertical">
              <Slider.Control>
                <Slider.Track>
                  <Slider.Thumb aria-label="rtl-v" />
                </Slider.Track>
              </Slider.Control>
            </Slider.Root>
          </DirectionProvider>
        </>
      ))

      expect(screen.getByLabelText('ltr-v').style.writingMode).toBe('vertical-lr')
      expect(screen.getByLabelText('rtl-v').style.writingMode).toBe('vertical-rl')
    })
  })

  describe('prop: step', () => {
    it('defaults step to 1', () => {
      renderBasicSlider({ defaultValue: 50 })
      const input = screen.getByRole('slider') as HTMLInputElement
      expect(input.step).toBe('1')
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('51')
    })

    it('increments and decrements by custom integer step', () => {
      renderBasicSlider({ defaultValue: 50, step: 5 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('55')
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expect(input.value).toBe('50')
    })

    it('supports decimal step values without floating-point drift', () => {
      renderBasicSlider({ defaultValue: 0.25, min: 0, max: 1, step: 0.25 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('0.5')
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('0.75')
    })

    it('uses min as origin for step snapping during pointer interaction', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderBasicSlider({ defaultValue: 5, min: 5, max: 105, step: 10, onValueChange })

      const control = screen.getByTestId('control')
      mockRect(control, { left: 0, right: 100, width: 100 })

      // 32% of [5, 105] = 37 -> nearest step from origin 5 is 35
      fireEvent.pointerDown(control, { button: 0, clientX: 32, clientY: 10, pointerType: 'mouse' })
      expect(onValueChange).toHaveBeenCalledWith(35, expect.anything())
      dispatchPointerEvent(document, 'pointerup', { clientX: 32, clientY: 10 })
    })

    it('supports largeStep with Shift+ArrowUp and Shift+ArrowDown', () => {
      renderBasicSlider({ defaultValue: 50, step: 2, largeStep: 20 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true })
      expect(input.value).toBe('70')
      fireEvent.keyDown(input, { key: 'ArrowDown', shiftKey: true })
      expect(input.value).toBe('50')
    })

    it('supports largeStep with PageUp and PageDown', () => {
      renderBasicSlider({ defaultValue: 50, step: 1, largeStep: 25 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'PageUp' })
      expect(input.value).toBe('75')
      fireEvent.keyDown(input, { key: 'PageDown' })
      expect(input.value).toBe('50')
    })

    it('defaults largeStep to 10 when omitted', () => {
      renderBasicSlider({ defaultValue: 40 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'PageUp' })
      expect(input.value).toBe('50')
    })

    it('forwards step attribute to nested range input', () => {
      renderBasicSlider({ defaultValue: 10, step: 2.5 })
      expect((screen.getByRole('slider') as HTMLInputElement).step).toBe('2.5')
    })

    it('rounds off-step defaultValue on keyboard step', () => {
      renderBasicSlider({ defaultValue: 13, min: 0, max: 100, step: 10 })
      const input = screen.getByRole('slider') as HTMLInputElement
      // 13 rounds to 10, then + 10 = 20
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('20')
    })

    it('handles non-divisible range by clamping at max', () => {
      renderBasicSlider({ defaultValue: 9, min: 0, max: 10, step: 3 })
      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('10')
    })
  })

  describe('prop: validate', () => {
    it('validates slider value via Field.Root validate on form submit and shows Field.Error', () => {
      render(() => (
        <Form>
          <Field.Root
            name="level"
            validate={(val) => ((val as number) < 50 ? 'Must be at least 50' : null)}
          >
            <Slider.Root defaultValue={20} data-testid="root">
              <Slider.Control>
                <Slider.Track>
                  <Slider.Thumb />
                </Slider.Track>
              </Slider.Control>
            </Slider.Root>
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByText('Submit'))
      expect(screen.getByTestId('error').textContent).toBe('Must be at least 50')
      expect(screen.getByTestId('root').getAttribute('data-invalid')).toBe('')
    })

    it('clears Field.Error when slider value becomes valid', () => {
      render(() => (
        <Form>
          <Field.Root name="level" validate={(val) => ((val as number) < 50 ? 'Too low' : null)}>
            <Slider.Root defaultValue={49} data-testid="root">
              <Slider.Control>
                <Slider.Track>
                  <Slider.Thumb />
                </Slider.Track>
              </Slider.Control>
            </Slider.Root>
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByText('Submit'))
      expect(screen.getByTestId('error').textContent).toBe('Too low')

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(screen.queryByTestId('error')).toBeNull()
    })

    it('sets data-invalid on Slider.Root when Field validation fails', () => {
      render(() => (
        <Field.Root
          name="level"
          validationMode="onChange"
          validate={(val) => ((val as number) > 60 ? 'Too high' : null)}
        >
          <Slider.Root defaultValue={60} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ))

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(screen.getByTestId('root').getAttribute('data-invalid')).toBe('')
    })

    it('sets data-valid on Slider.Root when Field validation succeeds', () => {
      render(() => (
        <Field.Root
          name="level"
          validationMode="onChange"
          validate={(val) => ((val as number) > 80 ? 'Too high' : null)}
        >
          <Slider.Root defaultValue={40} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ))

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(screen.getByTestId('root').getAttribute('data-valid')).toBe('')
    })

    it('validates on blur when Field.Root validationMode="onBlur"', () => {
      const validate = vi.fn<(...args: Array<any>) => any>((val) =>
        (val as number) < 30 ? 'Below minimum' : null,
      )

      render(() => (
        <Field.Root name="level" validationMode="onBlur" validate={validate}>
          <Slider.Root defaultValue={15} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Field.Error data-testid="error" />
        </Field.Root>
      ))

      const input = screen.getByRole('slider')
      fireEvent.focus(input)
      fireEvent.blur(input)

      expect(validate).toHaveBeenCalledWith(15, expect.anything())
      expect(screen.getByTestId('error').textContent).toBe('Below minimum')
    })

    it('validates on change when Field.Root validationMode="onChange"', () => {
      const validate = vi.fn<(...args: Array<any>) => any>((val) =>
        (val as number) === 21 ? 'Avoid 21' : null,
      )

      render(() => (
        <Field.Root name="level" validationMode="onChange" validate={validate}>
          <Slider.Root defaultValue={20} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Field.Error data-testid="error" />
        </Field.Root>
      ))

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(validate).toHaveBeenCalledWith(21, expect.anything())
      expect(screen.getByTestId('error').textContent).toBe('Avoid 21')
    })

    it('passes range array value to Field.Root validate function', () => {
      const validate = vi.fn<(...args: Array<any>) => any>((val) => {
        const arr = val as Array<number>
        return arr[1]! - arr[0]! < 20 ? 'Range too narrow' : null
      })

      render(() => (
        <Field.Root name="range" validationMode="onChange" validate={validate}>
          <Slider.Root defaultValue={[30, 50]} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb index={0} />
                <Slider.Thumb index={1} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Field.Error data-testid="error" />
        </Field.Root>
      ))

      const [low] = screen.getAllByRole('slider')
      fireEvent.keyDown(low!, { key: 'ArrowRight' })
      expect(validate).toHaveBeenCalledWith([31, 50], expect.anything())
      expect(screen.getByTestId('error').textContent).toBe('Range too narrow')
    })

    it('clears Form server errors when slider value changes', () => {
      render(() => (
        <Form errors={{ volume: 'Server rejected volume' }}>
          <Field.Root name="volume">
            <Slider.Root defaultValue={50}>
              <Slider.Control>
                <Slider.Track>
                  <Slider.Thumb />
                </Slider.Track>
              </Slider.Control>
            </Slider.Root>
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('error').textContent).toBe('Server rejected volume')
      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(screen.queryByTestId('error')).toBeNull()
    })

    it('marks Field dirty and touched on slider interaction', () => {
      render(() => (
        <Form>
          <Field.Root name="brightness">
            <Field.Label>Brightness</Field.Label>
            <Slider.Root defaultValue={50} data-testid="root">
              <Slider.Control>
                <Slider.Track>
                  <Slider.Indicator />
                  <Slider.Thumb />
                </Slider.Track>
              </Slider.Control>
            </Slider.Root>
          </Field.Root>
        </Form>
      ))

      const root = screen.getByTestId('root')
      const input = screen.getByRole('slider')

      fireEvent.focus(input)
      expect(root.getAttribute('data-focused')).toBe('')

      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(root.getAttribute('data-dirty')).toBe('')
      expect(root.getAttribute('data-touched')).toBe('')

      fireEvent.blur(input)
      expect(root.hasAttribute('data-focused')).toBe(false)
    })

    it('supports async validate function on Field.Root', async () => {
      render(() => (
        <Field.Root
          name="asyncLevel"
          validationMode="onChange"
          validate={async (val) => ((val as number) > 50 ? 'Async error' : null)}
        >
          <Slider.Root defaultValue={50} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Field.Error data-testid="error" />
        </Field.Root>
      ))

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Async error')
      })
    })
  })

  describe('form, field, and RTL integration', () => {
    it('preserves uncontrolled single slider value on native form reset', () => {
      render(() => (
        <form data-testid="form">
          <Slider.Root defaultValue={30} name="volume">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))

      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('31')

      const form = screen.getByTestId('form') as HTMLFormElement
      form.reset()
      fireEvent(form, new Event('reset'))
      expect(input.value).toBe('31')
    })

    it('preserves uncontrolled range slider values on native form reset', () => {
      render(() => (
        <form data-testid="form">
          <Slider.Root defaultValue={[20, 80]} name="price">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb index={0} />
                <Slider.Thumb index={1} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))

      const [low, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      fireEvent.keyDown(low!, { key: 'PageUp' })
      fireEvent.keyDown(high!, { key: 'PageDown' })
      expect(low!.value).toBe('30')
      expect(high!.value).toBe('70')

      const form = screen.getByTestId('form') as HTMLFormElement
      form.reset()
      fireEvent(form, new Event('reset'))
      expect(low!.value).toBe('30')
      expect(high!.value).toBe('70')
    })

    it('cancels native form reset when onValueChange calls details.cancel()', () => {
      render(() => (
        <form data-testid="form">
          <Slider.Root
            defaultValue={30}
            name="volume"
            onValueChange={(_val, details) => {
              if (details.reason === 'none') {
                details.cancel()
              }
            }}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))

      const input = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input.value).toBe('31')

      const form = screen.getByTestId('form') as HTMLFormElement
      fireEvent(form, new Event('reset', { cancelable: true }))
      expect(input.value).toBe('31')
    })

    it('does not reset controlled slider on native form reset', () => {
      render(() => (
        <form data-testid="form">
          <Slider.Root value={60} name="volume">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))

      const form = screen.getByTestId('form') as HTMLFormElement
      fireEvent(form, new Event('reset'))
      expect((screen.getByRole('slider') as HTMLInputElement).value).toBe('60')
    })

    it('submits single slider value via FormData with name prop', () => {
      render(() => (
        <form data-testid="form">
          <Slider.Root defaultValue={42} name="volume">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))

      const data = new FormData(screen.getByTestId('form') as HTMLFormElement)
      expect(data.get('volume')).toBe('42')
    })

    it('submits range slider values via FormData with name prop', () => {
      render(() => (
        <form data-testid="form">
          <Slider.Root defaultValue={[15, 85]} name="range">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb index={0} />
                <Slider.Thumb index={1} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))

      const data = new FormData(screen.getByTestId('form') as HTMLFormElement)
      expect(data.getAll('range')).toEqual(['15', '85'])
    })

    it('inherits name prop from Field.Root when not set on Slider.Root', () => {
      render(() => (
        <Field.Root name="field-slider">
          <Slider.Root defaultValue={50}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ))

      expect((screen.getByRole('slider') as HTMLInputElement).name).toBe('field-slider')
    })

    it('associates Field.Label with Slider.Root via labelable context', () => {
      render(() => (
        <Field.Root>
          <Field.Label data-testid="field-label">Gain</Field.Label>
          <Slider.Root defaultValue={50} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ))

      const label = screen.getByTestId('field-label')
      expect(label.id).toBeTruthy()
      expect(screen.getByTestId('root').getAttribute('aria-labelledby')).toBe(label.id)
      expect(screen.getByRole('slider').getAttribute('aria-labelledby')).toBe(label.id)
    })

    it('clears dirty state when slider returns to initial value', () => {
      render(() => (
        <Field.Root name="brightness">
          <Slider.Root defaultValue={50} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      const input = screen.getByRole('slider')

      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(root.getAttribute('data-dirty')).toBe('')

      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expect(root.hasAttribute('data-dirty')).toBe(false)
    })

    it('associates slider input with external form via form prop', () => {
      render(() => (
        <>
          <form id="external-form" data-testid="form" />
          <Slider.Root defaultValue={33} name="ext" form="external-form">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </>
      ))

      const input = screen.getByRole('slider') as HTMLInputElement
      expect(input.getAttribute('form')).toBe('external-form')
    })

    it('handles RTL keyboard navigation for range sliders', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <Slider.Root defaultValue={[20, 80]}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb index={0} />
                <Slider.Thumb index={1} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </DirectionProvider>
      ))

      const [low, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      fireEvent.keyDown(low!, { key: 'ArrowLeft' })
      expect(low!.value).toBe('21')

      fireEvent.keyDown(high!, { key: 'ArrowRight' })
      expect(high!.value).toBe('79')
    })

    it('handles RTL pointer drag for range sliders', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <DirectionProvider direction="rtl">
          <Slider.Root defaultValue={[20, 80]} onValueChange={onValueChange}>
            <Slider.Control data-testid="control">
              <Slider.Track>
                <Slider.Thumb data-testid="thumb-0" index={0} />
                <Slider.Thumb data-testid="thumb-1" index={1} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </DirectionProvider>
      ))

      const control = screen.getByTestId('control')
      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      mockRect(control, { left: 0, right: 100, width: 100 })
      // In RTL: value 20 is at x=80, value 80 is at x=20
      mockRect(thumb0, { left: 75, right: 85, width: 10 })
      mockRect(thumb1, { left: 15, right: 25, width: 10 })

      fireEvent.pointerDown(thumb0, { button: 0, clientX: 80, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 60, clientY: 10, buttons: 1 })
      // In RTL, right(100) - 60 = 40
      expect(onValueChange).toHaveBeenCalledWith(
        [40, 80],
        expect.objectContaining({ reason: 'drag', activeThumbIndex: 0 }),
      )
      dispatchPointerEvent(document, 'pointerup', { clientX: 60, clientY: 10 })
    })

    it('updates data-orientation and indicator styles dynamically when orientation changes', () => {
      const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')
      render(() => (
        <Slider.Root defaultValue={50} orientation={orientation()} data-testid="root">
          <Slider.Control>
            <Slider.Track>
              <Slider.Indicator data-testid="indicator" />
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByTestId('root').getAttribute('data-orientation')).toBe('horizontal')
      expect(screen.getByTestId('indicator').style.width).toBe('50%')

      setOrientation('vertical')
      flush()
      expect(screen.getByTestId('root').getAttribute('data-orientation')).toBe('vertical')
      expect(screen.getByTestId('indicator').style.height).toBe('50%')
    })

    it('clamps current value dynamically when min or max props change', () => {
      const [maxVal, setMaxVal] = createSignal(100)
      render(() => (
        <Slider.Root defaultValue={80} min={0} max={maxVal()}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const input = screen.getByRole('slider') as HTMLInputElement
      expect(input.value).toBe('80')

      setMaxVal(60)
      flush()
      expect(input.value).toBe('60')
    })
  })
  describe('native edit rejection (E6)', () => {
    it('restores accepted native range value when change is canceled, controlled-ignored, or violates minStepsBetweenValues', () => {
      render(() => (
        <form data-testid="form">
          <Slider.Root
            name="canceled"
            defaultValue={30}
            onValueChange={(_val, details) => details.cancel()}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root name="controlled" value={30}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root name="ranged" defaultValue={[20, 30]} minStepsBetweenValues={10}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb index={0} />
                <Slider.Thumb index={1} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))

      const form = screen.getByTestId('form') as HTMLFormElement
      const sliders = screen.getAllByRole('slider') as Array<HTMLInputElement>
      const [canceledInput, controlledInput, rangeLowInput] = sliders

      canceledInput!.value = '75'
      fireEvent.change(canceledInput!)
      expect(canceledInput!.value).toBe('30')
      expect(canceledInput!.getAttribute('aria-valuenow')).toBe('30')

      controlledInput!.value = '75'
      fireEvent.change(controlledInput!)
      expect(controlledInput!.value).toBe('30')

      rangeLowInput!.value = '25'
      fireEvent.change(rangeLowInput!)
      expect(rangeLowInput!.value).toBe('20')

      const formData = new FormData(form)
      expect(formData.get('canceled')).toBe('30')
      expect(formData.get('controlled')).toBe('30')
      expect(formData.getAll('ranged')).toEqual(['20', '30'])
    })

    it('preserves same-task accepted FormData on 60 -> 82 native change for uncontrolled and controlled sliders (E6)', () => {
      const onUncontrolledChange = vi.fn<(val: number) => void>()
      const onUncontrolledCommit = vi.fn<(val: number) => void>()
      const [controlledVal, setControlledVal] = createSignal(60)
      const onControlledChange = vi.fn<(val: number) => void>((next) => setControlledVal(next))

      render(() => (
        <form data-testid="slider-same-task-form">
          <Slider.Root
            name="vol"
            defaultValue={60}
            onValueChange={onUncontrolledChange}
            onValueCommitted={onUncontrolledCommit}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root name="ctrlVol" value={controlledVal()} onValueChange={onControlledChange}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))

      const form = screen.getByTestId('slider-same-task-form') as HTMLFormElement
      const [uncontrolledInput, controlledInput] = screen.getAllByRole(
        'slider',
      ) as Array<HTMLInputElement>

      // Same task (before flush!): FormData must reflect accepted 82, not stale 60
      uncontrolledInput!.value = '82'
      fireEvent.change(uncontrolledInput!)
      expect(uncontrolledInput!.value).toBe('82')
      expect(new FormData(form).get('vol')).toBe('82')
      expect(onUncontrolledChange).toHaveBeenCalledTimes(1)
      expect(onUncontrolledCommit).toHaveBeenCalledTimes(1)

      controlledInput!.value = '82'
      fireEvent.change(controlledInput!)
      expect(controlledInput!.value).toBe('82')
      expect(new FormData(form).get('ctrlVol')).toBe('82')
      expect(onControlledChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('audit regressions (E10)', () => {
    it('preserves scheduled rAF thumb focus on quick pointer release, and resets thumb input margin', () => {
      let rafCb: FrameRequestCallback | undefined
      const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
        rafCb = cb
        return 42
      })
      const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})

      try {
        const { container } = render(() => (
          <Slider.Root defaultValue={30}>
            <Slider.Control data-testid="control">
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        ))

        const control = screen.getByTestId('control')
        mockRect(control, { left: 0, right: 100, width: 100 })
        const input = container.querySelector('input[type="range"]') as HTMLInputElement
        expect(input.style.margin).toBe('0px')

        fireEvent.pointerDown(control, { clientX: 50, clientY: 10, button: 0, pointerId: 1 })
        document.dispatchEvent(
          new PointerEvent('pointerup', { clientX: 50, clientY: 10, pointerId: 1 }),
        )
        expect(cancelSpy).not.toHaveBeenCalled()
        expect(rafCb).toBeDefined()

        rafCb!(16)
        expect(document.activeElement).toBe(input)
        // Arrow key right after focus advances slider
        fireEvent.keyDown(input, { key: 'ArrowRight' })
        flush()
        expect(Number(input.value)).toBeGreaterThan(50)
      } finally {
        rafSpy.mockRestore()
        cancelSpy.mockRestore()
      }
    })

    it('cancels queued rAF thumb focus on pointercancel and touchcancel before rAF fires (E10)', () => {
      let rafCb: FrameRequestCallback | undefined
      let canceledId: number | undefined
      const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
        rafCb = cb
        return 77
      })
      const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
        canceledId = id
        rafCb = undefined
      })

      try {
        const { container } = render(() => (
          <div>
            <button type="button" data-testid="other">
              Other
            </button>
            <Slider.Root defaultValue={30}>
              <Slider.Control data-testid="control">
                <Slider.Track>
                  <Slider.Thumb />
                </Slider.Track>
              </Slider.Control>
            </Slider.Root>
          </div>
        ))

        const other = screen.getByTestId('other') as HTMLButtonElement
        const control = screen.getByTestId('control')
        mockRect(control, { left: 0, right: 100, width: 100 })
        const input = container.querySelector('input[type="range"]') as HTMLInputElement

        // 1) pointercancel before rAF cancels queued focus
        other.focus()
        fireEvent.pointerDown(control, { clientX: 50, clientY: 10, button: 0, pointerId: 2 })
        expect(rafCb).toBeDefined()
        document.dispatchEvent(
          new PointerEvent('pointercancel', { clientX: 50, clientY: 10, pointerId: 2 }),
        )
        expect(cancelSpy).toHaveBeenCalledWith(77)
        expect(canceledId).toBe(77)
        expect(document.activeElement).toBe(other)
        expect(document.activeElement).not.toBe(input)

        // 2) touchcancel before rAF cancels queued focus
        cancelSpy.mockClear()
        other.focus()
        fireEvent.pointerDown(control, {
          clientX: 40,
          clientY: 10,
          button: 0,
          pointerId: 3,
          pointerType: 'touch',
        })
        const touchStart = new Event('touchstart', { bubbles: true })
        Object.defineProperty(touchStart, 'changedTouches', {
          value: [{ identifier: 1, clientX: 40, clientY: 10 }],
        })
        control.dispatchEvent(touchStart)
        const touchCancel = new Event('touchcancel', { bubbles: true })
        Object.defineProperty(touchCancel, 'changedTouches', {
          value: [{ identifier: 1, clientX: 40, clientY: 10 }],
        })
        document.dispatchEvent(touchCancel)
        // Also test pointercancel while touchId is active
        fireEvent.pointerDown(control, {
          clientX: 40,
          clientY: 10,
          button: 0,
          pointerId: 4,
          pointerType: 'touch',
        })
        document.dispatchEvent(
          new PointerEvent('pointercancel', { clientX: 40, clientY: 10, pointerId: 4 }),
        )
        expect(cancelSpy).toHaveBeenCalled()
        expect(document.activeElement).toBe(other)
      } finally {
        rafSpy.mockRestore()
        cancelSpy.mockRestore()
      }
    })

    it('forwards Field aria-invalid and Field.Description/Error aria-describedby to range input', () => {
      const { container } = render(() => (
        <Field.Root invalid>
          <Field.Description id="slider-desc">Pick volume</Field.Description>
          <Slider.Root defaultValue={20}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb aria-describedby="custom-desc" />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Field.Error id="slider-err" match>
            Invalid value
          </Field.Error>
        </Field.Root>
      ))
      flush()

      const input = container.querySelector('input[type="range"]') as HTMLInputElement
      expect(input.getAttribute('aria-invalid')).toBe('true')
      const describedBy = input.getAttribute('aria-describedby') ?? ''
      expect(describedBy).toContain('custom-desc')
      expect(describedBy).toContain('slider-desc')
      expect(describedBy).toContain('slider-err')
    })
  })

  describe('raw dispatchEvent immediate FormData and pointerId gating (E6/E10)', () => {
    it('preserves immediate FormData before flush on raw dispatchEvent for single/range uncontrolled and controlled sliders while restoring on cancel/ignore/minDistance/readOnly (E6)', () => {
      const [ctrlSingle, setCtrlSingle] = createSignal(60)
      const [normSingle, setNormSingle] = createSignal(60)
      const [ctrlRange, setCtrlRange] = createSignal<Array<number>>([20, 60])

      render(() => (
        <form data-testid="raw-slider-form">
          <Slider.Root name="uSingle" defaultValue={60}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root
            name="cSingle"
            value={ctrlSingle()}
            onValueChange={(next) => setCtrlSingle(next)}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root name="uRange" defaultValue={[20, 60]} minStepsBetweenValues={10}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb index={0} />
                <Slider.Thumb index={1} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root
            name="cRange"
            value={ctrlRange()}
            onValueChange={(next) => setCtrlRange(next as Array<number>)}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb index={0} />
                <Slider.Thumb index={1} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root name="roSingle" defaultValue={60} readOnly>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root
            name="cancelSingle"
            value={60}
            onValueChange={(_, details) => details.cancel()}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root name="ignoreSingle" value={60} onValueChange={() => {}}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <Slider.Root
            name="normSingle"
            value={normSingle()}
            onValueChange={(next) => setNormSingle(next === 82 ? 80 : next)}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))
      flush()

      const form = screen.getByTestId('raw-slider-form') as HTMLFormElement
      const byName = (name: string) =>
        Array.from(form.querySelectorAll<HTMLInputElement>(`input[type="range"][name="${name}"]`))

      // Raw dispatchEvent BEFORE any flush: accepted single & range (uncontrolled + controlled)
      const uSingle = byName('uSingle')[0]!
      uSingle.value = '82'
      uSingle.dispatchEvent(new Event('change', { bubbles: true }))
      expect(new FormData(form).get('uSingle')).toBe('82')

      const cSingle = byName('cSingle')[0]!
      cSingle.value = '82'
      cSingle.dispatchEvent(new Event('change', { bubbles: true }))
      expect(new FormData(form).get('cSingle')).toBe('82')

      const uRangeThumbs = byName('uRange')
      uRangeThumbs[1]!.value = '82'
      uRangeThumbs[1]!.dispatchEvent(new Event('change', { bubbles: true }))
      expect(new FormData(form).getAll('uRange')).toEqual(['20', '82'])

      // Min distance violation on uRange restores immediately before flush
      uRangeThumbs[0]!.value = '78'
      uRangeThumbs[0]!.dispatchEvent(new Event('change', { bubbles: true }))
      expect(new FormData(form).getAll('uRange')).toEqual(['20', '82'])

      const cRangeThumbs = byName('cRange')
      cRangeThumbs[1]!.value = '82'
      cRangeThumbs[1]!.dispatchEvent(new Event('change', { bubbles: true }))
      expect(new FormData(form).getAll('cRange')).toEqual(['20', '82'])

      // ReadOnly and canceled restore immediately before flush
      const roSingle = byName('roSingle')[0]!
      roSingle.value = '82'
      roSingle.dispatchEvent(new Event('change', { bubbles: true }))
      expect(new FormData(form).get('roSingle')).toBe('60')

      const cancelSingle = byName('cancelSingle')[0]!
      cancelSingle.value = '82'
      cancelSingle.dispatchEvent(new Event('change', { bubbles: true }))
      expect(new FormData(form).get('cancelSingle')).toBe('60')

      // Ignored controlled restores immediately BEFORE any flush (no optimistic proposal)
      const ignoreSingle = byName('ignoreSingle')[0]!
      ignoreSingle.value = '82'
      ignoreSingle.dispatchEvent(new Event('change', { bubbles: true }))
      expect(ignoreSingle.value).toBe('60')
      expect(new FormData(form).get('ignoreSingle')).toBe('60')

      // Sync normalized controlled (82 -> 80) reflects 80 immediately BEFORE any flush
      const normSlider = byName('normSingle')[0]!
      normSlider.value = '82'
      normSlider.dispatchEvent(new Event('change', { bubbles: true }))
      expect(normSlider.value).toBe('80')
      expect(new FormData(form).get('normSingle')).toBe('80')

      flush()
      expect(new FormData(form).get('ignoreSingle')).toBe('60')
      expect(new FormData(form).get('normSingle')).toBe('80')
      expect(new FormData(form).get('uSingle')).toBe('82')
      expect(new FormData(form).get('cSingle')).toBe('82')
      expect(new FormData(form).getAll('uRange')).toEqual(['20', '82'])
      expect(new FormData(form).getAll('cRange')).toEqual(['20', '82'])
    })

    it('ignores unrelated pointercancel/pointerup pointerId without aborting active Slider focus or consuming listeners (E10)', () => {
      let rafCb: FrameRequestCallback | undefined
      const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
        rafCb = cb
        return 91
      })
      const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
        rafCb = undefined
      })

      try {
        const { container } = render(() => (
          <div>
            <button type="button" data-testid="other-btn">
              Other
            </button>
            <Slider.Root defaultValue={30}>
              <Slider.Control data-testid="gated-control">
                <Slider.Track>
                  <Slider.Thumb />
                </Slider.Track>
              </Slider.Control>
            </Slider.Root>
          </div>
        ))

        const other = screen.getByTestId('other-btn') as HTMLButtonElement
        const control = screen.getByTestId('gated-control')
        mockRect(control, { left: 0, right: 100, width: 100 })
        const input = container.querySelector('input[type="range"]') as HTMLInputElement

        // Start active gesture with pointerId: 1
        other.focus()
        fireEvent.pointerDown(control, { clientX: 50, clientY: 10, button: 0, pointerId: 1 })
        expect(rafCb).toBeDefined()

        // Unrelated pointerId: 17 pointercancel and pointerup must NOT abort id1 focus or consume listeners
        document.dispatchEvent(
          new PointerEvent('pointercancel', { clientX: 50, clientY: 10, pointerId: 17 }),
        )
        document.dispatchEvent(
          new PointerEvent('pointerup', { clientX: 50, clientY: 10, pointerId: 17 }),
        )
        expect(cancelSpy).not.toHaveBeenCalled()
        expect(rafCb).toBeDefined()

        // Subsequent real pointerId: 1 pointercancel STILL cancels focus (listener was NOT consumed!)
        document.dispatchEvent(
          new PointerEvent('pointercancel', { clientX: 50, clientY: 10, pointerId: 1 }),
        )
        expect(cancelSpy).toHaveBeenCalledWith(91)
        expect(document.activeElement).toBe(other)

        // Negative control: unrelated id17 pointercancel followed by rAF still focuses id1 thumb and id1 pointerup ends drag
        cancelSpy.mockClear()
        fireEvent.pointerDown(control, { clientX: 60, clientY: 10, button: 0, pointerId: 1 })
        document.dispatchEvent(
          new PointerEvent('pointercancel', { clientX: 60, clientY: 10, pointerId: 17 }),
        )
        expect(cancelSpy).not.toHaveBeenCalled()
        rafCb!(16)
        expect(document.activeElement).toBe(input)
        document.dispatchEvent(
          new PointerEvent('pointerup', { clientX: 60, clientY: 10, pointerId: 1 }),
        )
        flush()
        expect(control.hasAttribute('data-dragging')).toBe(false)
      } finally {
        rafSpy.mockRestore()
        cancelSpy.mockRestore()
      }
    })

    it('finalizes normalized controlled native value before onValueCommitted requestSubmit without changing proposal argument', () => {
      const [val, setVal] = createSignal(60)
      const committedArgs: Array<number> = []
      const submittedValues: Array<FormDataEntryValue | null> = []
      let formEl!: HTMLFormElement

      render(() => (
        <form
          ref={formEl}
          onSubmit={(e) => {
            e.preventDefault()
            submittedValues.push(new FormData(e.currentTarget).get('norm'))
          }}
        >
          <Slider.Root
            name="norm"
            value={val()}
            onValueChange={(next) => setVal(next === 82 ? 81 : next)}
            onValueCommitted={(proposed) => {
              committedArgs.push(proposed)
              formEl.requestSubmit()
            }}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </form>
      ))
      flush()

      const input = formEl.querySelector('input[type="range"]') as HTMLInputElement
      input.value = '82'
      input.dispatchEvent(new Event('change', { bubbles: true }))

      expect(committedArgs).toEqual([82])
      expect(submittedValues).toEqual(['81'])
      expect(input.value).toBe('81')
    })

    it('does not throw FLUSH_IN_ACTION when a Solid generator action dispatches a controlled Slider native change and preserves action pending semantics', async () => {
      const [val, setVal] = createSignal(60)
      let releaseAction!: () => void
      const gate = new Promise<void>((resolve) => {
        releaseAction = resolve
      })
      let inputEl!: HTMLInputElement
      let actionError: unknown

      const triggerSliderAction = action(function* () {
        inputEl.value = '82'
        inputEl.dispatchEvent(new Event('change', { bubbles: true }))
        yield gate
      })

      render(() => (
        <div>
          <span data-testid="slider-pending">{String(isPending(() => val()))}</span>
          <span data-testid="slider-val">{val()}</span>
          <button
            type="button"
            data-testid="slider-action-btn"
            onClick={() => {
              void triggerSliderAction().catch((error) => {
                actionError = error
              })
            }}
          >
            Run
          </button>
          <Slider.Root
            name="actSlider"
            value={val()}
            onValueChange={(next) => setVal(next === 82 ? 81 : next)}
          >
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb inputRef={(el) => (inputEl = el)} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </div>
      ))
      flush()

      fireEvent.click(screen.getByTestId('slider-action-btn'))
      await Promise.resolve()
      flush()

      expect(actionError).toBeUndefined()
      expect(screen.getByTestId('slider-pending').textContent).toBe('true')
      expect(screen.getByTestId('slider-val').textContent).toBe('60')

      releaseAction()
      await gate
      await Promise.resolve()
      flush()

      expect(actionError).toBeUndefined()
      expect(screen.getByTestId('slider-pending').textContent).toBe('false')
      expect(screen.getByTestId('slider-val').textContent).toBe('81')
      expect(inputEl.value).toBe('81')
    })
  })
})
