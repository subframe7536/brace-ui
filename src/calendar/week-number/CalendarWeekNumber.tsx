import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useCalendarGridRowContext } from '../grid-row/CalendarGridRowContext'

export interface CalendarWeekNumberState extends Record<string, unknown> {
  /**
   * Week number for the row.
   */
  weekNumber: number
}

export interface CalendarWeekNumberProps extends BaseUIComponentProps<
  'th',
  CalendarWeekNumberState
> {
  /**
   * Week number to display. Defaults to the surrounding `<Calendar.GridRow>`'s week number.
   */
  weekNumber?: number | undefined
}

/**
 * Row header displaying the week number for a `<Calendar.GridRow>`.
 * Renders a `<th scope="row">` element.
 */
export function CalendarWeekNumber(props: CalendarWeekNumberProps): JSX.Element {
  const rest = omit(props, 'weekNumber', 'children', 'render', 'class', 'style')
  const row = useCalendarGridRowContext()

  const weekNumber = (): number => props.weekNumber ?? row?.weekNumber() ?? 0

  const state: CalendarWeekNumberState = {
    get weekNumber() {
      return weekNumber()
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
      scope={props.scope ?? 'row'}
      aria-label={props['aria-label'] ?? `Week ${weekNumber()}`}
      data-week-number=""
    >
      {props.children ?? weekNumber()}
    </Render>
  )
}

export namespace CalendarWeekNumber {
  export type State = CalendarWeekNumberState
  export type Props = CalendarWeekNumberProps
}
