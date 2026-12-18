import type { CarouselAlign } from '../root/CarouselRootContext'

/**
 * A slide's measured position and size along the scroll axis, measured from
 * the scrollable container's start edge (right edge in RTL).
 */
export interface CarouselSlideBox {
  start: number
  size: number
}

/**
 * A looping carousel track's normalized layout geometry, independent of
 * which slide is currently placed first via CSS `order`.
 */
export interface CarouselLoopTrack {
  /** Slide sizes in logical DOM order. */
  sizes: Array<number>
  /** Uniform gap between adjacent slides along the scroll axis. */
  gap: number
  /** Start offset of the visually first slide (e.g. track start padding). */
  start: number
}

/**
 * Viewport constraints used to calculate seamless loop positions and rotations.
 */
export interface CarouselLoopView {
  viewportSize: number
  maxScroll: number
  align: CarouselAlign
  step: number
}

export interface CarouselLoopRotationResult {
  /** Logical index of the slide to place first via CSS `order`. */
  first: number
  /** Scroll offset delta (in start-edge coordinates) to keep visible slides stationary. */
  delta: number
}

const POSITION_TOLERANCE_PX = 1
const ROOM_TOLERANCE_PX = 0.5

/**
 * Computes where each logical slide sits when `first` is shown first in flex order.
 */
export function placeSlides(track: CarouselLoopTrack, first: number): Array<CarouselSlideBox> {
  const count = track.sizes.length
  const boxes = Array.from<CarouselSlideBox>({ length: count })
  let at = track.start
  for (let offset = 0; offset < count; offset += 1) {
    const index = (first + offset) % count
    const size = track.sizes[index]!
    boxes[index] = { start: at, size }
    at += size + track.gap
  }
  return boxes
}

/**
 * Reads a looping track from measured slide boxes with logical slide `first` placed first.
 * Returns `null` if the slides do not match that rotation with uniform gaps (for example,
 * when the track does not lay out items by CSS `order`), allowing graceful fallback to rewind.
 */
export function measureTrack(
  slides: ReadonlyArray<CarouselSlideBox>,
  first: number,
): CarouselLoopTrack | null {
  if (slides.length < 2 || first < 0 || first >= slides.length) {
    return null
  }
  const lead = slides[first]!
  const next = slides[(first + 1) % slides.length]!
  const gap = next.start - lead.start - lead.size
  if (!Number.isFinite(gap) || gap < -POSITION_TOLERANCE_PX) {
    return null
  }

  const track: CarouselLoopTrack = {
    sizes: slides.map((slide) => slide.size),
    gap: Math.abs(gap) < 0.01 ? 0 : gap,
    start: lead.start,
  }
  const placed = placeSlides(track, first)
  for (let i = 0; i < slides.length; i += 1) {
    if (Math.abs(placed[i]!.start - slides[i]!.start) > POSITION_TOLERANCE_PX) {
      return null
    }
  }
  return track
}

/**
 * Computes the unclamped scroll position along the axis for aligning a slide box.
 */
export function getSlideAlignPosition(box: CarouselSlideBox, view: CarouselLoopView): number {
  if (view.align === 'center') {
    return box.start - (view.viewportSize - box.size) / 2
  }
  if (view.align === 'end') {
    return box.start - (view.viewportSize - box.size)
  }
  return box.start
}

/**
 * Returns whether the track has enough scroll range to hold at least one navigation step
 * on both sides of the current slide. Tracks that are too short (for example, two full-width
 * slides) fall back to rewinding.
 */
export function canLoopTrack(track: CarouselLoopTrack, view: CarouselLoopView): boolean {
  const count = track.sizes.length
  if (count < 2 || view.maxScroll <= POSITION_TOLERANCE_PX) {
    return false
  }
  const effectiveStep = Math.min(Math.max(1, Math.trunc(view.step)), count - 1)
  const boxes = placeSlides(track, 0)
  const totalLength = track.sizes.reduce((sum, size) => sum + size + track.gap, 0)
  let maxStepDistance = 0
  for (let i = 0; i < count; i += 1) {
    const nextIdx = (i + effectiveStep) % count
    const dist = (boxes[nextIdx]!.start - boxes[i]!.start + totalLength) % totalLength
    if (dist > maxStepDistance) {
      maxStepDistance = dist
    }
  }
  return maxStepDistance > 0 && view.maxScroll >= 2 * maxStepDistance - POSITION_TOLERANCE_PX
}

/**
 * Picks the logical slide index to show first via CSS `order` so the slides currently visible
 * at `at.position` retain the most room on both sides. When `to` is provided, the chosen
 * rotation also ensures the target slide lies in `to.heading` direction within `[0, maxScroll]`.
 *
 * Returns `null` when no rotation satisfies the constraints. Ties favor keeping `at.first`,
 * and `lazy: true` keeps `at.first` whenever it already satisfies the constraints.
 */
export function computeLoopRotation(
  track: CarouselLoopTrack,
  view: CarouselLoopView,
  at: { position: number; first: number },
  to?: { index: number; heading: 1 | -1 },
  options?: { lazy?: boolean },
): CarouselLoopRotationResult | null {
  const count = track.sizes.length
  if (count < 2 || at.first < 0 || at.first >= count) {
    return null
  }

  const now = placeSlides(track, at.first)
  // Anchor on the slide at the viewport's leading edge so visible content stays pixel-stationary.
  let anchor = at.first
  for (let i = 0; i < count; i += 1) {
    if (now[i]!.start <= at.position + ROOM_TOLERANCE_PX && now[i]!.start > now[anchor]!.start) {
      anchor = i
    }
  }

  const length = track.sizes.reduce((sum, size) => sum + size + track.gap, 0)
  const candidates: Array<number> = [at.first]
  for (let i = 0; i < count; i += 1) {
    if (i !== at.first) {
      candidates.push(i)
    }
  }

  let best: { first: number; delta: number; room: number } | null = null
  for (const first of candidates) {
    // Slides before the new origin wrap once. Only the anchor and target are needed.
    const origin = now[first]!.start
    const shift = (box: CarouselSlideBox) =>
      track.start - origin + (box.start < origin ? length : 0)
    const delta = shift(now[anchor]!)
    const position = at.position + delta
    let room = Math.min(position, view.maxScroll - position)

    if (to !== undefined) {
      const targetBox = now[to.index]
      if (!targetBox) {
        continue
      }
      const targetPos = getSlideAlignPosition(targetBox, view) + shift(targetBox)
      if ((targetPos - position) * to.heading < -ROOM_TOLERANCE_PX) {
        continue
      }
      room = Math.min(room, targetPos, view.maxScroll - targetPos)
    }

    if (room < -ROOM_TOLERANCE_PX) {
      continue
    }

    if (!best || room > best.room + ROOM_TOLERANCE_PX) {
      best = { first, delta, room }
    }

    if (options?.lazy && first === at.first) {
      break
    }
  }

  return best ? { first: best.first, delta: best.delta } : null
}

/**
 * Computes continuous `[0, 1)` progress around a looping track based on visual slide positions,
 * avoiding backwards jumps whenever CSS `order` rotates.
 */
export function computeLoopProgress(
  track: CarouselLoopTrack,
  view: CarouselLoopView,
  first: number,
  position: number,
): number {
  const count = track.sizes.length
  if (count <= 1) {
    return 0
  }
  const boxes = placeSlides(track, first)
  const visualOrder: Array<number> = []
  for (let offset = 0; offset < count; offset += 1) {
    visualOrder.push((first + offset) % count)
  }

  const positions = visualOrder.map((idx) => getSlideAlignPosition(boxes[idx]!, view))
  let slot = 0
  while (slot < visualOrder.length - 1 && positions[slot + 1]! <= position + ROOM_TOLERANCE_PX) {
    slot += 1
  }

  const from = positions[slot]!
  const to = slot < visualOrder.length - 1 ? positions[slot + 1]! : from
  const fraction = to > from ? Math.min(1, Math.max(0, (position - from) / (to - from))) : 0
  const raw = (visualOrder[slot]! + fraction) / count
  return ((raw % 1) + 1) % 1
}

/**
 * Applies CSS `order` to flex slide items so logical slide `first` appears first visually
 * without moving any DOM nodes (preserving focus, tab order, and screen reader order).
 */
export function writeSlideOrder(
  elements: ReadonlyArray<HTMLElement | undefined>,
  first: number,
): void {
  const count = elements.length
  for (let i = 0; i < count; i += 1) {
    const el = elements[i]
    if (!el) {
      continue
    }
    const order = (i - first + count) % count
    if (order === 0) {
      el.style.removeProperty('order')
    } else {
      el.style.order = String(order)
    }
  }
}

/**
 * Removes inline CSS `order` written by seamless looping.
 */
export function clearSlideOrder(elements: ReadonlyArray<HTMLElement | undefined>): void {
  for (const el of elements) {
    el?.style.removeProperty('order')
  }
}
