import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { CSPProvider } from '../../csp-provider'
import { DirectionProvider } from '../../direction-provider'
import { Field } from '../../field'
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
  type: 'pointermove' | 'pointerup',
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

describe('<Slider.Thumb />', () => {
  describe('aria and attributes', () => {
    it('renders thumb with data-index and nested range input with ARIA attributes', () => {
      render(() => (
        <Slider.Root defaultValue={[25, 75]} min={0} max={100}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Indicator />
              <Slider.Thumb
                data-testid="thumb-0"
                index={0}
                getAriaLabel={(i) => `Thumb ${i}`}
                getAriaValueText={(formatted, _val, i) => `${formatted} (${i})`}
              />
              <Slider.Thumb data-testid="thumb-1" index={1} getAriaLabel={(i) => `Thumb ${i}`} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByTestId('thumb-0').getAttribute('data-index')).toBe('0')
      expect(screen.getByTestId('thumb-1').getAttribute('data-index')).toBe('1')

      const sliders = screen.getAllByRole('slider')
      expect(sliders[0]!.getAttribute('aria-label')).toBe('Thumb 0')
      expect(sliders[0]!.getAttribute('aria-valuetext')).toBe('25 (0)')
      expect(sliders[1]!.getAttribute('aria-label')).toBe('Thumb 1')
      expect(sliders[1]!.getAttribute('aria-valuetext')).toBe('75 end range')
    })

    it('forwards aria-label, aria-labelledby, aria-describedby, and aria-valuetext to nested input', () => {
      render(() => (
        <Slider.Root defaultValue={40}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb
                data-testid="thumb"
                aria-label="Volume level"
                aria-labelledby="custom-label"
                aria-describedby="custom-desc"
                aria-valuetext="40 percent"
              />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumb = screen.getByTestId('thumb')
      const input = screen.getByRole('slider')
      expect(thumb.hasAttribute('aria-label')).toBe(false)
      expect(input.getAttribute('aria-label')).toBe('Volume level')
      expect(input.getAttribute('aria-labelledby')).toBe('custom-label')
      expect(input.getAttribute('aria-describedby')).toBe('custom-desc')
      expect(input.getAttribute('aria-valuetext')).toBe('40 percent')
    })

    it('prefers getAriaValueText over aria-valuetext', () => {
      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb
                aria-valuetext="ignored"
                getAriaValueText={(formatted, val) => `Custom ${formatted} (${val})`}
              />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('Custom 50 (50)')
    })

    it('sets default formatted aria-valuetext when format prop is provided on single slider', () => {
      render(() => (
        <Slider.Root
          defaultValue={0.5}
          min={0}
          max={1}
          step={0.1}
          locale="en-US"
          format={{ style: 'percent' }}
        >
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('50%')
    })

    it('sets start/end range default aria-valuetext for two-thumb range sliders', () => {
      render(() => (
        <Slider.Root defaultValue={[10, 90]}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb index={0} />
              <Slider.Thumb index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const [first, second] = screen.getAllByRole('slider')
      expect(first!.getAttribute('aria-valuetext')).toBe('10 start range')
      expect(second!.getAttribute('aria-valuetext')).toBe('90 end range')
    })

    it('sets aria-orientation and aria-valuenow on nested input', () => {
      render(() => (
        <Slider.Root defaultValue={33} orientation="vertical">
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const input = screen.getByRole('slider')
      expect(input.getAttribute('aria-orientation')).toBe('vertical')
      expect(input.getAttribute('aria-valuenow')).toBe('33')
    })

    it('auto-assigns thumb indices in DOM order when index prop is omitted', () => {
      render(() => (
        <Slider.Root defaultValue={[15, 45, 85]}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="t0" />
              <Slider.Thumb data-testid="t1" />
              <Slider.Thumb data-testid="t2" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByTestId('t0').getAttribute('data-index')).toBe('0')
      expect(screen.getByTestId('t1').getAttribute('data-index')).toBe('1')
      expect(screen.getByTestId('t2').getAttribute('data-index')).toBe('2')

      const sliders = screen.getAllByRole('slider') as Array<HTMLInputElement>
      expect(sliders[0]!.value).toBe('15')
      expect(sliders[1]!.value).toBe('45')
      expect(sliders[2]!.value).toBe('85')
    })

    it('sets aria-invalid on input when Field is invalid and thumb is not disabled', () => {
      render(() => (
        <Field.Root invalid>
          <Slider.Root defaultValue={50}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ))

      expect(screen.getByRole('slider').getAttribute('aria-invalid')).toBe('true')
    })

    it('omits aria-invalid when thumb is disabled even if Field is invalid', () => {
      render(() => (
        <Field.Root invalid>
          <Slider.Root defaultValue={50}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb disabled />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ))

      expect(screen.getByRole('slider').hasAttribute('aria-invalid')).toBe(false)
    })

    it('forwards name and form attributes from Slider.Root to nested input', () => {
      render(() => (
        <Slider.Root defaultValue={50} name="gain" form="audio-form">
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const input = screen.getByRole('slider') as HTMLInputElement
      expect(input.name).toBe('gain')
      expect(input.getAttribute('form')).toBe('audio-form')
    })
  })

  describe('keyboard navigation', () => {
    it('does not commit NaN when more thumbs are rendered than values', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Slider.Root
          defaultValue={[10, 20]}
          onValueChange={onValueChange}
          onValueCommitted={onValueCommitted}
        >
          <Slider.Control>
            <Slider.Thumb />
            <Slider.Thumb />
            <Slider.Thumb />
          </Slider.Control>
        </Slider.Root>
      ))

      const extraThumb = screen.getAllByRole('slider')[2]!
      extraThumb.focus()
      for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End', 'PageUp']) {
        fireEvent.keyDown(extraThumb, { key })
      }

      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('handles Arrow, Shift+Arrow, PageUp/PageDown, Home/End, and minStepsBetweenValues', () => {
      render(() => (
        <Slider.Root defaultValue={[30, 60]} step={5} largeStep={15} minStepsBetweenValues={2}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Indicator />
              <Slider.Thumb index={0} />
              <Slider.Thumb index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const [low, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>

      fireEvent.keyDown(low!, { key: 'ArrowRight' })
      expect(low!.value).toBe('35')

      fireEvent.keyDown(low!, { key: 'PageUp' })
      expect(low!.value).toBe('50')

      // Blocked by minStepsBetweenValues=2 (min gap = 10, high=60 => max low=50)
      fireEvent.keyDown(low!, { key: 'ArrowRight' })
      expect(low!.value).toBe('50')

      // Home jumps to min (0)
      fireEvent.keyDown(low!, { key: 'Home' })
      expect(low!.value).toBe('0')

      // End on low thumb jumps to high - step * minStepsBetweenValues = 50
      fireEvent.keyDown(low!, { key: 'End' })
      expect(low!.value).toBe('50')

      // Shift + ArrowUp on high thumb uses largeStep (15)
      fireEvent.keyDown(high!, { key: 'ArrowUp', shiftKey: true })
      expect(high!.value).toBe('75')
    })

    it('mirrors ArrowLeft and ArrowRight in RTL direction', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <Slider.Root defaultValue={50}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </DirectionProvider>
      ))

      const slider = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(slider, { key: 'ArrowLeft' })
      expect(slider.value).toBe('51')

      fireEvent.keyDown(slider, { key: 'ArrowRight' })
      expect(slider.value).toBe('50')
    })

    it('keeps ArrowUp increasing and ArrowDown decreasing in RTL direction', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <Slider.Root defaultValue={50}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </DirectionProvider>
      ))

      const slider = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(slider, { key: 'ArrowUp' })
      expect(slider.value).toBe('51')

      fireEvent.keyDown(slider, { key: 'ArrowDown' })
      expect(slider.value).toBe('50')
    })

    it('handles PageDown and Shift+ArrowDown with largeStep', () => {
      render(() => (
        <Slider.Root defaultValue={50} step={2} largeStep={10}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const slider = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(slider, { key: 'PageDown' })
      expect(slider.value).toBe('40')

      fireEvent.keyDown(slider, { key: 'ArrowDown', shiftKey: true })
      expect(slider.value).toBe('30')
    })

    it('clamps keyboard increments and decrements to min and max', () => {
      render(() => (
        <Slider.Root defaultValue={95} min={0} max={100} largeStep={20}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const slider = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(slider, { key: 'PageUp' })
      expect(slider.value).toBe('100')

      fireEvent.keyDown(slider, { key: 'Home' })
      expect(slider.value).toBe('0')

      fireEvent.keyDown(slider, { key: 'ArrowDown' })
      expect(slider.value).toBe('0')
    })

    it('handles Home on upper range thumb without crossing lower thumb', () => {
      render(() => (
        <Slider.Root defaultValue={[30, 80]} step={5} minStepsBetweenValues={2}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb index={0} />
              <Slider.Thumb index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const [, high] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      fireEvent.keyDown(high!, { key: 'Home' })
      expect(high!.value).toBe('40')
    })

    it('preserves decimal precision when stepping with fractional steps', () => {
      render(() => (
        <Slider.Root defaultValue={0.1} min={0} max={1} step={0.1}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const slider = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(slider, { key: 'ArrowRight' })
      expect(slider.value).toBe('0.2')

      fireEvent.keyDown(slider, { key: 'ArrowRight' })
      expect(slider.value).toBe('0.3')
    })

    it('stops propagation of composite navigation keys so parent listeners do not see them', () => {
      const onParentKeyDown = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div onKeyDown={onParentKeyDown}>
          <Slider.Root defaultValue={50}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </div>
      ))

      const slider = screen.getByRole('slider')
      fireEvent.keyDown(slider, { key: 'ArrowRight' })
      fireEvent.keyDown(slider, { key: 'Home' })
      fireEvent.keyDown(slider, { key: 'End' })
      expect(onParentKeyDown).not.toHaveBeenCalled()
    })

    it('ignores unrelated keys without changing value or preventing default', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root defaultValue={50} onValueChange={onValueChange}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const slider = screen.getByRole('slider')
      const evt = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })
      slider.dispatchEvent(evt)
      expect(evt.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('ignores keyboard events when thumb is individually disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root defaultValue={[20, 80]} onValueChange={onValueChange}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb index={0} disabled />
              <Slider.Thumb index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const [first, second] = screen.getAllByRole('slider') as Array<HTMLInputElement>
      expect(first!.disabled).toBe(true)
      expect(second!.disabled).toBe(false)

      fireEvent.keyDown(first!, { key: 'ArrowRight' })
      expect(onValueChange).not.toHaveBeenCalled()

      fireEvent.keyDown(second!, { key: 'ArrowLeft' })
      expect(onValueChange).toHaveBeenCalledWith([20, 79], expect.anything())
    })

    it('handles native range input change events', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const onValueCommitted = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root
          defaultValue={20}
          onValueChange={onValueChange}
          onValueCommitted={onValueCommitted}
        >
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const slider = screen.getByRole('slider') as HTMLInputElement
      slider.value = '64'
      fireEvent.change(slider)
      expect(onValueChange).toHaveBeenCalledWith(
        64,
        expect.objectContaining({ reason: 'input-change', activeThumbIndex: 0 }),
      )
      expect(onValueCommitted).toHaveBeenCalledWith(
        64,
        expect.objectContaining({ reason: 'input-change' }),
      )
    })
  })

  describe('focus, z-index, and styling', () => {
    it('elevates z-index of active thumb and remembers last used thumb in range slider', () => {
      render(() => (
        <Slider.Root defaultValue={[20, 80]}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="thumb-0" index={0} />
              <Slider.Thumb data-testid="thumb-1" index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      const [input0, input1] = screen.getAllByRole('slider')

      fireEvent.focus(input0!)
      expect(thumb0.style.zIndex).toBe('2')

      fireEvent.blur(input0!, { relatedTarget: null })
      expect(thumb0.style.zIndex).toBe('1')

      fireEvent.focus(input1!)
      expect(thumb1.style.zIndex).toBe('2')
      expect(thumb0.style.zIndex).toBe('')
    })

    it('sets z-index 1 on focused single thumb and clears on blur', () => {
      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="thumb" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumb = screen.getByTestId('thumb')
      const input = screen.getByRole('slider')

      expect(thumb.style.zIndex).toBe('')
      fireEvent.focus(input)
      expect(thumb.style.zIndex).toBe('1')
      fireEvent.blur(input)
      expect(thumb.style.zIndex).toBe('')
    })

    it('calls user onFocus and onBlur handlers on nested input', () => {
      const onFocus = vi.fn<(...args: Array<any>) => any>()
      const onBlur = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb onFocus={onFocus} onBlur={onBlur} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const input = screen.getByRole('slider')
      fireEvent.focus(input)
      fireEvent.blur(input)
      expect(onFocus).toHaveBeenCalledTimes(1)
      expect(onBlur).toHaveBeenCalledTimes(1)
    })

    it('keeps field focused when moving focus directly between thumbs of a range slider', () => {
      render(() => (
        <Field.Root>
          <Slider.Root defaultValue={[20, 80]} data-testid="root">
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb index={0} />
                <Slider.Thumb index={1} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ))

      const root = screen.getByTestId('root')
      const [input0, input1] = screen.getAllByRole('slider')

      fireEvent.focus(input0!)
      expect(root.getAttribute('data-focused')).toBe('')

      fireEvent.blur(input0!, { relatedTarget: input1 })
      expect(root.getAttribute('data-focused')).toBe('')
      expect(root.hasAttribute('data-touched')).toBe(false)
    })

    it('positions thumb with inset-inline-start in horizontal LTR and RTL', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <Slider.Root defaultValue={25}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb data-testid="thumb" />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </DirectionProvider>
      ))

      const thumb = screen.getByTestId('thumb')
      expect(thumb.style.insetInlineStart).toBe('25%')
      expect(thumb.style.top).toBe('50%')
      expect(thumb.style.translate).toBe('50% -50%')
    })

    it('positions thumb with bottom and left in vertical orientation', () => {
      render(() => (
        <Slider.Root defaultValue={40} orientation="vertical">
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="thumb" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumb = screen.getByTestId('thumb')
      expect(thumb.style.bottom).toBe('40%')
      expect(thumb.style.left).toBe('50%')
      expect(thumb.style.translate).toBe('-50% 50%')
    })

    it('merges user style object and string with computed positioning styles', () => {
      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="thumb-obj" style={{ background: 'red' }} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumbObj = screen.getByTestId('thumb-obj')
      expect(thumbObj.style.position).toBe('absolute')
      expect(thumbObj.style.background).toBe('red')
    })

    it('supports render prop and function class/style on Slider.Thumb', () => {
      render(() => (
        <Slider.Root defaultValue={50} disabled>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb
                data-testid="thumb"
                render={(props, state) => (
                  <span {...props} data-custom-disabled={String(state.disabled)} />
                )}
                class={(state) => (state.disabled ? 'thumb-disabled' : 'thumb-enabled')}
                style={(state) => ({ opacity: state.disabled ? '0.4' : '1' })}
              />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumb = screen.getByTestId('thumb')
      expect(thumb.tagName).toBe('SPAN')
      expect(thumb.getAttribute('data-custom-disabled')).toBe('true')
      expect(thumb.className).toBe('thumb-disabled')
      expect(thumb.style.opacity).toBe('0.4')
    })
  })

  describe('prop: children', () => {
    it('renders custom children inside the thumb alongside the nested range input', () => {
      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="thumb">
                <span data-testid="grip">|||</span>
              </Slider.Thumb>
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumb = screen.getByTestId('thumb')
      expect(screen.getByTestId('grip').textContent).toBe('|||')
      expect(thumb.contains(screen.getByRole('slider'))).toBe(true)
    })

    it('renders reactive children inside the thumb when value changes', () => {
      const [val, setVal] = createSignal(25)

      render(() => (
        <Slider.Root value={val()} onValueChange={(v) => setVal(v as number)}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb>
                <span data-testid="badge">{val()}</span>
              </Slider.Thumb>
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByTestId('badge').textContent).toBe('25')
      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(screen.getByTestId('badge').textContent).toBe('26')
    })

    it('supports children in range slider thumbs independently', () => {
      render(() => (
        <Slider.Root defaultValue={[20, 80]}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb index={0}>
                <span data-testid="low-label">Min</span>
              </Slider.Thumb>
              <Slider.Thumb index={1}>
                <span data-testid="high-label">Max</span>
              </Slider.Thumb>
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByTestId('low-label').textContent).toBe('Min')
      expect(screen.getByTestId('high-label').textContent).toBe('Max')
      expect(screen.getAllByRole('slider')).toHaveLength(2)
    })
  })

  describe('prop: inputRef', () => {
    it('forwards callback ref to the nested range input element', () => {
      let capturedInput: HTMLInputElement | undefined

      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb
                inputRef={(el) => {
                  capturedInput = el
                }}
              />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(capturedInput).toBeInstanceOf(HTMLInputElement)
      expect(capturedInput?.type).toBe('range')
      expect(capturedInput).toBe(screen.getByRole('slider'))
    })

    it('allows focusing the nested input programmatically via inputRef', () => {
      let capturedInput: HTMLInputElement | undefined

      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb
                inputRef={(el) => {
                  capturedInput = el
                }}
              />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      capturedInput?.focus()
      expect(document.activeElement).toBe(capturedInput)
    })

    it('provides separate inputRefs for each thumb in a range slider', () => {
      let input0: HTMLInputElement | undefined
      let input1: HTMLInputElement | undefined

      render(() => (
        <Slider.Root defaultValue={[25, 75]}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb
                index={0}
                inputRef={(el) => {
                  input0 = el
                }}
              />
              <Slider.Thumb
                index={1}
                inputRef={(el) => {
                  input1 = el
                }}
              />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(input0?.value).toBe('25')
      expect(input1?.value).toBe('75')
      expect(input0).not.toBe(input1)
    })
  })

  describe('prop: onKeyDown', () => {
    it('invokes user onKeyDown handler on nested input', () => {
      const onKeyDown = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb onKeyDown={onKeyDown} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
      expect(onKeyDown).toHaveBeenCalledTimes(1)
    })

    it('skips slider keyboard update when user onKeyDown calls preventDefault', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root defaultValue={50} onValueChange={onValueChange}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb
                onKeyDown={(event) => {
                  event.preventDefault()
                }}
              />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const slider = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(slider, { key: 'ArrowRight' })
      expect(slider.value).toBe('50')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('continues updating slider value when user onKeyDown does not call preventDefault', () => {
      const keys: Array<string> = []

      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb
                onKeyDown={(event) => {
                  keys.push(event.key)
                }}
              />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const slider = screen.getByRole('slider') as HTMLInputElement
      fireEvent.keyDown(slider, { key: 'ArrowRight' })
      expect(keys).toEqual(['ArrowRight'])
      expect(slider.value).toBe('51')
    })
  })

  describe('prop: tabIndex', () => {
    it('forwards tabIndex={-1} to nested input and not the outer thumb div', () => {
      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="thumb" tabIndex={-1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumb = screen.getByTestId('thumb')
      const input = screen.getByRole('slider')
      expect(thumb.hasAttribute('tabindex')).toBe(false)
      expect(input.getAttribute('tabindex')).toBe('-1')
    })

    it('forwards tabIndex={0} to nested input', () => {
      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb tabIndex={0} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByRole('slider').getAttribute('tabindex')).toBe('0')
    })

    it('does not set tabindex on nested input by default', () => {
      render(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      expect(screen.getByRole('slider').hasAttribute('tabindex')).toBe(false)
    })
  })

  describe('prop: thumbAlignment', () => {
    it('uses percentage positioning directly when thumbAlignment is "center"', () => {
      render(() => (
        <Slider.Root defaultValue={50} thumbAlignment="center">
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="thumb" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumb = screen.getByTestId('thumb')
      expect(thumb.style.insetInlineStart).toBe('50%')
      expect(thumb.style.getPropertyValue('--position')).toBe('')
    })

    it('uses var(--position) and hides thumb when control has zero width in "edge" mode', () => {
      render(() => (
        <Slider.Root defaultValue={50} thumbAlignment="edge">
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="thumb" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const thumb = screen.getByTestId('thumb')
      expect(thumb.style.insetInlineStart).toBe('var(--position)')
      expect(thumb.style.visibility).toBe('hidden')
    })

    it('calculates inset --position when control and thumb have non-zero width in "edge" mode', () => {
      const [val, setVal] = createSignal(0)

      render(() => (
        <Slider.Root value={val()} thumbAlignment="edge">
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Indicator data-testid="indicator" />
              <Slider.Thumb data-testid="thumb" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const control = screen.getByTestId('control')
      const thumb = screen.getByTestId('thumb')
      mockRect(control, { left: 0, right: 200, width: 200, height: 20 })
      mockRect(thumb, { left: 0, right: 20, width: 20, height: 20 })

      // Trigger reactive inset recalculation at value=0 (0%) -> (10 + 180*0)/200 = 5%
      setVal(100)
      flush()
      // At 100%: (10 + 180*1)/200 = 95%
      expect(thumb.style.getPropertyValue('--position')).toBe('95%')
      expect(thumb.style.visibility).toBe('')

      setVal(0)
      flush()
      expect(thumb.style.getPropertyValue('--position')).toBe('5%')
    })

    it('calculates inset --position in vertical orientation in "edge" mode', () => {
      const [val, setVal] = createSignal(0)

      render(() => (
        <Slider.Root value={val()} orientation="vertical" thumbAlignment="edge">
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Thumb data-testid="thumb" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const control = screen.getByTestId('control')
      const thumb = screen.getByTestId('thumb')
      mockRect(control, { top: 0, bottom: 200, width: 20, height: 200 })
      mockRect(thumb, { top: 0, bottom: 20, width: 20, height: 20 })

      setVal(50)
      flush()
      // (10 + 180*0.5)/200 = 50%
      expect(thumb.style.bottom).toBe('var(--position)')
      expect(thumb.style.getPropertyValue('--position')).toBe('50%')
    })

    it('supports "edge-client-only" alignment with inset positioning', () => {
      const [val, setVal] = createSignal(0)

      render(() => (
        <Slider.Root value={val()} thumbAlignment="edge-client-only">
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Thumb data-testid="thumb" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const control = screen.getByTestId('control')
      const thumb = screen.getByTestId('thumb')
      mockRect(control, { left: 0, right: 100, width: 100, height: 20 })
      mockRect(thumb, { left: 0, right: 20, width: 20, height: 20 })

      setVal(0)
      setVal(100)
      flush()
      // (10 + 80*1)/100 = 90%
      expect(thumb.style.getPropertyValue('--position')).toBe('90%')
    })

    it('updates indicator inset CSS custom properties in range "edge" mode', () => {
      const [vals, setVals] = createSignal<Array<number>>([0, 100])

      render(() => (
        <Slider.Root value={vals()} thumbAlignment="edge">
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Indicator data-testid="indicator" />
              <Slider.Thumb data-testid="thumb-0" index={0} />
              <Slider.Thumb data-testid="thumb-1" index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const control = screen.getByTestId('control')
      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      const indicator = screen.getByTestId('indicator')
      mockRect(control, { left: 0, right: 100, width: 100, height: 20 })
      mockRect(thumb0, { left: 0, right: 20, width: 20, height: 20 })
      mockRect(thumb1, { left: 80, right: 100, width: 20, height: 20 })

      setVals([25, 75])
      flush()
      expect(indicator.style.getPropertyValue('--start-position')).toBe('30%')
      expect(indicator.style.getPropertyValue('--relative-size')).toBe('40%')
    })
  })

  describe('prop: thumbCollisionBehavior', () => {
    it('pushes upper thumb when dragging lower thumb past it in "push" mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root
          defaultValue={[20, 40]}
          thumbCollisionBehavior="push"
          onValueChange={onValueChange}
        >
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Thumb data-testid="thumb-0" index={0} />
              <Slider.Thumb data-testid="thumb-1" index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const control = screen.getByTestId('control')
      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb0, { left: 15, right: 25, width: 10 })
      mockRect(thumb1, { left: 35, right: 45, width: 10 })

      fireEvent.pointerDown(thumb0, { button: 0, clientX: 20, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 60, clientY: 10, buttons: 1 })
      expect(onValueChange).toHaveBeenCalledWith(
        [60, 60],
        expect.objectContaining({ reason: 'drag', activeThumbIndex: 0 }),
      )
      dispatchPointerEvent(document, 'pointerup', { clientX: 60, clientY: 10 })
    })

    it('pushes lower thumb when dragging upper thumb below it with minStepsBetweenValues in "push" mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root
          defaultValue={[40, 60]}
          minStepsBetweenValues={10}
          thumbCollisionBehavior="push"
          onValueChange={onValueChange}
        >
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Thumb data-testid="thumb-0" index={0} />
              <Slider.Thumb data-testid="thumb-1" index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const control = screen.getByTestId('control')
      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb0, { left: 35, right: 45, width: 10 })
      mockRect(thumb1, { left: 55, right: 65, width: 10 })

      fireEvent.pointerDown(thumb1, { button: 0, clientX: 60, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 30, clientY: 10, buttons: 1 })
      expect(onValueChange).toHaveBeenCalledWith(
        [20, 30],
        expect.objectContaining({ reason: 'drag', activeThumbIndex: 1 }),
      )
      dispatchPointerEvent(document, 'pointerup', { clientX: 30, clientY: 10 })
    })

    it('blocks lower thumb from crossing upper thumb in "none" mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root
          defaultValue={[20, 40]}
          minStepsBetweenValues={5}
          thumbCollisionBehavior="none"
          onValueChange={onValueChange}
        >
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Thumb data-testid="thumb-0" index={0} />
              <Slider.Thumb data-testid="thumb-1" index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const control = screen.getByTestId('control')
      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb0, { left: 15, right: 25, width: 10 })
      mockRect(thumb1, { left: 35, right: 45, width: 10 })

      fireEvent.pointerDown(thumb0, { button: 0, clientX: 20, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 70, clientY: 10, buttons: 1 })
      expect(onValueChange).toHaveBeenCalledWith(
        [35, 40],
        expect.objectContaining({ reason: 'drag', activeThumbIndex: 0 }),
      )
      dispatchPointerEvent(document, 'pointerup', { clientX: 70, clientY: 10 })
    })

    it('blocks upper thumb from crossing lower thumb in "none" mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root
          defaultValue={[20, 60]}
          minStepsBetweenValues={5}
          thumbCollisionBehavior="none"
          onValueChange={onValueChange}
        >
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Thumb data-testid="thumb-0" index={0} />
              <Slider.Thumb data-testid="thumb-1" index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const control = screen.getByTestId('control')
      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb0, { left: 15, right: 25, width: 10 })
      mockRect(thumb1, { left: 55, right: 65, width: 10 })

      fireEvent.pointerDown(thumb1, { button: 0, clientX: 60, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 10, clientY: 10, buttons: 1 })
      expect(onValueChange).toHaveBeenCalledWith(
        [20, 25],
        expect.objectContaining({ reason: 'drag', activeThumbIndex: 1 }),
      )
      dispatchPointerEvent(document, 'pointerup', { clientX: 10, clientY: 10 })
    })

    it('swaps active thumb and transfers focus when dragging lower thumb past upper in "swap" mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root
          defaultValue={[20, 40]}
          thumbCollisionBehavior="swap"
          onValueChange={onValueChange}
        >
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Thumb data-testid="thumb-0" index={0} />
              <Slider.Thumb data-testid="thumb-1" index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const control = screen.getByTestId('control')
      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      const sliders = screen.getAllByRole('slider')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb0, { left: 15, right: 25, width: 10 })
      mockRect(thumb1, { left: 35, right: 45, width: 10 })

      fireEvent.pointerDown(thumb0, { button: 0, clientX: 20, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 65, clientY: 10, buttons: 1 })
      expect(onValueChange).toHaveBeenCalledWith(
        [40, 65],
        expect.objectContaining({ reason: 'drag', activeThumbIndex: 1 }),
      )
      expect(document.activeElement).toBe(sliders[1])
      dispatchPointerEvent(document, 'pointerup', { clientX: 65, clientY: 10 })
    })

    it('swaps active thumb when dragging upper thumb below lower in "swap" mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Slider.Root
          defaultValue={[40, 60]}
          thumbCollisionBehavior="swap"
          onValueChange={onValueChange}
        >
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Thumb data-testid="thumb-0" index={0} />
              <Slider.Thumb data-testid="thumb-1" index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))

      const control = screen.getByTestId('control')
      const thumb0 = screen.getByTestId('thumb-0')
      const thumb1 = screen.getByTestId('thumb-1')
      const sliders = screen.getAllByRole('slider')
      mockRect(control, { left: 0, right: 100, width: 100 })
      mockRect(thumb0, { left: 35, right: 45, width: 10 })
      mockRect(thumb1, { left: 55, right: 65, width: 10 })

      fireEvent.pointerDown(thumb1, { button: 0, clientX: 60, clientY: 10, pointerType: 'mouse' })
      dispatchPointerEvent(document, 'pointermove', { clientX: 15, clientY: 10, buttons: 1 })
      expect(onValueChange).toHaveBeenCalledWith(
        [15, 40],
        expect.objectContaining({ reason: 'drag', activeThumbIndex: 0 }),
      )
      expect(document.activeElement).toBe(sliders[0])
      dispatchPointerEvent(document, 'pointerup', { clientX: 15, clientY: 10 })
    })
  })
})

describe('audit regression F22 & F23: Slider prehydration edge alignment and pointer-to-keyboard focus-visible', () => {
  it('omits prehydration script in pure CSR while keeping edge data markers, and omits both in "edge-client-only" mode (F22)', () => {
    const { container, unmount } = render(() => (
      <CSPProvider nonce="slider-nonce">
        <Slider.Root defaultValue={[25, 75]} thumbAlignment="edge">
          <Slider.Control data-testid="control">
            <Slider.Track>
              <Slider.Indicator data-testid="indicator" />
              <Slider.Thumb data-testid="thumb-0" index={0} />
              <Slider.Thumb data-testid="thumb-1" index={1} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </CSPProvider>
    ))

    expect(screen.getByTestId('control').hasAttribute('data-base-ui-slider-control')).toBe(true)
    expect(screen.getByTestId('indicator').hasAttribute('data-base-ui-slider-indicator')).toBe(true)
    expect(container.querySelectorAll('script')).toHaveLength(0)
    unmount()

    const { container: clientOnlyContainer } = render(() => (
      <CSPProvider nonce="slider-nonce">
        <Slider.Root defaultValue={50} thumbAlignment="edge-client-only">
          <Slider.Control data-testid="control-client">
            <Slider.Track>
              <Slider.Indicator data-testid="indicator-client" />
              <Slider.Thumb data-testid="thumb-client" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </CSPProvider>
    ))

    expect(screen.getByTestId('control-client').hasAttribute('data-base-ui-slider-control')).toBe(
      false,
    )
    expect(
      screen.getByTestId('indicator-client').hasAttribute('data-base-ui-slider-indicator'),
    ).toBe(false)
    expect(clientOnlyContainer.querySelector('script')).toBeNull()
  })

  it('syncs data-focus-visible and restores :focus-visible on pointer-to-keyboard transition without firing user blur/focus (F23)', () => {
    const onFocus = vi.fn<() => void>()
    const onBlur = vi.fn<() => void>()
    const validate = vi.fn<() => string | null>(() => null)

    render(() => (
      <Field.Root data-testid="field" validationMode="onBlur" validate={validate}>
        <Slider.Root defaultValue={50}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb data-testid="thumb" onFocus={onFocus} onBlur={onBlur} />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </Field.Root>
    ))

    const thumb = screen.getByTestId('thumb')
    const input = thumb.querySelector('input[type="range"]') as HTMLInputElement
    const origMatches = input.matches.bind(input)
    const isFocusVisible = false
    vi.spyOn(input, 'matches').mockImplementation((selector: string) =>
      selector === ':focus-visible' ? isFocusVisible : origMatches(selector),
    )
    const focusSpy = vi.spyOn(input, 'focus')
    const blurSpy = vi.spyOn(input, 'blur')

    fireEvent.pointerDown(thumb, { button: 0, clientX: 50, clientY: 10, pointerType: 'mouse' })
    fireEvent.focus(input)
    flush()

    expect(thumb.hasAttribute('data-focus-visible')).toBe(false)
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onBlur).toHaveBeenCalledTimes(0)

    fireEvent.keyDown(input, { key: 'ArrowRight' })
    flush()

    expect(blurSpy).toHaveBeenCalledTimes(1)
    expect(focusSpy).toHaveBeenCalledWith(
      expect.objectContaining({ preventScroll: true, focusVisible: true }),
    )
    expect(thumb.hasAttribute('data-focus-visible')).toBe(true)
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onBlur).toHaveBeenCalledTimes(0)
    expect(validate).not.toHaveBeenCalled()
  })
})
