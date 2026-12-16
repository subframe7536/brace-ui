import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'

export interface CalendarGridRowContextValue {
  readonly rowIndex: Accessor<number>
  readonly weekNumber: Accessor<number | undefined>
}

const [CalendarGridRowContextProvider, useCalendarGridRowContext] =
  createContextProvider<CalendarGridRowContextValue>('CalendarGridRow', { optional: true })

export { CalendarGridRowContextProvider, useCalendarGridRowContext }
