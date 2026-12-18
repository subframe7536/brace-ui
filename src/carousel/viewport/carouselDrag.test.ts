import { expect, it } from 'vitest'

import { createDragSamples } from './carouselDrag'
it('tracks a late reversal and discards stale velocity after a hold', () => {
  const samples = createDragSamples()
  samples.start(100, 0)
  samples.add(0, 500)
  samples.add(40, 540)
  expect(samples.velocity(540)).toBe(1)
  expect(samples.velocity(700)).toBe(0)
})
