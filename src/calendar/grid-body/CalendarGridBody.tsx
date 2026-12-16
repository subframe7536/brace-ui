import type { JSX } from '@solidjs/web'
import { For, Show, createMemo, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'
import { useCalendarGridContext } from '../grid/CalendarGridContext'
import { useCalendarRootContext } from '../root/CalendarRootContext'

export type CalendarGridBodyState = Record<string, never>

export interface CalendarGridBodyProps extends BaseUIComponentProps<
  'tbody',
  CalendarGridBodyState
> {
  /**
   * Render function called for each visible row, with a reactive 0-based week/row index.
   * Generated items appear after any `children`.
   */
  renderItem?: ((weekIndex: Accessor<number>, index: number) => JSX.Element) | undefined
}

/**
 * Body container for calendar rows inside `<Calendar.Grid>`.
 * Renders items automatically when given a `renderItem` callback.
 * Renders a `<tbody>` element.
 */
export function CalendarGridBody(props: CalendarGridBodyProps): JSX.Element {
  const rest = omit(props, 'children', 'renderItem', 'render', 'class', 'style')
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

  return (
    <Render
      {...rest}
      defaultTag="tbody"
      render={props.render}
      state={EMPTY_STATE}
      class={props.class}
      style={props.style}
    >
      {props.children}
      <Show when={props.renderItem} keyed>
        {(renderItem) => (
          <For each={weekIndices()} keyed={false}>
            {renderItem}
          </For>
        )}
      </Show>
    </Render>
  )
}

export namespace CalendarGridBody {
  export type State = CalendarGridBodyState
  export type Props = CalendarGridBodyProps
}
