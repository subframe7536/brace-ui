import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { RadioGroup } from '../../radio-group'
import { Radio, RadioRootDataAttributes } from '../index'

describe('<Radio.Root />', () => {
  it('sets checked and unchecked data attributes', () => {
    render(() => (
      <RadioGroup defaultValue="checked">
        <Radio.Root value="checked" data-testid="checked" />
        <Radio.Root value="unchecked" data-testid="unchecked" />
      </RadioGroup>
    ))

    expect(screen.getByTestId('checked').hasAttribute(RadioRootDataAttributes.checked)).toBe(true)
    expect(screen.getByTestId('checked').hasAttribute(RadioRootDataAttributes.unchecked)).toBe(
      false,
    )
    expect(screen.getByTestId('unchecked').hasAttribute(RadioRootDataAttributes.unchecked)).toBe(
      true,
    )
    expect(screen.getByTestId('unchecked').hasAttribute(RadioRootDataAttributes.checked)).toBe(
      false,
    )
  })

  it('does not forward value prop to DOM element', () => {
    render(() => (
      <RadioGroup>
        <Radio.Root value="test" data-testid="radio-root" />
      </RadioGroup>
    ))

    expect(screen.getByTestId('radio-root').hasAttribute('value')).toBe(false)
  })

  it('allows null value', () => {
    render(() => (
      <RadioGroup>
        <Radio.Root value={null} data-testid="radio-null" />
        <Radio.Root value="a" data-testid="radio-a" />
      </RadioGroup>
    ))

    const radioNull = screen.getByTestId('radio-null')
    const radioA = screen.getByTestId('radio-a')
    fireEvent.click(radioNull)
    expect(radioNull.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(radioA)
    expect(radioNull.getAttribute('aria-checked')).toBe('false')
    expect(radioA.getAttribute('aria-checked')).toBe('true')
  })

  it('selects on click and Space and ignores Enter', () => {
    render(() => (
      <RadioGroup>
        <Radio.Root value="a" aria-label="A">
          <Radio.Indicator data-testid="ind-a" />
        </Radio.Root>
      </RadioGroup>
    ))

    const radioA = screen.getByRole('radio', { name: 'A' })
    expect(radioA.getAttribute('aria-checked')).toBe('false')
    expect(screen.queryByTestId('ind-a')).toBeNull()

    fireEvent.keyDown(radioA, { key: 'Enter' })
    expect(radioA.getAttribute('aria-checked')).toBe('false')

    fireEvent.keyDown(radioA, { key: ' ' })
    fireEvent.keyUp(radioA, { key: ' ' })
    expect(radioA.getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('ind-a')).toBeTruthy()
  })

  it('submits selected radio value in a native form', () => {
    const { container } = render(() => (
      <form>
        <RadioGroup name="plan" defaultValue="pro">
          <Radio.Root value="free" aria-label="Free" />
          <Radio.Root value="pro" aria-label="Pro" />
        </RadioGroup>
      </form>
    ))

    const formEl = container.querySelector('form')!
    expect(new FormData(formEl).get('plan')).toBe('pro')

    fireEvent.click(screen.getByRole('radio', { name: 'Free' }))
    expect(new FormData(formEl).get('plan')).toBe('free')
  })

  it('associates id with the native button when nativeButton=true', () => {
    render(() => (
      <div>
        <label data-testid="label" for="myRadio">
          A
        </label>
        <RadioGroup defaultValue="b">
          <Radio.Root
            value="a"
            id="myRadio"
            nativeButton
            render={(props) => <button {...props} />}
            data-testid="a"
          />
          <Radio.Root value="b" data-testid="b" />
        </RadioGroup>
      </div>
    ))

    const radioA = screen.getByTestId('a')
    expect(radioA.getAttribute('id')).toBe('myRadio')

    const hiddenInput = radioA.nextElementSibling as HTMLInputElement | null
    expect(hiddenInput?.tagName).toBe('INPUT')
    expect(hiddenInput?.getAttribute('id')).not.toBe('myRadio')

    expect(radioA.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(screen.getByTestId('label'))
    expect(radioA.getAttribute('aria-checked')).toBe('true')
  })

  it('sets aria-labelledby from a sibling label associated with the hidden input', () => {
    render(() => (
      <div>
        <label for="radio-input">Label</label>
        <RadioGroup>
          <Radio.Root value="a" id="radio-input" />
        </RadioGroup>
      </div>
    ))

    const label = screen.getByText('Label')
    expect(label.id).not.toBe('')
    expect(screen.getByRole('radio').getAttribute('aria-labelledby')).toBe(label.id)
  })

  it('updates fallback aria-labelledby when the hidden input id changes', async () => {
    const [id, setId] = createSignal('radio-input-a')

    render(() => (
      <div>
        <label for="radio-input-a">Label A</label>
        <label for="radio-input-b">Label B</label>
        <RadioGroup>
          <Radio.Root value="a" id={id()} />
        </RadioGroup>
        <button type="button" onClick={() => setId('radio-input-b')}>
          Toggle
        </button>
      </div>
    ))

    const radio = screen.getByRole('radio')
    const labelA = screen.getByText('Label A')

    expect(labelA.id).not.toBe('')
    expect(radio.getAttribute('aria-labelledby')).toBe(labelA.id)

    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))

    const labelB = screen.getByText('Label B')
    await waitFor(() => {
      expect(radio.getAttribute('aria-labelledby')).toBe(labelB.id)
    })
    expect(labelB.id).not.toBe('')
    expect(labelB.id).not.toBe(labelA.id)
  })

  it('prefers aria-label over an associated label', () => {
    render(() => (
      <RadioGroup>
        <label>
          <Radio.Root value="a" aria-label="Apple" />
          Apple
        </label>
      </RadioGroup>
    ))

    const radio = screen.getByRole('radio', { name: 'Apple' })
    expect(radio.hasAttribute('aria-labelledby')).toBe(false)
    expect(radio.getAttribute('aria-label')).toBe('Apple')
  })

  it('prefers a render element aria-label over an associated label', () => {
    render(() => (
      <RadioGroup>
        <label>
          <Radio.Root value="a" render={(props) => <span {...props} aria-label="Apple" />} />
          Apple
        </label>
      </RadioGroup>
    ))

    const radio = screen.getByRole('radio', { name: 'Apple' })
    expect(radio.hasAttribute('aria-labelledby')).toBe(false)
    expect(radio.getAttribute('aria-label')).toBe('Apple')
  })

  describe('prop: onClick', () => {
    it.each([false, true])(
      'propagates a single click event to ancestors per user click (nativeButton=%s)',
      (nativeButton) => {
        const handleParentClick = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <RadioGroup>
            <div onClick={handleParentClick}>
              <Radio.Root
                value="a"
                nativeButton={nativeButton}
                render={nativeButton ? (props) => <button {...props} /> : undefined}
                data-testid="radio"
              />
            </div>
          </RadioGroup>
        ))

        fireEvent.click(screen.getByTestId('radio'))

        expect(handleParentClick).toHaveBeenCalledTimes(1)
        expect(screen.getByTestId('radio').getAttribute('aria-checked')).toBe('true')
      },
    )

    it.each([false, true])(
      'does not propagate to ancestors when stopPropagation() is called (nativeButton=%s)',
      (nativeButton) => {
        const handleParentClick = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <RadioGroup>
            <div onClick={handleParentClick}>
              <Radio.Root
                value="a"
                nativeButton={nativeButton}
                render={nativeButton ? (props) => <button {...props} /> : undefined}
                data-testid="radio"
                onClick={(event) => event.stopPropagation()}
              />
            </div>
          </RadioGroup>
        ))

        fireEvent.click(screen.getByTestId('radio'))

        expect(handleParentClick).toHaveBeenCalledTimes(0)
        expect(screen.getByTestId('radio').getAttribute('aria-checked')).toBe('true')
      },
    )

    it('does not propagate a click to ancestors when selecting with arrow keys', () => {
      const handleParentClick = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div onClick={handleParentClick}>
          <RadioGroup defaultValue="a">
            <Radio.Root value="a" data-testid="radio-a" />
            <Radio.Root value="b" data-testid="radio-b" />
          </RadioGroup>
        </div>
      ))

      const radioA = screen.getByTestId('radio-a')
      radioA.focus()
      handleParentClick.mockClear()

      fireEvent.keyDown(radioA, { key: 'ArrowDown' })

      expect(screen.getByTestId('radio-b').getAttribute('aria-checked')).toBe('true')
      expect(handleParentClick).toHaveBeenCalledTimes(0)
    })
  })

  describe('prop: disabled', () => {
    it('uses aria-disabled instead of HTML disabled', () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" disabled data-testid="radio" />
        </RadioGroup>
      ))

      const radio = screen.getByTestId('radio')
      expect(radio.hasAttribute('disabled')).toBe(false)
      expect(radio.getAttribute('aria-disabled')).toBe('true')
      expect(radio.hasAttribute(RadioRootDataAttributes.disabled)).toBe(true)
    })

    it('does not acquire the field focused state when focused programmatically', () => {
      render(() => (
        <Field.Root data-testid="field">
          <Radio.Root value="a" disabled data-testid="radio" />
        </Field.Root>
      ))

      const radio = screen.getByTestId('radio')
      radio.focus()

      expect(document.activeElement).toBe(radio)
      expect(screen.getByTestId('field').hasAttribute('data-focused')).toBe(false)
    })

    it('moves the tab stop to an enabled sibling when the checked radio is disabled', () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" disabled data-testid="a" />
          <Radio.Root value="b" data-testid="b" />
        </RadioGroup>
      ))

      expect(screen.getByTestId('a').getAttribute('tabindex')).toBe('-1')
      expect(screen.getByTestId('b').getAttribute('tabindex')).toBe('0')
    })

    it('ignores click activation when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <RadioGroup onValueChange={onValueChange}>
          <Radio.Root value="a" disabled data-testid="radio" />
        </RadioGroup>
      ))

      fireEvent.click(screen.getByTestId('radio'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('radio').getAttribute('aria-checked')).toBe('false')
    })
  })

  describe('prop: readOnly', () => {
    it('acquires the field focused state on focus', () => {
      render(() => (
        <Field.Root data-testid="field">
          <Radio.Root value="a" readOnly data-testid="radio" />
        </Field.Root>
      ))

      screen.getByTestId('radio').focus()
      flush()
      expect(screen.getByTestId('field').getAttribute('data-focused')).toBe('')
    })

    it('does not change selection when clicked while readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <RadioGroup onValueChange={onValueChange}>
          <Radio.Root value="a" readOnly data-testid="radio" />
        </RadioGroup>
      ))

      const radio = screen.getByTestId('radio')
      expect(radio.hasAttribute(RadioRootDataAttributes.readonly)).toBe(true)
      expect(radio.getAttribute('aria-readonly')).toBe('true')

      fireEvent.click(radio)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(radio.getAttribute('aria-checked')).toBe('false')
    })
  })
})

describe('<Radio.Root /> change event details', () => {
  it('should report keyboard modifier event properties when calling onValueChange', () => {
    const handleChange = vi.fn<(value: unknown, eventDetails: any) => any>(
      (_value, eventDetails) => eventDetails,
    )
    render(() => (
      <RadioGroup onValueChange={handleChange}>
        <Radio.Root value="a" aria-label="a" />
        <Radio.Root value="b" aria-label="b" />
      </RadioGroup>
    ))

    fireEvent.click(screen.getByRole('radio', { name: 'b' }), { shiftKey: true })

    expect(handleChange.mock.calls.length).toBe(1)
    expect(handleChange.mock.results[0]?.value.event.shiftKey).toBe(true)
  })
})
