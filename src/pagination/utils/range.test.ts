import { describe, expect, it } from 'vitest'

import { arePaginationEntriesEqual, isValidPage, paginationRange } from './range'

describe('paginationRange', () => {
  it('renders all pages when pageCount fits within the visible slot count', () => {
    expect(
      paginationRange({
        page: 1,
        pageCount: 4,
        siblingCount: 1,
        boundaryCount: 1,
      }),
    ).toEqual([1, 2, 3, 4])

    expect(
      paginationRange({
        page: 4,
        pageCount: 7,
        siblingCount: 1,
        boundaryCount: 1,
      }),
    ).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('uses default siblingCount = 1 and boundaryCount = 1 when omitted', () => {
    expect(paginationRange({ page: 10, pageCount: 20 })).toEqual([
      1,
      'ellipsis-start',
      9,
      10,
      11,
      'ellipsis-end',
      20,
    ])
  })

  it('maintains constant length across all pages', () => {
    for (let page = 1; page <= 10; page += 1) {
      const result = paginationRange({
        page,
        pageCount: 10,
        siblingCount: 1,
        boundaryCount: 1,
      })
      expect(result).toHaveLength(7)
    }

    expect(
      paginationRange({
        page: 1,
        pageCount: 10,
        siblingCount: 1,
        boundaryCount: 1,
      }),
    ).toEqual([1, 2, 3, 4, 5, 'ellipsis-end', 10])

    expect(
      paginationRange({
        page: 5,
        pageCount: 10,
        siblingCount: 1,
        boundaryCount: 1,
      }),
    ).toEqual([1, 'ellipsis-start', 4, 5, 6, 'ellipsis-end', 10])

    expect(
      paginationRange({
        page: 10,
        pageCount: 10,
        siblingCount: 1,
        boundaryCount: 1,
      }),
    ).toEqual([1, 'ellipsis-start', 6, 7, 8, 9, 10])
  })

  it('supports boundaryCount = 0 and boundaryCount = 2', () => {
    for (let page = 1; page <= 10; page += 1) {
      const result = paginationRange({
        page,
        pageCount: 10,
        siblingCount: 1,
        boundaryCount: 0,
      })
      expect(result).toHaveLength(5)
    }

    expect(
      paginationRange({
        page: 1,
        pageCount: 10,
        siblingCount: 1,
        boundaryCount: 0,
      }),
    ).toEqual([1, 2, 3, 4, 'ellipsis-end'])

    expect(
      paginationRange({
        page: 5,
        pageCount: 10,
        siblingCount: 1,
        boundaryCount: 0,
      }),
    ).toEqual(['ellipsis-start', 4, 5, 6, 'ellipsis-end'])

    expect(
      paginationRange({
        page: 10,
        pageCount: 10,
        siblingCount: 1,
        boundaryCount: 0,
      }),
    ).toEqual(['ellipsis-start', 7, 8, 9, 10])

    expect(
      paginationRange({
        page: 6,
        pageCount: 12,
        siblingCount: 1,
        boundaryCount: 2,
      }),
    ).toEqual([1, 2, 'ellipsis-start', 5, 6, 7, 'ellipsis-end', 11, 12])
  })

  it('satisfies structural invariants across count, page, sibling, and boundary combinations', () => {
    for (let siblingCount = 0; siblingCount <= 3; siblingCount += 1) {
      for (let boundaryCount = 0; boundaryCount <= 3; boundaryCount += 1) {
        const expectedMaxLen = boundaryCount * 2 + siblingCount * 2 + 3
        for (let pageCount = 1; pageCount <= 30; pageCount += 1) {
          const expectedLen = Math.min(pageCount, expectedMaxLen)
          for (let page = 1; page <= pageCount; page += 1) {
            const entries = paginationRange({ page, pageCount, siblingCount, boundaryCount })
            expect(entries).toHaveLength(expectedLen)

            // Uniqueness
            expect(new Set(entries).size).toBe(entries.length)

            // Current page is always included
            expect(entries).toContain(page)

            // Strictly increasing numeric pages within [1, pageCount]
            const numericPages = entries.filter(
              (entry): entry is number => typeof entry === 'number',
            )
            const isStrictlyIncreasing = numericPages.every(
              (num, idx) =>
                num >= 1 && num <= pageCount && (idx === 0 || num > numericPages[idx - 1]!),
            )
            expect(isStrictlyIncreasing).toBe(true)

            // Boundary pages are always present
            for (let b = 1; b <= Math.min(boundaryCount, pageCount); b += 1) {
              expect(entries[b - 1]).toBe(b)
              expect(entries[entries.length - b]).toBe(pageCount - b + 1)
            }

            // Never replace a single hidden page with an ellipsis
            const hasSinglePageEllipsis = entries.some((entry, idx) => {
              if (entry !== 'ellipsis-start' && entry !== 'ellipsis-end') {
                return false
              }
              const left = idx > 0 ? entries[idx - 1] : 0
              const right = idx + 1 < entries.length ? entries[idx + 1] : pageCount + 1
              return typeof left === 'number' && typeof right === 'number' && right - left <= 2
            })
            expect(hasSinglePageEllipsis).toBe(false)
          }
        }
      }
    }
  })

  it('handles extreme safe page counts without unbounded allocation', () => {
    const huge = Number.MAX_SAFE_INTEGER
    const mid = Math.floor(huge / 2)

    const atStart = paginationRange({ page: 1, pageCount: huge })
    expect(atStart).toEqual([1, 2, 3, 4, 5, 'ellipsis-end', huge])

    const atMiddle = paginationRange({ page: mid, pageCount: huge })
    expect(atMiddle).toEqual([1, 'ellipsis-start', mid - 1, mid, mid + 1, 'ellipsis-end', huge])

    const atEnd = paginationRange({ page: huge, pageCount: huge })
    expect(atEnd).toEqual([1, 'ellipsis-start', huge - 4, huge - 3, huge - 2, huge - 1, huge])
  })

  describe('normalization, validation, and equality', () => {
    it('normalizes zero, negative, fractional, and non-finite inputs with minimum 1 page', () => {
      expect(
        paginationRange({
          page: Number.NaN,
          pageCount: 0,
          siblingCount: -2,
          boundaryCount: -1,
        }),
      ).toEqual([1])

      expect(
        paginationRange({
          page: -10,
          pageCount: -5,
          siblingCount: Number.POSITIVE_INFINITY,
          boundaryCount: Number.NaN,
        }),
      ).toEqual([1])

      expect(
        paginationRange({
          page: 99,
          pageCount: 5.9,
          siblingCount: 1.8,
          boundaryCount: 1.4,
        }),
      ).toEqual([1, 2, 3, 4, 5])
    })

    it('validates integral in-range page targets', () => {
      expect(isValidPage(1, 5)).toBe(true)
      expect(isValidPage(5, 5)).toBe(true)
      expect(isValidPage(0, 5)).toBe(false)
      expect(isValidPage(-1, 5)).toBe(false)
      expect(isValidPage(6, 5)).toBe(false)
      expect(isValidPage(1.5, 5)).toBe(false)
      expect(isValidPage(Number.NaN, 5)).toBe(false)
      expect(isValidPage(Number.POSITIVE_INFINITY, 5)).toBe(false)
    })

    it('compares pagination entry arrays by value identity', () => {
      const a = paginationRange({ page: 5, pageCount: 10 })
      const b = paginationRange({ page: 5, pageCount: 10 })
      const c = paginationRange({ page: 6, pageCount: 10 })
      const d = paginationRange({ page: 5, pageCount: 5 })

      expect(arePaginationEntriesEqual(a, b)).toBe(true)
      expect(arePaginationEntriesEqual(a, c)).toBe(false)
      expect(arePaginationEntriesEqual(a, d)).toBe(false)
    })
  })
})
