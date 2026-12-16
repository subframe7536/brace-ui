import type { JSX } from '@solidjs/web'
import { For, Show, createMemo, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'
import { useCalendarGridContext } from '../grid/CalendarGridContext'
import { useCalendarRootContext } from '../root/CalendarRootContext'
import type { CalendarDate } from '../utils/types'

const EMPTY_DATES: ReadonlyArray<CalendarDate> = []

export type CalendarGridRowState = Record<string, never>

export interface CalendarGridRowProps extends BaseUIComponentProps<'tr', CalendarGridRowState> {
  /**
   * 0-based week/row index within the surrounding `<Calendar.Grid>`.
   */
  weekIndex?: number | undefined
  /**
   * Render function called for each date in this row, with a reactive date accessor.
   * Generated items appear after any `children`.
   */
  renderItem?: ((date: Accessor<CalendarDate>, index: number) => JSX.Element) | undefined
}

/**
 * A single row of calendar cells inside `<Calendar.GridBody>`.
 * Renders items automatically when given a `renderItem` callback.
 * Renders a `<tr>` element.
 */
export function CalendarGridRow(props: CalendarGridRowProps): JSX.Element {
  const rest = omit(props, 'weekIndex', 'children', 'renderItem', 'render', 'class', 'style')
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

  return (
    <Render
      {...rest}
      defaultTag="tr"
      render={props.render}
      state={EMPTY_STATE}
      class={props.class}
      style={props.style}
    >
      {props.children}
      <Show when={props.renderItem} keyed>
        {(renderItem) => (
          <For each={dates()} keyed={false}>
            {renderItem}
          </For>
        )}
      </Show>
    </Render>
  )
}

export namespace CalendarGridRow {
  export type State = CalendarGridRowState
  export type Props = CalendarGridRowProps
}
