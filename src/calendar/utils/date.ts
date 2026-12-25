import type { CalendarDate, CalendarWeekday, CalendarYearMonth } from './types'

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const MS_PER_DAY = 86_400_000

/**
 * Returns `true` if `year` is a Gregorian leap year.
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

/**
 * Returns the number of calendar days in the given `year` and 1-indexed `month` (`1`–`12`).
 */
export function getDaysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28
    case 4:
    case 6:
    case 9:
    case 11:
      return 30
    default:
      return 31
  }
}

/**
 * Creates a normalized `CalendarDate`, clamping `month` to `1..12` and `day` to the valid
 * range for that month.
 */
export function createCalendarDate(year: number, month: number, day: number): CalendarDate {
  const safeYear = Math.trunc(year)
  const safeMonth = Math.min(12, Math.max(1, Math.trunc(month)))
  const maxDay = getDaysInMonth(safeYear, safeMonth)
  const safeDay = Math.min(maxDay, Math.max(1, Math.trunc(day)))
  return { year: safeYear, month: safeMonth, day: safeDay }
}

/**
 * Parses a strict ISO `YYYY-MM-DD` string into a `CalendarDate`, returning `null` if the
 * format or calendar date is invalid (e.g. `2026-02-30`).
 */
export function parseCalendarDate(input: string): CalendarDate | null {
  const match = ISO_DATE_RE.exec(input.trim())
  if (!match) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12) {
    return null
  }
  if (day < 1 || day > getDaysInMonth(year, month)) {
    return null
  }
  return { year, month, day }
}

/**
 * Formats a `CalendarDate` as an ISO `YYYY-MM-DD` string.
 */
export function formatCalendarDate(date: CalendarDate): string {
  const year = String(date.year).padStart(4, '0')
  const month = String(date.month).padStart(2, '0')
  const day = String(date.day).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Converts a JavaScript `Date` (using its local calendar components) into a `CalendarDate`.
 */
export function fromDate(date: Date): CalendarDate {
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  }
}

/**
 * Converts a `CalendarDate` into a JavaScript `Date` at local midnight (`00:00:00.000`).
 */
export function toDate(date: CalendarDate): Date {
  const result = new Date(0)
  result.setFullYear(date.year, date.month - 1, date.day)
  result.setHours(0, 0, 0, 0)
  return result
}

/**
 * Returns today's `CalendarDate` in the local timezone or an optional IANA `timeZone`.
 */
export function today(timeZone?: string): CalendarDate {
  const now = new Date()
  if (!timeZone) {
    return fromDate(now)
  }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now)
  let year = now.getFullYear()
  let month = now.getMonth() + 1
  let day = now.getDate()
  for (const part of parts) {
    if (part.type === 'year') {
      year = Number(part.value)
    } else if (part.type === 'month') {
      month = Number(part.value)
    } else if (part.type === 'day') {
      day = Number(part.value)
    }
  }
  return { year, month, day }
}

/**
 * Compares two `CalendarDate` values, returning `-1`, `0`, or `1`.
 */
export function compareCalendarDate(a: CalendarDate, b: CalendarDate): -1 | 0 | 1 {
  if (a.year !== b.year) {
    return a.year < b.year ? -1 : 1
  }
  if (a.month !== b.month) {
    return a.month < b.month ? -1 : 1
  }
  if (a.day !== b.day) {
    return a.day < b.day ? -1 : 1
  }
  return 0
}

/**
 * Compares two `CalendarYearMonth` values, returning `-1`, `0`, or `1`.
 */
export function compareYearMonth(a: CalendarYearMonth, b: CalendarYearMonth): -1 | 0 | 1 {
  if (a.year !== b.year) {
    return a.year < b.year ? -1 : 1
  }
  if (a.month !== b.month) {
    return a.month < b.month ? -1 : 1
  }
  return 0
}

/**
 * Returns `true` when two `CalendarDate` values represent the same calendar day.
 */
export function isSameDay(
  a: CalendarDate | null | undefined,
  b: CalendarDate | null | undefined,
): boolean {
  if (!a || !b) {
    return false
  }
  return a.year === b.year && a.month === b.month && a.day === b.day
}

/**
 * Returns `true` when two values represent the same calendar year and month.
 */
export function isSameMonth(
  a: CalendarYearMonth | null | undefined,
  b: CalendarYearMonth | null | undefined,
): boolean {
  if (!a || !b) {
    return false
  }
  return a.year === b.year && a.month === b.month
}

/**
 * Returns `true` when two values represent the same calendar year.
 */
export function isSameYear(
  a: { readonly year: number } | null | undefined,
  b: { readonly year: number } | null | undefined,
): boolean {
  if (!a || !b) {
    return false
  }
  return a.year === b.year
}

function toUtcDayMs(date: CalendarDate): number {
  const d = new Date(0)
  d.setUTCFullYear(date.year, date.month - 1, date.day)
  d.setUTCHours(0, 0, 0, 0)
  return d.getTime()
}

/**
 * Adds (or subtracts) `amount` days to `date` without DST drift.
 */
const SAKAMOTO_MONTH_OFFSETS = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4] as const

export function addDays(date: CalendarDate, amount: number): CalendarDate {
  const delta = Math.trunc(amount)
  if (delta === 0) {
    return date
  }
  const nextDay = date.day + delta
  if (nextDay >= 1 && nextDay <= getDaysInMonth(date.year, date.month)) {
    return { year: date.year, month: date.month, day: nextDay }
  }
  const d = new Date(toUtcDayMs(date) + delta * MS_PER_DAY)
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  }
}

/**
 * Adds (or subtracts) `amount` months to a `CalendarYearMonth`.
 */
export function addMonthsToYearMonth(ym: CalendarYearMonth, amount: number): CalendarYearMonth {
  const totalMonths = ym.year * 12 + (ym.month - 1) + Math.trunc(amount)
  const year = Math.floor(totalMonths / 12)
  const month = ((totalMonths % 12) + 12) % 12
  return { year, month: month + 1 }
}

/**
 * Adds (or subtracts) `amount` months to `date`, clamping `day` to the target month's length.
 */
export function addMonths(date: CalendarDate, amount: number): CalendarDate {
  if (amount === 0) {
    return date
  }
  const next = addMonthsToYearMonth(date, amount)
  return {
    year: next.year,
    month: next.month,
    day: Math.min(date.day, getDaysInMonth(next.year, next.month)),
  }
}

/**
 * Adds (or subtracts) `amount` years to `date`, clamping Feb 29 to Feb 28 in non-leap years.
 */
export function addYears(date: CalendarDate, amount: number): CalendarDate {
  if (amount === 0) {
    return date
  }
  const year = date.year + Math.trunc(amount)
  return {
    year,
    month: date.month,
    day: Math.min(date.day, getDaysInMonth(year, date.month)),
  }
}

/**
 * Returns the day of the week (`0` = Sunday .. `6` = Saturday) for `date`.
 */
export function getWeekday(date: CalendarDate): CalendarWeekday {
  const y = date.month < 3 ? date.year - 1 : date.year
  const offset = SAKAMOTO_MONTH_OFFSETS[date.month - 1]!
  const dow =
    (y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + offset + date.day) % 7
  return (((dow % 7) + 7) % 7) as CalendarWeekday
}

/**
 * Returns the first day of the week containing `date` given `weekStartsOn`.
 */
export function startOfWeek(date: CalendarDate, weekStartsOn: CalendarWeekday): CalendarDate {
  const weekday = getWeekday(date)
  const diff = (weekday - weekStartsOn + 7) % 7
  return addDays(date, -diff)
}

/**
 * Returns the last day of the week containing `date` given `weekStartsOn`.
 */
export function endOfWeek(date: CalendarDate, weekStartsOn: CalendarWeekday): CalendarDate {
  return addDays(startOfWeek(date, weekStartsOn), 6)
}

/**
 * Clamps `date` to `[minDate, maxDate]` when bounds are provided.
 */
export function clampCalendarDate(
  date: CalendarDate,
  minDate?: CalendarDate,
  maxDate?: CalendarDate,
): CalendarDate {
  if (minDate && compareCalendarDate(date, minDate) < 0) {
    return minDate
  }
  if (maxDate && compareCalendarDate(date, maxDate) > 0) {
    return maxDate
  }
  return date
}

/**
 * Returns `true` if `date` falls within `[minDate, maxDate]` (inclusive).
 */
export function isDateInBounds(
  date: CalendarDate,
  minDate?: CalendarDate,
  maxDate?: CalendarDate,
): boolean {
  if (minDate && compareCalendarDate(date, minDate) < 0) {
    return false
  }
  if (maxDate && compareCalendarDate(date, maxDate) > 0) {
    return false
  }
  return true
}

/**
 * Returns the signed number of days from `a` to `b` (`b - a`).
 */
export function daysBetween(a: CalendarDate, b: CalendarDate): number {
  return Math.round((toUtcDayMs(b) - toUtcDayMs(a)) / MS_PER_DAY)
}

/**
 * Computes the week number for `date`.
 * Uses ISO 8601 week numbering when `weekStartsOn === 1` (Monday), and locale-aligned
 * first-week-containing-Jan-1 numbering for other `weekStartsOn` values.
 */
export function getWeekNumber(date: CalendarDate, weekStartsOn: CalendarWeekday = 1): number {
  if (weekStartsOn === 1) {
    // ISO 8601: week 1 is the week containing the first Thursday of the year.
    const dayOfWeek = getWeekday(date)
    const isoDay = dayOfWeek === 0 ? 7 : dayOfWeek
    const thursday = addDays(date, 4 - isoDay)
    const yearStart: CalendarDate = { year: thursday.year, month: 1, day: 1 }
    const dayOfYear = daysBetween(yearStart, thursday)
    return Math.floor(dayOfYear / 7) + 1
  }

  const weekStart = startOfWeek(date, weekStartsOn)
  const yearStart: CalendarDate = { year: date.year, month: 1, day: 1 }
  const firstWeekStart = startOfWeek(yearStart, weekStartsOn)
  const nextYearStart: CalendarDate = { year: date.year + 1, month: 1, day: 1 }
  const nextFirstWeekStart = startOfWeek(nextYearStart, weekStartsOn)

  if (compareCalendarDate(weekStart, nextFirstWeekStart) >= 0) {
    return 1
  }

  return Math.floor(daysBetween(firstWeekStart, weekStart) / 7) + 1
}
