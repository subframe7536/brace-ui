import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { useCarouselRootContext } from '../root/CarouselRootContext'
import type {
  CarouselAlign,
  CarouselScrollDirection,
  CarouselScrollOptions,
  CarouselSlideRegistration,
} from '../root/CarouselRootContext'

import {
  canLoopTrack,
  clearSlideOrder,
  computeLoopProgress,
  computeLoopRotation,
  getSlideAlignPosition,
  measureTrack,
  placeSlides,
  writeSlideOrder,
} from './carouselLoop'
import type { CarouselLoopTrack, CarouselLoopView, CarouselSlideBox } from './carouselLoop'

const SCROLL_END_FALLBACK_MS = 150
const PROGRAMMATIC_SCROLL_FALLBACK_MS = 500
const DRAG_THRESHOLD_PX = 4
const SWIPE_VELOCITY_THRESHOLD = 0.3
const SWIPE_MIN_DISTANCE_PX = 20
const SWIPE_MAX_THRESHOLD_PX = 50
const SCROLL_TOLERANCE_PX = 1

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function getScrollPosition(
  viewport: HTMLElement,
  orientation: Orientation,
  isRtl: boolean,
): number {
  if (orientation === 'horizontal') {
    return isRtl ? Math.abs(viewport.scrollLeft) : viewport.scrollLeft
  }
  return viewport.scrollTop
}

function setScrollPosition(
  viewport: HTMLElement,
  position: number,
  orientation: Orientation,
  isRtl: boolean,
): void {
  if (orientation === 'horizontal') {
    viewport.scrollLeft = isRtl ? -position : position
  } else {
    viewport.scrollTop = position
  }
}

function readSlideBoxes(
  viewport: HTMLDivElement,
  elements: ReadonlyArray<HTMLElement | undefined>,
  orientation: Orientation,
  isRtl: boolean,
): Array<CarouselSlideBox> | null {
  const vpRect = viewport.getBoundingClientRect()
  if (vpRect.width === 0 && vpRect.height === 0) {
    return null
  }
  const scrollPos = getScrollPosition(viewport, orientation, isRtl)
  const boxes: Array<CarouselSlideBox> = []
  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i]
    if (!el) {
      return null
    }
    const rect = el.getBoundingClientRect()
    if (orientation === 'horizontal') {
      boxes.push({
        start: isRtl ? vpRect.right - rect.right + scrollPos : rect.left - vpRect.left + scrollPos,
        size: rect.width,
      })
    } else {
      boxes.push({
        start: rect.top - vpRect.top + scrollPos,
        size: rect.height,
      })
    }
  }
  return boxes
}

function isInteractiveElement(target: EventTarget | null, touch: boolean): boolean {
  if (!(target instanceof Element)) {
    return false
  }
  // Loop touch gestures own the scroll axis, including swipes on linked cards.
  return Boolean(
    target.closest('input, textarea, select, [contenteditable="true"], [role="slider"]') ||
    (!touch && target.closest('button, a[href], [role="button"]')),
  )
}

function getTargetScrollOffset(
  viewport: HTMLElement,
  slide: HTMLElement,
  orientation: Orientation,
  align: CarouselAlign,
  isRtl: boolean,
): number {
  const vpRect = viewport.getBoundingClientRect()
  const slideRect = slide.getBoundingClientRect()

  if (orientation === 'horizontal') {
    const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth)
    if (isRtl) {
      const slideStartFromRight = vpRect.right - slideRect.right + Math.abs(viewport.scrollLeft)
      let offset = slideStartFromRight
      if (align === 'center') {
        offset = slideStartFromRight - (vpRect.width - slideRect.width) / 2
      } else if (align === 'end') {
        offset = slideStartFromRight - (vpRect.width - slideRect.width)
      }
      return -clamp(offset, 0, maxScroll)
    }

    const slideStart = slideRect.left - vpRect.left + viewport.scrollLeft
    let offset = slideStart
    if (align === 'center') {
      offset = slideStart - (vpRect.width - slideRect.width) / 2
    } else if (align === 'end') {
      offset = slideStart - (vpRect.width - slideRect.width)
    }
    return clamp(offset, 0, maxScroll)
  }

  const maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight)
  const slideStart = slideRect.top - vpRect.top + viewport.scrollTop
  let offset = slideStart
  if (align === 'center') {
    offset = slideStart - (vpRect.height - slideRect.height) / 2
  } else if (align === 'end') {
    offset = slideStart - (vpRect.height - slideRect.height)
  }
  return clamp(offset, 0, maxScroll)
}

function getSlideAnchorDistance(
  vpRect: DOMRect,
  slideRect: DOMRect,
  orientation: Orientation,
  align: CarouselAlign,
  isRtl: boolean,
): number {
  if (orientation === 'horizontal') {
    if (align === 'center') {
      const vpCenter = vpRect.left + vpRect.width / 2
      const slideCenter = slideRect.left + slideRect.width / 2
      return Math.abs(slideCenter - vpCenter)
    }
    if (align === 'end') {
      return isRtl
        ? Math.abs(slideRect.left - vpRect.left)
        : Math.abs(slideRect.right - vpRect.right)
    }
    return isRtl ? Math.abs(slideRect.right - vpRect.right) : Math.abs(slideRect.left - vpRect.left)
  }

  if (align === 'center') {
    const vpCenter = vpRect.top + vpRect.height / 2
    const slideCenter = slideRect.top + slideRect.height / 2
    return Math.abs(slideCenter - vpCenter)
  }
  if (align === 'end') {
    return Math.abs(slideRect.bottom - vpRect.bottom)
  }
  return Math.abs(slideRect.top - vpRect.top)
}

export interface CarouselViewportState extends Record<string, unknown> {
  /**
   * The layout and scrolling orientation of the carousel.
   */
  orientation: Orientation
  /**
   * Whether the carousel is disabled.
   */
  disabled: boolean
  /**
   * Whether pointer dragging is enabled on the viewport.
   */
  draggable: boolean
  /**
   * Whether the user is currently dragging the carousel viewport.
   */
  dragging: boolean
  /**
   * Whether the carousel can scroll to a previous slide.
   */
  canScrollPrev: boolean
  /**
   * Whether the carousel can scroll to a next slide.
   */
  canScrollNext: boolean
  /**
   * The normalized scroll progress between `0` and `1`.
   */
  progress: number
}

export interface CarouselViewportProps extends BaseUIComponentProps<'div', CarouselViewportState> {}

/**
 * The scrollable viewport container that applies CSS Scroll Snap and tracks scroll progress,
 * slide visibility, RTL scroll offsets, and optional pointer-drag scrolling.
 * Renders a `<div>` element.
 */
export function CarouselViewport(props: CarouselViewportProps): JSX.Element {
  const root = useCarouselRootContext()
  const direction = useDirection()

  const [viewportEl, setViewportEl] = createSignal<HTMLDivElement | null>(null)
  const [holdScrollSnapOff, setHoldScrollSnapOff] = createSignal(false)
  let currentViewport: HTMLDivElement | null = null

  const scrollEndTimeout = createTimeout()
  const suppressClickTimeout = createTimeout()
  let isProgrammaticScroll = false
  let programmaticTargetOffset: number | null = null
  let scrollToSlideSeq = 0
  let pendingDragReason = false
  let suppressNextClick = false

  let activePointerId: number | null = null
  let dragStartPos = 0
  let dragStartScroll = 0
  let dragStartTime = 0
  let dragStartIndex = 0
  let dragLoopLength = 0
  let dragLoopMargin = 0
  let lastDragDelta = 0
  let hasMovedBeyondThreshold = false
  let cleanupDragListeners: (() => void) | undefined

  let loopTrack: CarouselLoopTrack | null = null
  let loopView: CarouselLoopView | null = null
  let loopFirstEl: HTMLElement | null = null
  let loopOrdered = false
  let loopUnsupported = false
  let lastLoopShiftScrollPos: number | null = null

  function getSlideElements(): Array<HTMLElement | undefined> {
    return untrack(root.slides).map((slide) => untrack(slide.element))
  }

  function getLoopFirstIndex(elements: ReadonlyArray<HTMLElement | undefined>): number {
    if (!loopFirstEl) {
      return 0
    }
    const idx = elements.indexOf(loopFirstEl)
    return idx >= 0 ? idx : 0
  }

  function resetLoop(clearUnsupported = false): void {
    loopTrack = null
    loopView = null
    loopFirstEl = null
    if (loopOrdered) {
      clearSlideOrder(getSlideElements())
      loopOrdered = false
    }
    if (clearUnsupported) {
      loopUnsupported = false
    }
  }

  function measureLoop(viewport: HTMLDivElement): boolean {
    if (!untrack(root.loop) || untrack(root.disabled) || loopUnsupported) {
      resetLoop(false)
      return false
    }
    const elements = getSlideElements()
    if (elements.length < 2) {
      resetLoop(false)
      return false
    }

    const orientation = untrack(root.orientation)
    const isHorizontal = orientation === 'horizontal'
    const isRtl = isHorizontal && untrack(direction) === 'rtl'
    const viewportSize = isHorizontal ? viewport.clientWidth : viewport.clientHeight
    const scrollSize = isHorizontal ? viewport.scrollWidth : viewport.scrollHeight
    const maxScroll = Math.max(0, scrollSize - viewportSize)
    if (viewportSize <= 0 || maxScroll <= SCROLL_TOLERANCE_PX) {
      loopTrack = null
      loopView = null
      return false
    }

    const first = getLoopFirstIndex(elements)
    if (first > 0) {
      writeSlideOrder(elements, first)
      loopOrdered = true
    } else if (loopOrdered) {
      clearSlideOrder(elements)
      loopOrdered = false
    }

    const boxes = readSlideBoxes(viewport, elements, orientation, isRtl)
    if (!boxes) {
      loopTrack = null
      loopView = null
      return false
    }

    const view: CarouselLoopView = {
      viewportSize,
      maxScroll,
      align: untrack(root.align),
      step: untrack(root.step),
    }
    const track = measureTrack(boxes, first)
    if (first > 0 && !track) {
      // The track did not lay out slides by CSS `order` (e.g. non-flex override or jsdom mock).
      loopUnsupported = true
      resetLoop(false)
      return false
    }
    if (!track || !canLoopTrack(track, view)) {
      resetLoop(false)
      return false
    }

    loopTrack = track
    loopView = view
    loopFirstEl = elements[first] ?? null
    return true
  }

  function rotateLoop(
    viewport: HTMLDivElement,
    to?: { index: number; heading: CarouselScrollDirection },
    options?: { lazy?: boolean },
  ): number | null {
    if (!untrack(root.loop) || untrack(root.disabled) || loopUnsupported) {
      return null
    }
    if ((!loopTrack || !loopView) && !measureLoop(viewport)) {
      return null
    }
    if (!loopTrack || !loopView) {
      return null
    }

    const elements = getSlideElements()
    const first = getLoopFirstIndex(elements)
    const orientation = untrack(root.orientation)
    const isHorizontal = orientation === 'horizontal'
    const isRtl = isHorizontal && untrack(direction) === 'rtl'
    const currentPos = getScrollPosition(viewport, orientation, isRtl)

    const pick = computeLoopRotation(
      loopTrack,
      loopView,
      { position: currentPos, first },
      to,
      options,
    )
    if (!pick) {
      return null
    }
    if (pick.first === first) {
      return 0
    }

    const prevSnap = viewport.style.scrollSnapType
    const prevBehavior = viewport.style.scrollBehavior
    viewport.style.scrollSnapType = 'none'
    viewport.style.scrollBehavior = 'auto'

    loopFirstEl = elements[pick.first] ?? null
    // measureLoop applies the new order before validating the layout.

    if (!measureLoop(viewport) || !loopView) {
      viewport.style.scrollBehavior = prevBehavior
      viewport.style.scrollSnapType = prevSnap
      return null
    }

    const nextPos = clamp(currentPos + pick.delta, 0, loopView.maxScroll)
    lastLoopShiftScrollPos = nextPos
    setScrollPosition(viewport, nextPos, orientation, isRtl)

    viewport.style.scrollBehavior = prevBehavior
    viewport.style.scrollSnapType = prevSnap
    return nextPos - currentPos
  }

  function rotateLoopToward(
    viewport: HTMLDivElement,
    targetIndex: number,
    scrollDirection?: CarouselScrollDirection,
  ): void {
    if (!untrack(root.loop) || untrack(root.disabled) || loopUnsupported) {
      return
    }
    if (!measureLoop(viewport) || !loopTrack || !loopView) {
      return
    }

    const count = loopTrack.sizes.length
    const currentClosest = findClosestSlideIndex(viewport) ?? untrack(root.index)
    const ahead = (targetIndex - currentClosest + count) % count
    let heading: CarouselScrollDirection
    if (ahead === 0) {
      const orientation = untrack(root.orientation)
      const isRtl = orientation === 'horizontal' && untrack(direction) === 'rtl'
      const boxes = placeSlides(loopTrack, getLoopFirstIndex(getSlideElements()))
      const targetPos = getSlideAlignPosition(boxes[targetIndex]!, loopView)
      const at = getScrollPosition(viewport, orientation, isRtl)
      heading = targetPos - at < 0 ? -1 : 1
    } else {
      heading = scrollDirection ?? (ahead <= count / 2 ? 1 : -1)
    }

    rotateLoop(viewport, { index: targetIndex, heading }, { lazy: true })
  }

  function recenterLoop(viewport: HTMLDivElement | null = currentViewport): void {
    if (!viewport || untrack(root.dragging) || isProgrammaticScroll) {
      return
    }
    if (!untrack(root.loop) || untrack(root.disabled) || loopUnsupported) {
      return
    }
    if (!measureLoop(viewport)) {
      return
    }
    const delta = rotateLoop(viewport)
    if (delta !== null && delta !== 0) {
      updateMetrics(viewport)
    }
  }

  function moveDrag(viewport: HTMLDivElement, delta: number, horizontal: boolean): void {
    const rtl = horizontal && untrack(direction) === 'rtl'
    const sign = rtl ? -1 : 1
    let position = sign * (dragStartScroll - delta)
    if (
      dragLoopLength &&
      loopTrack &&
      loopView &&
      (position < dragLoopMargin || position > loopView.maxScroll - dragLoopMargin)
    ) {
      // Choose the equivalent offset nearest the middle before the browser clamps it.
      // Each successive first slide shifts the origin by one slide plus its gap.
      const elements = getSlideElements()
      const first = getLoopFirstIndex(elements)
      const center = loopView.maxScroll / 2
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
      if (best !== first) {
        loopFirstEl = elements[best] ?? null
        if (best === 0) {
          clearSlideOrder(elements)
        } else {
          writeSlideOrder(elements, best)
        }
        loopOrdered = best !== 0
      }
      dragStartScroll += sign * (next - position)
      position = next
    }
    setScrollPosition(viewport, position, horizontal ? 'horizontal' : 'vertical', rtl)
  }

  function findClosestSlideIndex(viewport: HTMLDivElement): number | null {
    const slides = untrack(root.slides)
    if (slides.length === 0) {
      return null
    }
    const vpRect = viewport.getBoundingClientRect()
    if (vpRect.width === 0 && vpRect.height === 0) {
      return null
    }

    const orientation = untrack(root.orientation)
    const align = untrack(root.align)
    const isRtl = orientation === 'horizontal' && untrack(direction) === 'rtl'

    let closestIndex = -1
    let minDistance = Number.POSITIVE_INFINITY

    for (let i = 0; i < slides.length; i += 1) {
      const el = untrack(slides[i]!.element)
      if (!el) {
        continue
      }
      const rect = el.getBoundingClientRect()
      const dist = getSlideAnchorDistance(vpRect, rect, orientation, align, isRtl)
      if (dist < minDistance) {
        minDistance = dist
        closestIndex = i
      }
    }

    return closestIndex >= 0 ? closestIndex : null
  }

  function updateMetrics(viewport: HTMLDivElement | null = currentViewport): void {
    if (!viewport) {
      return
    }

    const orientation = untrack(root.orientation)
    const isHorizontal = orientation === 'horizontal'
    const isRtl = isHorizontal && untrack(direction) === 'rtl'
    const viewportSize = isHorizontal ? viewport.clientWidth : viewport.clientHeight
    const scrollSize = isHorizontal ? viewport.scrollWidth : viewport.scrollHeight
    const maxScroll = Math.max(0, scrollSize - viewportSize)

    if (maxScroll > SCROLL_TOLERANCE_PX) {
      const rawOffset = getScrollPosition(viewport, orientation, isRtl)
      const scrollFromStart = clamp(rawOffset, 0, maxScroll)
      const progressValue =
        loopTrack && loopView && untrack(root.loop)
          ? computeLoopProgress(
              loopTrack,
              loopView,
              getLoopFirstIndex(getSlideElements()),
              scrollFromStart,
            )
          : clamp(scrollFromStart / maxScroll, 0, 1)
      root.setScrollMetrics({
        progress: progressValue,
        canScrollPrev: scrollFromStart > SCROLL_TOLERANCE_PX,
        canScrollNext: scrollFromStart < maxScroll - SCROLL_TOLERANCE_PX,
      })
    } else if (viewportSize > 0) {
      root.setScrollMetrics({
        progress: 0,
        canScrollPrev: false,
        canScrollNext: false,
      })
    }

    const vpRect = viewport.getBoundingClientRect()
    if (vpRect.width > 0 || vpRect.height > 0) {
      const slides = untrack(root.slides)
      const visible = new Set<number>()
      for (let i = 0; i < slides.length; i += 1) {
        const el = untrack(slides[i]!.element)
        if (!el) {
          continue
        }
        const rect = el.getBoundingClientRect()
        const overlaps = isHorizontal
          ? rect.right > vpRect.left + SCROLL_TOLERANCE_PX &&
            rect.left < vpRect.right - SCROLL_TOLERANCE_PX
          : rect.bottom > vpRect.top + SCROLL_TOLERANCE_PX &&
            rect.top < vpRect.bottom - SCROLL_TOLERANCE_PX
        if (overlaps) {
          visible.add(i)
        }
      }
      root.setInViewIndices(visible)
    }
  }

  function scrollToSlide(
    targetIndex: number,
    options?: CarouselScrollOptions,
    scrollDirection?: CarouselScrollDirection,
  ): void {
    const viewport = currentViewport
    if (!viewport) {
      return
    }
    const slides = untrack(root.slides)
    const slideEl = slides[targetIndex] ? untrack(slides[targetIndex]!.element) : undefined
    if (!slideEl) {
      return
    }
    scrollToSlideSeq += 1

    rotateLoopToward(viewport, targetIndex, scrollDirection)

    const orientation = untrack(root.orientation)
    const align = untrack(root.align)
    const isRtl = orientation === 'horizontal' && untrack(direction) === 'rtl'
    const offset = getTargetScrollOffset(viewport, slideEl, orientation, align, isRtl)
    const maxScroll =
      orientation === 'horizontal'
        ? viewport.scrollWidth - viewport.clientWidth
        : viewport.scrollHeight - viewport.clientHeight
    const currentOffset = orientation === 'horizontal' ? viewport.scrollLeft : viewport.scrollTop
    if (
      !isProgrammaticScroll &&
      maxScroll > 0 &&
      Math.abs(currentOffset - offset) <= SCROLL_TOLERANCE_PX
    ) {
      isProgrammaticScroll = false
      programmaticTargetOffset = null
      scrollEndTimeout.clear()
      setHoldScrollSnapOff(false)
      recenterLoop(viewport)
      updateMetrics(viewport)
      return
    }
    const instant = Boolean(options?.instant) || untrack(root.prefersReducedMotion)

    isProgrammaticScroll = true
    programmaticTargetOffset = offset
    scrollEndTimeout.start(PROGRAMMATIC_SCROLL_FALLBACK_MS, () => {
      isProgrammaticScroll = false
      programmaticTargetOffset = null
      recenterLoop(viewport)
      updateMetrics(viewport)
    })

    if (typeof viewport.scrollTo === 'function') {
      viewport.scrollTo({
        [orientation === 'horizontal' ? 'left' : 'top']: offset,
        behavior: instant ? 'instant' : 'smooth',
      })
    } else if (orientation === 'horizontal') {
      viewport.scrollLeft = offset
    } else {
      viewport.scrollTop = offset
    }

    setHoldScrollSnapOff(false)
    updateMetrics(viewport)
  }

  function handleScrollSettled(event?: Event, fromNativeScrollEnd = false): void {
    const viewport = currentViewport
    if (!viewport || untrack(root.dragging)) {
      return
    }

    updateMetrics(viewport)

    if (isProgrammaticScroll) {
      if (fromNativeScrollEnd && programmaticTargetOffset !== null) {
        const isHorizontal = untrack(root.orientation) === 'horizontal'
        const currentOffset = isHorizontal ? viewport.scrollLeft : viewport.scrollTop
        // If an earlier smooth scroll was interrupted before reaching its target, keep a
        // short fallback timer so we still exit programmatic mode and sync to the real
        // resting slide if no further scroll occurs.
        if (Math.abs(currentOffset - programmaticTargetOffset) > SCROLL_TOLERANCE_PX * 2) {
          scrollEndTimeout.start(SCROLL_END_FALLBACK_MS, () => {
            isProgrammaticScroll = false
            programmaticTargetOffset = null
            handleScrollSettled(event, false)
          })
          return
        }
      }
      isProgrammaticScroll = false
      programmaticTargetOffset = null
      recenterLoop(viewport)
      return
    }

    const closestIndex = findClosestSlideIndex(viewport)
    const reason = pendingDragReason ? 'pointer' : 'scroll'
    pendingDragReason = false

    if (closestIndex !== null && closestIndex !== untrack(root.index)) {
      root.syncIndexFromScroll(closestIndex, reason, event)
    }
    if (!isProgrammaticScroll) {
      recenterLoop(viewport)
    }
  }

  function handleScroll(event: Event): void {
    const viewport = currentViewport
    if (viewport && lastLoopShiftScrollPos !== null) {
      const orientation = untrack(root.orientation)
      const isRtl = orientation === 'horizontal' && untrack(direction) === 'rtl'
      const at = getScrollPosition(viewport, orientation, isRtl)
      if (Math.abs(at - lastLoopShiftScrollPos) <= SCROLL_TOLERANCE_PX) {
        lastLoopShiftScrollPos = null
        updateMetrics(viewport)
        return
      }
      lastLoopShiftScrollPos = null
    }
    updateMetrics(viewport)
    if (untrack(root.dragging)) {
      return
    }
    scrollEndTimeout.start(SCROLL_END_FALLBACK_MS, () => {
      handleScrollSettled(event)
    })
  }

  function resolveDragTargetIndex(
    viewport: HTMLDivElement,
    delta: number,
    elapsedMs: number,
  ): number {
    const currentIndex = untrack(root.index)
    const closestIndex = findClosestSlideIndex(viewport)
    const total = untrack(root.count)
    if (total <= 1) {
      return currentIndex
    }

    const isHorizontal = untrack(root.orientation) === 'horizontal'
    const isRtl = isHorizontal && untrack(direction) === 'rtl'
    const movingForward = isRtl ? delta > 0 : delta < 0
    const moveStep = untrack(root.step)
    const loop = untrack(root.loop)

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

    const viewportSize = isHorizontal ? viewport.clientWidth : viewport.clientHeight
    const swipeThreshold = Math.min(
      SWIPE_MAX_THRESHOLD_PX,
      viewportSize > 0 ? viewportSize * 0.15 : SWIPE_MAX_THRESHOLD_PX,
    )
    const absDelta = Math.abs(delta)
    const velocity = absDelta / Math.max(1, elapsedMs)
    const isSwipe =
      absDelta >= swipeThreshold ||
      (velocity >= SWIPE_VELOCITY_THRESHOLD && absDelta >= SWIPE_MIN_DISTANCE_PX)

    if (!isSwipe) {
      return closestIndex ?? currentIndex
    }

    return resolveOffsetTarget((movingForward ? 1 : -1) * moveStep)
  }

  function cancelActiveDrag(): void {
    cleanupDragListeners?.()
    cleanupDragListeners = undefined

    const viewport = currentViewport
    if (viewport && activePointerId !== null) {
      try {
        if (viewport.hasPointerCapture?.(activePointerId)) {
          viewport.releasePointerCapture(activePointerId)
        }
      } catch {
        // Ignore release errors when pointer was already released
      }
    }

    activePointerId = null
    hasMovedBeyondThreshold = false
    lastDragDelta = 0
    setHoldScrollSnapOff(false)

    if (viewport) {
      viewport.style.scrollBehavior = ''
      viewport.style.userSelect = ''
      viewport.style.scrollSnapType = ''
    }
  }

  function stopDrag(event?: PointerEvent): void {
    cleanupDragListeners?.()
    cleanupDragListeners = undefined

    const viewport = currentViewport
    if (viewport && activePointerId !== null) {
      try {
        if (viewport.hasPointerCapture?.(activePointerId)) {
          viewport.releasePointerCapture(activePointerId)
        }
      } catch {
        // Ignore release errors when pointer was already released
      }
    }

    const wasDragging = hasMovedBeyondThreshold
    const finalDelta = lastDragDelta
    const elapsedMs = Date.now() - dragStartTime

    activePointerId = null
    hasMovedBeyondThreshold = false
    lastDragDelta = 0

    if (viewport) {
      viewport.style.scrollBehavior = ''
      viewport.style.userSelect = ''
    }

    if (wasDragging && viewport) {
      suppressNextClick = true
      suppressClickTimeout.start(0, () => {
        suppressNextClick = false
      })
      pendingDragReason = true
      const isHorizontal = untrack(root.orientation) === 'horizontal'
      const isRtl = isHorizontal && untrack(direction) === 'rtl'
      const dragDirection: CarouselScrollDirection | undefined =
        finalDelta === 0 ? undefined : (isRtl ? finalDelta > 0 : finalDelta < 0) ? 1 : -1
      const targetIndex = resolveDragTargetIndex(viewport, finalDelta, elapsedMs)
      if (targetIndex !== untrack(root.index)) {
        const prevScrollToSeq = scrollToSlideSeq
        const accepted = root.syncIndexFromScroll(targetIndex, 'pointer', event, dragDirection)
        if (accepted) {
          scrollToSlide(targetIndex, undefined, dragDirection)
        } else if (scrollToSlideSeq === prevScrollToSeq) {
          // Controlled parent updates flush in the microtask; keep scroll-snap disabled
          // until the reconciled or committed scrollToSlide runs so the browser does not
          // instantaneously snap back before the smooth scroll starts.
          setHoldScrollSnapOff(true)
        }
      } else {
        scrollToSlide(untrack(root.index))
      }
      root.setDragging(false)
      pendingDragReason = false
    } else {
      root.setDragging(false)
    }
  }

  function handlePointerDown(event: PointerEvent): void {
    if (
      !root.draggable() ||
      root.disabled() ||
      event.button !== 0 ||
      activePointerId !== null ||
      (event.pointerType === 'touch' && (!root.loop() || event.isPrimary === false)) ||
      isInteractiveElement(event.target, event.pointerType === 'touch')
    ) {
      return
    }
    const viewport = currentViewport
    if (!viewport) {
      return
    }

    const isHorizontal = root.orientation() === 'horizontal'
    dragLoopLength = 0
    if (root.loop() && measureLoop(viewport) && loopTrack) {
      const { sizes, gap } = loopTrack
      dragLoopLength = sizes.reduce((sum, size) => sum + size + gap, 0)
      dragLoopMargin = Math.max(...sizes) + gap
    }
    activePointerId = event.pointerId
    dragStartPos = isHorizontal ? event.clientX : event.clientY
    dragStartScroll = isHorizontal ? viewport.scrollLeft : viewport.scrollTop
    dragStartTime = Date.now()
    dragStartIndex = untrack(root.index)
    lastDragDelta = 0
    hasMovedBeyondThreshold = false
    suppressNextClick = false
    suppressClickTimeout.clear()

    const win = viewport.ownerDocument.defaultView
    if (!win) {
      return
    }

    const onPointerMove = (moveEvent: PointerEvent): void => {
      if (moveEvent.pointerId !== activePointerId) {
        return
      }
      const currentPos = isHorizontal ? moveEvent.clientX : moveEvent.clientY
      const delta = currentPos - dragStartPos
      lastDragDelta = delta
      if (!hasMovedBeyondThreshold && Math.abs(delta) >= DRAG_THRESHOLD_PX) {
        hasMovedBeyondThreshold = true
        isProgrammaticScroll = false
        programmaticTargetOffset = null
        scrollEndTimeout.clear()
        // Synchronously disable scroll-snap before mutating scroll offset so the
        // browser does not snap scrollLeft/scrollTop back before Solid flushes styles.
        viewport.style.scrollSnapType = 'none'
        viewport.style.scrollBehavior = 'auto'
        viewport.style.userSelect = 'none'
        root.setDragging(true)
        try {
          viewport.setPointerCapture?.(moveEvent.pointerId)
        } catch {
          // Ignore environments without pointer capture support
        }
      }
      if (hasMovedBeyondThreshold) {
        moveEvent.preventDefault()
        moveDrag(viewport, delta, isHorizontal)
        // Native scroll events coalesce metric reads across pointer moves.
        if (!dragLoopLength) {
          updateMetrics(viewport)
        }
      }
    }

    const onPointerUp = (upEvent: PointerEvent): void => {
      if (upEvent.pointerId !== activePointerId) {
        return
      }
      if (hasMovedBeyondThreshold && upEvent.type === 'pointercancel') {
        cancelActiveDrag()
        root.setDragging(false)
        scrollToSlide(untrack(root.index))
        return
      }
      stopDrag(upEvent)
    }

    win.addEventListener('pointermove', onPointerMove)
    win.addEventListener('pointerup', onPointerUp)
    win.addEventListener('pointercancel', onPointerUp)

    cleanupDragListeners = () => {
      win.removeEventListener('pointermove', onPointerMove)
      win.removeEventListener('pointerup', onPointerUp)
      win.removeEventListener('pointercancel', onPointerUp)
    }
  }

  function handleDragStart(event: DragEvent): void {
    if (root.draggable() && !root.disabled()) {
      event.preventDefault()
    }
  }

  function handleClickCapture(event: MouseEvent): void {
    if (suppressNextClick) {
      suppressNextClick = false
      suppressClickTimeout.clear()
      event.preventDefault()
      event.stopPropagation()
    }
  }

  // Cancel any active drag if the carousel becomes disabled or non-draggable
  createEffect(
    () => root.disabled() || !root.draggable(),
    (cannotDrag) => {
      if (cannotDrag && activePointerId !== null) {
        cancelActiveDrag()
      }
    },
  )

  root.registerScrollToSlide(scrollToSlide)
  onCleanup(() => {
    cleanupDragListeners?.()
    cleanupDragListeners = undefined
    resetLoop(true)
    root.registerScrollToSlide(undefined)
  })

  function handleNativeScrollEnd(event: Event): void {
    scrollEndTimeout.clear()
    handleScrollSettled(event, true)
  }

  // Listen before descendant click handlers and after native scrolling settles.
  createEffect(
    () => viewportEl(),
    (el) => {
      if (!el) {
        return
      }

      el.addEventListener('scrollend', handleNativeScrollEnd)
      // Suppress a drag-generated click before it reaches a descendant link or button.
      el.addEventListener('click', handleClickCapture, true)

      let canceled = false
      queueMicrotask(() => {
        if (!canceled) {
          updateMetrics(el)
        }
      })

      return () => {
        canceled = true
        el.removeEventListener('scrollend', handleNativeScrollEnd)
        el.removeEventListener('click', handleClickCapture, true)
      }
    },
  )

  // Observe all registered slides, including those currently excluded from navigation.
  let hidden = new Set<CarouselSlideRegistration>()
  createEffect(
    () => ({ el: viewportEl(), items: root.registeredSlides() }),
    ({ el, items }) => {
      if (!el) {
        return
      }
      const refreshVisibility = () => {
        // A hidden ancestor removes all layout boxes. Retain the last visible collection.
        const rendered = el.getClientRects().length > 0
        if (!rendered && el.checkVisibility?.() === false) {
          return false
        }
        const next = new Set<CarouselSlideRegistration>()
        for (const item of items) {
          const node = untrack(item.element)
          if (
            node &&
            (rendered
              ? !node.getClientRects().length
              : node.hidden ||
                node.ownerDocument.defaultView?.getComputedStyle(node).display === 'none')
          ) {
            next.add(item)
          }
        }
        if (next.size === hidden.size && [...next].every((item) => hidden.has(item))) {
          return false
        }
        if (loopOrdered) {
          clearSlideOrder(getSlideElements())
        }
        loopOrdered = false
        hidden = next
        root.setHiddenSlides(next)
        return true
      }
      const resize =
        typeof ResizeObserver === 'undefined'
          ? undefined
          : new ResizeObserver(() => {
              if (!refreshVisibility() && !untrack(root.dragging) && !isProgrammaticScroll) {
                alignLayout(el)
              }
            })
      resize?.observe(el)
      const mutation =
        !resize && typeof MutationObserver !== 'undefined'
          ? new MutationObserver(refreshVisibility)
          : undefined
      for (const item of items) {
        const node = untrack(item.element)
        if (node) {
          resize?.observe(node)
          mutation?.observe(node, {
            attributes: true,
            attributeFilter: ['hidden', 'style', 'class'],
          })
        }
      }
      refreshVisibility()
      return () => {
        resize?.disconnect()
        mutation?.disconnect()
      }
    },
  )

  function alignLayout(el: HTMLDivElement): void {
    if (!el.clientWidth && !el.clientHeight) {
      return
    }
    if (!untrack(root.loop) || untrack(root.disabled) || !untrack(root.count)) {
      resetLoop(true)
    } else {
      loopUnsupported = false
    }
    if (untrack(root.count)) {
      scrollToSlide(untrack(root.index), { instant: true })
    } else {
      updateMetrics(el)
    }
  }

  // Re-align even when the index is unchanged: the previous rotation may no longer fit.
  createEffect(
    () => ({
      el: viewportEl(),
      slides: root.slides(),
      orientation: root.orientation(),
      dir: direction(),
      loop: root.loop(),
      align: root.align(),
      step: root.step(),
      disabled: root.disabled(),
    }),
    ({ el }) => {
      let canceled = false
      queueMicrotask(() => {
        if (canceled || !el) {
          return
        }
        if (activePointerId !== null) {
          cancelActiveDrag()
          root.setDragging(false)
        }
        alignLayout(el)
      })
      return () => {
        canceled = true
      }
    },
  )

  const state: CarouselViewportState = {
    get orientation() {
      return root.orientation()
    },
    get disabled() {
      return root.disabled()
    },
    get draggable() {
      return root.draggable() && !root.disabled()
    },
    get dragging() {
      return root.dragging()
    },
    get canScrollPrev() {
      return root.canScrollPrev()
    },
    get canScrollNext() {
      return root.canScrollNext()
    },
    get progress() {
      return root.progress()
    },
  }

  const baseStyle = (): JSX.CSSProperties => {
    const isHorizontal = root.orientation() === 'horizontal'
    const isDisabled = root.disabled()
    const isDragging = root.dragging()
    const disableSnap = isDragging || holdScrollSnapOff()
    return {
      'overflow-x': isDisabled ? 'hidden' : isHorizontal ? 'auto' : 'hidden',
      'overflow-y': isDisabled ? 'hidden' : isHorizontal ? 'hidden' : 'auto',
      'scroll-snap-type': disableSnap ? 'none' : isHorizontal ? 'x mandatory' : 'y mandatory',
      ...(root.loop() && root.draggable() && !isDisabled
        ? ({ 'touch-action': isHorizontal ? 'pan-y pinch-zoom' : 'pan-x pinch-zoom' } as const)
        : {}),
      ...(isDragging ? { 'user-select': 'none' } : {}),
    }
  }

  const rest = omit(props, 'ref', 'onScroll', 'onPointerDown', 'onDragStart')

  return (
    <Render
      defaultTag="div"
      state={state}
      baseStyle={baseStyle()}
      data-orientation={root.orientation()}
      data-disabled={root.disabled() ? '' : undefined}
      data-draggable={root.draggable() && !root.disabled() ? '' : undefined}
      data-dragging={root.dragging() ? '' : undefined}
      data-can-scroll-prev={root.canScrollPrev() ? '' : undefined}
      data-can-scroll-next={root.canScrollNext() ? '' : undefined}
      ref={[
        props.ref,
        (el: HTMLDivElement) => {
          currentViewport = el
          setViewportEl(el)
        },
      ]}
      onScroll={composeHandlers(props.onScroll, handleScroll)}
      onPointerDown={composeHandlers(props.onPointerDown, handlePointerDown)}
      onDragStart={composeHandlers(props.onDragStart, handleDragStart)}
      {...rest}
    />
  )
}

export namespace CarouselViewport {
  export type State = CarouselViewportState
  export type Props = CarouselViewportProps
}
