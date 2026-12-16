/**
 * A single entry in a computed pagination range: either a 1-indexed page number
 * or an ellipsis marker distinguishing the leading and trailing truncation gaps.
 */
export type PaginationEntry = number | 'ellipsis-start' | 'ellipsis-end'

export const MAX_SIBLING_COUNT = 100
export const MAX_BOUNDARY_COUNT = 100

export function normalizeInteger(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) {
    return fallback
  }

  return Math.min(Math.max(Math.trunc(value), min), max)
}

export function clampPage(page: number, pageCount: number): number {
  return Math.min(Math.max(page, 1), Math.max(pageCount, 1))
}

export function isValidPage(page: number, pageCount: number): boolean {
  return Number.isInteger(page) && page >= 1 && page <= pageCount
}

function pushPageRange(items: Array<PaginationEntry>, start: number, end: number): void {
  for (let page = start; page <= end; page += 1) {
    items.push(page)
  }
}

export interface PaginationRangeOptions {
  /**
   * The active 1-indexed page number. Clamped to `[1, pageCount]`.
   */
  page: number
  /**
   * The total number of pages. Values below `1` (including `0` for empty data sets)
   * are normalized to `1`, matching `Pagination.Root`'s minimum-one-page contract.
   */
  pageCount: number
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
}

/**
 * Computes the ordered sequence of 1-indexed page numbers and ellipsis markers
 * (`'ellipsis-start' | 'ellipsis-end'`) with a constant slot count across pages
 * to prevent layout shift.
 *
 * `pageCount` values below `1` are normalized to `1` so empty data sets yield `[1]`,
 * matching `Pagination.Root`'s minimum-one-page contract.
 */
export function paginationRange(options: PaginationRangeOptions): Array<PaginationEntry> {
  const safeCount = normalizeInteger(options.pageCount, 1, 1, Number.MAX_SAFE_INTEGER)
  const safePage = clampPage(
    normalizeInteger(options.page, 1, 1, Number.MAX_SAFE_INTEGER),
    safeCount,
  )
  const safeSiblingCount = normalizeInteger(options.siblingCount, 1, 0, MAX_SIBLING_COUNT)
  const safeBoundaryCount = normalizeInteger(options.boundaryCount, 1, 0, MAX_BOUNDARY_COUNT)

  const totalVisible = safeBoundaryCount * 2 + safeSiblingCount * 2 + 3
  const items: Array<PaginationEntry> = []

  if (safeCount <= totalVisible) {
    pushPageRange(items, 1, safeCount)
    return items
  }

  const minStart = safeBoundaryCount + 2
  const maxStart = safeCount - safeBoundaryCount - safeSiblingCount * 2 - 1
  const start = Math.min(Math.max(safePage - safeSiblingCount, minStart), maxStart)
  const end = start + safeSiblingCount * 2

  pushPageRange(items, 1, safeBoundaryCount)
  items.push(start > minStart ? 'ellipsis-start' : safeBoundaryCount + 1)
  pushPageRange(items, start, end)
  items.push(
    end < safeCount - safeBoundaryCount - 1 ? 'ellipsis-end' : safeCount - safeBoundaryCount,
  )
  pushPageRange(items, safeCount - safeBoundaryCount + 1, safeCount)

  return items
}

export function arePaginationEntriesEqual(
  previous: ReadonlyArray<PaginationEntry>,
  next: ReadonlyArray<PaginationEntry>,
): boolean {
  if (previous.length !== next.length) {
    return false
  }

  for (let i = 0; i < previous.length; i += 1) {
    if (previous[i] !== next[i]) {
      return false
    }
  }

  return true
}
