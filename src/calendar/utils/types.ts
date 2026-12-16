/**
 * Timezone-free calendar date using 1-indexed `month` (1–12) and `day` (1–31).
 */
export interface CalendarDate {
  /**
   * Four-digit calendar year (e.g. `2026`).
   */
  readonly year: number
  /**
   * 1-indexed month of the year (`1` = January, `12` = December).
   */
  readonly month: number
  /**
   * 1-indexed day of the month (`1`–`31`).
   */
  readonly day: number
}

/**
 * Year and 1-indexed month pair used to anchor visible calendar views.
 */
export interface CalendarYearMonth {
  /**
   * Four-digit calendar year.
   */
  readonly year: number
  /**
   * 1-indexed month of the year (`1` = January, `12` = December).
   */
  readonly month: number
}

/**
 * Inclusive date range selected when `mode="range"`.
 * `end` is `null` while the user has only selected the starting anchor date.
 */
export interface CalendarDateRange {
  /**
   * Inclusive start date of the range.
   */
  readonly start: CalendarDate
  /**
   * Inclusive end date of the range, or `null` while selection is in progress.
   */
  readonly end: CalendarDate | null
}

/**
 * Supported selection modes for `<Calendar.Root>`.
 */
export type CalendarSelectionMode = 'single' | 'multiple' | 'range'

/**
 * Active calendar drill-down view.
 */
export type CalendarView = 'day' | 'month' | 'year'

/**
 * Day of the week where `0` is Sunday and `6` is Saturday.
 */
export type CalendarWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

/**
 * Localized metadata for a weekday column header.
 */
export interface CalendarWeekdayInfo {
  /**
   * Numeric day of the week (`0` = Sunday, `6` = Saturday).
   */
  readonly weekday: CalendarWeekday
  /**
   * Short localized label (e.g. `"Mon"`).
   */
  readonly short: string
  /**
   * Narrow localized label (e.g. `"M"`).
   */
  readonly narrow: string
  /**
   * Full localized label (e.g. `"Monday"`), used for `<th abbr>`.
   */
  readonly long: string
  /**
   * Whether this weekday is considered a weekend day for the active locale.
   */
  readonly isWeekend: boolean
}

/**
 * A single 7-day row inside a month grid.
 */
export interface CalendarWeek {
  /**
   * Week number for this row (ISO 8601 when `weekStartsOn === 1`).
   */
  readonly weekNumber: number
  /**
   * The 7 calendar dates in this row ordered from `weekStartsOn`.
   */
  readonly days: ReadonlyArray<CalendarDate>
}

/**
 * Computed calendar grid for a single visible month.
 */
export interface CalendarMonthGrid {
  /**
   * Four-digit calendar year of this month.
   */
  readonly year: number
  /**
   * 1-indexed month (`1`–`12`).
   */
  readonly month: number
  /**
   * Rows of weeks belonging to this month grid.
   */
  readonly weeks: ReadonlyArray<CalendarWeek>
}

/**
 * Computed cell metadata for `<Calendar.Grid view="month">`.
 */
export interface CalendarMonthCellData {
  /**
   * Four-digit calendar year.
   */
  readonly year: number
  /**
   * 1-indexed month (`1`–`12`).
   */
  readonly month: number
  /**
   * Normalized first-of-month `CalendarDate` passed to `<Calendar.GridBodyCell date={...}>`.
   */
  readonly date: CalendarDate
  /**
   * Full localized month name (e.g. `"December"`).
   */
  readonly label: string
  /**
   * Short localized month name (e.g. `"Dec"`).
   */
  readonly shortLabel: string
}

/**
 * Computed cell metadata for `<Calendar.Grid view="year">`.
 */
export interface CalendarYearCellData {
  /**
   * Four-digit calendar year.
   */
  readonly year: number
  /**
   * Normalized January 1st `CalendarDate` passed to `<Calendar.GridBodyCell date={...}>`.
   */
  readonly date: CalendarDate
  /**
   * Localized year string (e.g. `"2026"`).
   */
  readonly label: string
}

/**
 * Step unit for `<Calendar.PrevTrigger>` and `<Calendar.NextTrigger>`.
 */
export type CalendarNavigationStep = 'auto' | 'month' | 'year' | 'decade'
