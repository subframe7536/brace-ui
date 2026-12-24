import type { JSX } from '@solidjs/web'
import { createSignal } from 'solid-js'
import type { Accessor } from 'solid-js'

import {
  getComposedParent,
  getEventTarget,
  isAndroidPlatform as isAndroid,
  isElement,
  isHTMLElement,
  isNode,
  safelyChangePointerCapture,
} from '../../internals/overlay/dom'
import {
  applyDirectionalDamping,
  getDismissDirection,
  getDisplacement,
  getElementTransform,
  shouldCancelReverseSwipe,
  updateSwipeCancelBaseline,
} from '../../internals/overlay/swipe-math'
import type { SwipeDirection } from '../../internals/overlay/swipe-math'
import { clamp } from '../../internals/utils'

export type { SwipeDirection }
export {
  applyDirectionalDamping,
  clamp,
  getDismissDirection,
  getDisplacement,
  getElementTransform,
  getEventTarget,
  isAndroid,
  shouldCancelReverseSwipe,
  updateSwipeCancelBaseline,
}

export type ScrollAxis = 'horizontal' | 'vertical'

export const BASE_UI_SWIPE_IGNORE_ATTRIBUTE = 'data-base-ui-swipe-ignore'
export const BASE_UI_SWIPE_IGNORE_SELECTOR = `[${BASE_UI_SWIPE_IGNORE_ATTRIBUTE}]`
export const DRAWER_SWIPE_REASON = 'swipe' as const

const DEFAULT_SWIPE_THRESHOLD = 40
const MIN_VELOCITY_DURATION_MS = 50
// Under one frame at 240 Hz, so it only damps near-simultaneous samples.
const MIN_RELEASE_VELOCITY_DURATION_MS = 4
const MAX_RELEASE_VELOCITY_AGE_MS = 80
const MIN_VELOCITY_SAMPLE_DISTANCE = 1
const DEFAULT_IGNORE_SELECTOR = 'button,a,input,select,textarea,label,[role="button"]'

export function ownerDocument(node: Node | null | undefined): Document {
  return node?.ownerDocument ?? document
}

export function ownerWindow(node: Node | null | undefined): Window {
  return ownerDocument(node).defaultView ?? window
}

export function closestComposed(target: Node | null | undefined, selector: string): Element | null {
  // Mirrors upstream `closest`: walk the composed tree through slots and shadow roots.
  let current = target
  while (current) {
    if (isElement(current) && current.matches(selector)) {
      return current
    }
    current =
      (current as Element).assignedSlot ??
      current.parentNode ??
      (current.nodeType === 11 ? (current as ShadowRoot).host : null)
  }
  return null
}

export function getElementAtPoint(
  root: Node | null | undefined,
  x: number,
  y: number,
): Element | null {
  if (!root) {
    return null
  }
  return 'elementFromPoint' in root && typeof (root as Document).elementFromPoint === 'function'
    ? (root as Document).elementFromPoint(x, y)
    : null
}

function isScrollableOnAxis(
  element: HTMLElement,
  axis: ScrollAxis,
  allowOverflowIntent = false,
): boolean {
  const win = ownerWindow(element)
  const style = win.getComputedStyle(element)
  const overflow = axis === 'vertical' ? style.overflowY : style.overflowX
  if (overflow !== 'auto' && overflow !== 'scroll') {
    return false
  }
  // When `allowOverflowIntent` is true, a container that overflows only once extra space is
  // added (e.g. drawer keyboard scroll slack) still counts, as long as it has layout size on
  // the axis.
  if (axis === 'vertical') {
    return allowOverflowIntent
      ? element.clientHeight > 0
      : element.scrollHeight > element.clientHeight
  }
  return allowOverflowIntent ? element.clientWidth > 0 : element.scrollWidth > element.clientWidth
}

function isLastTraversableNode(node: Node): boolean {
  return ['html', 'body', '#document'].includes(node.nodeName.toLowerCase())
}

export function findScrollableAncestor(
  target: EventTarget | null,
  boundary: HTMLElement,
  axis: ScrollAxis,
  allowOverflowIntent = false,
): HTMLElement | null {
  let current: Node | null = isNode(target) ? target : null
  // Like upstream, stop at html/body so the document scroller is never returned.
  while (current && current !== boundary && !isLastTraversableNode(current)) {
    if (isHTMLElement(current) && isScrollableOnAxis(current, axis, allowOverflowIntent)) {
      return current
    }
    current = getComposedParent(current)
  }
  return null
}

export function findScrollableTouchTarget(
  target: EventTarget | null,
  boundary: HTMLElement,
  axis: ScrollAxis,
  allowOverflowIntent = false,
): HTMLElement | null {
  const ancestor = findScrollableAncestor(target, boundary, axis, allowOverflowIntent)
  if (ancestor) {
    return ancestor
  }
  if (isHTMLElement(boundary) && isScrollableOnAxis(boundary, axis, allowOverflowIntent)) {
    return boundary
  }
  return null
}

function getValidTimeStamp(timeStamp: number): number | null {
  return Number.isFinite(timeStamp) && timeStamp > 0 ? timeStamp : null
}

function getDragTransform(dragOffset: { x: number; y: number }, scale: number): string {
  return `translate3d(${dragOffset.x}px,${dragOffset.y}px,0) scale(${scale})`
}

function hasPrimaryMouseButton(buttons: number): boolean {
  return buttons % 2 === 1
}

export interface SwipeDismissProgressDetails {
  deltaX: number
  deltaY: number
  direction: SwipeDirection | undefined
}

export interface SwipeDismissStartDetails {
  nativeEvent: PointerEvent | TouchEvent
  direction: SwipeDirection | undefined
}

export interface CreateSwipeDismissOptions {
  enabled: () => boolean
  directions: () => ReadonlyArray<SwipeDirection>
  scrollEdgeDirections?: () => ReadonlyArray<SwipeDirection>
  element: () => HTMLElement | undefined
  movementCssVars: { x: string; y: string }
  swipeThreshold?:
    | number
    | ((details: { element: HTMLElement; direction: SwipeDirection }) => number)
    | undefined
  canStart?:
    | ((position: { x: number; y: number }, details: SwipeDismissStartDetails) => boolean)
    | undefined
  ignoreScrollableAncestors?: boolean | undefined
  ignoreSelectorWhenTouch?: boolean | undefined
  trackDrag?: boolean | undefined
  onSwipeStart?: ((event: PointerEvent | TouchEvent) => void) | undefined
  onProgress?: ((progress: number, details?: SwipeDismissProgressDetails) => void) | undefined
  onCancel?: ((event: PointerEvent | TouchEvent) => void) | undefined
  onSwipingChange?: ((swiping: boolean) => void) | undefined
  onRelease?:
    | ((details: {
        event: PointerEvent | TouchEvent
        direction: SwipeDirection | undefined
        deltaX: number
        deltaY: number
        velocityX: number
        velocityY: number
        releaseVelocityX: number
        releaseVelocityY: number
      }) => SwipeDirection | false | undefined)
    | undefined
  onDismiss?:
    | ((event: PointerEvent | TouchEvent, details: { direction: SwipeDirection }) => void)
    | undefined
}

export interface SwipeDismissController {
  swiping: Accessor<boolean>
  swipeDirection: Accessor<SwipeDirection | undefined>
  dragDismissed: Accessor<boolean>
  onPointerDown: (event: PointerEvent) => void
  onPointerMove: (event: PointerEvent) => void
  onPointerUp: (event: PointerEvent) => void
  onPointerCancel: (event: PointerEvent) => void
  onTouchStart: (event: TouchEvent) => void
  onTouchMove: (event: TouchEvent) => void
  onTouchEnd: (event: TouchEvent) => void
  onTouchCancel: (event: TouchEvent) => void
  moveNative: (nativeEvent: TouchEvent) => void
  getDragStyles: () => JSX.CSSProperties
  reset: () => void
}

function getPrimaryPointerPosition(event: PointerEvent | TouchEvent) {
  if ('touches' in event) {
    const touch = event.touches[0]
    return touch ? { x: touch.clientX, y: touch.clientY } : null
  }
  return { x: event.clientX, y: event.clientY }
}

function isTouchLikeEvent(event: PointerEvent | TouchEvent): boolean {
  if ('touches' in event) {
    return true
  }
  return event.pointerType === 'touch'
}

export function createSwipeDismiss(options: CreateSwipeDismissOptions): SwipeDismissController {
  const {
    enabled,
    directions,
    element: getElement,
    movementCssVars,
    canStart,
    ignoreSelectorWhenTouch = true,
    ignoreScrollableAncestors = false,
    swipeThreshold: swipeThresholdProp,
    onDismiss,
    onProgress,
    onCancel,
    onSwipeStart,
    onRelease,
    onSwipingChange,
    trackDrag = true,
  } = options

  const swipeThresholdDefault = Math.max(
    0,
    typeof swipeThresholdProp === 'number' ? swipeThresholdProp : DEFAULT_SWIPE_THRESHOLD,
  )

  const [currentSwipeDirection, setCurrentSwipeDirection] = createSignal<
    SwipeDirection | undefined
  >(undefined)
  const [isSwiping, setIsSwiping] = createSignal(false)
  const [dragDismissed, setDragDismissed] = createSignal(false)

  let dragStartPos = { x: 0, y: 0 }
  let dragOffset = { x: 0, y: 0 }
  let lastMovePos: { x: number; y: number } | null = null
  let initialTransform = { x: 0, y: 0, scale: 1 }
  let intendedSwipeDirection: SwipeDirection | undefined
  let maxSwipeDisplacement = 0
  let cancelledSwipe = false
  let swipeCancelBaseline = { x: 0, y: 0 }
  let isFirstPointerMove = false
  let pendingSwipe = false
  let pendingSwipeStartPos: { x: number; y: number } | null = null
  let pendingSwipeStartTime: number | null = null
  let gesture: TouchGesture | undefined
  let sawPrimaryButtonsOnMove = false
  let elementSize = { width: 0, height: 0 }
  let swipeProgress = 0
  let swipeThreshold = swipeThresholdDefault
  let swipeThresholdFn:
    | ((details: { element: HTMLElement; direction: SwipeDirection }) => number)
    | null = null
  let swipeStartTime: number | null = null
  let lastDragSample: { x: number; y: number; time: number } | null = null
  let hasStationarySample = false
  let lastDragVelocity = { x: 0, y: 0 }
  let lastProgressDetails: SwipeDismissProgressDetails | null = null
  let isSwipingRef = false
  let dragStyleSnapshot: [string, string] | null = null

  function getDirections(): ReadonlyArray<SwipeDirection> {
    return directions()
  }

  function getPrimaryDirection(): SwipeDirection | undefined {
    const dirs = getDirections()
    return dirs.length === 1 ? dirs[0] : undefined
  }

  function getScrollAxis(): ScrollAxis {
    const dirs = getDirections()
    return dirs.includes('left') || dirs.includes('right') ? 'horizontal' : 'vertical'
  }

  function setSwiping(nextSwiping: boolean) {
    if (isSwipingRef === nextSwiping) {
      return
    }
    isSwipingRef = nextSwiping
    setIsSwiping(nextSwiping)
    onSwipingChange?.(nextSwiping)
  }

  function resolveSwipeThreshold(direction: SwipeDirection | undefined) {
    if (!direction) {
      return
    }
    const element = getElement()
    if (!element || !swipeThresholdFn) {
      return
    }
    const value = swipeThresholdFn({ element, direction })
    swipeThreshold = Math.max(0, value)
  }

  function updateSwipeProgress(progress: number, details?: SwipeDismissProgressDetails) {
    const nextProgress = Number.isFinite(progress) ? clamp(progress, 0, 1) : 0
    const progressChanged = nextProgress !== swipeProgress
    let detailsChanged = false

    if (details) {
      detailsChanged =
        !lastProgressDetails ||
        lastProgressDetails.deltaX !== details.deltaX ||
        lastProgressDetails.deltaY !== details.deltaY ||
        lastProgressDetails.direction !== details.direction
    }

    if (!progressChanged && !detailsChanged) {
      return
    }

    swipeProgress = nextProgress
    if (details) {
      lastProgressDetails = details
    } else if (progressChanged) {
      lastProgressDetails = null
    }
    onProgress?.(nextProgress, details)
  }

  function syncDragStyles(swiping: boolean) {
    const element = getElement()
    if (!trackDrag || !element) {
      if (!swiping) {
        dragStyleSnapshot = null
      }
      return
    }

    const style = element.style
    if (swiping) {
      if (!dragStyleSnapshot) {
        dragStyleSnapshot = [style.transition, style.transform]
      }
      style.transition = 'none'
    } else if (dragStyleSnapshot) {
      ;[style.transition, style.transform] = dragStyleSnapshot
      dragStyleSnapshot = null
    }

    const deltaX = dragOffset.x - initialTransform.x
    const deltaY = dragOffset.y - initialTransform.y

    if (swiping) {
      style.transform = getDragTransform(dragOffset, initialTransform.scale)
    }

    style.setProperty(movementCssVars.x, `${deltaX}px`)
    style.setProperty(movementCssVars.y, `${deltaY}px`)
  }

  function recordDragSample(offset: { x: number; y: number }, timeStamp: number | null) {
    if (timeStamp === null) {
      return
    }

    if (lastDragSample && timeStamp > lastDragSample.time) {
      const stationary =
        Math.abs(offset.x - lastDragSample.x) < MIN_VELOCITY_SAMPLE_DISTANCE &&
        Math.abs(offset.y - lastDragSample.y) < MIN_VELOCITY_SAMPLE_DISTANCE
      const skipSample = stationary && !hasStationarySample
      hasStationarySample = stationary
      if (skipSample) {
        return
      }

      const durationMs = Math.max(timeStamp - lastDragSample.time, MIN_RELEASE_VELOCITY_DURATION_MS)
      lastDragVelocity = {
        x: (offset.x - lastDragSample.x) / durationMs,
        y: (offset.y - lastDragSample.y) / durationMs,
      }
    }

    lastDragSample = { x: offset.x, y: offset.y, time: timeStamp }
  }

  function reset() {
    setCurrentSwipeDirection(undefined)
    setSwiping(false)
    setDragDismissed(false)
    updateSwipeProgress(0)

    swipeThreshold = swipeThresholdDefault
    swipeThresholdFn = null
    dragStartPos = { x: 0, y: 0 }
    dragOffset = { x: 0, y: 0 }
    initialTransform = { x: 0, y: 0, scale: 1 }
    intendedSwipeDirection = undefined
    maxSwipeDisplacement = 0
    cancelledSwipe = false
    swipeCancelBaseline = { x: 0, y: 0 }
    isFirstPointerMove = false
    lastMovePos = null
    pendingSwipe = false
    pendingSwipeStartPos = null
    pendingSwipeStartTime = null
    gesture = undefined
    sawPrimaryButtonsOnMove = false
    elementSize = { width: 0, height: 0 }
    swipeStartTime = null
    lastDragSample = null
    hasStationarySample = false
    lastDragVelocity = { x: 0, y: 0 }
    lastProgressDetails = null
    syncDragStyles(false)
  }

  function getTargetAtPoint(position: { x: number; y: number }, event: Event): HTMLElement | null {
    const root = getElement()?.getRootNode()
    const elementAtPoint = getElementAtPoint(root, position.x, position.y)
    const target = elementAtPoint ?? getEventTarget(event)
    return isElement(target) ? (target as HTMLElement) : null
  }

  function clearPendingSwipeStartState() {
    pendingSwipe = false
    pendingSwipeStartPos = null
    pendingSwipeStartTime = null
  }

  function resetPendingSwipeState() {
    clearPendingSwipeStartState()
    gesture = undefined
    lastMovePos = null
  }

  function startSwipeAtPosition(
    event: PointerEvent | TouchEvent,
    position: { x: number; y: number },
  ): boolean {
    const touchLike = isTouchLikeEvent(event)
    const target = getTargetAtPoint(position, event)

    const isInteractiveElement = closestComposed(target, DEFAULT_IGNORE_SELECTOR)
    if (isInteractiveElement && (!touchLike || ignoreSelectorWhenTouch)) {
      return false
    }

    const element = getElement()
    if (!touchLike && ignoreScrollableAncestors && element && target) {
      if (findScrollableAncestor(target, element, getScrollAxis()) !== null) {
        return false
      }
    }

    cancelledSwipe = false
    intendedSwipeDirection = undefined
    maxSwipeDisplacement = 0

    dragStartPos = position
    swipeStartTime = getValidTimeStamp(event.timeStamp)
    lastDragSample = null
    hasStationarySample = false
    lastDragVelocity = { x: 0, y: 0 }
    swipeCancelBaseline = position
    lastMovePos = position
    swipeThreshold = swipeThresholdDefault
    swipeThresholdFn = typeof swipeThresholdProp === 'function' ? swipeThresholdProp : null

    if (element) {
      elementSize = { width: element.offsetWidth, height: element.offsetHeight }
      resolveSwipeThreshold(getPrimaryDirection())
      const transform = getElementTransform(element)

      initialTransform = transform
      dragOffset = { x: transform.x, y: transform.y }
      recordDragSample({ x: transform.x, y: transform.y }, swipeStartTime)

      if (!('touches' in event)) {
        safelyChangePointerCapture(element, event.pointerId, 'setPointerCapture')
      }
    }

    onSwipeStart?.(event)

    setSwiping(true)
    isFirstPointerMove = true
    updateSwipeProgress(0)
    syncDragStyles(true)

    return true
  }

  function cancelSwipeInteraction(event: PointerEvent | TouchEvent) {
    resetPendingSwipeState()

    if (!isSwipingRef) {
      return
    }

    setSwiping(false)

    dragOffset = { x: initialTransform.x, y: initialTransform.y }
    setCurrentSwipeDirection(undefined)
    sawPrimaryButtonsOnMove = false
    syncDragStyles(false)

    const element = getElement()
    if (element && 'pointerId' in event) {
      safelyChangePointerCapture(element, event.pointerId, 'releasePointerCapture')
    }

    updateSwipeProgress(0, {
      deltaX: 0,
      deltaY: 0,
      direction: undefined,
    })

    onCancel?.(event)
  }

  function handleStart(event: PointerEvent | TouchEvent) {
    if (!enabled()) {
      return
    }

    if (event.defaultPrevented) {
      return
    }

    if (!('touches' in event) && event.button !== 0) {
      return
    }

    const startPos = getPrimaryPointerPosition(event)
    if (!startPos) {
      return
    }

    pendingSwipe = true
    pendingSwipeStartPos = startPos
    pendingSwipeStartTime = getValidTimeStamp(event.timeStamp)
    gesture = undefined
    sawPrimaryButtonsOnMove = !('touches' in event)

    if ('touches' in event) {
      const target = getEventTarget(event)
      const root = ownerDocument(getElement()).body
      const axis = getScrollAxis()
      const cross = axis === 'vertical' ? 'horizontal' : 'vertical'
      const selector = `[${BASE_UI_SWIPE_IGNORE_ATTRIBUTE}="${cross === 'vertical' ? 'y' : 'x'}"]`
      const crossTarget =
        findScrollableAncestor(target, root, cross) ??
        closestComposed(getTargetAtPoint(startPos, event), selector)
      gesture = {
        startX: startPos.x,
        startY: startPos.y,
        lastX: startPos.x,
        lastY: startPos.y,
        scrollTarget: findScrollableAncestor(target, root, axis),
        axisOwner: crossTarget ? 'pending' : 'swipe',
        allowSwipe: false,
      }
      if (gesture.scrollTarget || crossTarget) {
        return
      }
    }
    const allowedToStart = canStart
      ? canStart(startPos, {
          nativeEvent: event,
          direction: getPrimaryDirection(),
        })
      : true
    if (!allowedToStart) {
      return
    }

    if (startSwipeAtPosition(event, startPos)) {
      clearPendingSwipeStartState()
    }
  }

  function handleMoveCore(
    event: PointerEvent | TouchEvent,
    position: { x: number; y: number },
    movement: { x: number; y: number },
  ) {
    if (!enabled() || !isSwipingRef) {
      return
    }

    if (!('touches' in event) && event.cancelable) {
      event.preventDefault()
    }

    if (isFirstPointerMove) {
      isFirstPointerMove = false
      if (trackDrag) {
        dragStartPos = position
        const moveTime = getValidTimeStamp(event.timeStamp)
        if (moveTime !== null) {
          swipeStartTime = moveTime
        }
        lastDragSample = null
        hasStationarySample = false
      }
    }

    swipeCancelBaseline = updateSwipeCancelBaseline(swipeCancelBaseline, position, movement)

    const deltaX = position.x - dragStartPos.x
    const deltaY = position.y - dragStartPos.y
    const cancelDeltaY = position.y - swipeCancelBaseline.y
    const cancelDeltaX = position.x - swipeCancelBaseline.x

    const dirs = getDirections()
    const hasHorizontal = dirs.includes('left') || dirs.includes('right')
    const hasVertical = dirs.includes('up') || dirs.includes('down')

    if (!intendedSwipeDirection) {
      let candidate: SwipeDirection
      if (Math.abs(deltaX) >= Math.abs(deltaY)) {
        candidate = deltaX > 0 ? 'right' : 'left'
      } else {
        candidate = deltaY > 0 ? 'down' : 'up'
      }
      if (dirs.includes(candidate)) {
        intendedSwipeDirection = candidate
        maxSwipeDisplacement = getDisplacement(candidate, deltaX, deltaY)
        setCurrentSwipeDirection(candidate)
        resolveSwipeThreshold(candidate)
      }
    } else {
      const direction = intendedSwipeDirection
      const currentDisplacement = getDisplacement(direction, cancelDeltaX, cancelDeltaY)
      if (currentDisplacement > swipeThreshold) {
        cancelledSwipe = false
        setCurrentSwipeDirection(direction)
      } else if (shouldCancelReverseSwipe(dirs, maxSwipeDisplacement, currentDisplacement)) {
        cancelledSwipe = true
      }
    }

    const dampedDelta = applyDirectionalDamping(deltaX, deltaY, dirs)
    let newOffsetX = initialTransform.x
    let newOffsetY = initialTransform.y

    if (hasHorizontal) {
      newOffsetX += dampedDelta.x
    }
    if (hasVertical) {
      newOffsetY += dampedDelta.y
    }

    const offsetChanged = newOffsetX !== dragOffset.x || newOffsetY !== dragOffset.y
    dragOffset = { x: newOffsetX, y: newOffsetY }
    if (offsetChanged) {
      syncDragStyles(true)
    }

    recordDragSample({ x: newOffsetX, y: newOffsetY }, getValidTimeStamp(event.timeStamp))
    const dragDeltaX = newOffsetX - initialTransform.x
    const dragDeltaY = newOffsetY - initialTransform.y
    const progressDetails: SwipeDismissProgressDetails = {
      deltaX: dragDeltaX,
      deltaY: dragDeltaY,
      direction: intendedSwipeDirection,
    }

    let progress = 0
    const progressDirection = getPrimaryDirection() ?? intendedSwipeDirection
    if (progressDirection) {
      const size =
        progressDirection === 'left' || progressDirection === 'right'
          ? elementSize.width
          : elementSize.height
      const scale = initialTransform.scale || 1
      const progressDisplacement = getDisplacement(progressDirection, dragDeltaX, dragDeltaY)
      if (size > 0 && scale > 0 && progressDisplacement > 0) {
        progress = progressDisplacement / (size * scale)
      }
    }

    updateSwipeProgress(progress, progressDetails)
  }

  function handleEnd(event: PointerEvent | TouchEvent) {
    if (!enabled()) {
      return
    }

    const deltaX = dragOffset.x - initialTransform.x
    const deltaY = dragOffset.y - initialTransform.y
    const progressDetails: SwipeDismissProgressDetails = {
      deltaX,
      deltaY,
      direction: intendedSwipeDirection,
    }

    if (!isSwipingRef) {
      resetPendingSwipeState()
      updateSwipeProgress(0, progressDetails)
      return
    }

    setSwiping(false)
    resetPendingSwipeState()
    sawPrimaryButtonsOnMove = false

    const element = getElement()
    if (element && !('touches' in event)) {
      safelyChangePointerCapture(element, event.pointerId, 'releasePointerCapture')
    }

    const startTime = swipeStartTime
    const endTime = getValidTimeStamp(event.timeStamp)
    const durationMs =
      startTime !== null && endTime !== null && endTime > startTime ? endTime - startTime : 0
    const velocityDurationMs = durationMs > 0 ? Math.max(durationMs, MIN_VELOCITY_DURATION_MS) : 0
    const velocityX = velocityDurationMs > 0 ? deltaX / velocityDurationMs : 0
    const velocityY = velocityDurationMs > 0 ? deltaY / velocityDurationMs : 0

    let releaseVelocityX = lastDragVelocity.x
    let releaseVelocityY = lastDragVelocity.y
    if (lastDragSample && endTime !== null && endTime >= lastDragSample.time) {
      const ageMs = endTime - lastDragSample.time
      if (ageMs <= MAX_RELEASE_VELOCITY_AGE_MS) {
        const sampleDurationMs = Math.max(ageMs, MIN_RELEASE_VELOCITY_DURATION_MS)
        const deltaFromLastSampleX = dragOffset.x - lastDragSample.x
        const deltaFromLastSampleY = dragOffset.y - lastDragSample.y
        const sampleVelocityX = deltaFromLastSampleX / sampleDurationMs
        const sampleVelocityY = deltaFromLastSampleY / sampleDurationMs
        if (Math.abs(deltaFromLastSampleX) >= MIN_VELOCITY_SAMPLE_DISTANCE) {
          releaseVelocityX = sampleVelocityX
        }
        if (Math.abs(deltaFromLastSampleY) >= MIN_VELOCITY_SAMPLE_DISTANCE) {
          releaseVelocityY = sampleVelocityY
        }
      } else {
        releaseVelocityX = 0
        releaseVelocityY = 0
      }
    }

    const releaseDecision = onRelease?.({
      event,
      direction: intendedSwipeDirection,
      deltaX,
      deltaY,
      velocityX,
      velocityY,
      releaseVelocityX,
      releaseVelocityY,
    })
    let dismissDirection: SwipeDirection | undefined

    if (releaseDecision !== undefined) {
      dismissDirection = releaseDecision === false ? undefined : releaseDecision
    } else if (!cancelledSwipe) {
      dismissDirection = getDismissDirection(getDirections(), deltaX, deltaY, swipeThreshold)
    }

    if (dismissDirection) {
      setCurrentSwipeDirection(dismissDirection)
      setDragDismissed(true)
      syncDragStyles(false)
      onDismiss?.(event, { direction: dismissDirection })
    } else {
      dragOffset = { x: initialTransform.x, y: initialTransform.y }
      setCurrentSwipeDirection(undefined)
      syncDragStyles(false)
      updateSwipeProgress(0, progressDetails)
    }
  }

  function handleMove(event: PointerEvent | TouchEvent) {
    const currentPos = getPrimaryPointerPosition(event)
    if (!currentPos) {
      return
    }

    let endAfterMove = false

    if (!('touches' in event)) {
      const hasPrimaryButton = hasPrimaryMouseButton(event.buttons)
      if (hasPrimaryButton) {
        sawPrimaryButtonsOnMove = true
      }

      if (event.buttons !== 0 && !hasPrimaryButton) {
        cancelSwipeInteraction(event)
        return
      }

      if (event.buttons === 0 && sawPrimaryButtonsOnMove) {
        if (!isSwipingRef) {
          handleEnd(event)
          return
        }
        endAfterMove = true
      }
    }

    if (!isSwipingRef && pendingSwipe) {
      if (!isTouchLikeEvent(event) && event.defaultPrevented) {
        resetPendingSwipeState()
        return
      }

      const allowedToStart = canStart
        ? canStart(currentPos, {
            nativeEvent: event,
            direction: getPrimaryDirection(),
          })
        : true

      if (allowedToStart) {
        const pendingStartPos = pendingSwipeStartPos
        const pendingStartTime = pendingSwipeStartTime
        if (startSwipeAtPosition(event, currentPos)) {
          clearPendingSwipeStartState()
          if (pendingStartPos && gesture && (gesture.scrollTarget || !trackDrag)) {
            dragStartPos = pendingStartPos
            swipeCancelBaseline = pendingStartPos
            lastMovePos = pendingStartPos
            isFirstPointerMove = false
            if (!trackDrag && pendingStartTime !== null) {
              swipeStartTime = pendingStartTime
              lastDragSample = {
                x: initialTransform.x,
                y: initialTransform.y,
                time: pendingStartTime,
              }
            }
          }
        }
      }
    }

    const movement =
      lastMovePos === null
        ? { x: 0, y: 0 }
        : { x: currentPos.x - lastMovePos.x, y: currentPos.y - lastMovePos.y }

    lastMovePos = currentPos
    handleMoveCore(event, currentPos, movement)

    if (endAfterMove && !('touches' in event)) {
      handleEnd(event)
    }
  }

  // Both viewport and swipe area use the target at touchstart. A later move may
  // already be outside the scroller or even outside the drawer.
  function moveTouch(event: TouchEvent, claim: boolean) {
    const touch = event.touches[0]
    if (!gesture || !touch || event.touches.length !== 1 || !enabled()) {
      return
    }
    const axis = getScrollAxis()
    const vertical = axis === 'vertical'
    const committed = claim && !event.cancelable
    gesture.axisOwner = attributeTouchAxis(gesture, touch, vertical, committed)
    const dx = touch.clientX - gesture.lastX
    const dy = touch.clientY - gesture.lastY
    gesture.lastX = touch.clientX
    gesture.lastY = touch.clientY
    if (gesture.axisOwner !== 'swipe') {
      return
    }
    const target = gesture.scrollTarget
    const blocked = target && getScrollMetrics(target, axis).max <= 0
    if (target && !blocked && !gesture.allowSwipe) {
      const dirs = options.scrollEdgeDirections?.() ?? getDirections()
      gesture.allowSwipe =
        !committed &&
        dirs.some(
          (dir) => getDisplacement(dir, dx, dy) > 0 && isAtSwipeStartEdge(target, axis, dir),
        )
      if (!gesture.allowSwipe) {
        return
      }
    }
    if (claim) {
      if (event.cancelable) {
        event.preventDefault()
      }
      event.stopPropagation()
    }
    if (!blocked) {
      handleMove(event)
    }
  }

  function getDragStyles(): JSX.CSSProperties {
    const swiping = isSwipingRef
    const deltaX = dragOffset.x - initialTransform.x
    const deltaY = dragOffset.y - initialTransform.y

    if (!swiping && deltaX === 0 && deltaY === 0 && !dragDismissed()) {
      return {
        [movementCssVars.x]: '0px',
        [movementCssVars.y]: '0px',
      } as JSX.CSSProperties
    }

    return {
      transition: swiping ? 'none' : undefined,
      transform: swiping ? getDragTransform(dragOffset, initialTransform.scale) : undefined,
      [movementCssVars.x]: `${deltaX}px`,
      [movementCssVars.y]: `${deltaY}px`,
    } as JSX.CSSProperties
  }

  return {
    swiping: isSwiping,
    swipeDirection: currentSwipeDirection,
    dragDismissed,
    onPointerDown: (e) => {
      if (enabled()) {
        handleStart(e)
      }
    },
    onPointerMove: (e) => {
      if (enabled()) {
        handleMove(e)
      }
    },
    onPointerUp: (e) => {
      if (enabled()) {
        handleEnd(e)
      }
    },
    onPointerCancel: (e) => {
      if (enabled()) {
        cancelSwipeInteraction(e)
      }
    },
    onTouchStart: (e) => {
      if (enabled()) {
        handleStart(e)
      }
    },
    onTouchMove: (e) => moveTouch(e, false),
    onTouchEnd: (e) => {
      if (enabled()) {
        handleEnd(e)
      }
    },
    onTouchCancel: (e) => {
      if (enabled()) {
        cancelSwipeInteraction(e)
      }
    },
    moveNative: (e) => moveTouch(e, true),
    getDragStyles,
    reset,
  }
}

const AXIS_LOCK_SLOP = 6
const AXIS_LOCK_BIAS = 2
type TouchAxisOwner = 'pending' | 'native' | 'swipe'
interface TouchGesture {
  startX: number
  startY: number
  lastX: number
  lastY: number
  scrollTarget: HTMLElement | null
  axisOwner: TouchAxisOwner
  allowSwipe: boolean
}
function getScrollMetrics(scrollTarget: HTMLElement, axis: ScrollAxis) {
  if (axis === 'vertical') {
    const max = Math.max(0, scrollTarget.scrollHeight - scrollTarget.clientHeight)
    return { offset: scrollTarget.scrollTop, max }
  }

  const max = Math.max(0, scrollTarget.scrollWidth - scrollTarget.clientWidth)
  return { offset: scrollTarget.scrollLeft, max }
}

const SCROLL_EDGE_TOLERANCE = 1

function isAtSwipeStartEdge(
  scrollTarget: HTMLElement,
  axis: ScrollAxis,
  direction: SwipeDirection,
): boolean {
  const { offset, max } = getScrollMetrics(scrollTarget, axis)
  const style = scrollTarget.ownerDocument.defaultView?.getComputedStyle(scrollTarget)
  const isFlexContainer = style?.display === 'flex' || style?.display === 'inline-flex'
  if (axis === 'horizontal') {
    const isRtl = style?.direction === 'rtl'
    const isRowReverse = isFlexContainer && style?.flexDirection === 'row-reverse'
    const originOnRight = isRtl !== isRowReverse
    const normalizedOffset = originOnRight ? -offset : offset
    // At fractional zoom, the far edge can fall just under 2px short of the rounded range.
    // Round up before allowing 1px of error, but never count the origin as the far edge.
    return direction === (originOnRight ? 'left' : 'right')
      ? normalizedOffset <= 0
      : normalizedOffset > 0 && max - Math.ceil(normalizedOffset) <= SCROLL_EDGE_TOLERANCE
  }

  const dismissFromStartEdge = direction === 'down'
  const isColumnReverse = isFlexContainer && style?.flexDirection === 'column-reverse'
  if (isColumnReverse) {
    return dismissFromStartEdge
      ? offset <= -max + SCROLL_EDGE_TOLERANCE
      : offset >= -SCROLL_EDGE_TOLERANCE
  }
  return dismissFromStartEdge
    ? offset <= SCROLL_EDGE_TOLERANCE
    : offset >= max - SCROLL_EDGE_TOLERANCE
}

/**
 * Attributes a touch over a cross-axis gesture target (a native scroll, or an element marked with
 * the cross-axis `data-base-ui-swipe-ignore` value) to the swipe axis or the cross axis.
 * Stays `pending` while neither axis has passed the slop.
 */
function attributeTouchAxis(
  gesture: TouchGesture,
  touch: Touch,
  isVerticalSwipeAxis: boolean,
  committedToNativeScroll: boolean,
): TouchAxisOwner {
  // Attribution happens once per gesture. Re-arbitrating after the swipe axis has won would let
  // the slop checks below fire mid-drag (the slop is measured from the touch origin, which is never
  // re-baselined), freezing the element and dropping `preventDefault()`.
  if (gesture.axisOwner !== 'pending') {
    return gesture.axisOwner
  }

  // Claiming a gesture the browser has already committed to a native scroll would drag the element
  // alongside the scrolling content.
  if (committedToNativeScroll) {
    return 'native'
  }

  const deltaX = Math.abs(touch.clientX - gesture.startX)
  const deltaY = Math.abs(touch.clientY - gesture.startY)
  const swipeAxisDelta = isVerticalSwipeAxis ? deltaY : deltaX
  const crossAxisDelta = isVerticalSwipeAxis ? deltaX : deltaY

  if (crossAxisDelta >= AXIS_LOCK_SLOP && crossAxisDelta > swipeAxisDelta + AXIS_LOCK_BIAS) {
    return 'native'
  }

  // Until either axis passes the slop, the move is left alone: on iOS, `preventDefault()` on the
  // first cancelable touchmove cancels native scrolling for the entire gesture, which would lock a
  // cross-axis scroll that only passes the slop on a later move.
  return swipeAxisDelta >= AXIS_LOCK_SLOP ? 'swipe' : 'pending'
}
