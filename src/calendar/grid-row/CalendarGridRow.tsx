import type { JSX } from '@solidjs/web'
import { For, createMemo, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'
import { useCalendarGridContext } from '../grid/CalendarGridContext'
import { useCalendarRootContext } from '../root/CalendarRootContext'
import type { CalendarDate } from '../utils/types'

import { CalendarGridRowContextProvider, useCalendarGridRowContext } from './CalendarGridRowContext'

const EMPTY_DATES: ReadonlyArray<CalendarDate> = []

export type CalendarGridRowState = Record<string, never>

export type CalendarGridRowChild =
  | JSX.Element
  | ((date: CalendarDate, index: Accessor<number>) => JSX.Element)

export interface CalendarGridRowProps extends Omit<
  BaseUIComponentProps<'tr', CalendarGridRowState>,
  'children'
> {
  /**
   * 0-based row index within the surrounding `<Calendar.Grid>`.
   * Inferred automatically when rendered inside `<Calendar.GridBody>`.
   */
  rowIndex?: number | undefined
  /**
   * Row cells, a render function called for each cell date `(date, index) => JSX.Element`,
   * or a mix of static cells (such as `<Calendar.WeekNumber />`) and a render function.
   */
  children?: CalendarGridRowChild | ReadonlyArray<CalendarGridRowChild>
}

function isDateRenderCallback(
  value: unknown,
): value is (date: CalendarDate, index: Accessor<number>) => JSX.Element {
  return typeof value === 'function' && value.length > 0
}

/**
 * A single row of calendar cells inside `<Calendar.GridBody>`.
 * Automatically iterates over cell dates for the current row when given a render-function child.
 * Renders a `<tr>` element.
 */
export function CalendarGridRow(props: CalendarGridRowProps): JSX.Element {
  const rest = omit(props, 'rowIndex', 'children', 'render', 'class', 'style')
  const root = useCalendarRootContext()
  const grid = useCalendarGridContext()
  const parentRow = useCalendarGridRowContext()

  const rowIndex = (): number => props.rowIndex ?? parentRow?.rowIndex() ?? 0

  const dates = createMemo<ReadonlyArray<CalendarDate>>(() => {
    const v = grid.view()
    const idx = rowIndex()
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

  const weekNumber = (): number | undefined => {
    if (grid.view() !== 'day') {
      return undefined
    }
    return root.months()[grid.monthIndex()]?.weeks[rowIndex()]?.weekNumber
  }

  const renderChildren = (): JSX.Element => {
    const child = props.children
    if (isDateRenderCallback(child)) {
      return <For each={dates()}>{child}</For>
    }
    if (Array.isArray(child)) {
      return child.map((entry) =>
        isDateRenderCallback(entry) ? <For each={dates()}>{entry}</For> : (entry as JSX.Element),
      )
    }
    return child as JSX.Element
  }

  return (
    <CalendarGridRowContextProvider value={{ rowIndex, weekNumber }}>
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
    </CalendarGridRowContextProvider>
  )
}

export namespace CalendarGridRow {
  export type State = CalendarGridRowState
  export type Props = CalendarGridRowProps
}
