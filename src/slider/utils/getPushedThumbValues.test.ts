import { describe, expect, it } from 'vitest'

import { getPushedThumbValues } from './getPushedThumbValues'
import { validateMinimumDistance } from './validateMinimumDistance'

describe('getPushedThumbValues', () => {
  it('pushes upper neighbor when moving lower thumb past it', () => {
    expect(getPushedThumbValues([20, 40], 0, 50, 0, 100, 1, 0)).toEqual([50, 50])
    expect(getPushedThumbValues([20, 40], 0, 50, 0, 100, 1, 10)).toEqual([50, 60])
  })

  it('pushes lower neighbor when moving upper thumb below it', () => {
    expect(getPushedThumbValues([40, 60], 1, 30, 0, 100, 1, 0)).toEqual([30, 30])
    expect(getPushedThumbValues([40, 60], 1, 30, 0, 100, 1, 10)).toEqual([20, 30])
  })

  it('respects min and max boundaries with minStepsBetweenValues', () => {
    expect(getPushedThumbValues([20, 40, 60], 0, 95, 0, 100, 1, 10)).toEqual([80, 90, 100])
    expect(getPushedThumbValues([20, 40, 60], 2, 5, 0, 100, 1, 10)).toEqual([0, 10, 20])
  })

  it('moves thumb freely without affecting neighbors when within bounds', () => {
    expect(getPushedThumbValues([10, 50, 90], 1, 60, 0, 100, 1, 5)).toEqual([10, 60, 90])
    expect(getPushedThumbValues([10, 50, 90], 1, 40, 0, 100, 1, 5)).toEqual([10, 40, 90])
  })

  it('cascades push across four thumbs in both directions', () => {
    expect(getPushedThumbValues([10, 20, 30, 40], 0, 50, 0, 100, 1, 5)).toEqual([50, 55, 60, 65])
    expect(getPushedThumbValues([60, 70, 80, 90], 3, 50, 0, 100, 1, 5)).toEqual([35, 40, 45, 50])
  })

  it('restores neighbors toward initialValues when dragging back', () => {
    // Initially [20, 40], thumb 0 pushed thumb 1 to 60 ([50, 60]), then dragged back to 30
    expect(getPushedThumbValues([50, 60], 0, 30, 0, 100, 1, 10, [20, 40])).toEqual([30, 40])
    // Initially [40, 60], thumb 1 pushed thumb 0 to 20 ([20, 30]), then dragged back to 55
    expect(getPushedThumbValues([20, 30], 1, 55, 0, 100, 1, 10, [40, 60])).toEqual([40, 55])
  })

  it('handles decimal step increments without floating-point drift', () => {
    expect(getPushedThumbValues([0.2, 0.4], 0, 0.5, 0, 1, 0.1, 2)).toEqual([0.5, 0.7])
    expect(getPushedThumbValues([0.4, 0.6], 1, 0.3, 0, 1, 0.1, 2)).toEqual([0.1, 0.3])

    const pushed = getPushedThumbValues([0, 0.3], 0, 0.3, 0, 1, 0.1, 3)
    expect(pushed).toEqual([0.3, 0.6])
    expect(validateMinimumDistance(pushed, 0.1, 3)).toBe(true)
  })

  it('handles negative min and max ranges', () => {
    expect(getPushedThumbValues([-80, -40], 0, -20, -100, 0, 5, 2)).toEqual([-20, -10])
    expect(getPushedThumbValues([-80, -40], 1, -95, -100, 0, 5, 2)).toEqual([-100, -90])
  })
})
