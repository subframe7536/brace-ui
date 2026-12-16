import type { JSX } from '@solidjs/web'
import { For, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'
import { useCalendarRootContext } from '../root/CalendarRootContext'
import type { CalendarWeekdayInfo } from '../utils/types'

export type CalendarGridHeadRowState = Record<string, never>

export type CalendarGridHeadRowChild =
  | JSX.Element
  | ((weekday: Accessor<CalendarWeekdayInfo>, index: number) => JSX.Element)

export interface CalendarGridHeadRowProps extends Omit<
  BaseUIComponentProps<'tr', CalendarGridHeadRowState>,
  'children'
> {
  /**
   * Weekday header cells, a render function called for each localized weekday
   * `(weekday, index) => JSX.Element` (where `weekday` is a reactive accessor),
   * or a mix of static header cells and a render function.
   */
  children?: CalendarGridHeadRowChild | ReadonlyArray<CalendarGridHeadRowChild>
}

function isWeekdayRenderCallback(
  value: unknown,
): value is (weekday: Accessor<CalendarWeekdayInfo>, index: number) => JSX.Element {
  return typeof value === 'function' && value.length > 0
}

/**
 * Row of weekday column headers inside `<Calendar.GridHead>`.
 * Automatically iterates over localized weekdays when given a render-function child.
 * Renders a `<tr>` element.
 */
export function CalendarGridHeadRow(props: CalendarGridHeadRowProps): JSX.Element {
  const rest = omit(props, 'children', 'render', 'class', 'style')
  const root = useCalendarRootContext()

  const renderChildren = (): JSX.Element => {
    const child = props.children
    if (isWeekdayRenderCallback(child)) {
      return (
        <For each={root.weekdays()} keyed={false}>
          {child}
        </For>
      )
    }
    if (Array.isArray(child)) {
      return child.map((entry) =>
        isWeekdayRenderCallback(entry) ? (
          <For each={root.weekdays()} keyed={false}>
            {entry}
          </For>
        ) : (
          (entry as JSX.Element)
        ),
      )
    }
    return child as JSX.Element
  }

  return (
    <Render
      {...rest}
      defaultTag="tr"
      render={props.render}
      state={EMPTY_STATE}
      class={props.class}
      style={props.style}
    >
      {renderChildren()}
    </Render>
  )
}

export namespace CalendarGridHeadRow {
  export type State = CalendarGridHeadRowState
  export type Props = CalendarGridHeadRowProps
}
