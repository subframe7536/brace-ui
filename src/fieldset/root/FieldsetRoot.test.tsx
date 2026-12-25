import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Checkbox } from '../../checkbox'
import { CheckboxGroup } from '../../checkbox-group'
import { Field } from '../../field'
import { RadioGroup } from '../../radio-group'
import { Slider } from '../../slider'
import { Fieldset, FieldsetLegendDataAttributes } from '../index'

describe('<Fieldset.Root />', () => {
  it('renders a fieldset linked via aria-labelledby to Fieldset.Legend', () => {
    render(() => (
      <Fieldset.Root>
        <Fieldset.Legend>Billing details</Fieldset.Legend>
        <input />
      </Fieldset.Root>
    ))

    const group = screen.getByRole('group')
    const legend = screen.getByText('Billing details')
    expect(group.tagName).toBe('FIELDSET')
    expect(legend.tagName).toBe('DIV')
    expect(group.getAttribute('aria-labelledby')).toBe(legend.id)
  })

  it('sets the native disabled attribute on fieldset and disables native inputs', () => {
    render(() => (
      <Fieldset.Root disabled data-testid="fieldset">
        <input />
      </Fieldset.Root>
    ))

    const fieldset = screen.getByTestId<HTMLFieldSetElement>('fieldset')
    const input = screen.getByRole<HTMLInputElement>('textbox')
    expect(fieldset.hasAttribute('disabled')).toBe(true)
    expect(input.matches(':disabled')).toBe(true)
  })

  it('propagates disabled state and data-disabled to legend and nested fieldsets', () => {
    const [disabled, setDisabled] = createSignal(true)

    render(() => (
      <Fieldset.Root disabled={disabled()} data-testid="outer">
        <Fieldset.Legend data-testid="legend">Outer</Fieldset.Legend>
        <Fieldset.Root data-testid="inner">
          <Fieldset.Legend data-testid="inner-legend">Inner</Fieldset.Legend>
        </Fieldset.Root>
      </Fieldset.Root>
    ))

    const outer = screen.getByTestId<HTMLFieldSetElement>('outer')
    const inner = screen.getByTestId<HTMLFieldSetElement>('inner')
    const legend = screen.getByTestId('legend')
    const innerLegend = screen.getByTestId('inner-legend')

    expect(outer.disabled).toBe(true)
    expect(inner.disabled).toBe(true)
    expect(legend.hasAttribute(FieldsetLegendDataAttributes.disabled)).toBe(true)
    expect(innerLegend.hasAttribute(FieldsetLegendDataAttributes.disabled)).toBe(true)

    setDisabled(false)
    flush()
    expect(outer.disabled).toBe(false)
    expect(inner.disabled).toBe(false)
    expect(legend.hasAttribute(FieldsetLegendDataAttributes.disabled)).toBe(false)
  })

  it('updates nested disabled precedence in both directions with Field.Root', () => {
    function App() {
      const [outerDisabled, setOuterDisabled] = createSignal(false)
      const [innerDisabled, setInnerDisabled] = createSignal(true)

      return (
        <>
          <Fieldset.Root disabled={outerDisabled()}>
            <Fieldset.Root disabled={innerDisabled()}>
              <Field.Root data-testid="root">
                <Field.Control data-testid="control" />
              </Field.Root>
            </Fieldset.Root>
          </Fieldset.Root>
          <button type="button" onClick={() => setOuterDisabled(true)}>
            Disable outer
          </button>
          <button type="button" onClick={() => setInnerDisabled(false)}>
            Enable inner
          </button>
          <button type="button" onClick={() => setOuterDisabled(false)}>
            Enable outer
          </button>
        </>
      )
    }

    render(() => <App />)

    const control = screen.getByTestId<HTMLInputElement>('control')
    const root = screen.getByTestId('root')
    expect(control.disabled).toBe(true)
    expect(root.hasAttribute('data-disabled')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Disable outer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enable inner' }))
    expect(control.disabled).toBe(true)
    expect(root.hasAttribute('data-disabled')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Enable outer' }))
    expect(control.disabled).toBe(false)
    expect(root.hasAttribute('data-disabled')).toBe(false)
  })

  it('propagates disabled to nested Base UI form controls', () => {
    render(() => (
      <Fieldset.Root disabled>
        <RadioGroup data-testid="radio-group" />
        <CheckboxGroup>
          <Checkbox.Root name="apple" data-testid="checkbox" />
        </CheckboxGroup>
        <Slider.Root defaultValue={50}>
          <Slider.Control data-testid="slider-control">
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </Fieldset.Root>
    ))

    expect(screen.getByTestId('radio-group').getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByTestId('checkbox').hasAttribute('data-disabled')).toBe(true)
    expect(screen.getByTestId('slider-control').hasAttribute('data-disabled')).toBe(true)
  })
})
