import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useCalendarGridContext } from '../grid/CalendarGridContext'
import { useCalendarRootContext } from '../root/CalendarRootContext'

export interface CalendarWeekNumberState extends Record<string, unknown> {
  /**
   * The displayed week number.
   */
  weekNumber: number
}

export interface CalendarWeekNumberProps extends BaseUIComponentProps<
  'th',
  CalendarWeekNumberState
> {
  /**
   * 0-based week index within the surrounding `<Calendar.Grid>` used to derive the week number.
   */
  weekIndex?: number | undefined
  /**
   * Explicit week number to display (overrides `weekIndex`).
   */
  weekNumber?: number | undefined
}

/**
 * Row header displaying the week number for a week row inside `<Calendar.GridRow>`.
 * Renders a `<th scope="row">` element.
 */
export function CalendarWeekNumber(props: CalendarWeekNumberProps): JSX.Element {
  const rest = omit(props, 'weekIndex', 'weekNumber', 'children', 'render', 'class', 'style')
  const root = useCalendarRootContext()
  const grid = useCalendarGridContext()

  const weekNumber = (): number => {
    if (props.weekNumber !== undefined) {
      return props.weekNumber
    }
    return root.months()[grid.monthIndex()]?.weeks[props.weekIndex ?? 0]?.weekNumber ?? 0
  }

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
