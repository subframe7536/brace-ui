import { describe, expect, it } from 'vitest'

import { createSafePolygonMatcher, getSafeAreaPolygon, isPointInPolygon } from './safe-polygon'

function rect(left: number, top: number, width: number, height: number): DOMRectReadOnly {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  }
}

describe('safe-polygon', () => {
  it('includes points traveling diagonally from anchor to bottom floating popup', () => {
    const anchor = rect(100, 100, 40, 20)
    const floating = rect(60, 140, 160, 100)
    const polygon = getSafeAreaPolygon('bottom', anchor, floating, [120, 115], 2)

    // Midpoint traveling diagonally from anchor toward the wider floating popup
    expect(isPointInPolygon([95, 130], polygon)).toBe(true)
    // Inside the floating popup
    expect(isPointInPolygon([140, 180], polygon)).toBe(true)
    // Far outside to the left
    expect(isPointInPolygon([10, 130], polygon)).toBe(false)
    // Above the anchor
    expect(isPointInPolygon([120, 50], polygon)).toBe(false)
  })

  it('includes points traveling from trigger to right-side submenu', () => {
    const anchor = rect(100, 100, 80, 30)
    const floating = rect(190, 60, 120, 180)
    const polygon = getSafeAreaPolygon('right', anchor, floating, [175, 115], 2)

    expect(isPointInPolygon([185, 135], polygon)).toBe(true)
    expect(isPointInPolygon([240, 200], polygon)).toBe(true)
    expect(isPointInPolygon([50, 115], polygon)).toBe(false)
  })

  it('exits immediately on opposite-side leave or horizontal move outside tight cone', () => {
    const anchor = rect(0, 0, 100, 32)
    const floating = rect(0, 42, 400, 200)

    // Leaving from the top (opposite side of bottom floating popup) exits immediately
    const topLeave = createSafePolygonMatcher([50, 0])
    expect(
      topLeave.check({
        clientX: 50,
        clientY: -5,
        isLeave: true,
        isOverAnchor: false,
        isOverFloating: false,
        side: 'bottom',
        anchorRect: anchor,
        floatingRect: floating,
      }).inside,
    ).toBe(false)

    // Leaving horizontally to the right onto a sibling trigger exits the tight cone
    const rightLeave = createSafePolygonMatcher([101, 16])
    expect(
      rightLeave.check({
        clientX: 120,
        clientY: 16,
        isLeave: false,
        isOverAnchor: false,
        isOverFloating: false,
        side: 'bottom',
        anchorRect: anchor,
        floatingRect: floating,
      }).inside,
    ).toBe(false)

    // Moving downward into the trough between anchor and floating stays inside
    const downLeave = createSafePolygonMatcher([50, 32])
    expect(
      downLeave.check({
        clientX: 50,
        clientY: 37,
        isLeave: false,
        isOverAnchor: false,
        isOverFloating: false,
        side: 'bottom',
        anchorRect: anchor,
        floatingRect: floating,
      }).inside,
    ).toBe(true)
  })

  it('matches physical trough detection for logical inline-start and inline-end sides', () => {
    const anchor = rect(0, 0, 100, 40)
    const floatingRight = rect(120, 0, 120, 100)
    const rightMatcher = createSafePolygonMatcher([99, 20])
    const inlineEndMatcher = createSafePolygonMatcher([99, 20])

    expect(
      rightMatcher.check({
        clientX: 105,
        clientY: 1,
        isLeave: false,
        isOverAnchor: false,
        isOverFloating: false,
        side: 'right',
        anchorRect: anchor,
        floatingRect: floatingRight,
      }).inside,
    ).toBe(true)
    expect(
      inlineEndMatcher.check({
        clientX: 105,
        clientY: 1,
        isLeave: false,
        isOverAnchor: false,
        isOverFloating: false,
        side: 'inline-end',
        anchorRect: anchor,
        floatingRect: floatingRight,
      }).inside,
    ).toBe(true)

    const floatingLeft = rect(-140, 0, 120, 100)
    const leftMatcher = createSafePolygonMatcher([1, 20])
    const inlineStartMatcher = createSafePolygonMatcher([1, 20])

    expect(
      leftMatcher.check({
        clientX: -5,
        clientY: 1,
        isLeave: false,
        isOverAnchor: false,
        isOverFloating: false,
        side: 'left',
        anchorRect: anchor,
        floatingRect: floatingLeft,
      }).inside,
    ).toBe(true)
    expect(
      inlineStartMatcher.check({
        clientX: -5,
        clientY: 1,
        isLeave: false,
        isOverAnchor: false,
        isOverFloating: false,
        side: 'inline-start',
        anchorRect: anchor,
        floatingRect: floatingLeft,
      }).inside,
    ).toBe(true)
  })
})
