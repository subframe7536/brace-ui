import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createElementSetterRef, invokeRef } from '../../internals/element-ref'
import { invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useCalendarGridBodyCellContext } from '../grid-body-cell/CalendarGridBodyCellContext'
import { useCalendarRootContext } from '../root/CalendarRootContext'
import { formatCalendarDate } from '../utils/date'
import { formatDateLabel, formatMonthName, formatMonthYear, formatYearLabel } from '../utils/format'
import type { CalendarDate, CalendarView } from '../utils/types'

export interface CalendarGridBodyCellTriggerState extends Record<string, unknown> {
  /**
   * The calendar date represented by this trigger.
   */
  date: CalendarDate
  /**
   * The view this trigger belongs to (`'day'`, `'month'`, or `'year'`).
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
   * Whether this trigger is the active roving-focus target.
   */
  focused: boolean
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

export interface CalendarGridBodyCellTriggerProps
  extends BaseUIComponentProps<'button', CalendarGridBodyCellTriggerState>, NativeButtonProps {}

function getRegistrationKey(view: CalendarView, date: CalendarDate): string {
  if (view === 'day') {
    return formatCalendarDate(date)
  }
  if (view === 'month') {
    return `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}`
  }
  return String(date.year).padStart(4, '0')
}

/**
 * Interactive button inside `<Calendar.GridBodyCell>` that carries roving `tabindex`,
 * keyboard grid navigation, and date/month/year selection.
 * Renders a `<button>` element.
 */
export function CalendarGridBodyCellTrigger(props: CalendarGridBodyCellTriggerProps): JSX.Element {
  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'type',
    'tabindex',
    'onClick',
    'onKeyDown',
    'onKeyUp',
    'onPointerEnter',
    'onFocus',
    'children',
    'render',
    'class',
    'style',
    'ref',
  )

  const root = useCalendarRootContext()
  const cell = useCalendarGridBodyCellContext()
  const [element, setElement] = createSignal<HTMLElement | null>(null)

  const isDisabled = (): boolean => Boolean(props.disabled || cell.disabled())
  const isBlocked = (): boolean => isDisabled() || cell.unavailable()

  // Keep disabled/unavailable cells focusable via roving tabindex so screen reader users
  // can navigate across the grid and hear disabled/unavailable status cleanly.
  const button = createButtonBehavior({
    disabled: isBlocked,
    focusableWhenDisabled: () => !root.disabled(),
    nativeButton: () => props.nativeButton ?? true,
    tabIndex: () => props.tabindex ?? (!root.disabled() && cell.focused() ? 0 : -1),
    type: () => props.type,
  })

  createEffect(
    () => {
      const el = element()
      const v = cell.view()
      const isOutside = cell.outsideMonth()
      if (!el || (v === 'day' && isOutside)) {
        return null
      }
      return [el, v, getRegistrationKey(v, cell.date())] as const
    },
    (entry) => {
      if (!entry) {
        return
      }
      const [el, v, key] = entry
      root.registerCellElement(v, key, el)
      return () => {
        root.registerCellElement(v, key, null)
      }
    },
  )

  const defaultLabel = (): string => {
    const v = cell.view()
    const d = cell.date()
    if (v === 'day') {
      return String(d.day)
    }
    if (v === 'month') {
      return formatMonthName(d.year, d.month, root.locale(), 'short')
    }
    return formatYearLabel(d.year, root.locale())
  }

  const ariaLabel = (): string => {
    const v = cell.view()
    const d = cell.date()
    if (v === 'day') {
      return formatDateLabel(d, root.locale())
    }
    if (v === 'month') {
      return formatMonthYear(d, root.locale())
    }
    return formatYearLabel(d.year, root.locale())
  }

  const state: CalendarGridBodyCellTriggerState = {
    get date() {
      return cell.date()
    },
    get view() {
      return cell.view()
    },
    get selected() {
      return cell.selected()
    },
    get disabled() {
      return isDisabled()
    },
    get unavailable() {
      return cell.unavailable()
    },
    get outsideMonth() {
      return cell.outsideMonth()
    },
    get today() {
      return cell.today()
    },
    get focused() {
      return cell.focused()
    },
    get inRange() {
      return cell.inRange()
    },
    get rangeStart() {
      return cell.rangeStart()
    },
    get rangeEnd() {
      return cell.rangeEnd()
    },
    get highlighted() {
      return cell.highlighted()
    },
    get highlightedRangeStart() {
      return cell.highlightedRangeStart()
    },
    get highlightedRangeEnd() {
      return cell.highlightedRangeEnd()
    },
    get weekend() {
      return cell.weekend()
    },
  }

  const setTriggerRef = createElementSetterRef(setElement)

  const assignTriggerRef = (el: HTMLButtonElement): void => {
    invokeRef(props.ref, el)
    setTriggerRef(el)
  }

  const handleClick = (
    event: MouseEvent & { currentTarget: HTMLButtonElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onClick as any, (ev) => {
      button.handleClick(ev, (e) => {
        const v = cell.view()
        const d = cell.date()
        if (v === 'day') {
          root.selectDate(d, e, e.currentTarget instanceof Element ? e.currentTarget : undefined)
        } else if (v === 'month') {
          root.selectMonth(
            d.year,
            d.month,
            e,
            e.currentTarget instanceof Element ? e.currentTarget : undefined,
          )
        } else {
          root.selectYear(
            d.year,
            e,
            e.currentTarget instanceof Element ? e.currentTarget : undefined,
          )
        }
      })
    })
  }

  const handleKeyDown = (
    event: KeyboardEvent & { currentTarget: HTMLButtonElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onKeyDown as any, (ev) => {
      root.handleGridKeyDown(cell.view(), cell.date(), ev)
      if (!ev.defaultPrevented) {
        button.handleKeyDown(ev)
      }
    })
  }

  const handleKeyUp = (
    event: KeyboardEvent & { currentTarget: HTMLButtonElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onKeyUp as any, (ev) => {
      button.handleKeyUp(ev)
    })
  }

  const handleRangeHover = (): void => {
    if (cell.view() === 'day' && root.mode() === 'range' && !isBlocked()) {
      const d = cell.date()
      root.setHoveredDate({ year: d.year, month: d.month, day: d.day })
    }
  }

  const handlePointerEnter = (
    event: PointerEvent & { currentTarget: HTMLButtonElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onPointerEnter as any, handleRangeHover)
  }

  const handleFocus = (
    event: FocusEvent & { currentTarget: HTMLButtonElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onFocus as any, handleRangeHover)
  }

  return (
    <Render
      {...rest}
      defaultTag="button"
      render={props.render}
      state={state}
      class={props.class}
      style={props.style}
      ref={assignTriggerRef}
      type={button.type()}
      role={props.role ?? button.role()}
      tabindex={button.tabIndex()}
      disabled={button.disabled()}
      aria-label={props['aria-label'] ?? ariaLabel()}
      aria-current={cell.today() ? 'date' : undefined}
      aria-disabled={isBlocked() ? 'true' : undefined}
      data-selected={cell.selected() || undefined}
      data-disabled={isDisabled() || undefined}
      data-unavailable={cell.unavailable() || undefined}
      data-outside-month={cell.outsideMonth() || undefined}
      data-today={cell.today() || undefined}
      data-focused={cell.focused() || undefined}
      data-in-range={cell.inRange() || undefined}
      data-range-start={cell.rangeStart() || undefined}
      data-range-end={cell.rangeEnd() || undefined}
      data-highlighted={cell.highlighted() || undefined}
      data-highlighted-range-start={cell.highlightedRangeStart() || undefined}
      data-highlighted-range-end={cell.highlightedRangeEnd() || undefined}
      data-weekend={cell.weekend() || undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onPointerEnter={handlePointerEnter}
      onFocus={handleFocus}
    >
      {props.children ?? defaultLabel()}
    </Render>
  )
}

export namespace CalendarGridBodyCellTrigger {
  export type State = CalendarGridBodyCellTriggerState
  export type Props = CalendarGridBodyCellTriggerProps
}
