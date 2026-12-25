import { describe, expect, it } from 'vitest'

import {
  closestSnapPointIndex,
  getSnapPointSwipeMovement,
  resolveSnapPointValue,
} from './useDrawerSnapPoints'

describe('getSnapPointSwipeMovement', () => {
  it('returns the raw movement when the drag does not overshoot the open edge', () => {
    expect(getSnapPointSwipeMovement(100, -50)).toBe(-50)
    expect(getSnapPointSwipeMovement(0, 20)).toBe(20)
  })

  it('returns the raw movement at the open edge (nextOffset === 0)', () => {
    expect(getSnapPointSwipeMovement(100, -100)).toBe(-100)
  })

  it('damps the movement with a square root once the drag overshoots the open edge', () => {
    expect(getSnapPointSwipeMovement(0, -150)).toBeCloseTo(-Math.sqrt(150))
    expect(getSnapPointSwipeMovement(100, -250)).toBeCloseTo(-Math.sqrt(150) - 100)
  })
})

describe('closestSnapPointIndex', () => {
  it('returns the closest value and keeps the first value on ties', () => {
    expect(closestSnapPointIndex([100, 200, 300], 240)).toBe(1)
    expect(closestSnapPointIndex([100, 200], 150)).toBe(0)
  })

  it('returns -1 when there are no values', () => {
    expect(closestSnapPointIndex([], 100)).toBe(-1)
  })
})

describe('resolveSnapPointValue', () => {
  it('resolves fractional numbers (<= 1) relative to viewportHeight and clamps negatives to 0', () => {
    expect(resolveSnapPointValue(0.5, 800, 16)).toBe(400)
    expect(resolveSnapPointValue(1, 800, 16)).toBe(800)
    expect(resolveSnapPointValue(0, 800, 16)).toBe(0)
    expect(resolveSnapPointValue(-0.5, 800, 16)).toBe(0)
  })

  it('returns pixel numbers > 1 as-is', () => {
    expect(resolveSnapPointValue(320, 800, 16)).toBe(320)
  })

  it('parses px and rem string snap points', () => {
    expect(resolveSnapPointValue('250px', 800, 16)).toBe(250)
    expect(resolveSnapPointValue(' 10rem ', 800, 16)).toBe(160)
    expect(resolveSnapPointValue('10rem', 800, 20)).toBe(200)
  })

  it('returns null for invalid viewportHeight, non-finite numbers, or unsupported units', () => {
    expect(resolveSnapPointValue(0.5, 0, 16)).toBeNull()
    expect(resolveSnapPointValue(0.5, -100, 16)).toBeNull()
    expect(resolveSnapPointValue(0.5, Number.NaN, 16)).toBeNull()
    expect(resolveSnapPointValue(Number.POSITIVE_INFINITY, 800, 16)).toBeNull()
    expect(resolveSnapPointValue('50vh', 800, 16)).toBeNull()
    expect(resolveSnapPointValue('invalidpx', 800, 16)).toBeNull()
  })
})
