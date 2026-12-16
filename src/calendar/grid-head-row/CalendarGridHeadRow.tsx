import type { JSX } from '@solidjs/web'
import { For, Show, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render, isRenderCallback } from '../../internals/render'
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
    if (isRenderCallback(child)) {
      return (
        <For each={root.weekdays()} keyed={false}>
          {child as (weekday: Accessor<CalendarWeekdayInfo>, index: number) => JSX.Element}
        </For>
      )
    }
    if (Array.isArray(child)) {
      const hasParameterizedCallback = child.some(
        (entry) => isRenderCallback(entry) && entry.length > 0,
      )
      return child.map((entry) => (
        <Show
          when={isRenderCallback(entry) && (!hasParameterizedCallback || entry.length > 0)}
          fallback={entry as JSX.Element}
        >
          <For each={root.weekdays()} keyed={false}>
            {entry as (weekday: Accessor<CalendarWeekdayInfo>, index: number) => JSX.Element}
          </For>
        </Show>
      ))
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
