import { expect, it } from 'vitest'

import { getSlideAnchorDelta, groupSlides } from './carouselLayout'

it.each(['start', 'center', 'end'] as const)(
  'uses the same logical %s anchor on all axes',
  (align) => {
    const view = new DOMRect(0, 0, 300, 300)
    const delta = align === 'start' ? 120 : align === 'center' ? 20 : -80
    expect(
      getSlideAnchorDelta(view, new DOMRect(120, 0, 100, 100), 'horizontal', align, false),
    ).toBe(delta)
    expect(getSlideAnchorDelta(view, new DOMRect(80, 0, 100, 100), 'horizontal', align, true)).toBe(
      delta,
    )
    expect(getSlideAnchorDelta(view, new DOMRect(0, 120, 100, 100), 'vertical', align, false)).toBe(
      delta,
    )
  },
)

it('groups unequal widths and collapses clamped page destinations', () => {
  expect(groupSlides([120, 160, 200, 80, 260], 10, 300, 'auto', 560, false, 'start')).toEqual([
    0, 2, 4,
  ])
  expect(groupSlides([100, 100, 100, 100, 100], 0, 300, 1, 200, false, 'start')).toEqual([0, 1, 2])
  expect(groupSlides([100, 100], 0, 300, 1, 0, true, 'start')).toEqual([0])
})
