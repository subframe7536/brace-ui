import type { JSX } from '@solidjs/web'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import type { ProgressRootState } from '../root/ProgressRoot'
import { useProgressRootContext } from '../root/ProgressRootContext'

export interface ProgressIndicatorState extends ProgressRootState {}

export interface ProgressIndicatorProps extends BaseUIComponentProps<
  'div',
  ProgressIndicatorState
> {}

/**
 * Visualizes the completion status of the task.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function ProgressIndicator(props: ProgressIndicatorProps): JSX.Element {
  const ctx = useProgressRootContext()
  const baseStyle = (): JSX.CSSProperties | undefined => {
    const pct = ctx.percentageValue()
    const internalStyle: JSX.CSSProperties =
      pct === undefined || pct === null
        ? {}
        : ctx.orientation() === 'vertical'
          ? ({
              '--progress-percentage': `${pct}%`,
              'inset-block-end': 0,
              width: 'inherit',
              height: `${pct}%`,
            } as JSX.CSSProperties)
          : ({
              '--progress-percentage': `${pct}%`,
              'inset-inline-start': 0,
              height: 'inherit',
              width: `${pct}%`,
            } as JSX.CSSProperties)

    return internalStyle
  }

  return (
    <Render
      defaultTag="div"
      state={ctx.state}
      {...ctx.dataAttrs}
      {...props}
      baseStyle={baseStyle()}
    />
  )
}

export namespace ProgressIndicator {
  export type State = ProgressIndicatorState
  export type Props = ProgressIndicatorProps
}
