import { describe, expect, it } from 'vitest'

import { resolveLoopRotation, resolveDragTargetIndex } from './carouselMotion'

describe('carousel drag motion', () => {
  it.each([-3, 0, 4])(
    'preserves the same visible offset after %i laps with unequal widths',
    (laps) => {
      const track = { start: 0, sizes: [100, 150, 200, 110], gap: 10 }
      expect(resolveLoopRotation(track, 490, 0, 600 * laps + 375, 600)).toEqual({
        first: 1,
        position: 265,
      })
    },
  )
  it.each([true, false])('wraps a forward swipe in either direction (RTL %s)', (isRtl) => {
    expect(
      resolveDragTargetIndex({
        currentIndex: 3,
        closestIndex: 3,
        dragStartIndex: 3,
        total: 4,
        moveStep: 1,
        loop: true,
        viewportSize: 400,
        dragLoopLength: 1600,
        isRtl,
        delta: isRtl ? 30 : -30,
        elapsedMs: 50,
      }),
    ).toBe(0)
  })
})
