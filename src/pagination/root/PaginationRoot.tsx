import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, latest, omit, untrack } from 'solid-js'

import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import {
  arePaginationEntriesEqual,
  clampPage,
  MAX_BOUNDARY_COUNT,
  MAX_SIBLING_COUNT,
  normalizeInteger,
  paginationRange,
} from '../utils/range'
import type { PaginationEntry } from '../utils/range'

import { PaginationRootProvider } from './PaginationRootContext'
import type {
  PaginationRootChangeEventDetails,
  PaginationRootChangeEventReason,
  PaginationRootContextValue,
} from './PaginationRootContext'

export type { PaginationRootChangeEventDetails, PaginationRootChangeEventReason }

export interface PaginationRootActions {
  /**
   * Navigates to a specific 1-indexed page number.
   */
  goToPage: (page: number) => void
  /**
   * Navigates to the previous page if available.
   */
  previous: () => void
  /**
   * Navigates to the next page if available.
   */
  next: () => void
}

export interface PaginationRootState extends Record<string, unknown> {
  /**
   * The active 1-indexed page number, clamped to `[1, pageCount]`.
   */
  page: number
  /**
   * The effective total number of pages (at least `1`).
   */
  pageCount: number
  /**
   * Whether the pagination component is disabled.
   */
  disabled: boolean
  /**
   * The computed sequence of page numbers and ellipsis markers.
   */
  readonly items: ReadonlyArray<PaginationEntry>
}

export interface PaginationRootProps extends BaseUIComponentProps<'nav', PaginationRootState> {
  /**
   * The total number of pages.
   * Values below `1` (including `0` for empty data sets) are normalized to `1`;
   * consumers can conditionally hide pagination when there are zero results.
   */
  pageCount: number
  /**
   * The controlled 1-indexed page number.
   * Derived clamping keeps the effective page within `[1, pageCount]` without
   * mutating the underlying value or firing `onPageChange`.
   */
  page?: number | undefined
  /**
   * The uncontrolled initial 1-indexed page number.
   * @default 1
   */
  defaultPage?: number | undefined
  /**
   * Event handler called when the page number changes.
   * Calling `eventDetails.cancel()` prevents both the internal page state update and
   * the associated default link navigation (`event.preventDefault()`).
   * In contrast, calling `event.preventBaseUIHandler()` in a part's `onClick` skips
   * the internal handler without calling `event.preventDefault()`.
   */
  onPageChange?:
    | ((page: number, eventDetails: PaginationRootChangeEventDetails) => void)
    | undefined
  /**
   * Returns a URL for a given valid 1-indexed page number.
   * When provided, `Pagination.Item`, `Pagination.Previous`, and `Pagination.Next`
   * enter link mode and render as `<a>` elements (staying as `<a>` without `href`
   * at disabled boundaries without calling `getHref` for invalid or disabled targets).
   * Returning `undefined` for an enabled valid page falls back to a `<button>` element.
   */
  getHref?: ((page: number) => undefined | string) | undefined
  /**
   * Number of always-visible sibling pages on each side of the current page.
   * @default 1
   */
  siblingCount?: number | undefined
  /**
   * Number of always-visible pages at the beginning and end of the pagination range.
   * @default 1
   */
  boundaryCount?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A ref to imperative actions for navigating pages programmatically.
   * Relative actions use the last committed controlled page and page count.
   * For a multi-step controlled update, compute and submit the final page from the owner.
   */
  actionsRef?: ((actions: PaginationRootActions) => void) | undefined
}

/**
 * Groups all parts of the pagination component and manages page navigation state.
 * Renders a `<nav>` element.
 */
export function PaginationRoot(props: PaginationRootProps): JSX.Element {
  const resolvePageCount = (): number =>
    normalizeInteger(props.pageCount, 1, 1, Number.MAX_SAFE_INTEGER)
  const pageCount = createMemo(resolvePageCount)
  const disabled = () => Boolean(props.disabled)
  const getHref = () => props.getHref
  const siblingCount = createMemo(() =>
    normalizeInteger(props.siblingCount, 1, 0, MAX_SIBLING_COUNT),
  )
  const boundaryCount = createMemo(() =>
    normalizeInteger(props.boundaryCount, 1, 0, MAX_BOUNDARY_COUNT),
  )

  const [rawPage, setRawPage] = createControllableValue<number, PaginationRootChangeEventDetails>({
    value: () =>
      props.page !== undefined
        ? normalizeInteger(props.page, 1, 1, Number.MAX_SAFE_INTEGER)
        : undefined,
    defaultValue: () => normalizeInteger(props.defaultPage, 1, 1, Number.MAX_SAFE_INTEGER),
    onChange: (nextPage, eventDetails) => {
      props.onPageChange?.(nextPage, eventDetails)
    },
  })

  const page = createMemo(() => clampPage(rawPage(), pageCount()))

  const items = createMemo(
    () =>
      paginationRange({
        page: page(),
        pageCount: pageCount(),
        siblingCount: siblingCount(),
        boundaryCount: boundaryCount(),
      }),
    { equals: arePaginationEntriesEqual },
  )

  const transitionPage = (
    resolveTarget: (current: number, maxPages: number) => number,
    reason: PaginationRootChangeEventReason,
    event?: Event,
    trigger?: Element,
  ): void => {
    if (untrack(() => latest(disabled)) && reason !== REASONS.imperativeAction) {
      return
    }

    const maxPages = untrack(() => latest(resolvePageCount))
    const details = createChangeEventDetails(
      reason,
      event as never,
      trigger,
    ) as PaginationRootChangeEventDetails

    setRawPage((prev) => {
      const current = clampPage(normalizeInteger(prev, 1, 1, Number.MAX_SAFE_INTEGER), maxPages)
      const requested = resolveTarget(current, maxPages)
      const normalized = normalizeInteger(requested, current, 1, Number.MAX_SAFE_INTEGER)
      const next = clampPage(normalized, maxPages)
      return next === current ? prev : next
    }, details)

    if (details.isCanceled) {
      event?.preventDefault()
    }
  }

  const selectPage: PaginationRootContextValue['selectPage'] = (
    targetPage,
    reason,
    event,
    trigger,
  ) => {
    transitionPage(() => targetPage, reason, event, trigger)
  }

  const stepPage: PaginationRootContextValue['stepPage'] = (delta, reason, event, trigger) => {
    transitionPage((current) => current + delta, reason, event, trigger)
  }

  const actions: PaginationRootActions = {
    goToPage(nextPage) {
      selectPage(nextPage, REASONS.imperativeAction)
    },
    previous() {
      stepPage(-1, REASONS.imperativeAction)
    },
    next() {
      stepPage(1, REASONS.imperativeAction)
    },
  }

  createEffect(
    () => props.actionsRef,
    (actionsRef) => {
      if (typeof actionsRef === 'function') {
        actionsRef(actions)
      }
    },
  )

  const contextValue: PaginationRootContextValue = {
    page,
    pageCount,
    disabled,
    getHref,
    items,
    selectPage,
    stepPage,
  }

  const state: PaginationRootState = {
    get page() {
      return page()
    },
    get pageCount() {
      return pageCount()
    },
    get disabled() {
      return disabled()
    },
    get items() {
      return items()
    },
  }

  const rest = omit(
    props,
    'pageCount',
    'page',
    'defaultPage',
    'onPageChange',
    'getHref',
    'siblingCount',
    'boundaryCount',
    'disabled',
    'actionsRef',
    'aria-label',
  )

  return (
    <PaginationRootProvider value={contextValue}>
      <Render
        defaultTag="nav"
        state={state}
        aria-label={props['aria-label'] ?? 'Pagination'}
        data-disabled={disabled() ? '' : undefined}
        {...rest}
      />
    </PaginationRootProvider>
  )
}

export namespace PaginationRoot {
  export type State = PaginationRootState
  export type Props = PaginationRootProps
  export type Actions = PaginationRootActions
  export type ChangeEventReason = PaginationRootChangeEventReason
  export type ChangeEventDetails = PaginationRootChangeEventDetails
}
