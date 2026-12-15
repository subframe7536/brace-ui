import type { CalendarDate, CalendarWeekday, CalendarWeekdayInfo, CalendarYearMonth } from './types'

const formatterCache = new Map<string, Intl.DateTimeFormat>()
const dateLabelCache = new Map<string, string>()
const MAX_DATE_LABEL_CACHE_SIZE = 1024
const scratchUtcNoon = new Date(0)

const MONTH_YEAR_OPTIONS: Intl.DateTimeFormatOptions = {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
}
const DATE_LABEL_OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
}
const MONTH_LONG_OPTIONS: Intl.DateTimeFormatOptions = { month: 'long', timeZone: 'UTC' }
const MONTH_SHORT_OPTIONS: Intl.DateTimeFormatOptions = { month: 'short', timeZone: 'UTC' }
const YEAR_OPTIONS: Intl.DateTimeFormatOptions = { year: 'numeric', timeZone: 'UTC' }
const WEEKDAY_SHORT_OPTIONS: Intl.DateTimeFormatOptions = { weekday: 'short', timeZone: 'UTC' }
const WEEKDAY_NARROW_OPTIONS: Intl.DateTimeFormatOptions = { weekday: 'narrow', timeZone: 'UTC' }
const WEEKDAY_LONG_OPTIONS: Intl.DateTimeFormatOptions = { weekday: 'long', timeZone: 'UTC' }

/**
 * Resolves a `locale` prop to the single BCP 47 tag the calendar formats with. An `Intl.Locale`
 * uses its tag and a list uses its first entry, so server and client resolve the same tag
 * without depending on runtime locale negotiation.
 */
export function resolveCalendarLocale(locale: Intl.LocalesArgument, fallback: string): string {
  const first = Array.isArray(locale) ? locale[0] : locale
  if (first === undefined || first === null) {
    return fallback
  }
  return typeof first === 'string' ? first : first.toString()
}

function getCachedFormatter(
  locale: string,
  kind: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale}|${kind}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { calendar: 'gregory', ...options })
    formatterCache.set(key, formatter)
  }
  return formatter
}

function toUtcNoon(year: number, month: number, day: number): Date {
  scratchUtcNoon.setUTCFullYear(year, month - 1, day)
  scratchUtcNoon.setUTCHours(12, 0, 0, 0)
  return scratchUtcNoon
}

/**
 * Formats a month and year heading (e.g. `"December 2026"`).
 */
export function formatMonthYear(ym: CalendarYearMonth, locale: string): string {
  return getCachedFormatter(locale, 'my', MONTH_YEAR_OPTIONS).format(
    toUtcNoon(ym.year, ym.month, 1),
  )
}

/**
 * Formats a full accessible date label (e.g. `"Wednesday, December 9, 2026"`).
 */
export function formatDateLabel(date: CalendarDate, locale: string): string {
  const cacheKey = `${locale}|${date.year}-${date.month}-${date.day}`
  const cached = dateLabelCache.get(cacheKey)
  if (cached !== undefined) {
    return cached
  }
  const formatted = getCachedFormatter(locale, 'dl', DATE_LABEL_OPTIONS).format(
    toUtcNoon(date.year, date.month, date.day),
  )
  if (dateLabelCache.size >= MAX_DATE_LABEL_CACHE_SIZE) {
    dateLabelCache.clear()
  }
  dateLabelCache.set(cacheKey, formatted)
  return formatted
}

/**
 * Formats a localized month name in `'long'` or `'short'` form.
 */
export function formatMonthName(
  year: number,
  month: number,
  locale: string,
  style: 'long' | 'short' = 'long',
): string {
  return getCachedFormatter(
    locale,
    style === 'short' ? 'ms' : 'ml',
    style === 'short' ? MONTH_SHORT_OPTIONS : MONTH_LONG_OPTIONS,
  ).format(toUtcNoon(year, month, 1))
}

/**
 * Formats a localized year label.
 */
export function formatYearLabel(year: number, locale: string): string {
  return getCachedFormatter(locale, 'y', YEAR_OPTIONS).format(toUtcNoon(year, 1, 1))
}

interface LocaleWeekInfo {
  firstDay?: number
  weekend?: Array<number>
}

type IntlLocaleWithWeekInfo = Intl.Locale & {
  getWeekInfo?: () => LocaleWeekInfo
  weekInfo?: LocaleWeekInfo
}

const localeWeekInfoCache = new Map<string, LocaleWeekInfo | null>()

function readLocaleWeekInfo(locale: string): LocaleWeekInfo | null {
  if (localeWeekInfoCache.has(locale)) {
    return localeWeekInfoCache.get(locale) ?? null
  }
  let info: LocaleWeekInfo | null = null
  try {
    const loc = new Intl.Locale(locale) as IntlLocaleWithWeekInfo
    if (typeof loc.getWeekInfo === 'function') {
      info = loc.getWeekInfo()
    } else if (loc.weekInfo) {
      info = loc.weekInfo
    }
  } catch {
    // Invalid locale tag or unsupported runtime; fall back to defaults.
  }
  localeWeekInfoCache.set(locale, info)
  return info
}

/**
 * Resolves the default first day of the week (`0` = Sunday .. `6` = Saturday) for `locale`.
 */
export function getDefaultWeekStartsOn(locale: string): CalendarWeekday {
  const info = readLocaleWeekInfo(locale)
  if (info?.firstDay !== undefined) {
    // Intl.Locale uses 1 = Monday .. 7 = Sunday; convert to 0 = Sunday .. 6 = Saturday.
    return (info.firstDay % 7) as CalendarWeekday
  }
  return 0
}

/**
 * Resolves the weekend days (`0` = Sunday .. `6` = Saturday) for `locale`.
 */
export function getWeekendDays(locale: string): ReadonlySet<CalendarWeekday> {
  const info = readLocaleWeekInfo(locale)
  if (info?.weekend && info.weekend.length > 0) {
    return new Set(info.weekend.map((d) => (d % 7) as CalendarWeekday))
  }
  return new Set<CalendarWeekday>([0, 6])
}

/**
 * Returns localized weekday header metadata ordered starting from `weekStartsOn`.
 */
export function getWeekdays(
  locale: string,
  weekStartsOn: CalendarWeekday,
): Array<CalendarWeekdayInfo> {
  const shortFmt = getCachedFormatter(locale, 'ws', WEEKDAY_SHORT_OPTIONS)
  const narrowFmt = getCachedFormatter(locale, 'wn', WEEKDAY_NARROW_OPTIONS)
  const longFmt = getCachedFormatter(locale, 'wl', WEEKDAY_LONG_OPTIONS)
  const weekendDays = getWeekendDays(locale)

  // 2024-01-07 is a Sunday (weekday 0).
  const result: Array<CalendarWeekdayInfo> = []
  for (let offset = 0; offset < 7; offset += 1) {
    const weekday = ((weekStartsOn + offset) % 7) as CalendarWeekday
    const sample = toUtcNoon(2024, 1, 7 + weekday)
    result.push({
      weekday,
      short: shortFmt.format(sample),
      narrow: narrowFmt.format(sample),
      long: longFmt.format(sample),
      isWeekend: weekendDays.has(weekday),
    })
  }
  return result
}
