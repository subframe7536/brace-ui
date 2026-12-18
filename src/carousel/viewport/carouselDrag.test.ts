import { expect, it } from 'vitest'

import { createDragSamples, springPosition } from './carouselDrag'
it('tracks a late reversal and discards stale velocity after a hold', () => {
  const samples = createDragSamples()
  samples.start(100, 0)
  samples.add(0, 500)
  samples.add(40, 540)
  expect(samples.velocity(540)).toBe(1)
  expect(samples.velocity(700)).toBe(0)
})
it('settles a spring independently of frame rate', () => {
  expect(springPosition(30, 400, 1, 0)).toBe(30)
  expect(springPosition(30, 400, 1, 500)).toBeCloseTo(400, 1)
})
