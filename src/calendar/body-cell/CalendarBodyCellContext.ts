import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { CalendarDate, CalendarView } from '../utils/types'

export interface CalendarBodyCellContextValue {
  readonly date: Accessor<CalendarDate>
  readonly view: Accessor<CalendarView>
  readonly selected: Accessor<boolean>
  readonly disabled: Accessor<boolean>
  readonly unavailable: Accessor<boolean>
  readonly outsideMonth: Accessor<boolean>
  readonly today: Accessor<boolean>
  readonly focused: Accessor<boolean>
  readonly inRange: Accessor<boolean>
  readonly rangeStart: Accessor<boolean>
  readonly rangeEnd: Accessor<boolean>
  readonly highlighted: Accessor<boolean>
  readonly highlightedRangeStart: Accessor<boolean>
  readonly highlightedRangeEnd: Accessor<boolean>
  readonly weekend: Accessor<boolean>
}

const [CalendarBodyCellContextProvider, useCalendarBodyCellContext] =
  createContextProvider<CalendarBodyCellContextValue>('CalendarBodyCell')

export { CalendarBodyCellContextProvider, useCalendarBodyCellContext }
