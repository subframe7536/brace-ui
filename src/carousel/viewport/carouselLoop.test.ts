import { describe, expect, it } from 'vitest'

import {
  canLoopTrack,
  clearSlideOrder,
  computeLoopProgress,
  computeLoopRotation,
  measureTrack,
  placeSlides,
  writeSlideOrder,
} from './carouselLoop'
import type { CarouselLoopView, CarouselSlideBox } from './carouselLoop'

function makeUniformBoxes(
  count: number,
  size: number,
  gap = 0,
  first = 0,
): Array<CarouselSlideBox> {
  const boxes = Array.from<CarouselSlideBox>({ length: count })
  let at = 0
  for (let offset = 0; offset < count; offset += 1) {
    const idx = (first + offset) % count
    boxes[idx] = { start: at, size }
    at += size + gap
  }
  return boxes
}

describe('carouselLoop geometry', () => {
  it('measures uniform tracks with and without gaps and rejects non-ordered layouts', () => {
    const boxes = makeUniformBoxes(4, 300, 16, 2)
    const track = measureTrack(boxes, 2)
    expect(track).toEqual({
      sizes: [300, 300, 300, 300],
      gap: 16,
      start: 0,
    })

    // Slides laid out in natural order (0..3) do not match first = 2
    const unrotated = makeUniformBoxes(4, 300, 16, 0)
    expect(measureTrack(unrotated, 2)).toBeNull()
  })

  it('determines whether a track has enough scroll range to loop seamlessly', () => {
    const view4: CarouselLoopView = { viewportSize: 300, maxScroll: 900, align: 'start', step: 1 }
    const track4 = measureTrack(makeUniformBoxes(4, 300), 0)!
    expect(canLoopTrack(track4, view4)).toBe(true)

    const view3: CarouselLoopView = { viewportSize: 300, maxScroll: 600, align: 'start', step: 1 }
    const track3 = measureTrack(makeUniformBoxes(3, 300), 0)!
    expect(canLoopTrack(track3, view3)).toBe(true)

    // Two full-width slides cannot hold a slide on both sides simultaneously
    const view2: CarouselLoopView = { viewportSize: 300, maxScroll: 300, align: 'start', step: 1 }
    const track2 = measureTrack(makeUniformBoxes(2, 300), 0)!
    expect(canLoopTrack(track2, view2)).toBe(false)
  })

  it('recenters at rest so the current slide has room on both sides', () => {
    const track = measureTrack(makeUniformBoxes(4, 400), 0)!
    const view: CarouselLoopView = { viewportSize: 400, maxScroll: 1200, align: 'start', step: 1 }

    // At slide 0 (scrollLeft = 0), recentering rotates so slide 0 sits mid-track
    const rot = computeLoopRotation(track, view, { position: 0, first: 0 })
    expect(rot).not.toBeNull()
    expect(rot!.first).not.toBe(0)
    const newPos = 0 + rot!.delta
    expect(newPos).toBeGreaterThanOrEqual(400)
    expect(view.maxScroll - newPos).toBeGreaterThanOrEqual(400)

    const placed = placeSlides(track, rot!.first)
    expect(placed[0]!.start).toBe(newPos)
  })

  it('rotates forward from the last slide to the first slide in the same direction', () => {
    const track = measureTrack(makeUniformBoxes(4, 400), 0)!
    const view: CarouselLoopView = { viewportSize: 400, maxScroll: 1200, align: 'start', step: 1 }

    // Currently at the end of unrotated track (slide 3 at scrollLeft = 1200)
    const rot = computeLoopRotation(
      track,
      view,
      { position: 1200, first: 0 },
      { index: 0, heading: 1 },
      { lazy: true },
    )
    expect(rot).not.toBeNull()
    const nextPos = 1200 + rot!.delta
    const placed = placeSlides(track, rot!.first)
    // Slide 3 stays stationary at nextPos and slide 0 lies strictly ahead (right) of nextPos
    expect(placed[3]!.start).toBe(nextPos)
    expect(placed[0]!.start).toBe(nextPos + 400)
    expect(placed[0]!.start).toBeLessThanOrEqual(view.maxScroll)
  })

  it('rotates backward from the first slide to the last slide in the same direction', () => {
    const track = measureTrack(makeUniformBoxes(4, 400), 0)!
    const view: CarouselLoopView = { viewportSize: 400, maxScroll: 1200, align: 'start', step: 1 }

    // Currently at the start of unrotated track (slide 0 at scrollLeft = 0)
    const rot = computeLoopRotation(
      track,
      view,
      { position: 0, first: 0 },
      { index: 3, heading: -1 },
      { lazy: true },
    )
    expect(rot).not.toBeNull()
    const nextPos = 0 + rot!.delta
    const placed = placeSlides(track, rot!.first)
    // Slide 0 stays stationary at nextPos and slide 3 lies strictly behind (left) of nextPos
    expect(placed[0]!.start).toBe(nextPos)
    expect(placed[3]!.start).toBe(nextPos - 400)
    expect(placed[3]!.start).toBeGreaterThanOrEqual(0)
  })

  it('keeps the current rotation with lazy: true when the target already lies ahead', () => {
    const track = measureTrack(makeUniformBoxes(4, 400), 0)!
    const view: CarouselLoopView = { viewportSize: 400, maxScroll: 1200, align: 'start', step: 1 }

    // With first = 1, visual order is [1, 2, 3, 0]; slide 3 is at 800, slide 0 is at 1200
    const rot = computeLoopRotation(
      track,
      view,
      { position: 800, first: 1 },
      { index: 0, heading: 1 },
      { lazy: true },
    )
    expect(rot).toEqual({ first: 1, delta: 0 })
  })

  it('computes continuous loop progress across rotations without jumping backwards', () => {
    const track = measureTrack(makeUniformBoxes(4, 400), 0)!
    const view: CarouselLoopView = { viewportSize: 400, maxScroll: 1200, align: 'start', step: 1 }

    // Visual order [1, 2, 3, 0] -> slide 3 at 800, slide 0 at 1200
    expect(computeLoopProgress(track, view, 1, 800)).toBeCloseTo(0.75, 5)
    expect(computeLoopProgress(track, view, 1, 1000)).toBeCloseTo(0.875, 5)
    expect(computeLoopProgress(track, view, 1, 1200)).toBeCloseTo(0, 5)
    // After recentering to first = 2 ([2, 3, 0, 1]), slide 0 is at 800 -> progress is still 0
    expect(computeLoopProgress(track, view, 2, 800)).toBeCloseTo(0, 5)
  })

  it('writes and clears CSS order on slide elements', () => {
    const els = [
      document.createElement('div'),
      document.createElement('div'),
      document.createElement('div'),
      document.createElement('div'),
    ]
    writeSlideOrder(els, 2)
    expect(els.map((el) => el.style.order)).toEqual(['2', '3', '', '1'])

    clearSlideOrder(els)
    expect(els.map((el) => el.style.order)).toEqual(['', '', '', ''])
  })
})
