import { expect, it } from 'vitest'

import { getSlideAnchorDelta } from './carouselLayout'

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
