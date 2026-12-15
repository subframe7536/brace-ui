import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type {
  CalendarDate,
  CalendarMonthCellData,
  CalendarMonthGrid,
  CalendarNavigationStep,
  CalendarSelectionMode,
  CalendarView,
  CalendarWeekday,
  CalendarWeekdayInfo,
  CalendarYearCellData,
  CalendarYearMonth,
} from '../utils/types'

/**
 * Public reactive handle returned by `Calendar.useCalendar()` and passed to
 * `<Calendar.Root>` render-function children.
 */
export interface CalendarInstance {
  /**
   * Active calendar view (`'day'`, `'month'`, or `'year'`).
   */
  readonly view: Accessor<CalendarView>
  /**
   * Active selection mode (`'single'`, `'multiple'`, or `'range'`).
   */
  readonly mode: Accessor<CalendarSelectionMode>
  /**
   * Anchor year and month of the visible calendar window.
   */
  readonly visibleMonth: Accessor<CalendarYearMonth>
  /**
   * Currently focused date for roving keyboard navigation.
   */
  readonly focusedDate: Accessor<CalendarDate>
  /**
   * Computed visible month grids for the `'day'` view.
   */
  readonly months: Accessor<ReadonlyArray<CalendarMonthGrid>>
  /**
   * Localized weekday header metadata ordered from `weekStartsOn`.
   */
  readonly weekdays: Accessor<ReadonlyArray<CalendarWeekdayInfo>>
  /**
   * Computed month rows for `<Calendar.Grid view="month">`.
   */
  readonly monthRows: Accessor<ReadonlyArray<ReadonlyArray<CalendarMonthCellData>>>
  /**
   * Computed year rows for `<Calendar.Grid view="year">`.
   */
  readonly yearRows: Accessor<ReadonlyArray<ReadonlyArray<CalendarYearCellData>>>
  /**
   * Formatted heading text for the current view and visible range.
   */
  readonly headingText: Accessor<string>
  /**
   * Whether the calendar is disabled.
   */
  readonly disabled: Accessor<boolean>
  /**
   * Whether the calendar is read-only.
   */
  readonly readOnly: Accessor<boolean>
  /**
   * Navigates backward by the specified step (defaults to `'auto'`).
   */
  navigatePrev: (step?: CalendarNavigationStep) => void
  /**
   * Navigates forward by the specified step (defaults to `'auto'`).
   */
  navigateNext: (step?: CalendarNavigationStep) => void
  /**
   * Jumps the visible calendar window to the specified year and month.
   */
  navigateToMonth: (yearMonth: CalendarYearMonth) => void
  /**
   * Jumps the visible calendar window and focus target to today's date.
   */
  navigateToToday: () => void
  /**
   * Moves keyboard focus to `date` and reveals its month if needed.
   */
  focusDate: (date: CalendarDate) => void
  /**
   * Switches the active calendar view (clamped to `[minView, maxView]`).
   */
  setView: (view: CalendarView) => void
  /**
   * Clears the current selection.
   */
  clear: () => void
}

export interface CalendarRootContextValue {
  readonly mode: Accessor<CalendarSelectionMode>
  readonly view: Accessor<CalendarView>
  readonly minView: Accessor<CalendarView>
  readonly maxView: Accessor<CalendarView>
  readonly locale: Accessor<string>
  readonly weekStartsOn: Accessor<CalendarWeekday>
  readonly weekendDays: Accessor<ReadonlySet<CalendarWeekday>>
  readonly disabled: Accessor<boolean>
  readonly readOnly: Accessor<boolean>
  readonly outsideDaysSelectable: Accessor<boolean>
  readonly numberOfMonths: Accessor<number>
  readonly yearPageSize: Accessor<number>
  readonly monthGridColumns: Accessor<number>
  readonly yearGridColumns: Accessor<number>
  readonly todayDate: Accessor<CalendarDate>
  readonly minDate: Accessor<CalendarDate | undefined>
  readonly maxDate: Accessor<CalendarDate | undefined>
  readonly visibleMonth: Accessor<CalendarYearMonth>
  readonly focusedDate: Accessor<CalendarDate>
  readonly effectiveFocusedDate: Accessor<CalendarDate>
  readonly hoveredDate: Accessor<CalendarDate | null>
  setHoveredDate: (date: CalendarDate | null) => void
  readonly months: Accessor<ReadonlyArray<CalendarMonthGrid>>
  readonly weekdays: Accessor<ReadonlyArray<CalendarWeekdayInfo>>
  readonly monthRows: Accessor<ReadonlyArray<ReadonlyArray<CalendarMonthCellData>>>
  readonly yearRows: Accessor<ReadonlyArray<ReadonlyArray<CalendarYearCellData>>>
  readonly headingId: Accessor<string>
  readonly headingText: Accessor<string>
  getMonthHeadingText: (monthIndex: number) => string
  isDateDisabled: (date: CalendarDate) => boolean
  isDateUnavailable: (date: CalendarDate) => boolean
  isMonthDisabled: (year: number, month: number) => boolean
  isYearDisabled: (year: number) => boolean
  isDateFocused: (date: CalendarDate) => boolean
  isDateSelected: (date: CalendarDate) => boolean
  isDateInRange: (date: CalendarDate) => boolean
  isRangeStart: (date: CalendarDate) => boolean
  isRangeEnd: (date: CalendarDate) => boolean
  isDateHighlighted: (date: CalendarDate) => boolean
  isHighlightStart: (date: CalendarDate) => boolean
  isHighlightEnd: (date: CalendarDate) => boolean
  isMonthSelected: (year: number, month: number) => boolean
  isYearSelected: (year: number) => boolean
  canNavigatePrev: (step?: CalendarNavigationStep) => boolean
  canNavigateNext: (step?: CalendarNavigationStep) => boolean
  readonly canStepUpView: Accessor<boolean>
  navigatePrev: (step: CalendarNavigationStep, event?: Event, trigger?: Element) => void
  navigateNext: (step: CalendarNavigationStep, event?: Event, trigger?: Element) => void
  stepUpView: (targetView?: CalendarView, event?: Event, trigger?: Element) => void
  selectDate: (date: CalendarDate, event?: Event, trigger?: Element) => void
  selectMonth: (year: number, month: number, event?: Event, trigger?: Element) => void
  selectYear: (year: number, event?: Event, trigger?: Element) => void
  focusDate: (
    date: CalendarDate,
    options?: { moveDomFocus?: boolean; event?: Event; trigger?: Element },
  ) => void
  registerCellElement: (view: CalendarView, key: string, element: HTMLElement | null) => void
  handleGridKeyDown: (view: CalendarView, date: CalendarDate, event: KeyboardEvent) => void
  onGridFocusIn: () => void
  onGridFocusOut: (event: FocusEvent) => void
  readonly instance: CalendarInstance
}

const [CalendarRootContextProvider, useCalendarRootContext] =
  createContextProvider<CalendarRootContextValue>('CalendarRoot')

export { CalendarRootContextProvider, useCalendarRootContext }
