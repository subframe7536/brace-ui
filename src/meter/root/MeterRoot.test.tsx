import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Meter } from '../index'

describe('<Meter.Root />', () => {
  function formatPercent(value: number) {
    return value.toLocaleString(undefined, { style: 'percent' })
  }

  describe('ARIA attributes', () => {
    it('sets the correct ARIA attributes', () => {
      render(() => (
        <Meter.Root value={30}>
          <Meter.Label>Battery Level</Meter.Label>
          <Meter.Track>
            <Meter.Indicator />
          </Meter.Track>
        </Meter.Root>
      ))

      const meter = screen.getByRole('meter')
      expect(meter.getAttribute('aria-valuenow')).toBe('30')
      expect(meter.getAttribute('aria-valuemin')).toBe('0')
      expect(meter.getAttribute('aria-valuemax')).toBe('100')
      expect(meter.getAttribute('aria-valuetext')).toBe(formatPercent(0.3))
      expect(meter.getAttribute('aria-labelledby')).toBe(
        screen.getByText('Battery Level').getAttribute('id'),
      )
    })

    it('defaults aria-valuetext to the localized formatted value, matching Meter.Value', () => {
      const expected = new Intl.NumberFormat('de-DE', { style: 'percent' }).format(0.3)

      render(() => (
        <Meter.Root value={30} locale="de-DE">
          <Meter.Value data-testid="value" />
        </Meter.Root>
      ))

      const meter = screen.getByRole('meter')
      expect(meter.getAttribute('aria-valuetext')).toBe(expected)
      expect(meter.getAttribute('aria-valuetext')).toBe(screen.getByTestId('value').textContent)
    })

    it('rounds the default aria-valuetext like the displayed value', () => {
      const expected = formatPercent(0.33333)

      render(() => (
        <Meter.Root value={33.333}>
          <Meter.Value data-testid="value" />
        </Meter.Root>
      ))

      const meter = screen.getByRole('meter')
      expect(meter.getAttribute('aria-valuetext')).toBe(expected)
      expect(meter.getAttribute('aria-valuetext')).toBe(screen.getByTestId('value').textContent)
    })

    it('refreshes aria-valuenow, aria-valuetext, value text, and indicator when value changes', () => {
      const [val, setVal] = createSignal(50)

      render(() => (
        <Meter.Root value={val()}>
          <Meter.Value data-testid="value" />
          <Meter.Track>
            <Meter.Indicator data-testid="indicator" />
          </Meter.Track>
        </Meter.Root>
      ))

      const meter = screen.getByRole('meter')
      expect(meter.getAttribute('aria-valuenow')).toBe('50')
      expect(meter.getAttribute('aria-valuetext')).toBe(formatPercent(0.5))
      expect(screen.getByTestId('value').textContent).toBe(formatPercent(0.5))
      expect(screen.getByTestId('indicator').style.width).toBe('50%')

      setVal(77)
      flush()
      expect(meter.getAttribute('aria-valuenow')).toBe('77')
      expect(meter.getAttribute('aria-valuetext')).toBe(formatPercent(0.77))
      expect(screen.getByTestId('value').textContent).toBe(formatPercent(0.77))
      expect(screen.getByTestId('indicator').style.width).toBe('77%')
    })
  })

  describe('prop: getAriaValueText', () => {
    it('uses the returned text and receives the formatted and raw value', () => {
      const formatted = formatPercent(0.3)
      const getAriaValueText = vi.fn<(...args: Array<any>) => any>(
        (formattedValue: string, value: number) => `${value} of 100 (${formattedValue})`,
      )

      render(() => (
        <Meter.Root value={30} getAriaValueText={getAriaValueText}>
          <Meter.Value data-testid="value" />
        </Meter.Root>
      ))

      const meter = screen.getByRole('meter')
      expect(getAriaValueText).toHaveBeenCalledWith(formatted, 30)
      expect(meter.getAttribute('aria-valuetext')).toBe(`30 of 100 (${formatted})`)
      expect(screen.getByTestId('value').textContent).toBe(formatted)
    })
  })

  describe('range', () => {
    it('formats the value within a custom range and keeps the indicator in sync', () => {
      const expected = formatPercent(0.5)

      render(() => (
        <Meter.Root value={0.5} min={0} max={1}>
          <Meter.Value data-testid="value" />
          <Meter.Track>
            <Meter.Indicator data-testid="indicator" />
          </Meter.Track>
        </Meter.Root>
      ))

      const meter = screen.getByRole('meter')
      expect(meter.getAttribute('aria-valuenow')).toBe('0.5')
      expect(meter.getAttribute('aria-valuetext')).toBe(expected)
      expect(screen.getByTestId('value').textContent).toBe(expected)
      expect(screen.getByTestId('indicator').style.width).toBe('50%')
    })

    it('formats the value relative to a non-zero min', () => {
      const expected = formatPercent(0.5)

      render(() => (
        <Meter.Root value={30} min={20} max={40}>
          <Meter.Value data-testid="value" />
        </Meter.Root>
      ))

      expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe(expected)
      expect(screen.getByTestId('value').textContent).toBe(expected)
    })

    it('keeps range attributes, formatted text, and indicator synchronized on update', () => {
      const [min, setMin] = createSignal(10)
      const [max, setMax] = createSignal(30)
      const [value, setValue] = createSignal(20)

      render(() => (
        <Meter.Root value={value()} min={min()} max={max()}>
          <Meter.Value data-testid="value" />
          <Meter.Track>
            <Meter.Indicator data-testid="indicator" />
          </Meter.Track>
        </Meter.Root>
      ))

      const meter = screen.getByRole('meter')
      expect(meter.getAttribute('aria-valuemin')).toBe('10')
      expect(meter.getAttribute('aria-valuemax')).toBe('30')
      expect(meter.getAttribute('aria-valuenow')).toBe('20')
      expect(screen.getByTestId('value').textContent).toBe(formatPercent(0.5))
      expect(screen.getByTestId('indicator').style.width).toBe('50%')

      setMin(20)
      setMax(60)
      setValue(50)
      flush()

      expect(meter.getAttribute('aria-valuemin')).toBe('20')
      expect(meter.getAttribute('aria-valuemax')).toBe('60')
      expect(meter.getAttribute('aria-valuenow')).toBe('50')
      expect(screen.getByTestId('value').textContent).toBe(formatPercent(0.75))
      expect(screen.getByTestId('indicator').style.width).toBe('75%')
    })

    it.each([
      {
        label: 'value exceeds max',
        props: { value: 150 },
        ariaValueNow: '100',
        ariaValueText: formatPercent(1),
      },
      {
        label: 'value is below min',
        props: { value: -10 },
        ariaValueNow: '0',
        ariaValueText: formatPercent(0),
      },
      {
        label: 'min equals max',
        props: { value: 5, min: 5, max: 5 },
        ariaValueNow: '5',
        ariaValueText: formatPercent(0),
      },
      {
        label: 'value is NaN',
        props: { value: Number.NaN },
        ariaValueNow: '0',
        ariaValueText: formatPercent(0),
      },
    ] as const)(
      'normalizes aria attributes when $label',
      ({ props, ariaValueNow, ariaValueText }) => {
        render(() => <Meter.Root {...props} />)

        const meter = screen.getByRole('meter')
        expect(meter.getAttribute('aria-valuenow')).toBe(ariaValueNow)
        expect(meter.getAttribute('aria-valuetext')).toBe(ariaValueText)
      },
    )
  })

  describe('prop: format', () => {
    it('formats the value', () => {
      const format: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
      const expected = new Intl.NumberFormat(undefined, format).format(30)

      render(() => (
        <Meter.Root value={30} format={format}>
          <Meter.Value data-testid="value" />
        </Meter.Root>
      ))

      expect(screen.getByTestId('value').textContent).toBe(expected)
      expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe(expected)
    })

    it('formats the clamped value while clamping range attributes and indicator width', () => {
      const format: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
      const expected = new Intl.NumberFormat('de-DE', format).format(100)
      const getAriaValueText = vi.fn<(...args: Array<any>) => any>(
        (formatted: string, raw: number) => `${formatted} (raw: ${raw})`,
      )

      render(() => (
        <Meter.Root value={150} locale="de-DE" format={format} getAriaValueText={getAriaValueText}>
          <Meter.Value data-testid="value" />
          <Meter.Track>
            <Meter.Indicator data-testid="indicator" />
          </Meter.Track>
        </Meter.Root>
      ))

      const meter = screen.getByRole('meter')
      expect(meter.getAttribute('aria-valuenow')).toBe('100')
      expect(screen.getByTestId('value').textContent).toBe(expected)
      expect(getAriaValueText).toHaveBeenLastCalledWith(expected, 150)
      expect(meter.getAttribute('aria-valuetext')).toBe(`${expected} (raw: 150)`)
      expect(screen.getByTestId('indicator').style.width).toBe('100%')
    })
  })

  describe('prop: locale', () => {
    it('sets the locale when formatting the value', () => {
      const expectedValue = new Intl.NumberFormat('de-DE').format(86.49)

      render(() => (
        <Meter.Root
          value={86.49}
          format={{
            style: 'decimal',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }}
          locale="de-DE"
        >
          <Meter.Value data-testid="value" />
        </Meter.Root>
      ))

      expect(screen.getByTestId('value').textContent).toBe(expectedValue)
    })

    it('updates formatted aria-valuetext when locale switches from en-US to de-DE', () => {
      const format: Intl.NumberFormatOptions = { maximumFractionDigits: 1 }
      const [locale, setLocale] = createSignal('en-US')

      render(() => <Meter.Root value={1234.5} max={2000} format={format} locale={locale()} />)

      expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe(
        (1234.5).toLocaleString('en-US', format),
      )

      setLocale('de-DE')
      flush()
      expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe(
        (1234.5).toLocaleString('de-DE', format),
      )
    })
  })
})
