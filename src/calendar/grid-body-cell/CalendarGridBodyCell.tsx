import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useCalendarGridContext } from '../grid/CalendarGridContext'
import { useCalendarRootContext } from '../root/CalendarRootContext'
import { getWeekday, isSameDay, isSameMonth, isSameYear } from '../utils/date'
import type { CalendarDate, CalendarView } from '../utils/types'

import { CalendarGridBodyCellContextProvider } from './CalendarGridBodyCellContext'
import type { CalendarGridBodyCellContextValue } from './CalendarGridBodyCellContext'

export interface CalendarGridBodyCellState extends Record<string, unknown> {
  /**
   * The calendar date represented by this cell.
   */
  date: CalendarDate
  /**
   * The view this cell belongs to (`'day'`, `'month'`, or `'year'`).
   */
  view: CalendarView
  /**
   * Whether the cell is currently selected.
   */
  selected: boolean
  /**
   * Whether the cell is disabled.
   */
  disabled: boolean
  /**
   * Whether the date is marked unavailable.
   */
  unavailable: boolean
  /**
   * Whether the day falls outside the surrounding grid's month (day view only).
   */
  outsideMonth: boolean
  /**
   * Whether the cell represents today (day view) or the current month/year.
   */
  today: boolean
  /**
   * Whether the cell falls inside the selected range.
   */
  inRange: boolean
  /**
   * Whether the cell is the start of the selected range.
   */
  rangeStart: boolean
  /**
   * Whether the cell is the end of the selected range.
   */
  rangeEnd: boolean
  /**
   * Whether the cell falls inside the hover/focus range preview.
   */
  highlighted: boolean
  /**
   * Whether the cell is the start of the hover/focus range preview.
   */
  highlightedRangeStart: boolean
  /**
   * Whether the cell is the end of the hover/focus range preview.
   */
  highlightedRangeEnd: boolean
  /**
   * Whether the cell falls on a weekend day (day view only).
   */
  weekend: boolean
}

export interface CalendarGridBodyCellProps extends BaseUIComponentProps<
  'td',
  CalendarGridBodyCellState
> {
  /**
   * The `CalendarDate` represented by this cell.
   */
  date: CalendarDate
}

/**
 * Grid cell (`role="gridcell"`) representing a single day, month, or year inside `<Calendar.GridRow>`.
 * Renders a `<td>` element.
 */
export function CalendarGridBodyCell(props: CalendarGridBodyCellProps): JSX.Element {
  const rest = omit(props, 'date', 'render', 'class', 'style')
  const root = useCalendarRootContext()
  const grid = useCalendarGridContext()

  const date = (): CalendarDate => props.date
  const view = (): CalendarView => grid.view()

  const outsideMonth = (): boolean =>
    view() === 'day' ? !isSameMonth(date(), grid.month()) : false

  const unavailable = (): boolean => (view() === 'day' ? root.isDateUnavailable(date()) : false)

  const disabled = (): boolean => {
    const v = view()
    const d = date()
    if (v === 'day') {
      return root.isDateDisabled(d) || (outsideMonth() && !root.outsideDaysSelectable())
    }
    if (v === 'month') {
      return root.isMonthDisabled(d.year, d.month)
    }
    return root.isYearDisabled(d.year)
  }

  const selected = (): boolean => {
    const v = view()
    const d = date()
    if (v === 'day') {
      return root.isDateSelected(d)
    }
    if (v === 'month') {
      return root.isMonthSelected(d.year, d.month)
    }
    return root.isYearSelected(d.year)
  }

  const isToday = (): boolean => {
    const v = view()
    const d = date()
    const t = root.todayDate()
    if (v === 'day') {
      return isSameDay(d, t)
    }
    if (v === 'month') {
      return isSameMonth(d, t)
    }
    return isSameYear(d, t)
  }

  const focused = (): boolean => {
    const v = view()
    const d = date()
    if (v === 'day') {
      return !outsideMonth() && root.isDateFocused(d)
    }
    const f = root.effectiveFocusedDate()
    if (v === 'month') {
      return isSameMonth(d, f)
    }
    return isSameYear(d, f)
  }

  const inRange = (): boolean => (view() === 'day' ? root.isDateInRange(date()) : false)
  const rangeStart = (): boolean => (view() === 'day' ? root.isRangeStart(date()) : false)
  const rangeEnd = (): boolean => (view() === 'day' ? root.isRangeEnd(date()) : false)
  const highlighted = (): boolean => (view() === 'day' ? root.isDateHighlighted(date()) : false)
  const highlightedRangeStart = (): boolean =>
    view() === 'day' ? root.isHighlightStart(date()) : false
  const highlightedRangeEnd = (): boolean =>
    view() === 'day' ? root.isHighlightEnd(date()) : false
  const weekend = (): boolean =>
    view() === 'day' ? root.weekendDays().has(getWeekday(date())) : false

  const cellContext: CalendarGridBodyCellContextValue = {
    date,
    view,
    selected,
    disabled,
    unavailable,
    outsideMonth,
    today: isToday,
    focused,
    inRange,
    rangeStart,
    rangeEnd,
    highlighted,
    highlightedRangeStart,
    highlightedRangeEnd,
    weekend,
  }

  const state: CalendarGridBodyCellState = {
    get date() {
      return date()
    },
    get view() {
      return view()
    },
    get selected() {
      return selected()
    },
    get disabled() {
      return disabled()
    },
    get unavailable() {
      return unavailable()
    },
    get outsideMonth() {
      return outsideMonth()
    },
    get today() {
      return isToday()
    },
    get inRange() {
      return inRange()
    },
    get rangeStart() {
      return rangeStart()
    },
    get rangeEnd() {
      return rangeEnd()
    },
    get highlighted() {
      return highlighted()
    },
    get highlightedRangeStart() {
      return highlightedRangeStart()
    },
    get highlightedRangeEnd() {
      return highlightedRangeEnd()
    },
    get weekend() {
      return weekend()
    },
  }

  return (
    <CalendarGridBodyCellContextProvider value={cellContext}>
      <Render
        {...rest}
        defaultTag="td"
        render={props.render}
        state={state}
        class={props.class}
        style={props.style}
        role={props.role ?? 'gridcell'}
        aria-selected={selected() ? 'true' : undefined}
        aria-disabled={disabled() || unavailable() ? 'true' : undefined}
        data-selected={selected() || undefined}
        data-disabled={disabled() || undefined}
        data-unavailable={unavailable() || undefined}
        data-outside-month={outsideMonth() || undefined}
        data-today={isToday() || undefined}
        data-in-range={inRange() || undefined}
        data-range-start={rangeStart() || undefined}
        data-range-end={rangeEnd() || undefined}
        data-highlighted={highlighted() || undefined}
        data-highlighted-range-start={highlightedRangeStart() || undefined}
        data-highlighted-range-end={highlightedRangeEnd() || undefined}
        data-weekend={weekend() || undefined}
      />
    </CalendarGridBodyCellContextProvider>
  )
}

export namespace CalendarGridBodyCell {
  export type State = CalendarGridBodyCellState
  export type Props = CalendarGridBodyCellProps
}
