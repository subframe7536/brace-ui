import type { JSX } from '@solidjs/web'
import { For, createMemo, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render, isRenderCallback } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'
import { useCalendarGridContext } from '../grid/CalendarGridContext'
import { useCalendarRootContext } from '../root/CalendarRootContext'

export type CalendarGridBodyState = Record<string, never>

export interface CalendarGridBodyProps extends Omit<
  BaseUIComponentProps<'tbody', CalendarGridBodyState>,
  'children'
> {
  /**
   * Render function called for each row in the grid, receiving a reactive 0-based week/row index accessor.
   * Also accepts static `JSX.Element` children for custom layouts.
   */
  children?: JSX.Element | ((weekIndex: Accessor<number>, index: number) => JSX.Element)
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

  const weekIndices = createMemo(() => Array.from({ length: rowCount() }, (_, i) => i))

  const renderChildren = (): JSX.Element => {
    const child = props.children
    if (isRenderCallback(child)) {
      const renderRow = child as (weekIndex: Accessor<number>, index: number) => JSX.Element
      return (
        <For each={weekIndices()} keyed={false}>
          {renderRow}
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
