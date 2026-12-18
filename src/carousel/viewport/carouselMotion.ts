import { clamp } from './carouselLayout'
import type { CarouselLoopTrack } from './carouselLoop'

const SWIPE_VELOCITY_THRESHOLD = 0.3
const SWIPE_MIN_DISTANCE_PX = 20
const SWIPE_MAX_THRESHOLD_PX = 50

/** Rebase a scroll position before the browser clamps it, preserving overshoot across any number of laps. */
export function resolveLoopRotation(
  loopTrack: CarouselLoopTrack,
  maxScroll: number,
  first: number,
  position: number,
  dragLoopLength: number,
): { first: number; position: number } {
  const center = maxScroll / 2
  let best = first
  let next = position
  let offset = position
  for (let i = 0; i < loopTrack.sizes.length; i += 1) {
    const index = (first + i) % loopTrack.sizes.length
    const candidate = offset + Math.round((center - offset) / dragLoopLength) * dragLoopLength
    if (Math.abs(candidate - center) < Math.abs(next - center) - 0.5) {
      best = index
      next = candidate
    }
    offset -= loopTrack.sizes[index]! + loopTrack.gap
  }

  return { first: best, position: next }
}

interface DragRelease {
  currentIndex: number
  closestIndex: number | null
  total: number
  moveStep: number
  loop: boolean
  viewportSize: number
  dragStartIndex: number
  dragLoopLength: number
  isRtl: boolean
  delta: number
  velocity?: number
  elapsedMs: number
}

/** Choose the logical destination independently of the current CSS order. */
export function resolveDragTargetIndex({
  currentIndex,
  closestIndex,
  total,
  moveStep,
  loop,
  viewportSize,
  dragStartIndex,
  dragLoopLength,
  isRtl,
  delta,
  velocity: recentSpeed,
  elapsedMs,
}: DragRelease): number {
  if (total <= 1) {
    return currentIndex
  }

  const movingForward = isRtl ? delta > 0 : delta < 0

  const resolveOffsetTarget = (offsetSlides: number): number => {
    const raw = dragStartIndex + offsetSlides
    if (loop) {
      return ((raw % total) + total) % total
    }
    return clamp(raw, 0, total - 1)
  }

  if (closestIndex !== null && closestIndex !== dragStartIndex) {
    if (moveStep <= 1) {
      return closestIndex
    }
    if (loop) {
      const circularDist = movingForward
        ? (closestIndex - dragStartIndex + total) % total
        : (dragStartIndex - closestIndex + total) % total
      if (circularDist > 0 && circularDist <= total / 2) {
        const stepsMoved = Math.max(1, Math.round(circularDist / moveStep))
        return resolveOffsetTarget((movingForward ? 1 : -1) * stepsMoved * moveStep)
      }
      return closestIndex
    }
    const slideDiff = closestIndex - dragStartIndex
    const sameDirection = movingForward ? slideDiff > 0 : slideDiff < 0
    if (sameDirection) {
      const stepsMoved = Math.max(1, Math.round(Math.abs(slideDiff) / moveStep))
      return resolveOffsetTarget((movingForward ? 1 : -1) * stepsMoved * moveStep)
    }
    return closestIndex
  }

  // Returning to the starting slide after a lap already satisfies the swipe.
  if (
    loop &&
    dragLoopLength &&
    Math.abs(delta) >= dragLoopLength / 2 &&
    closestIndex === dragStartIndex
  ) {
    return closestIndex
  }

  const swipeThreshold = Math.min(
    SWIPE_MAX_THRESHOLD_PX,
    viewportSize > 0 ? viewportSize * 0.15 : SWIPE_MAX_THRESHOLD_PX,
  )
  const absDelta = Math.abs(delta)
  const velocity = recentSpeed ?? absDelta / Math.max(1, elapsedMs)
  const isSwipe =
    absDelta >= swipeThreshold ||
    (velocity >= SWIPE_VELOCITY_THRESHOLD && absDelta >= SWIPE_MIN_DISTANCE_PX)

  if (!isSwipe) {
    return closestIndex ?? currentIndex
  }

  return resolveOffsetTarget((movingForward ? 1 : -1) * moveStep)
}
