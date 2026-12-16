import type { JSX } from '@solidjs/web'
import { For, Show, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'
import { useCalendarRootContext } from '../root/CalendarRootContext'
import type { CalendarWeekdayInfo } from '../utils/types'

export type CalendarGridHeadRowState = Record<string, never>

export interface CalendarGridHeadRowProps extends BaseUIComponentProps<
  'tr',
  CalendarGridHeadRowState
> {
  /**
   * Render function called for each localized weekday, with a reactive weekday accessor.
   * Generated items appear after any `children`.
   */
  renderItem?: ((weekday: Accessor<CalendarWeekdayInfo>, index: number) => JSX.Element) | undefined
}

/**
 * Row of weekday column headers inside `<Calendar.GridHead>`.
 * Renders items automatically when given a `renderItem` callback.
 * Renders a `<tr>` element.
 */
export function CalendarGridHeadRow(props: CalendarGridHeadRowProps): JSX.Element {
  const rest = omit(props, 'children', 'renderItem', 'render', 'class', 'style')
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
      {props.children}
      <Show when={props.renderItem} keyed>
        {(renderItem) => (
          <For each={root.weekdays()} keyed={false}>
            {renderItem}
          </For>
        )}
      </Show>
    </Render>
  )
}

export namespace CalendarGridHeadRow {
  export type State = CalendarGridHeadRowState
  export type Props = CalendarGridHeadRowProps
}
