import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Progress, ProgressIndicatorDataAttributes } from '../index'

describe('<Progress.Indicator />', () => {
  it('sets positioning styles and data status attributes for progressing, complete, and indeterminate states', () => {
    let capturedRef: HTMLDivElement | undefined
    const [val, setVal] = createSignal<number | null>(33)

    render(() => (
      <Progress.Root value={val()}>
        <Progress.Track>
          <Progress.Indicator
            data-testid="indicator"
            ref={(el) => {
              capturedRef = el
            }}
          />
        </Progress.Track>
      </Progress.Root>
    ))

    const indicator = screen.getByTestId('indicator')
    expect(indicator.tagName).toBe('DIV')
    expect(capturedRef).toBe(indicator)
    expect(indicator.style.width).toBe('33%')
    expect(indicator.style.height).toBe('inherit')
    expect(indicator.style.getPropertyValue('inset-inline-start')).toBe('0px')
    expect(indicator.hasAttribute(ProgressIndicatorDataAttributes.progressing)).toBe(true)
    expect(indicator.hasAttribute(ProgressIndicatorDataAttributes.complete)).toBe(false)
    expect(indicator.hasAttribute(ProgressIndicatorDataAttributes.indeterminate)).toBe(false)

    setVal(0)
    flush()
    expect(indicator.style.width).toBe('0%')
    expect(indicator.hasAttribute(ProgressIndicatorDataAttributes.progressing)).toBe(true)

    setVal(100)
    flush()
    expect(indicator.style.width).toBe('100%')
    expect(indicator.hasAttribute(ProgressIndicatorDataAttributes.complete)).toBe(true)
    expect(indicator.hasAttribute(ProgressIndicatorDataAttributes.progressing)).toBe(false)

    setVal(null)
    flush()
    expect(indicator.style.width).toBe('')
    expect(indicator.hasAttribute(ProgressIndicatorDataAttributes.indeterminate)).toBe(true)
    expect(indicator.hasAttribute(ProgressIndicatorDataAttributes.complete)).toBe(false)
  })

  it('merges string and object styles and supports function render prop', () => {
    render(() => (
      <Progress.Root value={40}>
        <Progress.Track>
          <Progress.Indicator data-testid="str-style-indicator" style="background-color: blue;" />
          <Progress.Indicator
            class={(state) => `ind-${state.status}`}
            style={(state) => ({ opacity: state.status === 'progressing' ? '0.9' : '1' })}
            render={(props, state) => (
              <div {...props} data-testid="fn-indicator" data-state-status={state.status} />
            )}
          />
        </Progress.Track>
      </Progress.Root>
    ))

    const strStyleIndicator = screen.getByTestId('str-style-indicator')
    expect(strStyleIndicator.style.width).toBe('40%')
    expect(strStyleIndicator.style.backgroundColor).toBe('blue')

    const fnIndicator = screen.getByTestId('fn-indicator')
    expect(fnIndicator.className).toBe('ind-progressing')
    expect(fnIndicator.style.width).toBe('40%')
    expect(fnIndicator.style.opacity).toBe('0.9')
    expect(fnIndicator.getAttribute('data-state-status')).toBe('progressing')
  })

  it('throws when rendered outside Progress.Root', () => {
    expect(() => render(() => <Progress.Indicator />)).toThrow(
      /brace-ui: ProgressRootContext is missing/,
    )
  })
})
