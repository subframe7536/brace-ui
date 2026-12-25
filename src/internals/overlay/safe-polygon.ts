import type { Side } from '../types'

export type Point = readonly [x: number, y: number]
export type Polygon = Array<Point>

const CURSOR_SPEED_THRESHOLD = 0.1
const CURSOR_SPEED_THRESHOLD_SQUARED = CURSOR_SPEED_THRESHOLD * CURSOR_SPEED_THRESHOLD
const POLYGON_BUFFER = 0.5

function hasIntersectingEdge(
  pointX: number,
  pointY: number,
  xi: number,
  yi: number,
  xj: number,
  yj: number,
): boolean {
  return yi >= pointY !== yj >= pointY && pointX <= ((xj - xi) * (pointY - yi)) / (yj - yi) + xi
}

function isPointInQuadrilateral(
  pointX: number,
  pointY: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  x4: number,
  y4: number,
): boolean {
  return (
    ((hasIntersectingEdge(pointX, pointY, x1, y1, x2, y2) !==
      hasIntersectingEdge(pointX, pointY, x2, y2, x3, y3)) !==
      hasIntersectingEdge(pointX, pointY, x3, y3, x4, y4)) !==
    hasIntersectingEdge(pointX, pointY, x4, y4, x1, y1)
  )
}

function isInsideRect(pointX: number, pointY: number, rect: DOMRectReadOnly): boolean {
  return pointX >= rect.left && pointX <= rect.right && pointY >= rect.top && pointY <= rect.bottom
}

function isInsideAxisAlignedRect(
  pointX: number,
  pointY: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): boolean {
  const minX = Math.min(x1, x2)
  const maxX = Math.max(x1, x2)
  const minY = Math.min(y1, y2)
  const maxY = Math.max(y1, y2)

  return pointX >= minX && pointX <= maxX && pointY >= minY && pointY <= maxY
}

/**
 * Standard ray-casting point-in-polygon check.
 */
export function isPointInPolygon(point: Point, polygon: ReadonlyArray<Point>): boolean {
  const [x, y] = point
  let inside = false

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const pi = polygon[i]
    const pj = polygon[j]
    if (!pi || !pj) {
      continue
    }
    const [xi, yi] = pi
    const [xj, yj] = pj
    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
    if (intersects) {
      inside = !inside
    }
  }

  return inside
}

/**
 * Constructs a safe hover corridor polygon connecting the anchor (or pointer origin) to the
 * floating popup so diagonal mouse travel does not prematurely close hover overlays (`Tooltip`,
 * `PreviewCard`, hover `Popover`, and nested `Menu` submenus).
 */
function normalizePhysicalSide(
  side: Side,
  anchorRect: DOMRectReadOnly,
  floatingRect: DOMRectReadOnly,
): 'top' | 'bottom' | 'left' | 'right' {
  if (side === 'inline-start' || side === 'inline-end') {
    const anchorCenterX = anchorRect.left + anchorRect.width / 2
    const floatingCenterX = floatingRect.left + floatingRect.width / 2
    return floatingCenterX >= anchorCenterX ? 'right' : 'left'
  }
  return side
}

export function getSafeAreaPolygon(
  side: Side,
  anchorRect: DOMRectReadOnly,
  floatingRect: DOMRectReadOnly,
  pointer?: Point,
  buffer = 2,
): Polygon {
  const originX = pointer ? pointer[0] : anchorRect.left + anchorRect.width / 2
  const originY = pointer ? pointer[1] : anchorRect.top + anchorRect.height / 2

  switch (normalizePhysicalSide(side, anchorRect, floatingRect)) {
    case 'top':
      return [
        [anchorRect.left - buffer, Math.max(originY, anchorRect.top)],
        [floatingRect.left - buffer, floatingRect.bottom + buffer],
        [floatingRect.left - buffer, floatingRect.top - buffer],
        [floatingRect.right + buffer, floatingRect.top - buffer],
        [floatingRect.right + buffer, floatingRect.bottom + buffer],
        [anchorRect.right + buffer, Math.max(originY, anchorRect.top)],
      ]
    case 'right':
      return [
        [Math.min(originX, anchorRect.right), anchorRect.top - buffer],
        [floatingRect.left - buffer, floatingRect.top - buffer],
        [floatingRect.right + buffer, floatingRect.top - buffer],
        [floatingRect.right + buffer, floatingRect.bottom + buffer],
        [floatingRect.left - buffer, floatingRect.bottom + buffer],
        [Math.min(originX, anchorRect.right), anchorRect.bottom + buffer],
      ]
    case 'bottom':
      return [
        [anchorRect.left - buffer, Math.min(originY, anchorRect.bottom)],
        [floatingRect.left - buffer, floatingRect.top - buffer],
        [floatingRect.left - buffer, floatingRect.bottom + buffer],
        [floatingRect.right + buffer, floatingRect.bottom + buffer],
        [floatingRect.right + buffer, floatingRect.top - buffer],
        [anchorRect.right + buffer, Math.min(originY, anchorRect.bottom)],
      ]
    case 'left':
      return [
        [Math.max(originX, anchorRect.left), anchorRect.top - buffer],
        [floatingRect.right + buffer, floatingRect.top - buffer],
        [floatingRect.left - buffer, floatingRect.top - buffer],
        [floatingRect.left - buffer, floatingRect.bottom + buffer],
        [floatingRect.right + buffer, floatingRect.bottom + buffer],
        [Math.max(originX, anchorRect.left), anchorRect.bottom + buffer],
      ]
  }
}

/**
 * Returns `true` when the pointer coordinate lies within the safe corridor between `anchorEl` and
 * `floatingEl` on the given `side`.
 */
export function isPointerInSafeArea(
  pointer: { clientX: number; clientY: number },
  side: Side,
  anchorEl: Element,
  floatingEl: Element,
  originPointer?: Point,
  buffer = 2,
): boolean {
  const polygon = getSafeAreaPolygon(
    side,
    anchorEl.getBoundingClientRect(),
    floatingEl.getBoundingClientRect(),
    originPointer,
    buffer,
  )
  return isPointInPolygon([pointer.clientX, pointer.clientY], polygon)
}

export interface SafePolygonMatchResult {
  inside: boolean
  landed: boolean
}

export interface SafePolygonMatcher {
  check: (params: {
    clientX: number
    clientY: number
    isLeave: boolean
    isOverAnchor: boolean
    isOverFloating: boolean
    side: Side
    anchorRect: DOMRectReadOnly
    floatingRect: DOMRectReadOnly
  }) => SafePolygonMatchResult
}

/**
 * Stateful safe-polygon corridor matcher aligned with Base UI's `safePolygon`:
 * checks opposite-side exits, the rectangular trough between anchor and floating,
 * slow cursor deceleration, and the tight quadrilateral from the leave point `(originX, originY)`.
 */
export function createSafePolygonMatcher(origin: Point): SafePolygonMatcher {
  const [x, y] = origin
  let hasLanded = false
  let lastX: number | null = null
  let lastY: number | null = null
  let lastCursorTime = typeof performance !== 'undefined' ? performance.now() : 0

  function isCursorMovingSlowly(nextX: number, nextY: number): boolean {
    const currentTime = typeof performance !== 'undefined' ? performance.now() : 0
    const elapsedTime = currentTime - lastCursorTime

    if (lastX === null || lastY === null || elapsedTime <= 0) {
      lastX = nextX
      lastY = nextY
      lastCursorTime = currentTime
      return false
    }

    const deltaX = nextX - lastX
    const deltaY = nextY - lastY
    const distanceSquared = deltaX * deltaX + deltaY * deltaY
    const thresholdSquared = elapsedTime * elapsedTime * CURSOR_SPEED_THRESHOLD_SQUARED

    lastX = nextX
    lastY = nextY
    lastCursorTime = currentTime

    return distanceSquared < thresholdSquared
  }

  return {
    check({
      clientX,
      clientY,
      isLeave,
      isOverAnchor,
      isOverFloating,
      side,
      anchorRect,
      floatingRect,
    }) {
      if (isOverFloating) {
        hasLanded = true
        if (!isLeave) {
          return { inside: true, landed: hasLanded }
        }
      }

      if (isOverAnchor) {
        hasLanded = false
        if (!isLeave) {
          hasLanded = true
          return { inside: true, landed: hasLanded }
        }
      }

      // If the floating popup has no layout box yet (e.g. unit test DOM), treat as exited.
      if (floatingRect.width <= 0 && floatingRect.height <= 0) {
        return { inside: false, landed: hasLanded }
      }

      const physicalSide = normalizePhysicalSide(side, anchorRect, floatingRect)
      // Leaving from the opposite side of the floating popup closes immediately.
      if (
        (physicalSide === 'top' && y >= anchorRect.bottom - 1) ||
        (physicalSide === 'bottom' && y <= anchorRect.top + 1) ||
        (physicalSide === 'left' && x >= anchorRect.right - 1) ||
        (physicalSide === 'right' && x <= anchorRect.left + 1)
      ) {
        return { inside: false, landed: hasLanded }
      }

      const isFloatingWider = floatingRect.width > anchorRect.width
      const isFloatingTaller = floatingRect.height > anchorRect.height
      const left = (isFloatingWider ? anchorRect : floatingRect).left
      const right = (isFloatingWider ? anchorRect : floatingRect).right
      const top = (isFloatingTaller ? anchorRect : floatingRect).top
      const bottom = (isFloatingTaller ? anchorRect : floatingRect).bottom

      // Rectangular trough between anchor and floating element.
      let isInsideTroughRect = false
      switch (side) {
        case 'top':
          isInsideTroughRect = isInsideAxisAlignedRect(
            clientX,
            clientY,
            left,
            anchorRect.top + 1,
            right,
            floatingRect.bottom - 1,
          )
          break
        case 'bottom':
          isInsideTroughRect = isInsideAxisAlignedRect(
            clientX,
            clientY,
            left,
            floatingRect.top + 1,
            right,
            anchorRect.bottom - 1,
          )
          break
        case 'left':
          isInsideTroughRect = isInsideAxisAlignedRect(
            clientX,
            clientY,
            floatingRect.right - 1,
            bottom,
            anchorRect.left + 1,
            top,
          )
          break
        case 'right':
          isInsideTroughRect = isInsideAxisAlignedRect(
            clientX,
            clientY,
            anchorRect.right - 1,
            bottom,
            floatingRect.left + 1,
            top,
          )
          break
        case 'inline-start':
        case 'inline-end':
          break
      }

      if (isInsideTroughRect) {
        return { inside: true, landed: hasLanded }
      }

      if (hasLanded && !isInsideRect(clientX, clientY, anchorRect)) {
        return { inside: false, landed: hasLanded }
      }

      if (!isLeave && isCursorMovingSlowly(clientX, clientY)) {
        return { inside: false, landed: hasLanded }
      }

      const cursorLeaveFromRight = x > floatingRect.right - floatingRect.width / 2
      const cursorLeaveFromBottom = y > floatingRect.bottom - floatingRect.height / 2
      const isVertical = physicalSide === 'top' || physicalSide === 'bottom'
      const isBefore = physicalSide === 'top' || physicalSide === 'left'
      const isFloatingLarger = isVertical ? isFloatingWider : isFloatingTaller
      const cursorLeaveFromEnd = isVertical ? cursorLeaveFromRight : cursorLeaveFromBottom
      const cursorCross = isVertical ? x : y
      const cursorMain = isVertical ? y : x
      const cursorOffset = isFloatingLarger ? POLYGON_BUFFER / 2 : POLYGON_BUFFER * 4
      const cursorPointOne =
        isFloatingLarger || cursorLeaveFromEnd
          ? cursorCross + cursorOffset
          : cursorCross - cursorOffset
      const cursorPointTwo =
        !isFloatingLarger && cursorLeaveFromEnd
          ? cursorCross + cursorOffset
          : cursorCross - cursorOffset
      const cursorPoint = isBefore ? cursorMain + POLYGON_BUFFER + 1 : cursorMain - POLYGON_BUFFER
      const rectStart = isVertical ? floatingRect.top : floatingRect.left
      const rectEnd = isVertical ? floatingRect.bottom : floatingRect.right
      const nearEdge = isBefore ? rectEnd - POLYGON_BUFFER : rectStart + POLYGON_BUFFER
      const farEdge = isBefore ? rectStart : rectEnd
      const commonStart = cursorLeaveFromEnd || isFloatingLarger ? nearEdge : farEdge
      const commonEnd = cursorLeaveFromEnd && !isFloatingLarger ? farEdge : nearEdge

      const isInsidePolygon = isVertical
        ? isPointInQuadrilateral(
            clientX,
            clientY,
            cursorPointOne,
            cursorPoint,
            cursorPointTwo,
            cursorPoint,
            floatingRect.left,
            commonStart,
            floatingRect.right,
            commonEnd,
          )
        : isPointInQuadrilateral(
            clientX,
            clientY,
            cursorPoint,
            cursorPointOne,
            cursorPoint,
            cursorPointTwo,
            commonStart,
            floatingRect.top,
            commonEnd,
            floatingRect.bottom,
          )

      return { inside: isInsidePolygon, landed: hasLanded }
    },
  }
}
