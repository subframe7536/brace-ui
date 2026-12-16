import type { JSX } from '@solidjs/web'
import { For, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'
import { useCalendarRootContext } from '../root/CalendarRootContext'
import type { CalendarWeekdayInfo } from '../utils/types'

export type CalendarGridHeadRowState = Record<string, never>

export interface CalendarGridHeadRowProps extends Omit<
  BaseUIComponentProps<'tr', CalendarGridHeadRowState>,
  'children'
> {
  /**
   * Render function called for each localized weekday, with a reactive weekday accessor.
   */
  children: (weekday: Accessor<CalendarWeekdayInfo>, index: number) => JSX.Element
}

/**
 * Row of weekday column headers inside `<Calendar.GridHead>`.
 * Iterates over its items using its children as a render function.
 * Renders a `<tr>` element.
 */
export function CalendarGridHeadRow(props: CalendarGridHeadRowProps): JSX.Element {
  const rest = omit(props, 'children', 'render', 'class', 'style')
  const root = useCalendarRootContext()

  return (
    <Render
      {...rest}
      defaultTag="tr"
      render={props.render}
      state={EMPTY_STATE}
      class={props.class}
      style={props.style}
    >
      <For each={root.weekdays()} keyed={false}>
        {props.children}
      </For>
    </Render>
  )
}

export namespace CalendarGridHeadRow {
  export type State = CalendarGridHeadRowState
  export type Props = CalendarGridHeadRowProps
}
