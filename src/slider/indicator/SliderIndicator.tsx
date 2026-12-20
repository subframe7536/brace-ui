import type { JSX } from '@solidjs/web'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import type { SliderRootState } from '../root/SliderRoot'
import { useSliderRootContext } from '../root/SliderRootContext'
import { valueToPercent } from '../utils/helpers'

function getIndicatorStyles(
  vertical: boolean,
  reversed: boolean,
  range: boolean,
  inset: boolean,
  start: number | undefined,
  end: number | undefined,
): JSX.CSSProperties {
  const styles: JSX.CSSProperties & Record<string, unknown> = {
    visibility:
      inset && (start === undefined || (range && end === undefined)) ? 'hidden' : undefined,
    position: vertical ? 'absolute' : 'relative',
    [vertical ? 'width' : 'height']: 'inherit',
  }

  let startValue = `${start ?? 0}%`
  let sizeValue = `${(end ?? 0) - (start ?? 0)}%`

  if (inset) {
    styles['--start-position'] = startValue
    startValue = 'var(--start-position)'

    if (range) {
      styles['--relative-size'] = sizeValue
      sizeValue = 'var(--relative-size)'
    }
  }

  const startEdge = vertical
    ? reversed
      ? 'top'
      : 'bottom'
    : reversed
      ? 'inset-inline-end'
      : 'inset-inline-start'
  styles['--slider-start'] = `${range ? (start ?? 0) : 0}%`
  styles['--slider-end'] = `${range ? (end ?? 0) : (start ?? 0)}%`
  styles[startEdge] = range ? startValue : '0'
  styles[vertical ? 'height' : 'width'] = range ? sizeValue : startValue

  return styles
}

export interface SliderIndicatorState extends SliderRootState {}

export interface SliderIndicatorProps extends BaseUIComponentProps<'div', SliderIndicatorState> {}

/**
 * Visualizes the current value of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderIndicator(props: SliderIndicatorProps): JSX.Element {
  const { indicatorPosition, inset, renderBeforeHydration, state } = useSliderRootContext()

  const computedStyle = (): JSX.CSSProperties => {
    const vertical = state.orientation === 'vertical'
    const currentValues = state.values
    const range = currentValues.length > 1
    const isInset = inset()
    const pos = indicatorPosition()
    const start = isInset ? pos[0] : valueToPercent(currentValues[0]!, state.min, state.max)
    const end = isInset ? pos[1] : valueToPercent(currentValues.at(-1)!, state.min, state.max)
    return getIndicatorStyles(vertical, state.reversed, range, isInset, start, end)
  }

  return (
    <Render
      defaultTag="div"
      state={state}
      data-base-ui-slider-indicator={renderBeforeHydration() ? '' : undefined}
      data-dragging={state.dragging}
      data-orientation={state.orientation}
      data-disabled={state.disabled}
      data-readonly={state.readOnly}
      data-reversed={state.reversed}
      data-valid={state.valid === true}
      data-invalid={state.valid === false}
      data-touched={state.touched}
      data-dirty={state.dirty}
      data-focused={state.focused}
      {...props}
      baseStyle={computedStyle()}
    />
  )
}

export namespace SliderIndicator {
  export type State = SliderIndicatorState
  export type Props = SliderIndicatorProps
}
