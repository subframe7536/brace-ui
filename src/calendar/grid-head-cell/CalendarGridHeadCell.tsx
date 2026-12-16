import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import type { CalendarWeekdayInfo } from '../utils/types'

export interface CalendarGridHeadCellState extends Record<string, unknown> {
  /**
   * Whether this weekday column represents a weekend day for the active locale.
   */
  weekend: boolean
}

export interface CalendarGridHeadCellProps extends BaseUIComponentProps<
  'th',
  CalendarGridHeadCellState
> {
  /**
   * Optional weekday metadata from `calendar.weekdays()`. When provided, sets `<th abbr>`
   * to `weekday.long`, `data-weekend` when applicable, and defaults children to `weekday.short`.
   */
  weekday?: CalendarWeekdayInfo | undefined
}

/**
 * Column header cell inside `<Calendar.GridHeadRow>` for a weekday or week-number column.
 * Renders a `<th scope="col">` element.
 */
export function CalendarGridHeadCell(props: CalendarGridHeadCellProps): JSX.Element {
  const rest = omit(props, 'weekday', 'children', 'render', 'class', 'style')

  const isWeekend = (): boolean => Boolean(props.weekday?.isWeekend)

  const state: CalendarGridHeadCellState = {
    get weekend() {
      return isWeekend()
    },
  }

  return (
    <Render
      {...rest}
      defaultTag="th"
      render={props.render}
      state={state}
      class={props.class}
      style={props.style}
      scope={props.scope ?? 'col'}
      abbr={props.abbr ?? props.weekday?.long}
      data-weekend={isWeekend() || undefined}
    >
      {props.children ?? props.weekday?.short}
    </Render>
  )
}

export namespace CalendarGridHeadCell {
  export type State = CalendarGridHeadCellState
  export type Props = CalendarGridHeadCellProps
}
