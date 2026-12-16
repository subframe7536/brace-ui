import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Meter } from '../index'

describe('<Meter.Value />', () => {
  it('renders a span with aria-hidden="true" and forwards ref', () => {
    let capturedRef: HTMLSpanElement | undefined

    render(() => (
      <Meter.Root value={30}>
        <Meter.Value
          data-testid="value"
          ref={(el) => {
            capturedRef = el
          }}
        />
      </Meter.Root>
    ))

    const value = screen.getByTestId('value')
    expect(value.tagName).toBe('SPAN')
    expect(capturedRef).toBe(value)
    expect(value.getAttribute('aria-hidden')).toBe('true')
  })

  describe('prop: children', () => {
    it('renders the default formatted percentage when children is not provided', () => {
      render(() => (
        <Meter.Root value={30}>
          <Meter.Value data-testid="value" />
        </Meter.Root>
      ))

      expect(screen.getByTestId('value').textContent).toBe(
        (0.3).toLocaleString(undefined, { style: 'percent' }),
      )
    })

    it('renders a formatted value when format and locale are provided', () => {
      const format: Intl.NumberFormatOptions = {
        style: 'currency',
        currency: 'USD',
      }
      const expected = new Intl.NumberFormat('en-US', format).format(30)

      render(() => (
        <Meter.Root value={30} format={format} locale="en-US">
          <Meter.Value data-testid="value" />
        </Meter.Root>
      ))

      expect(screen.getByTestId('value').textContent).toBe(expected)
    })

    it('accepts a children render function and updates reactively when value changes', () => {
      const [val, setVal] = createSignal(30)
      const renderSpy = vi.fn<(...args: Array<any>) => any>(
        (formatted: string, raw: number) => `${formatted} (${raw})`,
      )

      render(() => (
        <Meter.Root value={val()}>
          <Meter.Value data-testid="value">{renderSpy}</Meter.Value>
        </Meter.Root>
      ))

      const pct30 = (0.3).toLocaleString(undefined, { style: 'percent' })
      expect(renderSpy).toHaveBeenLastCalledWith(pct30, 30)
      expect(screen.getByTestId('value').textContent).toBe(`${pct30} (30)`)

      setVal(60)
      flush()

      const pct60 = (0.6).toLocaleString(undefined, { style: 'percent' })
      expect(renderSpy).toHaveBeenLastCalledWith(pct60, 60)
      expect(screen.getByTestId('value').textContent).toBe(`${pct60} (60)`)
    })
  })

  it('supports function render prop with functional class and style', () => {
    render(() => (
      <Meter.Root value={50}>
        <Meter.Value
          class={() => 'val-cls'}
          style={() => ({ 'font-size': '14px' })}
          render={(props) => <strong {...props} data-testid="fn-value" />}
        />
      </Meter.Root>
    ))

    const fnValue = screen.getByTestId('fn-value')
    expect(fnValue.tagName).toBe('STRONG')
    expect(fnValue.className).toBe('val-cls')
    expect(fnValue.style.fontSize).toBe('14px')
  })

  it('throws when rendered outside Meter.Root', () => {
    expect(() => render(() => <Meter.Value />)).toThrow(/brace-ui: MeterRootContext is missing/)
  })
})
