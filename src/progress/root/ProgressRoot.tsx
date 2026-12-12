import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, omit, onSettled } from 'solid-js'

import { formatRangeValue } from '../../internals/number-format'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { VISUALLY_HIDDEN_STYLE, clamp, valueToPercent } from '../../internals/utils'

import { ProgressRootProvider } from './ProgressRootContext'
import type { ProgressRootContextValue, ProgressRootDataAttrs } from './ProgressRootContext'

export type ProgressStatus = 'indeterminate' | 'progressing' | 'complete'

export interface ProgressRootState extends Record<string, unknown> {
  /**
   * The current status.
   */
  status: ProgressStatus
  /**
   * The component orientation.
   */
  orientation: Orientation
  /**
   * The normalized completion percentage (`0`–`100`), or `null` when indeterminate.
   */
  percentage: number | null
}

export interface ProgressRootProps extends BaseUIComponentProps<'div', ProgressRootState> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of the progress bar.
   */
  'aria-valuetext'?: JSX.AriaAttributes['aria-valuetext'] | undefined
  /**
   * Options to format the value.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * Accepts a function which returns a string value that provides a human-readable text alternative for the current value of the progress bar.
   */
  getAriaValueText?: ((formattedValue: string, value: number | null) => string) | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The maximum value.
   * @default 100
   */
  max?: number | undefined
  /**
   * The minimum value.
   * @default 0
   */
  min?: number | undefined
  /**
   * The component orientation.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
  /**
   * The current value. The component is indeterminate when value is `null`.
   */
  value: number | null
}

/**
 * Groups all parts of the progress bar and provides the task completion status to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function ProgressRoot(props: ProgressRootProps): JSX.Element {
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined)

  const [hydrated, setHydrated] = createSignal(false)
  onSettled(() => {
    setHydrated(true)
  })

  const min = () => props.min ?? 0
  const max = () => props.max ?? 100
  const orientation = (): Orientation => props.orientation ?? 'horizontal'

  const metrics = createMemo(() => {
    const value = props.value
    const minVal = min()
    const maxVal = max()
    const formatLocale = props.locale ?? (hydrated() ? undefined : 'en-US')

    if (value !== undefined && value !== null && Number.isFinite(value)) {
      const rawPercentage = valueToPercent(value, minVal, maxVal)
      const percentageValue = clamp(Number.isNaN(rawPercentage) ? 0 : rawPercentage, 0, 100)
      const clampedValue = clamp(value, minVal, maxVal)
      const status: ProgressStatus = clampedValue === maxVal ? 'complete' : 'progressing'
      const formattedValue = formatRangeValue(
        clampedValue,
        percentageValue,
        formatLocale,
        props.format,
      )
      return {
        status,
        percentageValue,
        clampedValue,
        formattedValue,
        defaultAriaValueText: formattedValue,
      }
    }

    return {
      status: 'indeterminate' as ProgressStatus,
      percentageValue: null,
      clampedValue: null,
      formattedValue: '',
      defaultAriaValueText: 'indeterminate progress',
    }
  })

  const status = createMemo<ProgressStatus>(() => metrics().status)
  const state: ProgressRootState = {
    get status() {
      return status()
    },
    get orientation() {
      return orientation()
    },
    get percentage() {
      return metrics().percentageValue
    },
  }

  const ariaValueText = (): string => {
    const current = metrics()
    return props.getAriaValueText
      ? props.getAriaValueText(current.formattedValue, props.value)
      : current.defaultAriaValueText
  }

  const dataAttrs: ProgressRootDataAttrs = {
    get 'data-complete'() {
      return status() === 'complete'
    },
    get 'data-indeterminate'() {
      return status() === 'indeterminate'
    },
    get 'data-progressing'() {
      return status() === 'progressing'
    },
    get 'data-orientation'() {
      return orientation()
    },
  }

  const contextValue: ProgressRootContextValue = {
    percentageValue: () => metrics().percentageValue,
    value: () => props.value,
    formattedValue: () => metrics().formattedValue,
    status,
    orientation,
    labelId,
    setLabelId,
    state,
    dataAttrs,
  }

  const rest = omit(
    props,
    'format',
    'getAriaValueText',
    'locale',
    'max',
    'min',
    'orientation',
    'value',
    'children',
  )

  return (
    <ProgressRootProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        role="progressbar"
        aria-labelledby={labelId()}
        aria-valuemax={max()}
        aria-valuemin={min()}
        aria-valuenow={metrics().clampedValue ?? undefined}
        aria-valuetext={ariaValueText()}
        {...dataAttrs}
        {...rest}
        baseStyle={
          metrics().percentageValue !== null
            ? ({ '--progress-percentage': `${metrics().percentageValue}%` } as JSX.CSSProperties)
            : undefined
        }
      >
        {props.children}
        <span role="presentation" style={VISUALLY_HIDDEN_STYLE}>
          {/* force NVDA to read the label https://github.com/mui/base-ui/issues/4184 */}x
        </span>
      </Render>
    </ProgressRootProvider>
  )
}

export namespace ProgressRoot {
  export type State = ProgressRootState
  export type Props = ProgressRootProps
}
