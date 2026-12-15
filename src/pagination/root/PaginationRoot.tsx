import type { JSX } from '@solidjs/web'
import { untrack, createEffect, createMemo, omit } from 'solid-js'

import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import {
  arePaginationEntriesEqual,
  clampPage,
  DEFAULT_PAGE_SIZE,
  getPaginationItems,
  getTotalPages,
  MAX_BOUNDARY_COUNT,
  MAX_SIBLING_COUNT,
  normalizeInteger,
} from '../utils/range'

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
  /**
   * Updates the number of items displayed per page.
   */
  setPageSize: (pageSize: number) => void
}

export interface PaginationRootState extends Record<string, unknown> {
  /**
   * The active 1-indexed page number.
   */
  page: number
  /**
   * The total number of items.
   */
  total: number
  /**
   * The number of items displayed per page.
   */
  pageSize: number
  /**
   * The computed total number of pages.
   */
  totalPages: number
  /**
   * Whether the pagination component is disabled.
   */
  disabled: boolean
}

export interface PaginationRootProps extends BaseUIComponentProps<'nav', PaginationRootState> {
  /**
   * The total number of items. Used together with `pageSize` to compute the total number of pages.
   */
  total: number
  /**
   * The controlled 1-indexed page number.
   */
  page?: number | undefined
  /**
   * The uncontrolled initial 1-indexed page number.
   * @default 1
   */
  defaultPage?: number | undefined
  /**
   * Event handler called when the page number changes.
   * Calling `eventDetails.cancel()` prevents the page state update only; when rendering
   * pagination items as links via `getHref`, it does not block browser navigation. To
   * cancel navigation in link mode, call `event.preventDefault()` on the click event or
   * use a router guard.
   */
  onPageChange?:
    | ((page: number, eventDetails: PaginationRootChangeEventDetails) => void)
    | undefined
  /**
   * The controlled number of items per page.
   */
  pageSize?: number | undefined
  /**
   * The uncontrolled initial number of items per page.
   * @default 10
   */
  defaultPageSize?: number | undefined
  /**
   * Event handler called when the page size changes.
   */
  onPageSizeChange?:
    | ((pageSize: number, eventDetails: PaginationRootChangeEventDetails) => void)
    | undefined
  /**
   * Returns a URL for a given 1-indexed page number.
   * When provided, `Pagination.Item`, `Pagination.Previous`, and `Pagination.Next`
   * render as `<a>` elements with the resolved `href`.
   */
  getHref?: ((page: number) => string | undefined) | undefined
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
   */
  actionsRef?: ((actions: PaginationRootActions) => void) | undefined
}

/**
 * Groups all parts of the pagination component and manages page navigation state.
 * Renders a `<nav>` element.
 */
export function PaginationRoot(props: PaginationRootProps): JSX.Element {
  const total = createMemo(() => normalizeInteger(props.total, 0, 0, Number.MAX_SAFE_INTEGER))
  const disabled = () => Boolean(props.disabled)
  const getHref = () => props.getHref
  const siblingCount = createMemo(() =>
    normalizeInteger(props.siblingCount, 1, 0, MAX_SIBLING_COUNT),
  )
  const boundaryCount = createMemo(() =>
    normalizeInteger(props.boundaryCount, 1, 0, MAX_BOUNDARY_COUNT),
  )

  const [pageSize, setRawPageSize] = createControllableValue<
    number,
    PaginationRootChangeEventDetails
  >({
    value: () =>
      props.pageSize !== undefined
        ? normalizeInteger(props.pageSize, DEFAULT_PAGE_SIZE, 1, Number.MAX_SAFE_INTEGER)
        : undefined,
    defaultValue: () =>
      normalizeInteger(props.defaultPageSize, DEFAULT_PAGE_SIZE, 1, Number.MAX_SAFE_INTEGER),
    onChange: (nextPageSize, eventDetails) => {
      props.onPageSizeChange?.(nextPageSize, eventDetails)
    },
  })

  const totalPages = createMemo(() => getTotalPages(total(), pageSize()))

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

  const page = createMemo(() => clampPage(rawPage(), totalPages()))

  const items = createMemo(
    () =>
      getPaginationItems({
        page: page(),
        totalPages: totalPages(),
        siblingCount: siblingCount(),
        boundaryCount: boundaryCount(),
      }),
    { equals: arePaginationEntriesEqual },
  )

  const selectPage: PaginationRootContextValue['selectPage'] = (
    targetPage,
    reason,
    event,
    trigger,
  ) => {
    if (disabled() && reason !== REASONS.imperativeAction) {
      return
    }

    const normalized = normalizeInteger(targetPage, page(), 1, Number.MAX_SAFE_INTEGER)
    const next = clampPage(normalized, totalPages())
    if (next === page()) {
      return
    }

    const details = createChangeEventDetails(
      reason,
      event as never,
      trigger,
    ) as PaginationRootChangeEventDetails
    setRawPage(next, details)
  }

  const selectPageSize: PaginationRootContextValue['selectPageSize'] = (
    targetPageSize,
    reason,
    event,
    trigger,
  ) => {
    if (disabled() && reason !== REASONS.imperativeAction) {
      return
    }

    const next = normalizeInteger(targetPageSize, pageSize(), 1, Number.MAX_SAFE_INTEGER)
    if (next === pageSize()) {
      return
    }

    const details = createChangeEventDetails(
      reason,
      event as never,
      trigger,
    ) as PaginationRootChangeEventDetails
    setRawPageSize(next, details)
  }

  const stepPage = (delta: number): void => {
    const details = createChangeEventDetails(
      REASONS.imperativeAction,
      undefined as never,
      undefined,
    ) as PaginationRootChangeEventDetails
    const maxPages = untrack(totalPages)
    setRawPage((prev) => {
      const current = clampPage(normalizeInteger(prev, 1, 1, Number.MAX_SAFE_INTEGER), maxPages)
      const next = clampPage(current + delta, maxPages)
      return next === current ? prev : next
    }, details)
  }

  const actions: PaginationRootActions = {
    goToPage(nextPage) {
      selectPage(nextPage, REASONS.imperativeAction)
    },
    previous() {
      stepPage(-1)
    },
    next() {
      stepPage(1)
    },
    setPageSize(nextPageSize) {
      selectPageSize(nextPageSize, REASONS.imperativeAction)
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
    total,
    pageSize,
    totalPages,
    disabled,
    getHref,
    items,
    selectPage,
    selectPageSize,
  }

  const state: PaginationRootState = {
    get page() {
      return page()
    },
    get total() {
      return total()
    },
    get pageSize() {
      return pageSize()
    },
    get totalPages() {
      return totalPages()
    },
    get disabled() {
      return disabled()
    },
  }

  const rest = omit(
    props,
    'total',
    'page',
    'defaultPage',
    'onPageChange',
    'pageSize',
    'defaultPageSize',
    'onPageSizeChange',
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
