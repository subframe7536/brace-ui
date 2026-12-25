import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Progress } from '../index'
import type { ProgressRoot } from '../index'

function formatPercent(value: number): string {
  return value.toLocaleString(undefined, { style: 'percent' })
}

function TestProgress(props: ProgressRoot.Props) {
  return (
    <Progress.Root {...props}>
      <Progress.Label data-testid="label">Upload progress</Progress.Label>
      <Progress.Value data-testid="value" />
      <Progress.Track data-testid="track">
        <Progress.Indicator data-testid="indicator" />
      </Progress.Track>
    </Progress.Root>
  )
}

describe('<Progress.Root />', () => {
  describe('ARIA attributes', () => {
    it('sets the correct ARIA attributes', () => {
      render(() => <TestProgress value={30} />)

      const progressbar = screen.getByRole('progressbar')
      const label = screen.getByTestId('label')

      expect(progressbar.getAttribute('aria-valuenow')).toBe('30')
      expect(progressbar.getAttribute('aria-valuemin')).toBe('0')
      expect(progressbar.getAttribute('aria-valuemax')).toBe('100')
      expect(progressbar.getAttribute('aria-valuetext')).toBe(formatPercent(0.3))
      expect(progressbar.getAttribute('aria-labelledby')).toBe(label.getAttribute('id'))
    })

    it('updates aria-valuenow when value changes', () => {
      const [value, setValue] = createSignal<number | null>(50)
      render(() => <TestProgress value={value()} />)

      const progressbar = screen.getByRole('progressbar')
      expect(progressbar.getAttribute('aria-valuenow')).toBe('50')

      setValue(77)
      flush()
      expect(progressbar.getAttribute('aria-valuenow')).toBe('77')
    })
  })

  describe('data attributes', () => {
    it('keeps every composed part synchronized through indeterminate -> progressing -> complete -> indeterminate', () => {
      const [value, setValue] = createSignal<number | null>(null)
      render(() => <TestProgress value={value()} />)

      const progressbar = screen.getByRole('progressbar')
      const valueEl = screen.getByTestId('value')
      const indicator = screen.getByTestId('indicator')
      const parts = [
        progressbar,
        screen.getByTestId('label'),
        valueEl,
        screen.getByTestId('track'),
        indicator,
      ]

      for (const part of parts) {
        expect(part.hasAttribute('data-indeterminate')).toBe(true)
        expect(part.hasAttribute('data-progressing')).toBe(false)
        expect(part.hasAttribute('data-complete')).toBe(false)
      }
      expect(progressbar.hasAttribute('aria-valuenow')).toBe(false)
      expect(progressbar.getAttribute('aria-valuetext')).toBe('indeterminate progress')
      expect(valueEl.textContent).toBe('')
      expect(indicator.style.width).toBe('')

      setValue(50)
      flush()
      for (const part of parts) {
        expect(part.hasAttribute('data-indeterminate')).toBe(false)
        expect(part.hasAttribute('data-progressing')).toBe(true)
        expect(part.hasAttribute('data-complete')).toBe(false)
      }
      expect(indicator.style.width).toBe('50%')

      setValue(100)
      flush()
      for (const part of parts) {
        expect(part.hasAttribute('data-indeterminate')).toBe(false)
        expect(part.hasAttribute('data-progressing')).toBe(false)
        expect(part.hasAttribute('data-complete')).toBe(true)
      }
      expect(indicator.style.width).toBe('100%')

      setValue(null)
      flush()
      for (const part of parts) {
        expect(part.hasAttribute('data-indeterminate')).toBe(true)
        expect(part.hasAttribute('data-progressing')).toBe(false)
        expect(part.hasAttribute('data-complete')).toBe(false)
      }
      expect(progressbar.hasAttribute('aria-valuenow')).toBe(false)
      expect(valueEl.textContent).toBe('')
      expect(indicator.style.width).toBe('')
    })
  })

  describe('range', () => {
    it('normalizes the formatted value, aria-valuetext, and indicator within a custom range', () => {
      const expected = formatPercent(0.5)

      render(() => (
        <Progress.Root min={20} max={40} value={30}>
          <Progress.Value data-testid="value" />
          <Progress.Track>
            <Progress.Indicator data-testid="indicator" />
          </Progress.Track>
        </Progress.Root>
      ))

      const progressbar = screen.getByRole('progressbar')
      expect(screen.getByTestId('indicator').style.width).toBe('50%')
      expect(screen.getByTestId('value').textContent).toBe(expected)
      expect(progressbar.getAttribute('aria-valuetext')).toBe(expected)
    })

    it('clamps aria-valuenow, value text, and indicator when value overshoots max', () => {
      const expected = formatPercent(1)

      render(() => (
        <Progress.Root min={0} max={40} value={50}>
          <Progress.Value data-testid="value" />
          <Progress.Track>
            <Progress.Indicator data-testid="indicator" />
          </Progress.Track>
        </Progress.Root>
      ))

      const progressbar = screen.getByRole('progressbar')
      expect(progressbar.getAttribute('aria-valuenow')).toBe('40')
      expect(progressbar.getAttribute('aria-valuemax')).toBe('40')
      expect(progressbar.getAttribute('aria-valuetext')).toBe(expected)
      expect(screen.getByTestId('value').textContent).toBe(expected)
      expect(screen.getByTestId('indicator').style.width).toBe('100%')
    })

    it('clamps aria-valuenow, value text, and indicator when value undershoots min', () => {
      const expected = formatPercent(0)

      render(() => (
        <Progress.Root min={20} max={40} value={10}>
          <Progress.Value data-testid="value" />
          <Progress.Track>
            <Progress.Indicator data-testid="indicator" />
          </Progress.Track>
        </Progress.Root>
      ))

      const progressbar = screen.getByRole('progressbar')
      expect(progressbar.getAttribute('aria-valuenow')).toBe('20')
      expect(progressbar.getAttribute('aria-valuemin')).toBe('20')
      expect(progressbar.getAttribute('aria-valuetext')).toBe(expected)
      expect(screen.getByTestId('value').textContent).toBe(expected)
      expect(screen.getByTestId('indicator').style.width).toBe('0%')
    })

    it.each([
      { value: 50, expectedValue: 40 },
      { value: 10, expectedValue: 20 },
    ])(
      'formats the clamped value $expectedValue when custom-formatted value $value is outside range',
      ({ value, expectedValue }) => {
        const format: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
        const expected = new Intl.NumberFormat('de-DE', format).format(expectedValue)
        const getAriaValueText = vi.fn<(...args: Array<any>) => any>(
          (formattedValue: string, rawValue: number | null) => `${formattedValue} (${rawValue})`,
        )

        render(() => (
          <Progress.Root
            min={20}
            max={40}
            value={value}
            locale="de-DE"
            format={format}
            getAriaValueText={getAriaValueText}
          >
            <Progress.Value data-testid="value" />
          </Progress.Root>
        ))

        const progressbar = screen.getByRole('progressbar')
        expect(progressbar.getAttribute('aria-valuenow')).toBe(String(expectedValue))
        expect(screen.getByTestId('value').textContent).toBe(expected)
        expect(getAriaValueText).toHaveBeenLastCalledWith(expected, value)
        expect(progressbar.getAttribute('aria-valuetext')).toBe(`${expected} (${value})`)
      },
    )

    it('reports complete when the value reaches or exceeds max', () => {
      render(() => (
        <Progress.Root min={0} max={40} value={45}>
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
      ))

      expect(screen.getByRole('progressbar').hasAttribute('data-complete')).toBe(true)
    })

    it('normalizes aria attributes when min equals max', () => {
      const expected = formatPercent(0)

      render(() => (
        <Progress.Root min={5} max={5} value={5}>
          <Progress.Value data-testid="value" />
          <Progress.Track>
            <Progress.Indicator data-testid="indicator" />
          </Progress.Track>
        </Progress.Root>
      ))

      const progressbar = screen.getByRole('progressbar')
      expect(progressbar.getAttribute('aria-valuenow')).toBe('5')
      expect(progressbar.getAttribute('aria-valuetext')).toBe(expected)
      expect(screen.getByTestId('value').textContent).toBe(expected)
      expect(screen.getByTestId('indicator').style.width).toBe('0%')
    })

    it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
      'keeps non-finite value %s indeterminate',
      (nonFiniteValue) => {
        render(() => <TestProgress value={nonFiniteValue} />)

        const progressbar = screen.getByRole('progressbar')
        expect(progressbar.hasAttribute('data-indeterminate')).toBe(true)
        expect(progressbar.hasAttribute('aria-valuenow')).toBe(false)
        expect(progressbar.getAttribute('aria-valuetext')).toBe('indeterminate progress')
        expect(screen.getByTestId('value').textContent).toBe('')
        expect(screen.getByTestId('indicator').style.width).toBe('')
      },
    )
  })

  describe('prop: getAriaValueText', () => {
    it('receives the formatted and raw values for determinate and indeterminate states', () => {
      const [val, setVal] = createSignal<number | null>(30)
      const getAriaValueText = vi.fn<(...args: Array<any>) => any>(
        (formattedValue: string, value: number | null) =>
          value === null ? 'Waiting to start' : `${formattedValue} uploaded`,
      )

      render(() => (
        <Progress.Root value={val()} getAriaValueText={getAriaValueText}>
          <Progress.Value data-testid="value" />
        </Progress.Root>
      ))

      const progressbar = screen.getByRole('progressbar')
      const formattedValue = formatPercent(0.3)
      expect(getAriaValueText).toHaveBeenLastCalledWith(formattedValue, 30)
      expect(progressbar.getAttribute('aria-valuetext')).toBe(`${formattedValue} uploaded`)
      expect(screen.getByTestId('value').textContent).toBe(formattedValue)

      setVal(null)
      flush()

      expect(getAriaValueText).toHaveBeenLastCalledWith('', null)
      expect(progressbar.getAttribute('aria-valuetext')).toBe('Waiting to start')
      expect(screen.getByTestId('value').textContent).toBe('')
    })
  })

  describe('prop: format', () => {
    it('formats the value', () => {
      const format: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
      const expected = new Intl.NumberFormat(undefined, format).format(30)

      render(() => (
        <Progress.Root value={30} format={format}>
          <Progress.Value data-testid="value" />
        </Progress.Root>
      ))

      expect(screen.getByTestId('value').textContent).toBe(expected)
      expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe(expected)
    })

    it('reflects format changes reactively', () => {
      const usd: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
      const eur: Intl.NumberFormatOptions = { style: 'currency', currency: 'EUR' }
      const [format, setFormat] = createSignal<Intl.NumberFormatOptions>(usd)

      render(() => (
        <Progress.Root value={30} format={format()}>
          <Progress.Value data-testid="value" />
        </Progress.Root>
      ))

      expect(screen.getByTestId('value').textContent).toBe(
        new Intl.NumberFormat(undefined, usd).format(30),
      )

      setFormat(eur)
      flush()
      expect(screen.getByTestId('value').textContent).toBe(
        new Intl.NumberFormat(undefined, eur).format(30),
      )
    })
  })

  describe('prop: locale', () => {
    it('sets the locale when formatting the value', () => {
      const expectedValue = new Intl.NumberFormat('de-DE').format(70.51)

      render(() => (
        <Progress.Root
          value={70.51}
          format={{
            style: 'decimal',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }}
          locale="de-DE"
        >
          <Progress.Value data-testid="value" />
        </Progress.Root>
      ))

      expect(screen.getByTestId('value').textContent).toBe(expectedValue)
    })

    it('updates formatted aria-valuetext when locale switches from en-US to de-DE', () => {
      const format: Intl.NumberFormatOptions = { maximumFractionDigits: 1 }
      const [locale, setLocale] = createSignal('en-US')

      render(() => <Progress.Root value={1234.5} max={2000} format={format} locale={locale()} />)

      expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe(
        (1234.5).toLocaleString('en-US', format),
      )

      setLocale('de-DE')
      flush()
      expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe(
        (1234.5).toLocaleString('de-DE', format),
      )
    })
  })
})
