import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { useCarouselRootContext } from '../root/CarouselRootContext'
import type {
  CarouselScrollDirection,
  CarouselScrollOptions,
  CarouselSlideRegistration,
} from '../root/CarouselRootContext'

import { createDragSamples } from './carouselDrag'
import {
  clamp,
  getScrollPosition,
  setScrollPosition,
  readSlideBoxes,
  getTargetScrollOffset,
  getSlideAnchorDelta,
  groupSlides,
  snapAdjustment,
} from './carouselLayout'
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
import type { CarouselLoopTrack, CarouselLoopView } from './carouselLoop'
import { resolveDragTargetIndex, resolveLoopRotation } from './carouselMotion'

const SCROLL_END_FALLBACK_MS = 150
const PROGRAMMATIC_SCROLL_FALLBACK_MS = 500
const DRAG_THRESHOLD_PX = 4
const SCROLL_TOLERANCE_PX = 1

function isInteractiveElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false
  }
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable="true"], [role="slider"], button, a[href], [role="button"]',
    ),
  )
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
  const samples = createDragSamples()
  let interrupted = false
  let remainingSnap = 0
  let releaseSpeed = 0
  let heldTouch = false
  let moveFrame = 0
  let pendingMove: (() => void) | undefined
  function flushMove() {
    if (moveFrame) {
      cancelAnimationFrame(moveFrame)
    }
    moveFrame = 0
    pendingMove?.()
    pendingMove = undefined
  }
  function finish(index: number) {
    root.setPreviewPage(null)
    root.setScrolling(false)
    root.complete(index)
  }
  let dragStartTime = 0
  let dragStartIndex = 0
  let dragLoopLength = 0
  let lastDragDelta = 0
  let hasMovedBeyondThreshold = false
  let cleanupDragListeners: (() => void) | undefined

  let loopTrack: CarouselLoopTrack | null = null
  let loopView: CarouselLoopView | null = null
  // The track dimensions are stable across pointer and scroll events. Only
  // rotations change the mapping from logical indices to measured positions.
  let loopBoxes: ReturnType<typeof readSlideBoxes> = null
  let loopFirst = 0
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
    loopBoxes = null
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
      loopBoxes = null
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
      loopBoxes = null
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

    loopBoxes = boxes
    loopFirst = first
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
    const first = loopFirst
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
    if (!loopTrack || !loopView) {
      return
    }

    const count = loopTrack.sizes.length
    // Pointer release has already resolved its destination and direction.
    if (scrollDirection && pendingDragReason) {
      rotateLoop(viewport, { index: targetIndex, heading: scrollDirection }, { lazy: true })
      return
    }
    const currentClosest = findClosestSlideIndex(viewport) ?? untrack(root.index)
    const ahead = (targetIndex - currentClosest + count) % count
    let heading: CarouselScrollDirection
    if (ahead === 0) {
      const orientation = untrack(root.orientation)
      const isRtl = orientation === 'horizontal' && untrack(direction) === 'rtl'
      const boxes = loopBoxes ?? placeSlides(loopTrack, loopFirst)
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
    const delta = rotateLoop(viewport)
    if (delta !== null && delta !== 0) {
      updateMetrics(viewport)
    }
  }

  function loopLength() {
    if (!loopTrack) {
      return 0
    }
    const { sizes, gap } = loopTrack
    return sizes.reduce((sum, size) => sum + size + gap, 0)
  }

  function rebasePosition(position: number, length: number): number {
    if (length && loopTrack && loopView && (position < 0 || position > loopView.maxScroll)) {
      // Choose the equivalent offset nearest the middle before the browser clamps it.
      // Each successive first slide shifts the origin by one slide plus its gap.
      const elements = getSlideElements()
      const first = getLoopFirstIndex(elements)
      const { first: best, position: next } = resolveLoopRotation(
        loopTrack,
        loopView.maxScroll,
        first,
        position,
        length,
      )
      if (best !== first) {
        loopBoxes = placeSlides(loopTrack, best)
        loopFirst = best
        loopFirstEl = elements[best] ?? null
        if (best === 0) {
          clearSlideOrder(elements)
        } else {
          writeSlideOrder(elements, best)
        }
        loopOrdered = best !== 0
      }
      return next
    }
    return position
  }

  function moveDrag(viewport: HTMLDivElement, delta: number, horizontal: boolean): void {
    const rtl = horizontal && untrack(direction) === 'rtl'
    const sign = rtl ? -1 : 1
    const position = sign * (dragStartScroll - delta)
    const next = rebasePosition(position, dragLoopLength)
    dragStartScroll += sign * (next - position)
    setScrollPosition(viewport, next, horizontal ? 'horizontal' : 'vertical', rtl)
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

    const anchors = untrack(root.pages)
    const pos = getScrollPosition(viewport, orientation, isRtl)
    const max =
      orientation === 'horizontal'
        ? viewport.scrollWidth - viewport.clientWidth
        : viewport.scrollHeight - viewport.clientHeight
    let closestIndex = -1
    let minDistance = Number.POSITIVE_INFINITY

    for (const i of anchors) {
      const el = untrack(slides[i]!.element)
      if (!el) {
        continue
      }
      const rect = el.getBoundingClientRect()
      const delta =
        getSlideAnchorDelta(vpRect, rect, orientation, align, isRtl) +
        snapAdjustment(viewport, el, orientation, align, isRtl)
      const dist = Math.abs(
        untrack(root.slidesPerPage) === undefined ? delta : clamp(pos + delta, 0, max) - pos,
      )
      if (dist < minDistance) {
        minDistance = dist
        closestIndex = i
      }
    }

    return closestIndex >= 0 ? closestIndex : null
  }

  let cachedBoxes: ReturnType<typeof readSlideBoxes> = null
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
        loopTrack && loopView && loopBoxes && untrack(root.loop)
          ? computeLoopProgress(loopTrack, loopView, loopFirst, scrollFromStart, loopBoxes)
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

    const slides = untrack(root.slides)
    const measured = loopBoxes ?? cachedBoxes
    const boxes = measured?.length === slides.length ? measured : null
    const vpRect = boxes ? null : viewport.getBoundingClientRect()
    if (boxes || (vpRect && (vpRect.width > 0 || vpRect.height > 0))) {
      const visible = new Set<number>()
      const pages = untrack(root.pages)
      const page = untrack(root.page)
      // Preview the nearest page during direct manipulation, without committing
      // intermediate indices or firing controlled change callbacks.
      let nextPage = 0
      let nearest = page
      let distance = Infinity
      const grouped = untrack(root.slidesPerPage) !== undefined
      let height = 0
      const progressWrites: Array<[HTMLElement, string]> = []
      const offset = getScrollPosition(viewport, orientation, isRtl)
      for (let i = 0; i < slides.length; i += 1) {
        const el = untrack(slides[i]!.element)
        if (!el) {
          continue
        }
        const box = boxes?.[i]
        const rect = box ? null : el.getBoundingClientRect()
        const start = box
          ? box.start - offset
          : isHorizontal
            ? isRtl
              ? vpRect!.right - rect!.right
              : rect!.left - vpRect!.left
            : rect!.top - vpRect!.top
        const span = box?.size ?? (isHorizontal ? rect!.width : rect!.height)
        const overlaps =
          start + span > SCROLL_TOLERANCE_PX && start < viewportSize - SCROLL_TOLERANCE_PX
        const remaining = viewportSize - span
        const anchor =
          start -
          (untrack(root.align) === 'center'
            ? remaining / 2
            : untrack(root.align) === 'end'
              ? remaining
              : 0)
        if (pages[nextPage] === i) {
          const gap = Math.abs(grouped ? clamp(offset + anchor, 0, maxScroll) - offset : anchor)
          if (gap < distance) {
            nearest = nextPage
            distance = gap
          }
          nextPage++
        }
        const value = String(Math.round(clamp(anchor / (span || 1), -1, 1) * 10_000) / 10_000)
        if (el.style.getPropertyValue('--carousel-item-progress') !== value) {
          progressWrites.push([el, value])
        }
        if (i >= (pages[page] ?? 0) && i < (pages[page + 1] ?? slides.length)) {
          height = Math.max(height, el.offsetHeight)
        }
        if (overlaps) {
          visible.add(i)
        }
      }
      for (const [el, value] of progressWrites) {
        el.style.setProperty('--carousel-item-progress', value)
      }
      if (
        !isProgrammaticScroll &&
        (heldTouch || untrack(root.dragging) || untrack(root.scrolling))
      ) {
        root.setPreviewPage(nearest)
      }
      root.setPageHeight(height)
      root.setInViewIndices(visible)
    }
  }

  // Native smooth scroll restarts its easing on every call and cannot target a
  // position beyond the physical track. Start directional navigation with a
  // single destination so subsequent clicks never switch animation drivers.
  let navigation: {
    fromDrag: boolean
    frame: number
    position: number
    target: number
    index: number
  } | null = null

  function cancelNavigation() {
    if (navigation) {
      cancelAnimationFrame(navigation.frame)
      navigation = null
      setHoldScrollSnapOff(false)
    }
  }

  function extendNavigation(
    viewport: HTMLDivElement,
    slide: HTMLElement,
    index: number,
    heading: CarouselScrollDirection,
  ) {
    const axis = untrack(root.orientation)
    const horizontal = axis === 'horizontal'
    const rtl = horizontal && untrack(direction) === 'rtl'
    const size = Math.max(1, horizontal ? viewport.clientWidth : viewport.clientHeight)
    const align = untrack(root.align)
    const length = loopLength()
    const position = getScrollPosition(viewport, axis, rtl)
    const continueSnap = pendingDragReason && remainingSnap * heading > 0
    const previous = continueSnap
      ? (rtl ? -dragStartScroll : dragStartScroll) + remainingSnap
      : (navigation?.target ?? position)
    let target =
      (rtl ? -1 : 1) * getTargetScrollOffset(viewport, slide, axis, align, rtl, length > 0)
    if (length && pendingDragReason && !continueSnap) {
      // A drag may already be past its snap point. Pick the nearest copy of
      // the destination, not an additional lap in the direction of travel.
      target += Math.round((position - target) / length) * length
    } else if (length) {
      const delta = target - previous
      const distance = (((heading * delta) % length) + length) % length
      target = previous + heading * distance
    }
    if (navigation) {
      navigation.fromDrag = pendingDragReason
      navigation.target = target
      navigation.index = index
      return
    }

    scrollEndTimeout.clear()
    isProgrammaticScroll = true
    root.setScrolling(true)
    setHoldScrollSnapOff(true)
    viewport.style.scrollSnapType = 'none'
    const write = (at: number) =>
      viewport.scrollTo({
        [horizontal ? 'left' : 'top']: rtl ? -at : at,
        behavior: 'instant',
      })
    if (programmaticTargetOffset !== null) {
      write(position)
      programmaticTargetOffset = null
    }
    const motion = { fromDrag: pendingDragReason, frame: 0, position, target, index }
    navigation = motion
    let last: number | undefined
    function tick(now: number) {
      if (motion !== navigation) {
        return
      }
      const elapsed = last === undefined ? 1000 / 60 : clamp(now - last, 1, 40)
      last = now
      // Native panning may deliver its final movement after touchend. Start
      // the next step there instead of writing an older position over it.
      if (motion.fromDrag) {
        const current = getScrollPosition(viewport, axis, rtl)
        motion.position =
          motion.target > motion.position
            ? clamp(current, motion.position, motion.target)
            : clamp(current, motion.target, motion.position)
      }
      const remaining = motion.target - motion.position
      // Cap travel at one viewport per 75ms, then ease out near the destination.
      // The time-based fraction keeps the same decay across refresh rates.
      const limit = (size * elapsed) / 75
      const step = clamp(remaining * (1 - Math.exp(-elapsed / 78)), -limit, limit)
      const done = Math.abs(remaining) <= SCROLL_TOLERANCE_PX
      const next = done ? motion.target : motion.position + step
      motion.position = rebasePosition(next, length)
      motion.target += motion.position - next
      write(motion.position)
      if (!done) {
        motion.frame = requestAnimationFrame(tick)
        return
      }
      navigation = null
      isProgrammaticScroll = false
      programmaticTargetOffset = null
      setHoldScrollSnapOff(false)
      recenterLoop(viewport)
      updateMetrics(viewport)
      finish(motion.index)
    }
    motion.frame = requestAnimationFrame(tick)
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
    const pageStart = untrack(root.pages).findLast((n) => n <= targetIndex) ?? targetIndex
    const slideEl = slides[pageStart] ? untrack(slides[pageStart]!.element) : undefined
    if (!slideEl) {
      return
    }
    scrollToSlideSeq += 1
    root.setPreviewPage(null)

    const instant = Boolean(options?.instant) || untrack(root.prefersReducedMotion)
    if (
      !instant &&
      scrollDirection &&
      ((!untrack(root.dragging) && !pendingDragReason) || (pendingDragReason && loopTrack)) &&
      typeof requestAnimationFrame === 'function' &&
      typeof viewport.scrollTo === 'function' &&
      viewport.getClientRects().length
    ) {
      extendNavigation(viewport, slideEl, targetIndex, scrollDirection)
      return
    }
    cancelNavigation()
    rotateLoopToward(viewport, pageStart, scrollDirection)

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
      finish(targetIndex)
      return
    }

    if (maxScroll > 0) {
      root.setScrolling(true)
    }
    isProgrammaticScroll = true
    programmaticTargetOffset = offset
    scrollEndTimeout.clear()
    scrollEndTimeout.start(PROGRAMMATIC_SCROLL_FALLBACK_MS, () => {
      finish(targetIndex)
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
    if (instant || maxScroll <= 0) {
      scrollEndTimeout.clear()
      isProgrammaticScroll = false
      programmaticTargetOffset = null
      recenterLoop(viewport)
      finish(targetIndex)
    }
  }

  function handleScrollSettled(event?: Event, fromNativeScrollEnd = false): void {
    const viewport = currentViewport
    if (
      !viewport ||
      navigation ||
      heldTouch ||
      activePointerId !== null ||
      untrack(root.dragging)
    ) {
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
      finish(untrack(root.index))
      return
    }

    const closestIndex = findClosestSlideIndex(viewport)
    const reason = pendingDragReason ? 'pointer' : 'scroll'
    pendingDragReason = false

    if (closestIndex !== null && closestIndex !== untrack(root.pages)[untrack(root.page)]) {
      root.syncIndexFromScroll(closestIndex, reason, event)
    }
    if (!isProgrammaticScroll) {
      const current = untrack(root.index)
      finish(
        closestIndex === untrack(root.pages)[untrack(root.page)]
          ? current
          : (closestIndex ?? current),
      )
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
    if (navigation || untrack(root.dragging)) {
      updateMetrics(viewport)
      return
    }
    root.setScrolling(true)
    updateMetrics(viewport)
    scrollEndTimeout.start(SCROLL_END_FALLBACK_MS, () => {
      handleScrollSettled(event)
    })
  }

  function cancelActiveDrag(): void {
    pendingMove = undefined
    flushMove()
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

  function settleDrag(
    viewport: HTMLDivElement,
    finalDelta: number,
    elapsedMs: number,
    event?: Event,
  ) {
    pendingDragReason = true
    const isHorizontal = untrack(root.orientation) === 'horizontal'
    const isRtl = isHorizontal && untrack(direction) === 'rtl'

    const closest = findClosestSlideIndex(viewport)
    const starts = untrack(root.pages)
    const pageOf = (n: number) =>
      Math.max(
        0,
        starts.findLastIndex((start) => start <= n),
      )
    const grouped = untrack(root.slidesPerPage) !== undefined
    const startPage = pageOf(dragStartIndex)
    const horizontalSize = isHorizontal ? viewport.clientWidth : viewport.clientHeight
    const reversed = Math.abs(releaseSpeed) > 0.4 && releaseSpeed * finalDelta < 0
    const gesture = reversed ? releaseSpeed * 100 : finalDelta
    const dragDirection: CarouselScrollDirection | undefined =
      gesture === 0 ? undefined : (isRtl ? gesture > 0 : gesture < 0) ? 1 : -1
    const projected = untrack(root.skipSnaps) ? gesture + releaseSpeed * 120 : gesture
    const swipe =
      Math.abs(gesture) >= Math.min(50, horizontalSize * 0.15) ||
      (Math.abs(gesture) >= 20 && Math.abs(releaseSpeed) >= 0.3)
    // During an unfinished smooth scroll, the nearest DOM slide may still be the
    // previous one. Continue a flick from the accepted destination instead.
    const targetPage = resolveDragTargetIndex({
      currentIndex: startPage,
      closestIndex:
        (interrupted || reversed || grouped) && swipe
          ? startPage
          : closest === null
            ? null
            : pageOf(closest),
      total: starts.length,
      moveStep: untrack(root.step),
      loop: untrack(root.loop),
      viewportSize: isHorizontal ? viewport.clientWidth : viewport.clientHeight,
      dragStartIndex: startPage,
      dragLoopLength,
      isRtl,
      delta: gesture,
      elapsedMs,
      velocity: Math.abs(releaseSpeed),
    })

    let destination = targetPage
    if (untrack(root.skipSnaps) && horizontalSize && swipe) {
      const jump = Math.round((isRtl ? projected : -projected) / horizontalSize)
      if (Math.abs(jump) > 1) {
        destination = untrack(root.loop)
          ? (((startPage + jump) % starts.length) + starts.length) % starts.length
          : clamp(startPage + jump, 0, starts.length - 1)
      }
    }
    const targetIndex = starts[destination] ?? dragStartIndex
    if (untrack(root.dragFree)) {
      root.setDragging(false)
      const position = isHorizontal ? viewport.scrollLeft : viewport.scrollTop
      const to = position - (untrack(root.prefersReducedMotion) ? 0 : releaseSpeed * 140)
      root.setScrolling(true)
      viewport.scrollTo?.({ [isHorizontal ? 'left' : 'top']: to, behavior: 'smooth' })
      scrollEndTimeout.start(SCROLL_END_FALLBACK_MS, () => handleScrollSettled(event))
      return
    }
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
      settleDrag(viewport, finalDelta, elapsedMs, event)
    } else {
      root.setDragging(false)
      if (viewport && interrupted) {
        setHoldScrollSnapOff(false)
        scrollEndTimeout.start(SCROLL_END_FALLBACK_MS, () => handleScrollSettled(event))
      }
    }
  }

  function beginDrag(viewport: HTMLDivElement) {
    // A burst of arrow clicks can leave the selected page several laps ahead.
    // A pointer takes over at the visible page, discarding that queued distance.
    const visibleIndex = navigation && !navigation.fromDrag ? findClosestSlideIndex(viewport) : null
    // Preserve the outstanding logical distance across successive same-direction
    // flicks, including when the next gesture starts before the first frame.
    remainingSnap = navigation?.fromDrag ? navigation.target - navigation.position : 0
    interrupted = isProgrammaticScroll || !loopTrack ? interruptScroll(true) : false
    scrollEndTimeout.clear()
    dragStartTime = Date.now()
    dragStartIndex = visibleIndex ?? untrack(root.index)
  }

  function handlePointerDown(event: PointerEvent): void {
    if (
      !root.draggable() ||
      root.disabled() ||
      event.button !== 0 ||
      activePointerId !== null ||
      event.pointerType === 'touch' ||
      isInteractiveElement(event.target)
    ) {
      return
    }
    const viewport = currentViewport
    if (!viewport) {
      return
    }

    const isHorizontal = root.orientation() === 'horizontal'
    dragLoopLength = 0
    if (root.loop() && (loopTrack || measureLoop(viewport)) && loopTrack) {
      dragLoopLength = loopLength()
    }
    beginDrag(viewport)
    activePointerId = event.pointerId
    dragStartPos = isHorizontal ? event.clientX : event.clientY
    dragStartScroll = isHorizontal ? viewport.scrollLeft : viewport.scrollTop
    samples.start(dragStartPos, event.timeStamp)
    lastDragDelta = 0
    hasMovedBeyondThreshold = false
    suppressNextClick = false
    suppressClickTimeout.clear()

    const win = viewport.ownerDocument.defaultView
    if (!win) {
      return
    }

    const crossStart = isHorizontal ? event.clientY : event.clientX
    const canSchedule =
      viewport.getClientRects().length > 0 && typeof requestAnimationFrame === 'function'
    const onPointerMove = (moveEvent: PointerEvent): void => {
      if (moveEvent.pointerId !== activePointerId) {
        return
      }
      const currentPos = isHorizontal ? moveEvent.clientX : moveEvent.clientY
      const delta = currentPos - dragStartPos
      if (!hasMovedBeyondThreshold) {
        const cross = (isHorizontal ? moveEvent.clientY : moveEvent.clientX) - crossStart
        if (Math.abs(cross) > Math.max(DRAG_THRESHOLD_PX, Math.abs(delta))) {
          stopDrag(moveEvent)
          return
        }
      }
      samples.add(currentPos, moveEvent.timeStamp)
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
        setHoldScrollSnapOff(false)
        try {
          viewport.setPointerCapture?.(moveEvent.pointerId)
        } catch {
          // Ignore environments without pointer capture support
        }
      }
      if (hasMovedBeyondThreshold) {
        moveEvent.preventDefault()
        // Loop positions are already measured. Apply them in the input frame and
        // defer visibility and progress reads to the coalesced scroll event.
        if (dragLoopLength) {
          moveDrag(viewport, delta, isHorizontal)
          return
        }
        if (canSchedule) {
          pendingMove = () => moveDrag(viewport, delta, isHorizontal)
          if (!moveFrame) {
            moveFrame = requestAnimationFrame(flushMove)
          }
          return
        }
        moveDrag(viewport, delta, isHorizontal)
        updateMetrics(viewport)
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
      flushMove()
      releaseSpeed = hasMovedBeyondThreshold ? samples.velocity(upEvent.timeStamp) : 0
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
        root.setScrolling(false)
        cancelActiveDrag()
      }
    },
  )

  root.registerScrollToSlide(scrollToSlide)
  onCleanup(() => {
    cancelNavigation()
    cleanupDragListeners?.()
    cleanupDragListeners = undefined
    pendingMove = undefined
    flushMove()
    resetLoop(true)
    root.registerScrollToSlide(undefined)
  })

  function handleNativeScrollEnd(event: Event): void {
    scrollEndTimeout.clear()
    handleScrollSettled(event, true)
  }

  function interruptScroll(holdSnap: boolean): boolean {
    const viewport = currentViewport
    if (!viewport || (!isProgrammaticScroll && !untrack(root.scrolling))) {
      return false
    }
    const horizontal = untrack(root.orientation) === 'horizontal'
    const offset = horizontal ? viewport.scrollLeft : viewport.scrollTop
    const stopNative = !navigation && programmaticTargetOffset !== offset
    const animating = navigation !== null
    cancelNavigation()
    if (animating && holdSnap) {
      setHoldScrollSnapOff(true)
    }
    scrollEndTimeout.clear()
    isProgrammaticScroll = false
    programmaticTargetOffset = null
    pendingDragReason = false
    if (stopNative) {
      // A new instant scroll aborts native smooth scrolling. Without disabling snap
      // first, the browser can round the current position to the previous target.
      const snap = viewport.style.scrollSnapType
      if (holdSnap) {
        setHoldScrollSnapOff(true)
      }
      viewport.style.scrollSnapType = 'none'
      viewport.scrollTo?.({
        [horizontal ? 'left' : 'top']: offset,
        behavior: 'instant',
      })
      if (!holdSnap) {
        viewport.style.scrollSnapType = snap
      }
    }
    return true
  }
  const interruptWheel = () => {
    if (isProgrammaticScroll && interruptScroll(false)) {
      scrollEndTimeout.start(SCROLL_END_FALLBACK_MS, () => handleScrollSettled())
    }
  }
  let touchOrigin: Touch | undefined
  const touchStart = (event: TouchEvent) => {
    if (event.touches.length > 1) {
      touchOrigin = undefined
      return
    }
    if (!heldTouch && !untrack(root.disabled) && untrack(root.draggable)) {
      heldTouch = true
      const viewport = currentViewport
      touchOrigin = loopTrack && !root.dragFree() ? event.touches[0] : undefined
      if (touchOrigin && viewport) {
        beginDrag(viewport)
        // Keep native panning, but let just one snap controller choose the
        // destination. Otherwise CSS can start snapping back between flicks.
        setHoldScrollSnapOff(true)
        viewport.style.scrollSnapType = 'none'
        dragLoopLength = loopLength()
        recenterLoop()
        dragStartScroll =
          root.orientation() === 'horizontal' ? viewport.scrollLeft : viewport.scrollTop
      } else if (isProgrammaticScroll || !loopTrack) {
        interruptScroll(true)
      } else {
        scrollEndTimeout.clear()
        recenterLoop()
      }
    }
  }
  const touchEnd = (event: TouchEvent) => {
    if (!heldTouch || event.touches.length) {
      return
    }
    heldTouch = false
    const start = touchOrigin
    touchOrigin = undefined
    const end = event.changedTouches[0]
    const viewport = currentViewport
    if (
      start &&
      end &&
      viewport &&
      event.type === 'touchend' &&
      loopTrack &&
      root.draggable() &&
      !root.disabled()
    ) {
      const horizontal = root.orientation() === 'horizontal'
      const dx = end.clientX - start.clientX
      const dy = end.clientY - start.clientY
      const delta = horizontal ? dx : dy
      if (Math.abs(delta) >= Math.max(DRAG_THRESHOLD_PX, Math.abs(horizontal ? dy : dx))) {
        const elapsed = Date.now() - dragStartTime
        releaseSpeed = delta / Math.max(16, elapsed)
        settleDrag(viewport, delta, elapsed, event)
        return
      }
    }
    setHoldScrollSnapOff(false)
    if (untrack(root.scrolling)) {
      scrollEndTimeout.start(SCROLL_END_FALLBACK_MS, () => handleScrollSettled(event))
    }
  }
  // Listen before descendant click handlers and after native scrolling settles.
  createEffect(
    () => viewportEl(),
    (el) => {
      if (!el) {
        return
      }

      el.addEventListener('touchstart', touchStart, { passive: true })
      el.addEventListener('touchend', touchEnd)
      el.addEventListener('touchcancel', touchEnd)
      el.addEventListener('wheel', interruptWheel, { passive: true })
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
        cancelNavigation()
        heldTouch = false
        el.removeEventListener('touchstart', touchStart)
        el.removeEventListener('touchend', touchEnd)
        el.removeEventListener('touchcancel', touchEnd)
        el.removeEventListener('wheel', interruptWheel)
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

  function measurePages(el: HTMLDivElement) {
    const size = untrack(root.slidesPerPage)
    if (size === undefined) {
      root.setMeasuredPages([])
      return
    }
    const horizontal = untrack(root.orientation) === 'horizontal'
    const width = horizontal ? el.clientWidth : el.clientHeight
    const elements = getSlideElements()
    const track = elements[0]?.parentElement
    const style = track && getComputedStyle(track)
    const gap = Number.parseFloat((horizontal ? style?.columnGap : style?.rowGap) ?? '') || 0
    const max = Math.max(0, (horizontal ? el.scrollWidth : el.scrollHeight) - width)
    const sizes = elements.map((item) => {
      const rect = item?.getBoundingClientRect()
      return rect ? (horizontal ? rect.width : rect.height) : 0
    })
    const padding = getComputedStyle(el)
    const inset = (edge: string) => {
      const value = padding.getPropertyValue(`scroll-padding-${edge}`)
      return (Number.parseFloat(value) || 0) * (value.endsWith('%') ? width / 100 : 1)
    }
    const extent =
      width - (horizontal ? inset('left') + inset('right') : inset('top') + inset('bottom'))
    const pages = groupSlides(
      sizes,
      gap,
      extent,
      size,
      max,
      untrack(root.loop),
      untrack(root.align),
    )
    root.setMeasuredPages(pages)
  }

  function alignLayout(el: HTMLDivElement): void {
    if (!el.clientWidth && !el.clientHeight) {
      return
    }
    if (!untrack(root.loop) || untrack(root.disabled) || !untrack(root.count)) {
      resetLoop(true)
    } else {
      loopUnsupported = false
    }
    measurePages(el)
    // Resize, registration and configuration changes invalidate both caches.
    const looping = measureLoop(el)
    cachedBoxes = looping
      ? null
      : readSlideBoxes(
          el,
          getSlideElements(),
          untrack(root.orientation),
          untrack(direction) === 'rtl',
        )
    if (untrack(root.count)) {
      scrollToSlide(untrack(root.index), { instant: true })
    } else {
      cancelNavigation()
      scrollEndTimeout.clear()
      isProgrammaticScroll = false
      root.setScrolling(false)
      setHoldScrollSnapOff(false)
      root.setPageHeight(0)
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
      slidesPerPage: root.slidesPerPage(),
      pages: root.pages(),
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
    const disableSnap = root.dragFree() || isDragging || holdScrollSnapOff()
    return {
      'overflow-x': isDisabled || !root.draggable() ? 'hidden' : isHorizontal ? 'auto' : 'hidden',
      'overflow-y': isDisabled || !root.draggable() ? 'hidden' : isHorizontal ? 'hidden' : 'auto',
      'overscroll-behavior-x': isHorizontal ? 'contain' : 'auto',
      'overscroll-behavior-y': isHorizontal ? 'auto' : 'contain',
      'scroll-snap-type': disableSnap ? 'none' : isHorizontal ? 'x mandatory' : 'y mandatory',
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
      data-scrolling={root.scrolling() ? '' : undefined}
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
