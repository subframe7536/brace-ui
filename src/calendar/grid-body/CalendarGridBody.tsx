import type { JSX } from '@solidjs/web'
import { For, createMemo, omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'
import { CalendarGridRowContextProvider } from '../grid-row/CalendarGridRowContext'
import { useCalendarGridContext } from '../grid/CalendarGridContext'
import { useCalendarRootContext } from '../root/CalendarRootContext'

export type CalendarGridBodyState = Record<string, never>

export interface CalendarGridBodyProps extends Omit<
  BaseUIComponentProps<'tbody', CalendarGridBodyState>,
  'children'
> {
  /**
   * Render function called for each row in the grid, receiving the 0-based row index.
   * Also accepts static `JSX.Element` children for custom layouts.
   */
  children?: JSX.Element | ((rowIndex: number) => JSX.Element)
}

/**
 * Body container for calendar rows inside `<Calendar.Grid>`.
 * Automatically iterates over visible rows (weeks in day view, or month/year rows) when given a render-function child.
 * Renders a `<tbody>` element.
 */
export function CalendarGridBody(props: CalendarGridBodyProps): JSX.Element {
  const rest = omit(props, 'children', 'render', 'class', 'style')
  const root = useCalendarRootContext()
  const grid = useCalendarGridContext()

  const rowCount = createMemo(() => {
    const v = grid.view()
    if (v === 'day') {
      const month = root.months()[grid.monthIndex()]
      return month ? month.weeks.length : 0
    }
    if (v === 'month') {
      return root.monthRows().length
    }
    return root.yearRows().length
  })

  const rowIndices = createMemo(() => Array.from({ length: rowCount() }, (_, i) => i))

  const getWeekNumber = (index: number): number | undefined => {
    if (grid.view() !== 'day') {
      return undefined
    }
    return root.months()[grid.monthIndex()]?.weeks[index]?.weekNumber
  }

  const renderChildren = (): JSX.Element => {
    const child = props.children
    if (typeof child === 'function') {
      const renderRow = child as (rowIndex: number) => JSX.Element
      return (
        <For each={rowIndices()}>
          {(rowIndex) => (
            <CalendarGridRowContextProvider
              value={{
                rowIndex: () => rowIndex,
                weekNumber: () => getWeekNumber(rowIndex),
              }}
            >
              {renderRow(rowIndex)}
            </CalendarGridRowContextProvider>
          )}
        </For>
      )
    }
    return child
  }

  return (
    <Render
      {...rest}
      defaultTag="tbody"
      render={props.render}
      state={EMPTY_STATE}
      class={props.class}
      style={props.style}
    >
      {renderChildren()}
    </Render>
  )
}

export namespace CalendarGridBody {
  export type State = CalendarGridBodyState
  export type Props = CalendarGridBodyProps
}
