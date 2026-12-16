import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Meter } from '../index'

describe('<Meter.Indicator />', () => {
  it('renders a div with positioning and reactive percentage width styles and forwards ref', () => {
    let capturedRef: HTMLDivElement | undefined
    const [val, setVal] = createSignal(33)

    render(() => (
      <Meter.Root value={val()}>
        <Meter.Track>
          <Meter.Indicator
            data-testid="indicator"
            ref={(el) => {
              capturedRef = el
            }}
          />
        </Meter.Track>
      </Meter.Root>
    ))

    const indicator = screen.getByTestId('indicator')
    expect(indicator.tagName).toBe('DIV')
    expect(capturedRef).toBe(indicator)
    expect(indicator.style.width).toBe('33%')
    expect(indicator.style.height).toBe('inherit')
    expect(indicator.style.getPropertyValue('inset-inline-start')).toBe('0px')

    setVal(0)
    flush()
    expect(indicator.style.width).toBe('0%')

    setVal(80)
    flush()
    expect(indicator.style.width).toBe('80%')
  })

  describe('value bounds', () => {
    it('clamps the width to 100% when the value exceeds max', () => {
      render(() => (
        <Meter.Root value={150}>
          <Meter.Track>
            <Meter.Indicator data-testid="indicator" />
          </Meter.Track>
        </Meter.Root>
      ))

      expect(screen.getByTestId('indicator').style.width).toBe('100%')
    })

    it('clamps the width to 0% when the value is below min', () => {
      render(() => (
        <Meter.Root value={-10}>
          <Meter.Track>
            <Meter.Indicator data-testid="indicator" />
          </Meter.Track>
        </Meter.Root>
      ))

      expect(screen.getByTestId('indicator').style.width).toBe('0%')
    })

    it('produces a finite width when min equals max', () => {
      render(() => (
        <Meter.Root value={5} min={5} max={5}>
          <Meter.Track>
            <Meter.Indicator data-testid="indicator" />
          </Meter.Track>
        </Meter.Root>
      ))

      expect(screen.getByTestId('indicator').style.width).toBe('0%')
    })
  })

  it('merges object/string styles and supports function render prop', () => {
    render(() => (
      <Meter.Root value={45}>
        <Meter.Track>
          <Meter.Indicator data-testid="str-style-indicator" style="background-color: red;" />
          <Meter.Indicator
            class={() => 'meter-fill'}
            style={() => ({ opacity: '0.8' })}
            render={(props) => <div {...props} data-testid="fn-indicator" />}
          />
        </Meter.Track>
      </Meter.Root>
    ))

    const strStyleIndicator = screen.getByTestId('str-style-indicator')
    expect(strStyleIndicator.style.width).toBe('45%')
    expect(strStyleIndicator.style.backgroundColor).toBe('red')

    const fnIndicator = screen.getByTestId('fn-indicator')
    expect(fnIndicator.className).toBe('meter-fill')
    expect(fnIndicator.style.width).toBe('45%')
    expect(fnIndicator.style.opacity).toBe('0.8')
  })

  it('throws when rendered outside Meter.Root', () => {
    expect(() => render(() => <Meter.Indicator />)).toThrow(/brace-ui: MeterRootContext is missing/)
  })
})
