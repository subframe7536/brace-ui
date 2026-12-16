import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { useDialogPortalContext } from '../../dialog/portal/DialogPortalContext'
import { useDialogContext } from '../../dialog/root/DialogRootContext'
import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { attachEventListener } from '../../internals/event-listener'
import { composeHandlers } from '../../internals/events'
import { createOverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import { containsComposed, getActiveElement, isElement } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import * as DrawerBackdropCssVars from '../backdrop/DrawerBackdropCssVars'
import { DRAWER_CONTENT_ATTRIBUTE } from '../content/drawerContentAttribute'
import * as DrawerPopupCssVars from '../popup/DrawerPopupCssVars'
import * as DrawerPopupDataAttributes from '../popup/DrawerPopupDataAttributes'
import { useDrawerProviderContext } from '../provider/DrawerProviderContext'
import type { DrawerRootSnapPointChangeEventDetails } from '../root/DrawerRoot'
import { DrawerViewportSwipeProvider, useDrawerRootContext } from '../root/DrawerRootContext'
import { closestSnapPointIndex, getSnapPointSwipeMovement } from '../root/useDrawerSnapPoints'
import type { ResolvedDrawerSnapPoint } from '../root/useDrawerSnapPoints'
import {
  BASE_UI_SWIPE_IGNORE_ATTRIBUTE,
  BASE_UI_SWIPE_IGNORE_SELECTOR,
  DRAWER_SWIPE_REASON,
  clamp,
  closestComposed,
  createSwipeDismiss,
  getDisplacement,
  getElementAtPoint,
  getEventTarget,
  ownerDocument,
} from '../utils/swipe-dismiss'
import type {
  ScrollAxis,
  SwipeDirection,
  SwipeDismissProgressDetails,
} from '../utils/swipe-dismiss'
import { useDrawerVirtualKeyboardContext } from '../virtual-keyboard-provider/DrawerVirtualKeyboardContext'

const MIN_SWIPE_THRESHOLD = 10
const FAST_SWIPE_VELOCITY = 0.5
const SNAP_VELOCITY_THRESHOLD = 0.5
const SNAP_VELOCITY_MULTIPLIER = 300
const MAX_SNAP_VELOCITY = 4
const MIN_SWIPE_RELEASE_VELOCITY = 0.2
const MAX_SWIPE_RELEASE_VELOCITY = 4
const MIN_SWIPE_RELEASE_DURATION_MS = 80
const MAX_SWIPE_RELEASE_DURATION_MS = 360
const MIN_SWIPE_RELEASE_SCALAR = 0.1
const MAX_SWIPE_RELEASE_SCALAR = 1
const DRAWER_CONTENT_SELECTOR = `[${DRAWER_CONTENT_ATTRIBUTE}]`
const AXIS_SWIPE_IGNORE_SELECTORS: Record<ScrollAxis, string> = {
  horizontal: `[${BASE_UI_SWIPE_IGNORE_ATTRIBUTE}="x"]`,
  vertical: `[${BASE_UI_SWIPE_IGNORE_ATTRIBUTE}="y"]`,
}

export interface DrawerViewportState extends Record<string, unknown> {
  /**
   * Whether the drawer is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether the drawer is nested within another drawer.
   */
  nested: boolean
  /**
   * Whether the drawer has nested drawers open.
   */
  nestedDialogOpen: boolean
}

export interface DrawerViewportProps extends BaseUIComponentProps<'div', DrawerViewportState> {}

/**
 * A positioning container for the drawer popup that can be made scrollable.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerViewport(props: DrawerViewportProps): JSX.Element {
  const ctx = useDialogContext()
  const drawerCtx = useDrawerRootContext()
  useDialogPortalContext()
  const providerContext = useDrawerProviderContext()
  const virtualKeyboard = useDrawerVirtualKeyboardContext()
  const {
    snapPoints,
    resolvedSnapPoints,
    activeSnapPoint,
    activeSnapPointOffset,
    setActiveSnapPoint,
    popupHeight,
  } = drawerCtx.snapPointsController

  const [swipeRelease, setSwipeRelease] = createSignal<number | null>(null)

  const viewportRef = createElementSetterRef(drawerCtx.setViewportElement)
  const dialogViewportRef = createElementSetterRef(ctx.setViewportElement, ctx.viewportElement)

  const visualStateStore = providerContext?.visualStateStore
  const nestedDrawerOpen = createMemo(() => drawerCtx.nestedChannel.openCount() > 0)
  const scrollAxis = createMemo<ScrollAxis>(() => {
    const dir = drawerCtx.swipeDirection()
    return dir === 'left' || dir === 'right' ? 'horizontal' : 'vertical'
  })
  const isVerticalScrollAxis = () => scrollAxis() === 'vertical'
  const crossScrollAxis = (): ScrollAxis => (isVerticalScrollAxis() ? 'horizontal' : 'vertical')

  let pendingSwipeCloseSnapPoint: ReturnType<typeof activeSnapPoint> | undefined
  let controlledDismissFrameId: number | null = null
  let swipingRef = false
  let nestedSwipeActive = false
  let lastPointerType = ''
  let ignoreNextTouchStartFromPen = false
  let trackingTouch = false
  let startedInPopup = false

  const snapPointRange = createMemo(() => {
    const points = snapPoints()
    const resolved = resolvedSnapPoints()
    const dir = drawerCtx.swipeDirection()
    if (!points || points.length < 2 || resolved.length < 2 || (dir !== 'down' && dir !== 'up')) {
      return null
    }

    const offsets = resolved.map((point) => point.offset).sort((a, b) => a - b)
    const minOffset = offsets[0] ?? 0
    const nextOffset = offsets[1] ?? minOffset
    const range = nextOffset - minOffset

    return { minOffset, range }
  })

  const snapPointProgress = createMemo(() => {
    const range = snapPointRange()
    const offset = activeSnapPointOffset()
    if (!range || offset === null || range.range <= 0) {
      return null
    }

    return clamp((offset - range.minOffset) / range.range, 0, 1)
  })

  const swipeDirections = createMemo<Array<SwipeDirection>>(() => {
    const points = snapPoints()
    const dir = drawerCtx.swipeDirection()
    if (points && points.length > 0 && (dir === 'down' || dir === 'up')) {
      return dir === 'down' ? ['down', 'up'] : ['up', 'down']
    }
    return [dir]
  })

  function setSwipeDismissed(dismissed: boolean) {
    untrack(ctx.popupElement)?.toggleAttribute(DrawerPopupDataAttributes.swipeDismiss, dismissed)
    untrack(ctx.backdropElement)?.toggleAttribute(DrawerPopupDataAttributes.swipeDismiss, dismissed)
  }

  function clearSwipeRelease() {
    setSwipeDismissed(false)
    untrack(ctx.popupElement)?.removeAttribute(DrawerPopupDataAttributes.endingStyle)
    setSwipeRelease(null)
  }

  createEffect(
    () => ({ backdrop: ctx.backdropElement(), release: swipeRelease() }),
    ({ backdrop, release }) => {
      backdrop?.style.setProperty(DrawerPopupCssVars.swipeStrength, `${release ?? 1}`)
    },
  )

  function finishNestedSwipe() {
    if (!nestedSwipeActive) {
      return
    }
    nestedSwipeActive = false
    drawerCtx.nestedChannel.parent?.reportSwiping(false)
  }

  function applySwipeProgress(
    resolvedProgress: number,
    shouldTrackProgress: boolean,
    notifyParent: boolean,
  ) {
    const isOpen = untrack(ctx.open)
    const isNested = untrack(drawerCtx.nested)
    const frontmost = untrack(drawerCtx.frontmostHeight)
    const isActive = isOpen && !isNested && shouldTrackProgress
    const swipeProgress = isActive ? resolvedProgress : 0
    const nestedSwipeProgress = isOpen && shouldTrackProgress ? resolvedProgress : 0

    if (notifyParent && drawerCtx.nestedChannel.parent) {
      drawerCtx.nestedChannel.parent.reportSwipeProgress(nestedSwipeProgress)
      if (nestedSwipeProgress <= 0) {
        finishNestedSwipe()
      }
    }

    visualStateStore?.set({
      swipeProgress,
      frontmostHeight: swipeProgress > 0 ? frontmost : 0,
    })

    const backdropElement = untrack(ctx.backdropElement)
    if (!backdropElement) {
      return
    }

    const showProgress = isActive && swipeProgress > 0
    backdropElement.style.setProperty(
      DrawerBackdropCssVars.swipeProgress,
      showProgress ? `${swipeProgress}` : '0',
    )
    if (showProgress && frontmost > 0) {
      backdropElement.style.setProperty(DrawerPopupCssVars.height, `${frontmost}px`)
    } else {
      backdropElement.style.removeProperty(DrawerPopupCssVars.height)
    }
  }

  function resolveSwipeRelease(
    popupElement: HTMLElement,
    direction: SwipeDirection,
    deltaX: number,
    deltaY: number,
    velocityX: number,
    velocityY: number,
    releaseVelocityX: number,
    releaseVelocityY: number,
  ): number | null {
    const size = getBaseSwipeSize(popupElement, direction)
    if (size <= 0) {
      return null
    }

    const points = untrack(snapPoints)
    const snapPointBaseOffset =
      (direction === 'down' || direction === 'up') && points && points.length > 0
        ? (untrack(activeSnapPointOffset) ?? 0)
        : 0
    const translationAlongDirection =
      snapPointBaseOffset + getDisplacement(direction, deltaX, deltaY)
    const remainingDistance = Math.max(0, size - translationAlongDirection)
    if (remainingDistance <= 0) {
      return null
    }

    const releaseVelocity = getDisplacement(direction, releaseVelocityX, releaseVelocityY)
    const directionalVelocity =
      Math.abs(releaseVelocity) > 0
        ? releaseVelocity
        : getDisplacement(direction, velocityX, velocityY)
    if (directionalVelocity <= MIN_SWIPE_RELEASE_VELOCITY) {
      return null
    }

    const clampedVelocity = clamp(
      directionalVelocity,
      MIN_SWIPE_RELEASE_VELOCITY,
      MAX_SWIPE_RELEASE_VELOCITY,
    )
    const durationMs = clamp(
      remainingDistance / clampedVelocity,
      MIN_SWIPE_RELEASE_DURATION_MS,
      MAX_SWIPE_RELEASE_DURATION_MS,
    )
    const normalizedDuration =
      (durationMs - MIN_SWIPE_RELEASE_DURATION_MS) /
      (MAX_SWIPE_RELEASE_DURATION_MS - MIN_SWIPE_RELEASE_DURATION_MS)
    return (
      MIN_SWIPE_RELEASE_SCALAR +
      normalizedDuration * (MAX_SWIPE_RELEASE_SCALAR - MIN_SWIPE_RELEASE_SCALAR)
    )
  }

  function updateNestedSwipeActive(details?: SwipeDismissProgressDetails) {
    if (nestedSwipeActive || !details) {
      return
    }
    const direction = details.direction ?? untrack(drawerCtx.swipeDirection)
    const delta = getDisplacement(direction, details.deltaX, details.deltaY)
    if (Math.abs(delta) < MIN_SWIPE_THRESHOLD) {
      return
    }
    nestedSwipeActive = true
    drawerCtx.nestedChannel.parent?.reportSwiping(true)
  }

  const settleInPlace = (): false => {
    applySwipeProgress(0, true, true)
    clearSwipeRelease()
    return false
  }

  const swipe = createSwipeDismiss({
    enabled: () => untrack(ctx.mounted) && !untrack(nestedDrawerOpen),
    directions: () => untrack(swipeDirections),
    scrollEdgeDirections: () => [untrack(drawerCtx.swipeDirection)],
    element: () => untrack(ctx.popupElement),
    ignoreSelectorWhenTouch: false,
    ignoreScrollableAncestors: true,
    movementCssVars: {
      x: DrawerPopupCssVars.swipeMovementX,
      y: DrawerPopupCssVars.swipeMovementY,
    },
    onSwipeStart(event) {
      if ('touches' in event || event.pointerType === 'touch') {
        return
      }

      const popupElement = untrack(ctx.popupElement)
      const doc = ownerDocument(popupElement)
      const selection = doc.getSelection?.()
      if (!selection || selection.isCollapsed || !popupElement) {
        return
      }

      const anchorElement = isElement(selection.anchorNode)
        ? selection.anchorNode
        : selection.anchorNode?.parentElement
      const focusElement = isElement(selection.focusNode)
        ? selection.focusNode
        : selection.focusNode?.parentElement

      if (
        (!anchorElement || !containsComposed(popupElement, anchorElement)) &&
        (!focusElement || !containsComposed(popupElement, focusElement))
      ) {
        return
      }

      selection.removeAllRanges()
    },
    onSwipingChange(swiping) {
      swipingRef = swiping
      setBackdropSwipingAttribute(untrack(ctx.backdropElement), swiping)

      if (!swiping && !drawerCtx.nestedChannel.parent) {
        finishNestedSwipe()
      }
    },
    swipeThreshold({ element, direction }) {
      return getBaseSwipeThreshold(element, direction)
    },
    canStart(position, details) {
      const popupElement = untrack(ctx.popupElement)
      if (!popupElement) {
        return false
      }

      const nativeEvent = details.nativeEvent
      const touchLike = 'touches' in nativeEvent || nativeEvent.pointerType === 'touch'

      const doc = popupElement.ownerDocument
      const elementAtPoint = getElementAtPoint(popupElement.getRootNode(), position.x, position.y)
      if (
        (!touchLike || !startedInPopup) &&
        elementAtPoint &&
        !containsComposed(popupElement, elementAtPoint)
      ) {
        return false
      }

      if (touchLike && shouldIgnoreSwipeForTextSelection(doc, popupElement)) {
        return false
      }

      return true
    },
    onProgress(progress, details) {
      const swiping = swipingRef

      if (swiping) {
        updateNestedSwipeActive(details)
      }

      const points = untrack(snapPoints)
      const dir = untrack(drawerCtx.swipeDirection)
      const activeOffset = untrack(activeSnapPointOffset)
      const hasSnapPoints = Boolean(points && points.length > 0)
      if (swiping && dir === 'down' && hasSnapPoints && details) {
        const popupElement = untrack(ctx.popupElement)
        if (popupElement) {
          popupElement.style.removeProperty('transform')
          popupElement.style.setProperty(
            DrawerPopupCssVars.swipeMovementY,
            `${getSnapPointSwipeMovement(activeOffset ?? 0, details.deltaY)}px`,
          )
        }
      }

      let resolvedProgress = progress
      const range = untrack(snapPointRange)
      const pHeight = untrack(popupHeight)
      if (range && pHeight > 0 && range.range > 0) {
        const baseOffset = activeOffset ?? range.minOffset
        const offsetToProgress = (nextOffset: number) =>
          clamp((nextOffset - range.minOffset) / range.range, 0, 1)

        if (swiping && details && Number.isFinite(details.deltaY)) {
          resolvedProgress = offsetToProgress(clamp(baseOffset + details.deltaY, 0, pHeight))
        } else {
          const spProgress = untrack(snapPointProgress)
          if (spProgress !== null) {
            resolvedProgress = spProgress
          }
        }
      }

      if (!swiping) {
        drawerCtx.nestedChannel.parent?.reportSwipeProgress(0)
        finishNestedSwipe()
      }

      applySwipeProgress(resolvedProgress, true, swiping)
    },
    onRelease({
      event,
      deltaX,
      deltaY,
      direction,
      velocityX,
      velocityY,
      releaseVelocityX,
      releaseVelocityY,
    }) {
      const popupElement = untrack(ctx.popupElement)
      if (!popupElement) {
        clearSwipeRelease()
        return undefined
      }

      function startSwipeRelease(resolvedDirection: SwipeDirection) {
        finishNestedSwipe()
        setSwipeDismissed(true)

        popupElement!.style.removeProperty('transition')
        popupElement!.setAttribute(DrawerPopupDataAttributes.endingStyle, '')
        setSwipeRelease(
          resolveSwipeRelease(
            popupElement!,
            resolvedDirection,
            deltaX,
            deltaY,
            velocityX,
            velocityY,
            releaseVelocityX,
            releaseVelocityY,
          ),
        )
      }

      const points = untrack(snapPoints)
      const dir = untrack(drawerCtx.swipeDirection)

      if (!points || points.length === 0) {
        if (!direction) {
          clearSwipeRelease()
          return undefined
        }

        const directionalDelta = getDisplacement(direction, deltaX, deltaY)
        if (directionalDelta <= 0) {
          clearSwipeRelease()
          return false
        }

        if (getDisplacement(direction, velocityX, velocityY) >= FAST_SWIPE_VELOCITY) {
          startSwipeRelease(direction)
          return direction
        }

        const shouldClose = directionalDelta > getBaseSwipeThreshold(popupElement, direction)
        if (shouldClose) {
          startSwipeRelease(direction)
        } else {
          clearSwipeRelease()
        }
        return shouldClose ? direction : false
      }

      if (dir !== 'down' && dir !== 'up') {
        clearSwipeRelease()
        return undefined
      }

      const pHeight = untrack(popupHeight)
      if (!pHeight) {
        clearSwipeRelease()
        return false
      }

      const resolved = untrack(resolvedSnapPoints)
      if (resolved.length === 0) {
        clearSwipeRelease()
        return undefined
      }

      const dragDelta = dir === 'down' ? deltaY : -deltaY
      const dragDirection = Math.sign(dragDelta)
      const releaseDirectionalVelocity = dir === 'down' ? releaseVelocityY : -releaseVelocityY
      const fallbackDirectionalVelocity = dir === 'down' ? velocityY : -velocityY
      let resolvedDirectionalVelocity = releaseDirectionalVelocity
      if (dragDirection !== 0 && Math.abs(dragDelta) >= MIN_SWIPE_THRESHOLD) {
        const velocityDirection = Math.sign(resolvedDirectionalVelocity)
        if (velocityDirection !== 0 && velocityDirection !== dragDirection) {
          resolvedDirectionalVelocity = fallbackDirectionalVelocity
        }
      }

      const currentOffset = untrack(activeSnapPointOffset) ?? 0
      const dragTargetOffset = clamp(currentOffset + dragDelta, 0, pHeight)
      const velocityOffset =
        Math.abs(resolvedDirectionalVelocity) >= SNAP_VELOCITY_THRESHOLD
          ? clamp(resolvedDirectionalVelocity, -MAX_SNAP_VELOCITY, MAX_SNAP_VELOCITY) *
            SNAP_VELOCITY_MULTIPLIER
          : 0
      const sequential = untrack(drawerCtx.snapToSequentialPoints)
      const targetOffset = sequential
        ? dragTargetOffset
        : clamp(dragTargetOffset + velocityOffset, 0, pHeight)
      const snapPointEventDetails = createChangeEventDetails(
        DRAWER_SWIPE_REASON,
        event,
      ) as DrawerRootSnapPointChangeEventDetails

      const settleOnSnapPoint = (snapPoint: ResolvedDrawerSnapPoint): false => {
        setActiveSnapPoint(snapPoint.value, snapPointEventDetails)
        return settleInPlace()
      }

      const closeFromSnapPoints = (fallbackSnapPoint: ResolvedDrawerSnapPoint) => {
        if (!direction) {
          return settleOnSnapPoint(fallbackSnapPoint)
        }
        setActiveSnapPoint(null, snapPointEventDetails)
        if (snapPointEventDetails.isCanceled) {
          return settleInPlace()
        }
        pendingSwipeCloseSnapPoint = untrack(activeSnapPoint)
        startSwipeRelease(dir)
        return dir
      }

      if (sequential) {
        const orderedSnapPoints = [...resolved].sort(
          (first, second) => first.offset - second.offset,
        )
        const orderedOffsets = orderedSnapPoints.map((point) => point.offset)
        const currentIndex = closestSnapPointIndex(orderedOffsets, currentOffset)
        let targetSnapPoint = orderedSnapPoints[closestSnapPointIndex(orderedOffsets, targetOffset)]

        const velocityDirection = Math.sign(resolvedDirectionalVelocity)
        const shouldAdvance =
          dragDirection !== 0 &&
          velocityDirection !== 0 &&
          velocityDirection === dragDirection &&
          Math.abs(resolvedDirectionalVelocity) >= SNAP_VELOCITY_THRESHOLD
        let effectiveTargetOffset = targetOffset

        if (shouldAdvance) {
          const adjacentIndex = clamp(currentIndex + dragDirection, 0, orderedSnapPoints.length - 1)
          if (adjacentIndex !== currentIndex) {
            const adjacentPoint = orderedSnapPoints[adjacentIndex]
            if (adjacentPoint) {
              const shouldForceAdjacent =
                dragDirection > 0
                  ? targetOffset < adjacentPoint.offset
                  : targetOffset > adjacentPoint.offset
              if (shouldForceAdjacent) {
                targetSnapPoint = adjacentPoint
                effectiveTargetOffset = adjacentPoint.offset
              }
            }
          } else if (dragDirection > 0 && targetSnapPoint) {
            return closeFromSnapPoints(targetSnapPoint)
          }
        }

        if (!targetSnapPoint) {
          return settleInPlace()
        }

        const closeDistance = Math.abs(effectiveTargetOffset - pHeight)
        const snapDistance = Math.abs(effectiveTargetOffset - targetSnapPoint.offset)
        if (closeDistance < snapDistance) {
          return closeFromSnapPoints(targetSnapPoint)
        }

        return settleOnSnapPoint(targetSnapPoint)
      }

      const closestSnapPoint =
        resolved[
          closestSnapPointIndex(
            resolved.map((point) => point.offset),
            targetOffset,
          )
        ]

      if (!closestSnapPoint) {
        return settleInPlace()
      }

      if (resolvedDirectionalVelocity >= FAST_SWIPE_VELOCITY && dragDelta > 0) {
        return closeFromSnapPoints(closestSnapPoint)
      }

      const closeDistance = Math.abs(targetOffset - pHeight)
      if (closeDistance < Math.abs(targetOffset - closestSnapPoint.offset)) {
        return closeFromSnapPoints(closestSnapPoint)
      }

      return settleOnSnapPoint(closestSnapPoint)
    },
    onDismiss(event) {
      visualStateStore?.set({ swipeProgress: 0, frontmostHeight: 0 })

      const backdropElement = untrack(ctx.backdropElement)
      if (backdropElement) {
        backdropElement.style.setProperty(DrawerBackdropCssVars.swipeProgress, '0')
        backdropElement.style.removeProperty(DrawerPopupCssVars.height)
      }

      const dismissEventDetails = createOverlayChangeEventDetails(DRAWER_SWIPE_REASON, event)
      ctx.setOpen(false, dismissEventDetails as unknown as Parameters<typeof ctx.setOpen>[1])

      if (dismissEventDetails.isCanceled) {
        if (pendingSwipeCloseSnapPoint !== undefined) {
          setActiveSnapPoint(
            pendingSwipeCloseSnapPoint,
            createChangeEventDetails(
              DRAWER_SWIPE_REASON,
              event,
            ) as DrawerRootSnapPointChangeEventDetails,
          )
        }

        pendingSwipeCloseSnapPoint = undefined
        swipe.reset()
        clearSwipeRelease()
        return
      }

      if (untrack(ctx.open)) {
        const savedEvent = event
        if (controlledDismissFrameId !== null) {
          cancelAnimationFrame(controlledDismissFrameId)
        }
        controlledDismissFrameId = requestAnimationFrame(() => {
          controlledDismissFrameId = null
          if (untrack(ctx.open)) {
            if (pendingSwipeCloseSnapPoint !== undefined) {
              setActiveSnapPoint(
                pendingSwipeCloseSnapPoint,
                createChangeEventDetails(
                  DRAWER_SWIPE_REASON,
                  savedEvent,
                ) as DrawerRootSnapPointChangeEventDetails,
              )
            }
            pendingSwipeCloseSnapPoint = undefined
            clearSwipeRelease()
            swipe.reset()
          } else {
            pendingSwipeCloseSnapPoint = undefined
          }
        })
        return
      }

      pendingSwipeCloseSnapPoint = undefined
      setSwipeDismissed(true)
    },
  })

  const viewportSwipe = {
    swiping: swipe.swiping,
    getDragStyles: swipe.getDragStyles,
    swipeStrength: swipeRelease,
  }

  // Non-passive document touchmove listener for scroll arbitration while open
  createEffect(
    () => ({
      rootElement: drawerCtx.viewportElement() ?? ctx.popupElement(),
      isOpen: ctx.open(),
      isMounted: ctx.mounted(),
      nestedOpen: nestedDrawerOpen(),
    }),
    ({ rootElement, isOpen, isMounted, nestedOpen }) => {
      if (!rootElement || !isOpen || !isMounted) {
        return
      }

      const doc = ownerDocument(rootElement)
      function handleNativeTouchMove(event: TouchEvent) {
        virtualKeyboard?.onTouchMove(event)
        if (trackingTouch && !nestedOpen && !shouldIgnoreSwipeForTextSelection(doc, rootElement!)) {
          swipe.moveNative(event)
        }
      }

      return attachEventListener(doc, 'touchmove', handleNativeTouchMove, {
        passive: false,
        capture: true,
      })
    },
  )

  // Sync snap point progress when not actively swiping
  createEffect(
    () => ({
      range: snapPointRange(),
      isSwiping: swipe.swiping(),
      isOpen: ctx.open(),
      isNested: drawerCtx.nested(),
      progress: snapPointProgress(),
      frontmost: drawerCtx.frontmostHeight(),
    }),
    ({ range, isSwiping, isOpen, isNested, progress }) => {
      if (!range || isSwiping) {
        return
      }
      applySwipeProgress(!isOpen || isNested ? 0 : (progress ?? 0), true, false)
    },
  )

  // Clear parent nested swipe progress when closing or unmounting
  createEffect(ctx.open, (isOpen) => {
    const parentChannel = drawerCtx.nestedChannel.parent
    if (!parentChannel) {
      return
    }
    if (!isOpen) {
      parentChannel.reportSwipeProgress(0)
    }
    return () => {
      parentChannel.reportSwipeProgress(0)
    }
  })

  // Reset swipe state when opening (unless driven by SwipeArea)
  createEffect(ctx.open, (isOpen) => {
    if (isOpen) {
      if (!drawerCtx.isSwipeAreaActive()) {
        swipe.reset()
      }
      clearSwipeRelease()
    }
  })

  // Cleanup on unmount
  createEffect(
    () => ctx.backdropElement(),
    (backdrop) => {
      return () => {
        if (controlledDismissFrameId !== null) {
          cancelAnimationFrame(controlledDismissFrameId)
          controlledDismissFrameId = null
        }
        visualStateStore?.set({ swipeProgress: 0, frontmostHeight: 0 })
        setBackdropSwipingAttribute(backdrop, false)
        const currentBackdrop = untrack(ctx.backdropElement)
        if (currentBackdrop !== backdrop) {
          setBackdropSwipingAttribute(currentBackdrop, false)
        }
        finishNestedSwipe()
      }
    },
  )

  function resetTouchSwipeState() {
    trackingTouch = false
    startedInPopup = false
  }

  function resetTouchTrackingState() {
    resetTouchSwipeState()
    lastPointerType = ''
    ignoreNextTouchStartFromPen = false
  }

  function handlePointerEnd(event: PointerEvent): boolean {
    lastPointerType = ''
    return event.pointerType !== 'touch'
  }

  const state: DrawerViewportState = {
    get open() {
      return ctx.open()
    },
    get transitionStatus() {
      return ctx.transitionStatus()
    },
    get nested() {
      return drawerCtx.nested()
    },
    get nestedDialogOpen() {
      return nestedDrawerOpen()
    },
  }

  const rest = omit(
    props,
    'ref',
    'children',
    'onPointerDown',
    'onPointerMove',
    'onPointerUp',
    'onPointerCancel',
    'onTouchStart',
    'onTouchEnd',
    'onTouchCancel',
  )

  return (
    <Render
      defaultTag="div"
      state={state}
      role="presentation"
      hidden={!ctx.mounted() ? true : undefined}
      {...ctx.transition.dataAttrs}
      data-nested={drawerCtx.nested()}
      {...rest}
      ref={[props.ref, viewportRef, dialogViewportRef]}
      onPointerDown={composeHandlers(props.onPointerDown, (event) => {
        if (!event.composedPath().includes(event.currentTarget)) {
          return
        }
        lastPointerType = event.pointerType
        ignoreNextTouchStartFromPen = event.pointerType === 'pen'

        if (!untrack(ctx.open) || !untrack(ctx.mounted) || untrack(nestedDrawerOpen)) {
          return
        }

        const currentTarget = event.currentTarget as HTMLElement
        const elementAtPoint =
          getElementAtPoint(currentTarget.getRootNode(), event.clientX, event.clientY) ??
          (getEventTarget(event) instanceof Element ? (getEventTarget(event) as Element) : null)

        if (isSwipeIgnoredTarget(elementAtPoint) || isDrawerContentTarget(elementAtPoint)) {
          return
        }

        if (event.pointerType === 'touch') {
          return
        }

        swipe.onPointerDown(event)
      })}
      onPointerMove={composeHandlers(props.onPointerMove, (event) => {
        if (event.pointerType === 'touch') {
          return
        }
        swipe.onPointerMove(event)
      })}
      onPointerUp={composeHandlers(props.onPointerUp, (event) => {
        if (handlePointerEnd(event)) {
          swipe.onPointerUp(event)
        }
      })}
      onPointerCancel={composeHandlers(props.onPointerCancel, (event) => {
        if (handlePointerEnd(event)) {
          swipe.onPointerCancel(event)
        }
      })}
      onTouchStart={composeHandlers(props.onTouchStart, (event) => {
        const startedFromPenPointerDown = lastPointerType === 'pen' && ignoreNextTouchStartFromPen
        if (startedFromPenPointerDown) {
          ignoreNextTouchStartFromPen = false
          resetTouchSwipeState()
          return
        }

        if (!untrack(ctx.open) || !untrack(ctx.mounted) || untrack(nestedDrawerOpen)) {
          resetTouchSwipeState()
          return
        }

        const touch = event.touches[0]
        if (!touch) {
          return
        }

        const rootElement = event.currentTarget as HTMLElement
        if (isEventOnRangeInput(event)) {
          resetTouchSwipeState()
          return
        }

        const elementAtPoint =
          getElementAtPoint(rootElement.getRootNode(), touch.clientX, touch.clientY) ??
          (getEventTarget(event) instanceof Element ? (getEventTarget(event) as Element) : null)
        const eventTarget = getEventTarget(event)
        const target = isElement(eventTarget) ? eventTarget : rootElement
        if (!containsComposed(rootElement, target)) {
          resetTouchSwipeState()
          return
        }

        virtualKeyboard?.onTouchStart(event)

        const crossAxis = untrack(crossScrollAxis)
        if (
          closestComposed(
            elementAtPoint,
            `${BASE_UI_SWIPE_IGNORE_SELECTOR}:not(${AXIS_SWIPE_IGNORE_SELECTORS[crossAxis]})`,
          )
        ) {
          resetTouchSwipeState()
          return
        }
        trackingTouch = true
        const popup = untrack(ctx.popupElement)
        startedInPopup = Boolean(popup && elementAtPoint && containsComposed(popup, elementAtPoint))
        swipe.onTouchStart(event)
      })}
      onTouchEnd={composeHandlers(props.onTouchEnd, (event) => {
        virtualKeyboard?.onTouchEnd(event)
        resetTouchTrackingState()
        swipe.onTouchEnd(event)
      })}
      onTouchCancel={composeHandlers(props.onTouchCancel, (event) => {
        virtualKeyboard?.onTouchCancel()
        resetTouchTrackingState()
        swipe.onTouchCancel(event)
      })}
    >
      <DrawerViewportSwipeProvider value={viewportSwipe}>
        {props.children}
      </DrawerViewportSwipeProvider>
    </Render>
  )
}

export namespace DrawerViewport {
  export type Props = DrawerViewportProps
  export type State = DrawerViewportState
}

function setBackdropSwipingAttribute(backdropElement: HTMLElement | undefined, swiping: boolean) {
  backdropElement?.toggleAttribute(DrawerPopupDataAttributes.swiping, swiping)
}

function isSwipeIgnoredTarget(target: Element | null): boolean {
  return Boolean(closestComposed(target, BASE_UI_SWIPE_IGNORE_SELECTOR))
}

function isDrawerContentTarget(target: Element | null): boolean {
  return Boolean(closestComposed(target, DRAWER_CONTENT_SELECTOR))
}

function getBaseSwipeSize(element: HTMLElement, direction: SwipeDirection): number {
  return direction === 'left' || direction === 'right' ? element.offsetWidth : element.offsetHeight
}

function getBaseSwipeThreshold(element: HTMLElement, direction: SwipeDirection): number {
  return Math.max(getBaseSwipeSize(element, direction) * 0.5, MIN_SWIPE_THRESHOLD)
}

function isRangeInput(target: EventTarget | null): target is HTMLInputElement {
  return (
    isElement(target) && target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'range'
  )
}

function isEventOnRangeInput(event: TouchEvent): boolean {
  return event.composedPath().some((pathTarget) => isRangeInput(pathTarget))
}

function isTextSelectionControl(target: Element): target is HTMLInputElement | HTMLTextAreaElement {
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'
}

function hasExpandedSelectionWithinTarget(selection: Selection, target: Element): boolean {
  const anchorElement = isElement(selection.anchorNode)
    ? selection.anchorNode
    : selection.anchorNode?.parentElement
  const focusElement = isElement(selection.focusNode)
    ? selection.focusNode
    : selection.focusNode?.parentElement

  return (
    selection.containsNode(target, true) ||
    Boolean(anchorElement && containsComposed(target, anchorElement)) ||
    Boolean(focusElement && containsComposed(target, focusElement))
  )
}

function shouldIgnoreSwipeForTextSelection(doc: Document, rootElement: HTMLElement): boolean {
  const activeEl = getActiveElement(doc)
  if (activeEl && containsComposed(rootElement, activeEl) && isTextSelectionControl(activeEl)) {
    const { selectionStart, selectionEnd } = activeEl
    if (
      selectionStart !== undefined &&
      selectionStart !== null &&
      selectionEnd !== undefined &&
      selectionEnd !== null &&
      selectionStart < selectionEnd
    ) {
      return true
    }
  }

  const selection = doc.getSelection?.()
  if (!selection || selection.isCollapsed) {
    return false
  }

  return hasExpandedSelectionWithinTarget(selection, rootElement)
}
