import { describe, expect, it } from 'vitest'

import {
  parseFloatingPlacement,
  resolveCollisionPadding,
  resolveFloatingPlacement,
} from './placement'

describe('placement utilities (A1, A3)', () => {
  it('resolves logical inline-start and inline-end to physical placements in LTR and RTL', () => {
    expect(resolveFloatingPlacement('inline-end', 'center', 'ltr')).toBe('right')
    expect(resolveFloatingPlacement('inline-end', 'center', 'rtl')).toBe('left')
    expect(resolveFloatingPlacement('inline-start', 'start', 'ltr')).toBe('left-start')
    expect(resolveFloatingPlacement('inline-start', 'start', 'rtl')).toBe('right-start')
    expect(resolveFloatingPlacement('right', 'center', 'ltr')).toBe('right')
    expect(resolveFloatingPlacement('right', 'center', 'rtl')).toBe('right')
  })

  it('maps horizontal physical placements back to logical tokens only for logical requests', () => {
    expect(parseFloatingPlacement('right', 'inline-end', 'ltr')).toEqual({
      side: 'inline-end',
      align: 'center',
    })
    expect(parseFloatingPlacement('left', 'inline-end', 'ltr')).toEqual({
      side: 'inline-start',
      align: 'center',
    })
    expect(parseFloatingPlacement('left', 'inline-end', 'rtl')).toEqual({
      side: 'inline-end',
      align: 'center',
    })
    expect(parseFloatingPlacement('right', 'inline-end', 'rtl')).toEqual({
      side: 'inline-start',
      align: 'center',
    })
    // Vertical flip stays physical
    expect(parseFloatingPlacement('bottom-start', 'inline-end', 'rtl')).toEqual({
      side: 'bottom',
      align: 'start',
    })
    // Physical request stays physical
    expect(parseFloatingPlacement('right', 'right', 'rtl')).toEqual({
      side: 'right',
      align: 'center',
    })
  })

  it('preserves per-edge collisionPadding with unspecified edges defaulting to 0 and omitted to 5', () => {
    expect(resolveCollisionPadding(undefined)).toBe(5)
    expect(resolveCollisionPadding(12)).toBe(12)
    expect(resolveCollisionPadding({ top: 0, bottom: 80 })).toEqual({
      top: 0,
      right: 0,
      bottom: 80,
      left: 0,
    })
  })
})
