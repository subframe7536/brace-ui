import type { Padding, Placement } from '@floating-ui/dom'

import type { TextDirection } from '../direction-context'
import type { Align, CollisionPadding, PhysicalSide, Side } from '../types'

export function isLogicalSide(side: Side): side is 'inline-start' | 'inline-end' {
  return side === 'inline-start' || side === 'inline-end'
}

export function resolvePhysicalSide(side: Side, direction: TextDirection = 'ltr'): PhysicalSide {
  if (side === 'inline-start') {
    return direction === 'rtl' ? 'right' : 'left'
  }
  if (side === 'inline-end') {
    return direction === 'rtl' ? 'left' : 'right'
  }
  return side
}

export function resolveFloatingPlacement(
  side: Side,
  align: Align | undefined,
  direction: TextDirection = 'ltr',
): Placement {
  const physicalSide = resolvePhysicalSide(side, direction)
  const resolved = align ?? 'center'
  return resolved === 'center' ? physicalSide : `${physicalSide}-${resolved}`
}

export function parseFloatingPlacement(
  placement: string,
  requestedSide?: Side,
  direction: TextDirection = 'ltr',
): {
  side: Side
  align: Align
} {
  const [physicalSide, align] = placement.split('-') as [PhysicalSide, Align?]
  let side: Side = physicalSide
  if (requestedSide && isLogicalSide(requestedSide)) {
    if (physicalSide === 'left') {
      side = direction === 'rtl' ? 'inline-end' : 'inline-start'
    } else if (physicalSide === 'right') {
      side = direction === 'rtl' ? 'inline-start' : 'inline-end'
    }
  }
  return { side, align: align ?? 'center' }
}

export function resolveCollisionPadding(padding: CollisionPadding | undefined): Padding {
  if (padding === undefined) {
    return 5
  }
  if (typeof padding === 'number') {
    return padding
  }
  return {
    top: padding.top ?? 0,
    right: padding.right ?? 0,
    bottom: padding.bottom ?? 0,
    left: padding.left ?? 0,
  }
}
