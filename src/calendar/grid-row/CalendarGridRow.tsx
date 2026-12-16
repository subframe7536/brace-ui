import type { JSX } from '@solidjs/web'
import { For, Show, createMemo, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render, isRenderCallback } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'
import { useCalendarGridContext } from '../grid/CalendarGridContext'
import { useCalendarRootContext } from '../root/CalendarRootContext'
import type { CalendarDate } from '../utils/types'

const EMPTY_DATES: ReadonlyArray<CalendarDate> = []

export type CalendarGridRowState = Record<string, never>

export type CalendarGridRowChild =
  | JSX.Element
  | ((date: Accessor<CalendarDate>, index: number) => JSX.Element)

export interface CalendarGridRowProps extends Omit<
  BaseUIComponentProps<'tr', CalendarGridRowState>,
  'children'
> {
  /**
   * 0-based week/row index within the surrounding `<Calendar.Grid>`.
   */
  weekIndex?: number | undefined
  /**
   * Row cells, a render function called for each cell date `(date, index) => JSX.Element`
   * (where `date` is a reactive accessor), or a mix of static cells (such as `<Calendar.WeekNumber />`)
   * and a render function.
   */
  children?: CalendarGridRowChild | ReadonlyArray<CalendarGridRowChild>
}

/**
 * A single row of calendar cells inside `<Calendar.GridBody>`.
 * Automatically iterates over cell dates for the given `weekIndex` when given a render-function child.
 * Renders a `<tr>` element.
 */
export function CalendarGridRow(props: CalendarGridRowProps): JSX.Element {
  const rest = omit(props, 'weekIndex', 'children', 'render', 'class', 'style')
  const root = useCalendarRootContext()
  const grid = useCalendarGridContext()

  const dates = createMemo<ReadonlyArray<CalendarDate>>(() => {
    const v = grid.view()
    const idx = props.weekIndex ?? 0
    if (v === 'day') {
      const month = root.months()[grid.monthIndex()]
      return month?.weeks[idx]?.days ?? EMPTY_DATES
    }
    if (v === 'month') {
      const row = root.monthRows()[idx]
      return row ? row.map((item) => item.date) : EMPTY_DATES
    }
    const row = root.yearRows()[idx]
    return row ? row.map((item) => item.date) : EMPTY_DATES
  })

  const renderChildren = (): JSX.Element => {
    const child = props.children
    if (isRenderCallback(child)) {
      return (
        <For each={dates()} keyed={false}>
          {child as (date: Accessor<CalendarDate>, index: number) => JSX.Element}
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
          <For each={dates()} keyed={false}>
            {entry as (date: Accessor<CalendarDate>, index: number) => JSX.Element}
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

export namespace CalendarGridRow {
  export type State = CalendarGridRowState
  export type Props = CalendarGridRowProps
}
