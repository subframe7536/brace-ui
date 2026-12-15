import type { JSX } from '@solidjs/web'
import {
  createEffect,
  createMemo,
  createProjection,
  createSignal,
  omit,
  onSettled,
  untrack,
  Show,
} from 'solid-js'

import { createControllableValue } from '../../internals/controllable-value'
import { useDirection } from '../../internals/direction-context'
import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { invokeHandlers } from '../../internals/events'
import {
  bindActionsRef,
  createFieldValueSync,
  resolveFieldAriaProps,
  useFieldRootContext,
  useRegisterFieldControl,
  useSetFieldFocused,
} from '../../internals/field-root-context'
import {
  createFormResetListener,
  getResetFormFromEvent,
  preserveNativeControlOnReset,
} from '../../internals/form-reset'
import { HiddenInput } from '../../internals/hidden-input'
import { useLabelableContext } from '../../internals/labelable-provider'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import {
  addDays,
  addMonths,
  addMonthsToYearMonth,
  addYears,
  clampCalendarDate,
  compareCalendarDate,
  compareYearMonth,
  daysBetween,
  endOfWeek,
  formatCalendarDate,
  getDaysInMonth,
  isDateInBounds,
  isSameDay,
  isSameMonth,
  isSameYear,
  startOfWeek,
  today,
} from '../utils/date'
import {
  formatMonthYear,
  formatYearLabel,
  getDefaultWeekStartsOn,
  getWeekdays,
  getWeekendDays,
  resolveCalendarLocale,
} from '../utils/format'
import {
  buildMonthRows,
  buildVisibleMonths,
  buildYearRows,
  getYearPageStart,
  isCalendarValueEqual,
  normalizeRange,
} from '../utils/grid'
import type {
  CalendarDate,
  CalendarDateRange,
  CalendarMonthGrid,
  CalendarNavigationStep,
  CalendarSelectionMode,
  CalendarView,
  CalendarWeekday,
  CalendarYearMonth,
} from '../utils/types'

import { CalendarRootContextProvider } from './CalendarRootContext'
import type { CalendarInstance, CalendarRootContextValue } from './CalendarRootContext'

const VIEW_ORDER: ReadonlyArray<CalendarView> = ['day', 'month', 'year']
const EMPTY_DATES: ReadonlyArray<CalendarDate> = []
const SSR_FALLBACK_TODAY: CalendarDate = { year: 1970, month: 1, day: 1 }

function viewIndex(view: CalendarView): number {
  return VIEW_ORDER.indexOf(view)
}

function clampView(view: CalendarView, minView: CalendarView, maxView: CalendarView): CalendarView {
  const minIdx = viewIndex(minView)
  const maxIdx = Math.max(minIdx, viewIndex(maxView))
  const curIdx = viewIndex(view)
  const clamped = Math.min(maxIdx, Math.max(minIdx, curIdx))
  return VIEW_ORDER[clamped] ?? 'day'
}

function isCalendarDateLike(value: unknown): value is CalendarDate {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'year' in value &&
    'month' in value &&
    'day' in value
  )
}

function isCalendarDateRangeLike(value: unknown): value is CalendarDateRange {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'start' in value &&
    isCalendarDateLike((value as CalendarDateRange).start)
  )
}

function normalizeCalendarValueForMode(
  mode: CalendarSelectionMode,
  value: CalendarValue,
): CalendarValue {
  if (mode === 'multiple') {
    if (Array.isArray(value)) {
      return value
    }
    return EMPTY_DATES
  }
  if (mode === 'single') {
    return isCalendarDateLike(value) ? value : null
  }
  return isCalendarDateRangeLike(value) ? value : null
}

function serializeCalendarValue(mode: CalendarSelectionMode, value: CalendarValue): string {
  const normalized = normalizeCalendarValueForMode(mode, value)
  if (mode === 'single') {
    const d = normalized as CalendarDate | null
    return d ? formatCalendarDate(d) : ''
  }
  if (mode === 'multiple') {
    const arr = normalized as ReadonlyArray<CalendarDate>
    return arr.map(formatCalendarDate).join(',')
  }
  const range = normalized as CalendarDateRange | null
  if (!range) {
    return ''
  }
  return range.end
    ? `${formatCalendarDate(range.start)}/${formatCalendarDate(range.end)}`
    : formatCalendarDate(range.start)
}

function isCalendarValueFilled(mode: CalendarSelectionMode, value: CalendarValue): boolean {
  if (mode === 'single') {
    return value !== null
  }
  if (mode === 'multiple') {
    return Array.isArray(value) && value.length > 0
  }
  const range = value as CalendarDateRange | null
  return range !== null
}

function getInitialAnchorDate(
  mode: CalendarSelectionMode,
  value: CalendarValue,
  fallbackToday: CalendarDate,
): CalendarDate {
  if (mode === 'single' && value && typeof value === 'object' && 'day' in value) {
    return value as CalendarDate
  }
  if (mode === 'multiple' && Array.isArray(value) && value.length > 0) {
    return value[0] as CalendarDate
  }
  if (mode === 'range' && value && typeof value === 'object' && 'start' in value) {
    return (value as CalendarDateRange).start
  }
  return fallbackToday
}

function cloneCalendarDate(date: CalendarDate): CalendarDate {
  return { year: date.year, month: date.month, day: date.day }
}

interface MutableCalendarDate {
  year: number
  month: number
  day: number
}

interface MutableCalendarWeek {
  weekNumber: number
  days: Array<MutableCalendarDate>
}

interface MutableCalendarMonthGrid {
  year: number
  month: number
  weeks: Array<MutableCalendarWeek>
}

function getCellKey(view: CalendarView, date: CalendarDate): string {
  if (view === 'day') {
    return formatCalendarDate(date)
  }
  if (view === 'month') {
    return `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}`
  }
  return String(date.year).padStart(4, '0')
}

export type CalendarValue = CalendarDate | null | ReadonlyArray<CalendarDate> | CalendarDateRange

export type CalendarRootChangeEventReason =
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.pointer
  | typeof REASONS.triggerPress
  | typeof REASONS.escapeKey
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type CalendarRootChangeEventDetails = BaseUIChangeEventDetails<CalendarRootChangeEventReason>

export interface CalendarRootActions {
  /**
   * Moves keyboard focus to the specified date and navigates its month into view.
   */
  focusDate: (date: CalendarDate) => void
  /**
   * Navigates the visible calendar window to the given year and month.
   */
  navigateToMonth: (yearMonth: CalendarYearMonth) => void
  /**
   * Navigates to today's month and focuses today's date.
   */
  navigateToToday: () => void
  /**
   * Switches the active calendar view (`'day'`, `'month'`, or `'year'`).
   */
  setView: (view: CalendarView) => void
  /**
   * Clears the current selection.
   */
  clear: () => void
}

export interface CalendarRootState extends Record<string, unknown> {
  /**
   * Active selection mode (`'single'`, `'multiple'`, or `'range'`).
   */
  mode: CalendarSelectionMode
  /**
   * Active calendar view (`'day'`, `'month'`, or `'year'`).
   */
  view: CalendarView
  /**
   * Whether the calendar is disabled.
   */
  disabled: boolean
  /**
   * Whether the calendar is read-only.
   */
  readOnly: boolean
  /**
   * Whether the field value is valid (`null` before validation).
   */
  valid: boolean | null
  /**
   * Whether the field has been touched.
   */
  touched: boolean
  /**
   * Whether the value differs from its initial value.
   */
  dirty: boolean
  /**
   * Whether the calendar currently has a selected value.
   */
  filled: boolean
  /**
   * Whether a focusable element inside the calendar has focus.
   */
  focused: boolean
}

export interface CalendarRootBaseProps extends Omit<
  BaseUIComponentProps<'div', CalendarRootState>,
  'children' | 'defaultValue'
> {
  /**
   * Calendar content or a render function receiving the reactive `CalendarInstance`.
   */
  children?: JSX.Element | ((calendar: CalendarInstance) => JSX.Element)
  /**
   * Controlled active view (`'day'`, `'month'`, or `'year'`).
   */
  view?: CalendarView | undefined
  /**
   * Uncontrolled initial view.
   * @default 'day'
   */
  defaultView?: CalendarView | undefined
  /**
   * Callback fired when the active view changes.
   */
  onViewChange?:
    | ((view: CalendarView, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
  /**
   * Lowest drill-down view allowed (e.g. `'month'` for a month picker).
   * @default 'day'
   */
  minView?: CalendarView | undefined
  /**
   * Highest zoom-out view allowed.
   * @default 'year'
   */
  maxView?: CalendarView | undefined
  /**
   * Controlled anchor year/month of the visible calendar window.
   */
  visibleMonth?: CalendarYearMonth | undefined
  /**
   * Uncontrolled initial visible year/month.
   */
  defaultVisibleMonth?: CalendarYearMonth | undefined
  /**
   * Callback fired when the visible month window changes.
   */
  onVisibleMonthChange?:
    | ((yearMonth: CalendarYearMonth, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
  /**
   * Controlled keyboard-focused date for roving tabindex navigation.
   */
  focusedDate?: CalendarDate | undefined
  /**
   * Uncontrolled initial focused date.
   */
  defaultFocusedDate?: CalendarDate | undefined
  /**
   * Callback fired when the roving focused date changes.
   */
  onFocusedDateChange?:
    | ((date: CalendarDate, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
  /**
   * The locale used for weekday names, month/year formatting, and default week start.
   * Accepts a BCP 47 tag, an `Intl.Locale`, or a list (the first entry is used).
   * @default 'en-US'
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Explicit "today" reference date (recommended for deterministic SSR/hydration and tests).
   */
  today?: CalendarDate | undefined
  /**
   * First day of the week (`0` = Sunday .. `6` = Saturday). Defaults to the locale's week start.
   */
  weekStartsOn?: CalendarWeekday | undefined
  /**
   * Number of consecutive months displayed side by side in `'day'` view.
   * @default 1
   */
  numberOfMonths?: number | undefined
  /**
   * When `true`, previous/next navigation in `'day'` view steps by `numberOfMonths` instead of `1`.
   * @default false
   */
  pagedNavigation?: boolean | undefined
  /**
   * When `true`, every month grid always renders 6 week rows to prevent height shifts.
   * @default false
   */
  fixedWeeks?: boolean | undefined
  /**
   * Whether clicking outside-month days selects them (and navigates to their month).
   * @default true
   */
  outsideDaysSelectable?: boolean | undefined
  /**
   * Number of years displayed per page in `'year'` view.
   * @default 12
   */
  yearPageSize?: number | undefined
  /**
   * Number of columns in `'month'` view for 2D keyboard navigation.
   * @default 3
   */
  monthGridColumns?: number | undefined
  /**
   * Number of columns in `'year'` view for 2D keyboard navigation.
   * @default 3
   */
  yearGridColumns?: number | undefined
  /**
   * Earliest selectable date (inclusive).
   */
  minDate?: CalendarDate | undefined
  /**
   * Latest selectable date (inclusive).
   */
  maxDate?: CalendarDate | undefined
  /**
   * Custom predicate marking specific dates as disabled.
   */
  isDateDisabled?: ((date: CalendarDate) => boolean) | undefined
  /**
   * Custom predicate marking specific dates as unavailable (focusable, not selectable).
   */
  isDateUnavailable?: ((date: CalendarDate) => boolean) | undefined
  /**
   * Whether the entire calendar ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the calendar is read-only (focusable and navigable, but selection cannot change).
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Form field name for the hidden `<input>` submitted with a surrounding `<form>`.
   */
  name?: string | undefined
  /**
   * Associates the hidden `<input>` with a `<form>` element by `id`.
   */
  form?: string | undefined
  /**
   * Marks the hidden `<input>` as required for form validation.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Callback ref receiving imperative calendar actions (`focusDate`, `navigateToMonth`, `navigateToToday`, `setView`, `clear`).
   */
  actionsRef?: ((actions: CalendarRootActions) => void) | undefined
}

export interface CalendarRootSingleProps extends CalendarRootBaseProps {
  /**
   * Single-date selection mode.
   * @default 'single'
   */
  mode?: 'single' | undefined
  /**
   * Controlled selected date.
   */
  value?: CalendarDate | null | undefined
  /**
   * Uncontrolled initial selected date.
   * @default null
   */
  defaultValue?: CalendarDate | null | undefined
  /**
   * Callback fired when the selected date changes.
   */
  onValueChange?:
    | ((value: CalendarDate | null, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether clicking the already-selected date clears the selection to `null`.
   * @default false
   */
  deselectable?: boolean | undefined
}

export interface CalendarRootMultipleProps extends CalendarRootBaseProps {
  /**
   * Multi-date selection mode.
   */
  mode: 'multiple'
  /**
   * Controlled array of selected dates.
   */
  value?: ReadonlyArray<CalendarDate> | undefined
  /**
   * Uncontrolled initial array of selected dates.
   * @default []
   */
  defaultValue?: ReadonlyArray<CalendarDate> | undefined
  /**
   * Callback fired when the selected dates change.
   */
  onValueChange?:
    | ((value: Array<CalendarDate>, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
  /**
   * Minimum number of selected dates that must remain selected once met.
   */
  minSelection?: number | undefined
  /**
   * Maximum number of dates that can be selected simultaneously.
   */
  maxSelection?: number | undefined
}

export interface CalendarRootRangeProps extends CalendarRootBaseProps {
  /**
   * Date-range selection mode.
   */
  mode: 'range'
  /**
   * Controlled selected date range.
   */
  value?: CalendarDateRange | null | undefined
  /**
   * Uncontrolled initial selected date range.
   * @default null
   */
  defaultValue?: CalendarDateRange | null | undefined
  /**
   * Callback fired when the selected date range changes.
   */
  onValueChange?:
    | ((value: CalendarDateRange | null, eventDetails: CalendarRootChangeEventDetails) => void)
    | undefined
  /**
   * Minimum inclusive number of days in a completed range.
   */
  minSpan?: number | undefined
  /**
   * Maximum inclusive number of days in a completed range.
   */
  maxSpan?: number | undefined
  /**
   * When `true`, allows selecting a range that contains disabled or unavailable dates in between.
   * @default false
   */
  allowNonContiguousRanges?: boolean | undefined
}

export type CalendarRootProps =
  | CalendarRootSingleProps
  | CalendarRootMultipleProps
  | CalendarRootRangeProps

/**
 * Groups all parts of the calendar and coordinates selection, view switching,
 * keyboard navigation, localization, and form/field integration.
 * Renders a `<div>` element.
 */
const toDayKey = (date: CalendarDate): string => `${date.year}-${date.month}-${date.day}`

export function CalendarRoot(props: CalendarRootProps): JSX.Element {
  const rest = omit(
    props as CalendarRootBaseProps & Record<string, unknown>,
    'children',
    'mode',
    'value',
    'defaultValue',
    'onValueChange',
    'deselectable',
    'minSelection',
    'maxSelection',
    'minSpan',
    'maxSpan',
    'allowNonContiguousRanges',
    'view',
    'defaultView',
    'onViewChange',
    'minView',
    'maxView',
    'visibleMonth',
    'defaultVisibleMonth',
    'onVisibleMonthChange',
    'focusedDate',
    'defaultFocusedDate',
    'onFocusedDateChange',
    'locale',
    'today',
    'weekStartsOn',
    'numberOfMonths',
    'pagedNavigation',
    'fixedWeeks',
    'outsideDaysSelectable',
    'yearPageSize',
    'monthGridColumns',
    'yearGridColumns',
    'minDate',
    'maxDate',
    'isDateDisabled',
    'isDateUnavailable',
    'disabled',
    'readOnly',
    'name',
    'form',
    'required',
    'actionsRef',
    'render',
    'class',
    'style',
    'ref',
    'onFocusIn',
    'onFocusOut',
  )

  const direction = useDirection()
  const field = useFieldRootContext()
  const labelable = useLabelableContext()

  const headingId = createId()
  const controlId = createId()

  const [rootElement, setRootElement] = createSignal<HTMLDivElement | null>(null)
  const [hiddenInputElement, setHiddenInputElement] = createSignal<HTMLInputElement | null>(null)
  const [hoveredDate, setHoveredDate] = createSignal<CalendarDate | null>(null)
  const [localFocused, setLocalFocused] = createSignal(false)

  const cellElements = new Map<string, HTMLElement>()

  const mode = (): CalendarSelectionMode => props.mode ?? 'single'
  const minView = (): CalendarView => props.minView ?? 'day'
  const maxView = (): CalendarView => props.maxView ?? 'year'
  const locale = (): string => resolveCalendarLocale(props.locale, 'en-US')
  const disabled = (): boolean => Boolean(props.disabled || field.disabled())
  const readOnly = (): boolean => Boolean(props.readOnly)
  const fixedWeeks = (): boolean => Boolean(props.fixedWeeks)
  const outsideDaysSelectable = (): boolean => props.outsideDaysSelectable ?? true
  const numberOfMonths = (): number => Math.max(1, Math.trunc(props.numberOfMonths ?? 1))
  const pagedNavigation = (): boolean => Boolean(props.pagedNavigation)
  const yearPageSize = (): number => Math.max(1, Math.trunc(props.yearPageSize ?? 12))
  const monthGridColumns = (): number => Math.max(1, Math.trunc(props.monthGridColumns ?? 3))
  const yearGridColumns = (): number => Math.max(1, Math.trunc(props.yearGridColumns ?? 3))
  const minDate = (): CalendarDate | undefined => props.minDate
  const maxDate = (): CalendarDate | undefined => props.maxDate
  const fieldName = (): string | undefined => props.name ?? field.name()

  const [fallbackToday, setFallbackToday] = createSignal<CalendarDate>(SSR_FALLBACK_TODAY)
  const todayDate = (): CalendarDate => props.today ?? fallbackToday()

  const weekStartsOn = (): CalendarWeekday => props.weekStartsOn ?? getDefaultWeekStartsOn(locale())

  const weekendDays = createMemo(() => getWeekendDays(locale()))

  const resolvedDefaultValue = (): CalendarValue => {
    if (props.defaultValue !== undefined) {
      return props.defaultValue as CalendarValue
    }
    return mode() === 'multiple' ? EMPTY_DATES : null
  }

  const [rawValue, setValue] = createControllableValue<
    CalendarValue,
    CalendarRootChangeEventDetails
  >({
    value: () => props.value as CalendarValue | undefined,
    defaultValue: resolvedDefaultValue,
    onChange: (nextValue, details) => {
      ;(
        props.onValueChange as
          | ((v: CalendarValue, d: CalendarRootChangeEventDetails) => void)
          | undefined
      )?.(nextValue, details)
    },
    equals: isCalendarValueEqual,
  })

  const value = createMemo<CalendarValue>(() => normalizeCalendarValueForMode(mode(), rawValue()))

  const [rawView, setRawView] = createControllableValue<
    CalendarView,
    CalendarRootChangeEventDetails
  >({
    value: () => props.view,
    defaultValue: () => clampView(props.defaultView ?? minView(), minView(), maxView()),
    onChange: (nextView, details) => {
      props.onViewChange?.(nextView, details)
    },
  })

  const view = createMemo<CalendarView>(() => clampView(rawView(), minView(), maxView()))

  const initialAnchor = untrack(() => {
    const base =
      props.defaultFocusedDate ??
      props.focusedDate ??
      (props.defaultVisibleMonth
        ? { year: props.defaultVisibleMonth.year, month: props.defaultVisibleMonth.month, day: 1 }
        : undefined) ??
      (props.visibleMonth
        ? { year: props.visibleMonth.year, month: props.visibleMonth.month, day: 1 }
        : undefined) ??
      getInitialAnchorDate(mode(), value(), todayDate())
    return clampCalendarDate(base, minDate(), maxDate())
  })

  let syncingInitialToday = false

  const [visibleMonth, setVisibleMonth] = createControllableValue<
    CalendarYearMonth,
    CalendarRootChangeEventDetails
  >({
    value: () => props.visibleMonth,
    defaultValue: () =>
      props.defaultVisibleMonth ?? { year: initialAnchor.year, month: initialAnchor.month },
    onChange: (nextMonth, details) => {
      if (!syncingInitialToday) {
        props.onVisibleMonthChange?.(nextMonth, details)
      }
    },
    equals: (prev, next) => prev.year === next.year && prev.month === next.month,
  })

  const [focusedDate, setFocusedDate] = createControllableValue<
    CalendarDate,
    CalendarRootChangeEventDetails
  >({
    value: () => props.focusedDate,
    defaultValue: () => initialAnchor,
    onChange: (nextDate, details) => {
      if (!syncingInitialToday) {
        props.onFocusedDateChange?.(nextDate, details)
      }
    },
    equals: isSameDay,
  })

  onSettled(() => {
    if (props.today !== undefined) {
      return
    }
    const clientToday = today()
    setFallbackToday(clientToday)
    const hasExplicitInitialAnchor =
      props.defaultFocusedDate !== undefined ||
      props.focusedDate !== undefined ||
      props.defaultVisibleMonth !== undefined ||
      props.visibleMonth !== undefined ||
      getInitialAnchorDate(untrack(mode), untrack(value), SSR_FALLBACK_TODAY) !== SSR_FALLBACK_TODAY
    if (!hasExplicitInitialAnchor) {
      const clampedToday = clampCalendarDate(clientToday, untrack(minDate), untrack(maxDate))
      syncingInitialToday = true
      try {
        if (props.visibleMonth === undefined && props.defaultVisibleMonth === undefined) {
          setVisibleMonth({ year: clampedToday.year, month: clampedToday.month })
        }
        if (props.focusedDate === undefined && props.defaultFocusedDate === undefined) {
          setFocusedDate(clampedToday)
        }
      } finally {
        syncingInitialToday = false
      }
    }
  })

  const monthsStore = createProjection<Array<MutableCalendarMonthGrid>>((draft) => {
    const nextMonths = buildVisibleMonths(
      visibleMonth(),
      numberOfMonths(),
      weekStartsOn(),
      fixedWeeks(),
    )
    for (let m = 0; m < nextMonths.length; m += 1) {
      const srcMonth = nextMonths[m]!
      const dstMonth = draft[m]
      if (!dstMonth) {
        draft[m] = srcMonth as MutableCalendarMonthGrid
        continue
      }
      dstMonth.year = srcMonth.year
      dstMonth.month = srcMonth.month
      const dstWeeks = dstMonth.weeks
      const srcWeeks = srcMonth.weeks
      for (let w = 0; w < srcWeeks.length; w += 1) {
        const srcWeek = srcWeeks[w]!
        const dstWeek = dstWeeks[w]
        if (!dstWeek) {
          dstWeeks[w] = srcWeek as MutableCalendarWeek
          continue
        }
        dstWeek.weekNumber = srcWeek.weekNumber
        const dstDays = dstWeek.days
        const srcDays = srcWeek.days
        for (let d = 0; d < srcDays.length; d += 1) {
          const srcDay = srcDays[d]!
          const dstDay = dstDays[d]
          if (!dstDay) {
            dstDays[d] = srcDay as MutableCalendarDate
            continue
          }
          dstDay.year = srcDay.year
          dstDay.month = srcDay.month
          dstDay.day = srcDay.day
        }
        if (dstDays.length !== srcDays.length) {
          dstDays.length = srcDays.length
        }
      }
      if (dstWeeks.length !== srcWeeks.length) {
        dstWeeks.length = srcWeeks.length
      }
    }
    if (draft.length !== nextMonths.length) {
      draft.length = nextMonths.length
    }
  }, [])
  const months = (): ReadonlyArray<CalendarMonthGrid> => monthsStore

  const weekdays = createMemo(() => getWeekdays(locale(), weekStartsOn()))

  const monthRows = createMemo(() =>
    buildMonthRows(visibleMonth().year, locale(), monthGridColumns()),
  )

  const yearRows = createMemo(() =>
    buildYearRows(visibleMonth().year, yearPageSize(), locale(), yearGridColumns()),
  )

  const getMonthHeadingText = (monthIndex: number): string => {
    const list = months()
    const target = list[monthIndex] ?? list[0]
    return target ? formatMonthYear(target, locale()) : ''
  }

  const headingText = createMemo(() => {
    const activeView = view()
    const currentLocale = locale()
    if (activeView === 'month') {
      return formatYearLabel(visibleMonth().year, currentLocale)
    }
    if (activeView === 'year') {
      const startYear = getYearPageStart(visibleMonth().year, yearPageSize())
      const endYear = startYear + yearPageSize() - 1
      return `${formatYearLabel(startYear, currentLocale)} – ${formatYearLabel(endYear, currentLocale)}`
    }
    const list = months()
    if (list.length <= 1) {
      return formatMonthYear(visibleMonth(), currentLocale)
    }
    const first = list[0]!
    const last = list.at(-1)!
    return `${formatMonthYear(first, currentLocale)} – ${formatMonthYear(last, currentLocale)}`
  })

  const isDateUnavailable = (date: CalendarDate): boolean =>
    Boolean(props.isDateUnavailable?.(date))

  const isDateDisabled = (date: CalendarDate): boolean => {
    if (disabled()) {
      return true
    }
    if (!isDateInBounds(date, minDate(), maxDate())) {
      return true
    }
    return Boolean(props.isDateDisabled?.(date))
  }

  const isMonthOutOfBounds = (year: number, month: number): boolean => {
    const min = minDate()
    const max = maxDate()
    const monthStart: CalendarDate = { year, month, day: 1 }
    const monthEnd: CalendarDate = { year, month, day: getDaysInMonth(year, month) }
    if (min && compareCalendarDate(monthEnd, min) < 0) {
      return true
    }
    if (max && compareCalendarDate(monthStart, max) > 0) {
      return true
    }
    return false
  }

  const findSelectableDateInMonth = (year: number, month: number): CalendarDate | null => {
    if (isMonthOutOfBounds(year, month)) {
      return null
    }
    const firstCandidate = clampCalendarDate({ year, month, day: 1 }, minDate(), maxDate())
    if (
      firstCandidate.year === year &&
      firstCandidate.month === month &&
      !isDateDisabled(firstCandidate) &&
      !isDateUnavailable(firstCandidate)
    ) {
      return firstCandidate
    }
    const totalDays = getDaysInMonth(year, month)
    for (let day = 1; day <= totalDays; day += 1) {
      const candidate: CalendarDate = { year, month, day }
      if (!isDateDisabled(candidate) && !isDateUnavailable(candidate)) {
        return candidate
      }
    }
    return null
  }

  const findSelectableDateInYear = (year: number): CalendarDate | null => {
    const firstCandidate = clampCalendarDate({ year, month: 1, day: 1 }, minDate(), maxDate())
    if (
      firstCandidate.year === year &&
      !isDateDisabled(firstCandidate) &&
      !isDateUnavailable(firstCandidate)
    ) {
      return firstCandidate
    }
    for (let month = 1; month <= 12; month += 1) {
      if (isMonthOutOfBounds(year, month)) {
        continue
      }
      const found = findSelectableDateInMonth(year, month)
      if (found) {
        return found
      }
    }
    return null
  }

  const isMonthDisabled = (year: number, month: number): boolean => {
    if (disabled() || isMonthOutOfBounds(year, month)) {
      return true
    }
    if (minView() === 'month' && findSelectableDateInMonth(year, month) === null) {
      return true
    }
    return false
  }

  const isYearDisabled = (year: number): boolean => {
    if (disabled()) {
      return true
    }
    const min = minDate()
    const max = maxDate()
    if (min && year < min.year) {
      return true
    }
    if (max && year > max.year) {
      return true
    }
    if (minView() === 'year' && findSelectableDateInYear(year) === null) {
      return true
    }
    return false
  }

  const effectiveFocusedDate = createMemo<CalendarDate>(() => {
    const current = focusedDate()
    const currentView = view()
    const first = visibleMonth()
    if (currentView === 'month') {
      if (current.year === first.year) {
        return current
      }
      const anchorMonth = current.year < first.year ? 1 : 12
      const clampedDay = Math.min(current.day, getDaysInMonth(first.year, anchorMonth))
      const candidate = clampCalendarDate(
        { year: first.year, month: anchorMonth, day: clampedDay },
        minDate(),
        maxDate(),
      )
      if (candidate.year === first.year) {
        return candidate
      }
      return { year: first.year, month: anchorMonth, day: clampedDay }
    }
    if (currentView === 'year') {
      const pageSize = yearPageSize()
      const startYear = getYearPageStart(first.year, pageSize)
      const endYear = startYear + pageSize - 1
      if (current.year >= startYear && current.year <= endYear) {
        return current
      }
      const anchorYear = current.year < startYear ? startYear : endYear
      const clampedDay = Math.min(current.day, getDaysInMonth(anchorYear, current.month))
      const candidate = clampCalendarDate(
        { year: anchorYear, month: current.month, day: clampedDay },
        minDate(),
        maxDate(),
      )
      if (candidate.year >= startYear && candidate.year <= endYear) {
        return candidate
      }
      return { year: anchorYear, month: current.month, day: clampedDay }
    }
    const last = addMonthsToYearMonth(first, numberOfMonths() - 1)
    const targetYm: CalendarYearMonth = { year: current.year, month: current.month }
    if (compareYearMonth(targetYm, first) >= 0 && compareYearMonth(targetYm, last) <= 0) {
      return current
    }
    const anchorYm = compareYearMonth(targetYm, first) < 0 ? first : last
    const clampedDay = Math.min(current.day, getDaysInMonth(anchorYm.year, anchorYm.month))
    const candidate = clampCalendarDate(
      { year: anchorYm.year, month: anchorYm.month, day: clampedDay },
      minDate(),
      maxDate(),
    )
    const candidateYm: CalendarYearMonth = { year: candidate.year, month: candidate.month }
    if (compareYearMonth(candidateYm, first) >= 0 && compareYearMonth(candidateYm, last) <= 0) {
      return candidate
    }
    return { year: anchorYm.year, month: anchorYm.month, day: clampedDay }
  })

  let prevFocusedDayKey: string | undefined
  const focusedDayMap = createProjection<Record<string, boolean>>((draft) => {
    const next = toDayKey(effectiveFocusedDate())
    if (prevFocusedDayKey !== undefined && prevFocusedDayKey !== next) {
      delete draft[prevFocusedDayKey]
    }
    draft[next] = true
    prevFocusedDayKey = next
  }, {})

  const isDateFocused = (date: CalendarDate): boolean => focusedDayMap[toDayKey(date)] === true

  let prevSelectedSingleKey: string | undefined
  const selectedSingleDayMap = createProjection<Record<string, boolean>>((draft) => {
    const next = mode() === 'single' && value() ? toDayKey(value() as CalendarDate) : undefined
    if (prevSelectedSingleKey !== undefined && prevSelectedSingleKey !== next) {
      delete draft[prevSelectedSingleKey]
    }
    if (next !== undefined) {
      draft[next] = true
    }
    prevSelectedSingleKey = next
  }, {})

  let prevSelectedMultipleKeys: Array<string> = []
  const selectedMultipleDayMap = createProjection<Record<string, boolean>>((draft) => {
    const nextKeys =
      mode() === 'multiple'
        ? (value() as ReadonlyArray<CalendarDate>).map((item) => toDayKey(item))
        : []
    const nextSet = new Set(nextKeys)
    for (const prevKey of prevSelectedMultipleKeys) {
      if (!nextSet.has(prevKey)) {
        delete draft[prevKey]
      }
    }
    for (const nextKey of nextKeys) {
      if (!draft[nextKey]) {
        draft[nextKey] = true
      }
    }
    prevSelectedMultipleKeys = nextKeys
  }, {})

  const isDateSelected = (date: CalendarDate): boolean => {
    const currentMode = mode()
    if (currentMode === 'single') {
      return selectedSingleDayMap[toDayKey(date)] === true
    }
    if (currentMode === 'multiple') {
      return selectedMultipleDayMap[toDayKey(date)] === true
    }
    const current = value()
    const range = current as CalendarDateRange | null
    if (!range) {
      return false
    }
    if (isSameDay(range.start, date)) {
      return true
    }
    return range.end !== null && isSameDay(range.end, date)
  }

  const isRangeStart = (date: CalendarDate): boolean => {
    if (mode() !== 'range') {
      return false
    }
    const range = value() as CalendarDateRange | null
    return Boolean(range && isSameDay(range.start, date))
  }

  const isRangeEnd = (date: CalendarDate): boolean => {
    if (mode() !== 'range') {
      return false
    }
    const range = value() as CalendarDateRange | null
    return Boolean(range?.end && isSameDay(range.end, date))
  }

  const isDateInRange = (date: CalendarDate): boolean => {
    if (mode() !== 'range') {
      return false
    }
    const range = value() as CalendarDateRange | null
    if (!range?.end) {
      return false
    }
    return compareCalendarDate(date, range.start) >= 0 && compareCalendarDate(date, range.end) <= 0
  }

  const previewRange = createMemo<{ start: CalendarDate; end: CalendarDate } | null>(() => {
    if (mode() !== 'range') {
      return null
    }
    const range = value() as CalendarDateRange | null
    const hovered = hoveredDate()
    if (!range || range.end !== null || !hovered) {
      return null
    }
    return normalizeRange(range.start, hovered)
  })

  const isDateHighlighted = (date: CalendarDate): boolean => {
    const preview = previewRange()
    if (!preview) {
      return false
    }
    return (
      compareCalendarDate(date, preview.start) >= 0 && compareCalendarDate(date, preview.end) <= 0
    )
  }

  const isHighlightStart = (date: CalendarDate): boolean => {
    const preview = previewRange()
    return Boolean(preview && isSameDay(preview.start, date))
  }

  const isHighlightEnd = (date: CalendarDate): boolean => {
    const preview = previewRange()
    return Boolean(preview && isSameDay(preview.end, date))
  }

  const isMonthSelected = (year: number, month: number): boolean => {
    const ym: CalendarYearMonth = { year, month }
    const current = value()
    const currentMode = mode()
    if (currentMode === 'single') {
      return isSameMonth(current as CalendarDate | null, ym)
    }
    if (currentMode === 'multiple') {
      return (current as ReadonlyArray<CalendarDate>).some((d) => isSameMonth(d, ym))
    }
    const range = current as CalendarDateRange | null
    if (!range) {
      return false
    }
    return isSameMonth(range.start, ym) || isSameMonth(range.end, ym)
  }

  const isYearSelected = (year: number): boolean => {
    const target = { year }
    const current = value()
    const currentMode = mode()
    if (currentMode === 'single') {
      return isSameYear(current as CalendarDate | null, target)
    }
    if (currentMode === 'multiple') {
      return (current as ReadonlyArray<CalendarDate>).some((d) => isSameYear(d, target))
    }
    const range = current as CalendarDateRange | null
    if (!range) {
      return false
    }
    return isSameYear(range.start, target) || isSameYear(range.end, target)
  }

  const resolveStepDelta = (step: CalendarNavigationStep, dir: -1 | 1): number => {
    if (step === 'month') {
      return dir
    }
    if (step === 'year') {
      return dir * 12
    }
    if (step === 'decade') {
      return dir * yearPageSize() * 12
    }
    const activeView = view()
    if (activeView === 'month') {
      return dir * 12
    }
    if (activeView === 'year') {
      return dir * yearPageSize() * 12
    }
    return dir * (pagedNavigation() ? numberOfMonths() : 1)
  }

  const canNavigatePrev = (step: CalendarNavigationStep = 'auto'): boolean => {
    if (disabled()) {
      return false
    }
    const min = minDate()
    if (!min) {
      return true
    }
    const activeView = view()
    if (step === 'decade' || (step === 'auto' && activeView === 'year')) {
      const startYear = getYearPageStart(visibleMonth().year, yearPageSize())
      return startYear > min.year
    }
    if (step === 'year' || (step === 'auto' && activeView === 'month')) {
      return visibleMonth().year > min.year
    }
    return compareYearMonth(visibleMonth(), min) > 0
  }

  const canNavigateNext = (step: CalendarNavigationStep = 'auto'): boolean => {
    if (disabled()) {
      return false
    }
    const max = maxDate()
    if (!max) {
      return true
    }
    const activeView = view()
    if (step === 'decade' || (step === 'auto' && activeView === 'year')) {
      const endYear = getYearPageStart(visibleMonth().year, yearPageSize()) + yearPageSize() - 1
      return endYear < max.year
    }
    if (step === 'year' || (step === 'auto' && activeView === 'month')) {
      return visibleMonth().year < max.year
    }
    const lastVisible = addMonthsToYearMonth(visibleMonth(), numberOfMonths() - 1)
    return compareYearMonth(lastVisible, max) < 0
  }

  const canStepUpView = createMemo(() => {
    if (disabled()) {
      return false
    }
    return viewIndex(view()) < viewIndex(maxView())
  })

  let pendingFocusKey: string | null = null
  let pendingFocusToken = 0

  const scheduleFocusCell = (targetView: CalendarView, date: CalendarDate): void => {
    const key = `${targetView}:${getCellKey(targetView, date)}`
    const token = ++pendingFocusToken
    pendingFocusKey = key
    queueMicrotask(() => {
      if (pendingFocusToken !== token || pendingFocusKey !== key) {
        return
      }
      const el = cellElements.get(key)
      if (el && el.isConnected) {
        pendingFocusKey = null
        el.focus()
      }
    })
  }

  const isDateInVisibleWindow = (date: CalendarDate): boolean => {
    const first = visibleMonth()
    const last = addMonthsToYearMonth(first, numberOfMonths() - 1)
    const target: CalendarYearMonth = { year: date.year, month: date.month }
    return compareYearMonth(target, first) >= 0 && compareYearMonth(target, last) <= 0
  }

  const isDateInVisibleViewPage = (date: CalendarDate, currentView: CalendarView): boolean => {
    if (currentView === 'day') {
      return isDateInVisibleWindow(date)
    }
    if (currentView === 'month') {
      return date.year === visibleMonth().year
    }
    const pageSize = yearPageSize()
    const startYear = getYearPageStart(visibleMonth().year, pageSize)
    return date.year >= startYear && date.year < startYear + pageSize
  }

  const syncVisibleMonthForDate = (
    date: CalendarDate,
    details: CalendarRootChangeEventDetails,
    currentView: CalendarView = view(),
  ): boolean => {
    if (isDateInVisibleViewPage(date, currentView)) {
      return true
    }
    const target: CalendarYearMonth = { year: date.year, month: date.month }
    setVisibleMonth(target, details)
    return !details.isCanceled
  }

  const focusDateInternal = (
    nextDate: CalendarDate,
    options?: {
      moveDomFocus?: boolean
      event?: Event
      trigger?: Element
      reason?: CalendarRootChangeEventReason
    },
  ): void => {
    const clamped = cloneCalendarDate(clampCalendarDate(nextDate, minDate(), maxDate()))
    const reason =
      options?.reason ??
      (options?.event instanceof KeyboardEvent ? REASONS.keyboard : REASONS.imperativeAction)
    const currentView = view()
    const prevFocused = untrack(focusedDate)
    const details = createChangeEventDetails(reason, options?.event as never, options?.trigger)
    setFocusedDate(clamped, details)
    if (details.isCanceled) {
      return
    }
    if (!isDateInVisibleViewPage(clamped, currentView)) {
      const monthDetails = createChangeEventDetails(
        reason,
        options?.event as never,
        options?.trigger,
      )
      if (!syncVisibleMonthForDate(clamped, monthDetails, currentView)) {
        if (props.focusedDate === undefined) {
          syncingInitialToday = true
          try {
            setFocusedDate(prevFocused)
          } finally {
            syncingInitialToday = false
          }
        }
        return
      }
    }
    if (options?.moveDomFocus) {
      scheduleFocusCell(currentView, clamped)
    }
  }

  const navigateByStep = (
    step: CalendarNavigationStep,
    dir: -1 | 1,
    event?: Event,
    trigger?: Element,
  ): void => {
    if (dir === -1 ? !canNavigatePrev(step) : !canNavigateNext(step)) {
      return
    }
    const deltaMonths = resolveStepDelta(step, dir)
    const nextYm = addMonthsToYearMonth(visibleMonth(), deltaMonths)
    const reason = event ? REASONS.triggerPress : REASONS.imperativeAction
    const details = createChangeEventDetails(reason, event as never, trigger)
    setVisibleMonth(nextYm, details)
    if (!details.isCanceled) {
      const nextFocused = clampCalendarDate(
        addMonths(focusedDate(), deltaMonths),
        minDate(),
        maxDate(),
      )
      setFocusedDate(nextFocused, details)
    }
  }

  const navigatePrev = (
    step: CalendarNavigationStep = 'auto',
    event?: Event,
    trigger?: Element,
  ) => {
    navigateByStep(step, -1, event, trigger)
  }

  const navigateNext = (
    step: CalendarNavigationStep = 'auto',
    event?: Event,
    trigger?: Element,
  ) => {
    navigateByStep(step, 1, event, trigger)
  }

  const setViewInternal = (
    nextView: CalendarView,
    event?: Event,
    trigger?: Element,
    moveDomFocus = false,
    focusTargetDate?: CalendarDate,
  ): void => {
    const clamped = clampView(nextView, minView(), maxView())
    if (clamped === view()) {
      return
    }
    const reason =
      event instanceof KeyboardEvent
        ? REASONS.keyboard
        : event
          ? REASONS.triggerPress
          : REASONS.imperativeAction
    const details = createChangeEventDetails(reason, event as never, trigger)
    setRawView(clamped, details)
    if (!details.isCanceled && moveDomFocus) {
      scheduleFocusCell(clamped, focusTargetDate ?? untrack(focusedDate))
    }
  }

  const stepUpView = (targetView?: CalendarView, event?: Event, trigger?: Element): void => {
    if (disabled()) {
      return
    }
    if (targetView) {
      setViewInternal(targetView, event, trigger, true)
      return
    }
    const nextIdx = Math.min(viewIndex(maxView()), viewIndex(view()) + 1)
    const nextView = VIEW_ORDER[nextIdx]
    if (nextView && nextView !== view()) {
      setViewInternal(nextView, event, trigger, true)
    }
  }

  const rangeHasBlockedDate = (start: CalendarDate, end: CalendarDate): boolean => {
    let cursor = start
    while (compareCalendarDate(cursor, end) <= 0) {
      if (isDateDisabled(cursor) || isDateUnavailable(cursor)) {
        return true
      }
      cursor = addDays(cursor, 1)
    }
    return false
  }

  const selectDate = (rawDate: CalendarDate, event?: Event, trigger?: Element): void => {
    if (disabled() || readOnly()) {
      return
    }
    const date = cloneCalendarDate(rawDate)
    if (isDateDisabled(date) || isDateUnavailable(date)) {
      return
    }

    const reason =
      event instanceof KeyboardEvent
        ? REASONS.keyboard
        : event
          ? REASONS.itemPress
          : REASONS.imperativeAction
    const details = createChangeEventDetails(reason, event as never, trigger)

    const currentMode = mode()
    const current = value()

    if (currentMode === 'single') {
      const singleProps = props as CalendarRootSingleProps
      const isAlreadySelected = isSameDay(current as CalendarDate | null, date)
      const nextValue = isAlreadySelected && singleProps.deselectable ? null : date
      setValue(nextValue, details)
    } else if (currentMode === 'multiple') {
      const multiProps = props as CalendarRootMultipleProps
      const arr = current as ReadonlyArray<CalendarDate>
      const exists = arr.some((item) => isSameDay(item, date))
      if (exists) {
        if (multiProps.minSelection !== undefined && arr.length <= multiProps.minSelection) {
          return
        }
        const nextArr = arr.filter((item) => !isSameDay(item, date))
        setValue(nextArr, details)
      } else {
        if (multiProps.maxSelection !== undefined && arr.length >= multiProps.maxSelection) {
          return
        }
        const nextArr = [...arr, date].sort(compareCalendarDate)
        setValue(nextArr, details)
      }
    } else {
      const rangeProps = props as CalendarRootRangeProps
      const currentRange = current as CalendarDateRange | null
      if (!currentRange || currentRange.end !== null) {
        setValue({ start: date, end: null }, details)
      } else {
        const normalized = normalizeRange(currentRange.start, date)
        const span = daysBetween(normalized.start, normalized.end) + 1
        const invalidSpan =
          (rangeProps.minSpan !== undefined && span < rangeProps.minSpan) ||
          (rangeProps.maxSpan !== undefined && span > rangeProps.maxSpan)
        const blocked =
          !rangeProps.allowNonContiguousRanges &&
          rangeHasBlockedDate(normalized.start, normalized.end)

        if (invalidSpan || blocked) {
          setValue({ start: date, end: null }, details)
        } else {
          setValue(normalized, details)
          if (!details.isCanceled) {
            setHoveredDate(null)
          }
        }
      }
    }

    if (!details.isCanceled) {
      setFocusedDate(date, details)
      syncVisibleMonthForDate(date, details)
      field.setTouched(true)
    }
  }

  const selectMonth = (year: number, month: number, event?: Event, trigger?: Element): void => {
    if (disabled() || isMonthDisabled(year, month)) {
      return
    }
    const targetDay = Math.min(focusedDate().day, getDaysInMonth(year, month))
    const targetDate = clampCalendarDate({ year, month, day: targetDay }, minDate(), maxDate())
    if (minView() === 'month') {
      const representative = findSelectableDateInMonth(year, month)
      if (representative) {
        selectDate(representative, event, trigger)
      }
      return
    }
    const reason = event instanceof KeyboardEvent ? REASONS.keyboard : REASONS.itemPress
    const details = createChangeEventDetails(reason, event as never, trigger)
    setVisibleMonth({ year, month }, details)
    if (details.isCanceled) {
      return
    }
    setFocusedDate(targetDate, details)
    setViewInternal('day', event, trigger, true, targetDate)
  }

  const selectYear = (year: number, event?: Event, trigger?: Element): void => {
    if (disabled() || isYearDisabled(year)) {
      return
    }
    const targetMonth = focusedDate().month
    const targetDay = Math.min(focusedDate().day, getDaysInMonth(year, targetMonth))
    const targetDate = clampCalendarDate(
      { year, month: targetMonth, day: targetDay },
      minDate(),
      maxDate(),
    )
    if (minView() === 'year') {
      const representative = findSelectableDateInYear(year)
      if (representative) {
        selectDate(representative, event, trigger)
      }
      return
    }
    const reason = event instanceof KeyboardEvent ? REASONS.keyboard : REASONS.itemPress
    const details = createChangeEventDetails(reason, event as never, trigger)
    setVisibleMonth({ year, month: targetMonth }, details)
    if (details.isCanceled) {
      return
    }
    setFocusedDate(targetDate, details)
    const nextView = clampView('month', minView(), maxView())
    setViewInternal(nextView, event, trigger, true, targetDate)
  }

  const navigateToMonth = (ym: CalendarYearMonth, event?: Event, trigger?: Element): void => {
    const target: CalendarYearMonth = { year: ym.year, month: ym.month }
    const reason = event ? REASONS.triggerPress : REASONS.imperativeAction
    const details = createChangeEventDetails(reason, event as never, trigger)
    setVisibleMonth(target, details)
    if (!details.isCanceled) {
      const targetDay = Math.min(focusedDate().day, getDaysInMonth(target.year, target.month))
      const clamped = clampCalendarDate(
        { year: target.year, month: target.month, day: targetDay },
        minDate(),
        maxDate(),
      )
      setFocusedDate(clamped, details)
    }
  }

  const navigateToToday = (event?: Event, trigger?: Element): void => {
    const t = clampCalendarDate(todayDate(), minDate(), maxDate())
    const reason = event ? REASONS.triggerPress : REASONS.imperativeAction
    const details = createChangeEventDetails(reason, event as never, trigger)
    setVisibleMonth({ year: t.year, month: t.month }, details)
    setFocusedDate(t, details)
  }

  const clear = (event?: Event, trigger?: Element): void => {
    if (disabled() || readOnly()) {
      return
    }
    const reason = event ? REASONS.triggerPress : REASONS.imperativeAction
    const details = createChangeEventDetails(reason, event as never, trigger)
    const emptyValue: CalendarValue = mode() === 'multiple' ? [] : null
    setValue(emptyValue, details)
    if (!details.isCanceled) {
      setHoveredDate(null)
    }
  }

  const handleGridKeyDown = (
    gridView: CalendarView,
    date: CalendarDate,
    event: KeyboardEvent,
  ): void => {
    if (disabled()) {
      return
    }

    const isRtl = direction() === 'rtl'
    const key = event.key

    if (key === 'Escape') {
      if (gridView === 'day' && mode() === 'range' && !readOnly()) {
        const range = value() as CalendarDateRange | null
        if (range && range.end === null) {
          event.preventDefault()
          const details = createChangeEventDetails(
            REASONS.escapeKey,
            event,
            event.currentTarget as Element | undefined,
          )
          setValue(null, details)
          if (!details.isCanceled) {
            setHoveredDate(null)
          }
          return
        }
      }
      if (viewIndex(gridView) > viewIndex(minView())) {
        event.preventDefault()
        const lowerView = VIEW_ORDER[viewIndex(gridView) - 1]
        if (lowerView) {
          setViewInternal(lowerView, event, event.currentTarget as Element | undefined, true)
        }
      }
      return
    }

    let nextDate: CalendarDate | null = null

    if (gridView === 'day') {
      if (key === 'ArrowLeft') {
        nextDate = addDays(date, isRtl ? 1 : -1)
      } else if (key === 'ArrowRight') {
        nextDate = addDays(date, isRtl ? -1 : 1)
      } else if (key === 'ArrowUp') {
        nextDate = addDays(date, -7)
      } else if (key === 'ArrowDown') {
        nextDate = addDays(date, 7)
      } else if (key === 'Home') {
        nextDate = startOfWeek(date, weekStartsOn())
      } else if (key === 'End') {
        nextDate = endOfWeek(date, weekStartsOn())
      } else if (key === 'PageUp') {
        nextDate = event.shiftKey ? addYears(date, -1) : addMonths(date, -1)
      } else if (key === 'PageDown') {
        nextDate = event.shiftKey ? addYears(date, 1) : addMonths(date, 1)
      }
    } else if (gridView === 'month') {
      const cols = monthGridColumns()
      if (key === 'ArrowLeft') {
        nextDate = addMonths(date, isRtl ? 1 : -1)
      } else if (key === 'ArrowRight') {
        nextDate = addMonths(date, isRtl ? -1 : 1)
      } else if (key === 'ArrowUp') {
        nextDate = addMonths(date, -cols)
      } else if (key === 'ArrowDown') {
        nextDate = addMonths(date, cols)
      } else if (key === 'Home') {
        nextDate = { year: date.year, month: 1, day: 1 }
      } else if (key === 'End') {
        nextDate = { year: date.year, month: 12, day: 1 }
      } else if (key === 'PageUp') {
        nextDate = addYears(date, -1)
      } else if (key === 'PageDown') {
        nextDate = addYears(date, 1)
      }
    } else {
      const cols = yearGridColumns()
      const pageSize = yearPageSize()
      const pageStart = getYearPageStart(date.year, pageSize)
      if (key === 'ArrowLeft') {
        nextDate = addYears(date, isRtl ? 1 : -1)
      } else if (key === 'ArrowRight') {
        nextDate = addYears(date, isRtl ? -1 : 1)
      } else if (key === 'ArrowUp') {
        nextDate = addYears(date, -cols)
      } else if (key === 'ArrowDown') {
        nextDate = addYears(date, cols)
      } else if (key === 'Home') {
        nextDate = { year: pageStart, month: 1, day: 1 }
      } else if (key === 'End') {
        nextDate = { year: pageStart + pageSize - 1, month: 1, day: 1 }
      } else if (key === 'PageUp') {
        nextDate = addYears(date, -pageSize)
      } else if (key === 'PageDown') {
        nextDate = addYears(date, pageSize)
      }
    }

    if (nextDate) {
      event.preventDefault()
      focusDateInternal(nextDate, {
        moveDomFocus: true,
        event,
        trigger: event.currentTarget as Element | undefined,
        reason: REASONS.keyboard,
      })
    }
  }

  const registerCellElement = (
    gridView: CalendarView,
    key: string,
    element: HTMLElement | null,
  ): void => {
    const compositeKey = `${gridView}:${key}`
    if (element) {
      cellElements.set(compositeKey, element)
      if (pendingFocusKey === compositeKey && element.isConnected) {
        pendingFocusKey = null
        element.focus()
      }
    } else {
      cellElements.delete(compositeKey)
    }
  }

  const setFieldFocused = useSetFieldFocused(disabled, rootElement, setLocalFocused)

  const onGridFocusIn = (): void => {
    setFieldFocused(true)
  }

  const onGridFocusOut = (event: FocusEvent): void => {
    const root = rootElement()
    const related = event.relatedTarget as Node | null
    if (root && related && root.contains(related)) {
      return
    }
    setFieldFocused(false)
    setHoveredDate(null)
    field.setTouched(true)
    void field.validation.commit(value())
  }

  useRegisterFieldControl({
    enabled: () => field.hasProvider !== false,
    id: controlId,
    name: fieldName,
    value,
    getControlElement: () => rootElement(),
  })

  createFieldValueSync<CalendarValue>({
    value,
    name: fieldName,
    equals: isCalendarValueEqual,
    isDirty: (currentValue, initialValue) => !isCalendarValueEqual(currentValue, initialValue),
    isFilled: (currentValue) => isCalendarValueFilled(mode(), currentValue),
  })

  createEffect(
    () => hiddenInputElement(),
    (el) => {
      field.validation.setInputElement(el)
    },
  )

  createFormResetListener(
    () => hiddenInputElement() ?? rootElement(),
    (event) => {
      const resetForm = getResetFormFromEvent(event)
      const currentMode = untrack(mode)
      const currentVal = untrack(value)
      if (untrack(() => props.value !== undefined)) {
        preserveNativeControlOnReset(
          untrack(hiddenInputElement),
          serializeCalendarValue(currentMode, currentVal),
          resetForm,
        )
        return
      }
      const nextDefault = normalizeCalendarValueForMode(currentMode, resolvedDefaultValue())
      if (isCalendarValueEqual(currentVal, nextDefault)) {
        preserveNativeControlOnReset(
          untrack(hiddenInputElement),
          serializeCalendarValue(currentMode, currentVal),
          resetForm,
        )
        return
      }
      const details = createChangeEventDetails(REASONS.none, event)
      setValue(nextDefault, details)
      if (details.isCanceled) {
        preserveNativeControlOnReset(
          untrack(hiddenInputElement),
          serializeCalendarValue(currentMode, currentVal),
          resetForm,
        )
        return
      }
      preserveNativeControlOnReset(
        untrack(hiddenInputElement),
        serializeCalendarValue(currentMode, nextDefault),
        resetForm,
      )
      setHoveredDate(null)
    },
    () => props.form,
  )

  const actions: CalendarRootActions = {
    focusDate: (date) => focusDateInternal(date, { moveDomFocus: true }),
    navigateToMonth: (ym) => navigateToMonth(ym),
    navigateToToday: () => navigateToToday(),
    setView: (nextView) => setViewInternal(nextView),
    clear: () => clear(),
  }

  bindActionsRef(props, actions)

  const instance: CalendarInstance = {
    view,
    mode,
    visibleMonth,
    focusedDate,
    months,
    weekdays,
    monthRows,
    yearRows,
    headingText,
    disabled,
    readOnly,
    navigatePrev: (step = 'auto') => navigatePrev(step),
    navigateNext: (step = 'auto') => navigateNext(step),
    navigateToMonth: (ym) => navigateToMonth(ym),
    navigateToToday: () => navigateToToday(),
    focusDate: (date) => focusDateInternal(date, { moveDomFocus: true }),
    setView: (nextView) => setViewInternal(nextView),
    clear: () => clear(),
  }

  const contextValue: CalendarRootContextValue = {
    mode,
    view,
    minView,
    maxView,
    locale,
    weekStartsOn,
    weekendDays,
    disabled,
    readOnly,
    outsideDaysSelectable,
    numberOfMonths,
    yearPageSize,
    monthGridColumns,
    yearGridColumns,
    todayDate,
    minDate,
    maxDate,
    visibleMonth,
    focusedDate,
    effectiveFocusedDate,
    hoveredDate,
    setHoveredDate,
    months,
    weekdays,
    monthRows,
    yearRows,
    headingId,
    headingText,
    getMonthHeadingText,
    isDateDisabled,
    isDateUnavailable,
    isMonthDisabled,
    isYearDisabled,
    isDateFocused,
    isDateSelected,
    isDateInRange,
    isRangeStart,
    isRangeEnd,
    isDateHighlighted,
    isHighlightStart,
    isHighlightEnd,
    isMonthSelected,
    isYearSelected,
    canNavigatePrev,
    canNavigateNext,
    canStepUpView,
    navigatePrev,
    navigateNext,
    stepUpView,
    selectDate,
    selectMonth,
    selectYear,
    focusDate: focusDateInternal,
    registerCellElement,
    handleGridKeyDown,
    onGridFocusIn,
    onGridFocusOut,
    instance,
  }

  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation: field.validation,
    disabled,
    stateInvalid: () => field.state.valid === false,
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const state: CalendarRootState = {
    get mode() {
      return mode()
    },
    get view() {
      return view()
    },
    get disabled() {
      return disabled()
    },
    get readOnly() {
      return readOnly()
    },
    get valid() {
      return field.state.valid
    },
    get touched() {
      return field.state.touched
    },
    get dirty() {
      return field.state.dirty
    },
    get filled() {
      return isCalendarValueFilled(mode(), value())
    },
    get focused() {
      return field.hasProvider !== false ? field.state.focused : localFocused()
    },
  }

  const setRootRef = createElementSetterRef(setRootElement)
  const handleRootFocusIn = (
    event: FocusEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onFocusIn as any, onGridFocusIn)
  }
  const handleRootFocusOut = (
    event: FocusEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onFocusOut as any, onGridFocusOut)
  }
  const setHiddenInputRef = createElementSetterRef(setHiddenInputElement)

  return (
    <CalendarRootContextProvider value={contextValue}>
      <Render
        {...rest}
        defaultTag="div"
        render={props.render}
        state={state}
        class={props.class}
        style={props.style}
        ref={[props.ref, setRootRef]}
        role={props.role ?? 'application'}
        aria-roledescription={props['aria-roledescription'] ?? 'calendar'}
        aria-labelledby={
          props['aria-labelledby'] ??
          labelable.labelId() ??
          (props['aria-label'] !== undefined ? undefined : headingId())
        }
        aria-describedby={ariaDescribedBy()}
        aria-invalid={ariaInvalid()}
        data-mode={mode()}
        data-view={view()}
        data-disabled={disabled() || undefined}
        data-readonly={readOnly() || undefined}
        data-valid={state.valid === true || undefined}
        data-invalid={state.valid === false || undefined}
        data-touched={state.touched || undefined}
        data-dirty={state.dirty || undefined}
        data-filled={state.filled || undefined}
        data-focused={state.focused || undefined}
        onFocusIn={handleRootFocusIn}
        onFocusOut={handleRootFocusOut}
      >
        {typeof props.children === 'function'
          ? (props.children as (calendar: CalendarInstance) => JSX.Element)(instance)
          : props.children}
        <Show
          when={
            fieldName() !== undefined ||
            Boolean(props.required) ||
            props.form !== undefined ||
            field.hasProvider
          }
        >
          <HiddenInput
            ref={setHiddenInputRef}
            name={fieldName()}
            form={props.form}
            required={props.required}
            disabled={disabled()}
            readonly={readOnly()}
            value={serializeCalendarValue(mode(), value())}
            tabindex={-1}
            aria-hidden="true"
            onFocus={() => {
              const currentView = untrack(view)
              const target = untrack(effectiveFocusedDate)
              const key = `${currentView}:${getCellKey(currentView, target)}`
              const cellEl = cellElements.get(key)
              if (cellEl && cellEl.isConnected) {
                cellEl.focus()
                return
              }
              const fallback = rootElement()?.querySelector<HTMLElement>(
                'td button[tabindex="0"], td button:not(:disabled)',
              )
              fallback?.focus()
            }}
          />
        </Show>
      </Render>
    </CalendarRootContextProvider>
  )
}

export namespace CalendarRoot {
  export type State = CalendarRootState
  export type Props = CalendarRootProps
  export type SingleProps = CalendarRootSingleProps
  export type MultipleProps = CalendarRootMultipleProps
  export type RangeProps = CalendarRootRangeProps
  export type Actions = CalendarRootActions
  export type ChangeEventReason = CalendarRootChangeEventReason
  export type ChangeEventDetails = CalendarRootChangeEventDetails
}
