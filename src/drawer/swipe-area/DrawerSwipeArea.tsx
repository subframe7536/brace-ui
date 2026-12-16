import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { useDialogContext } from '../../dialog/root/DialogRootContext'
import { composeHandlers } from '../../internals/events'
import { createOverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import * as DrawerBackdropCssVars from '../backdrop/DrawerBackdropCssVars'
import * as DrawerPopupCssVars from '../popup/DrawerPopupCssVars'
import * as DrawerPopupDataAttributes from '../popup/DrawerPopupDataAttributes'
import { useDrawerProviderContext } from '../provider/DrawerProviderContext'
import { useDrawerRootContext } from '../root/DrawerRootContext'
import type { DrawerSwipeDirection } from '../root/DrawerRootContext'
import {
  DRAWER_SWIPE_REASON,
  clamp,
  createSwipeDismiss,
  getDisplacement,
  getElementTransform,
  ownerDocument,
} from '../utils/swipe-dismiss'
import type { SwipeDirection } from '../utils/swipe-dismiss'

const DEFAULT_SWIPE_OPEN_RATIO = 0.5
const MIN_SWIPE_START_DISTANCE = 1
const VELOCITY_THRESHOLD = 0.1
const FALLBACK_SWIPE_OPEN_THRESHOLD = 40

const oppositeSwipeDirection: Record<DrawerSwipeDirection, DrawerSwipeDirection> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
}

function resolveTouchAction(direction: DrawerSwipeDirection): string {
  return direction === 'left' || direction === 'right' ? 'pan-y' : 'pan-x'
}

export interface DrawerSwipeAreaState extends Record<string, unknown> {
  /**
   * Whether the drawer is currently open.
   */
  open: boolean
  /**
   * Whether the swipe area is currently being swiped.
   */
  swiping: boolean
  /**
   * The swipe direction that opens the drawer.
   */
  swipeDirection: SwipeDirection
  /**
   * Whether the swipe area is disabled.
   */
  disabled: boolean
}

export interface DrawerSwipeAreaProps extends BaseUIComponentProps<'div', DrawerSwipeAreaState> {
  /**
   * Whether the swipe area is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The swipe direction that opens the drawer.
   * Defaults to the opposite of `Drawer.Root` `swipeDirection`.
   */
  swipeDirection?: DrawerSwipeDirection | undefined
}

/**
 * An invisible area that listens for swipe gestures to open the drawer.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerSwipeArea(props: DrawerSwipeAreaProps): JSX.Element {
  const ctx = useDialogContext()
  const drawerCtx = useDrawerRootContext()
  const providerContext = useDrawerProviderContext()

  const [el, setEl] = createSignal<HTMLElement>()
  const [swipeActive, setSwipeActive] = createSignal(false)

  const swipeAreaId = createId(() => props.id, 'drawer-swipe-area')
  const disabled = () => Boolean(props.disabled)
  const resolvedSwipeDirection = createMemo<DrawerSwipeDirection>(
    () => props.swipeDirection ?? oppositeSwipeDirection[drawerCtx.swipeDirection()],
  )
  const dismissDirection = createMemo<DrawerSwipeDirection>(
    () => oppositeSwipeDirection[resolvedSwipeDirection()],
  )
  const enabled = createMemo(() => !disabled() && (!ctx.open() || swipeActive()))

  let swipeStartEvent: PointerEvent | TouchEvent | null = null
  let openedBySwipe = false
  const dragDelta = { x: 0, y: 0 }
  let closedOffset: number | null = null
  let appliedSwipeStyles = false
  let swipePopupElement: HTMLElement | null = null
  let swipeBackdropElement: HTMLElement | null = null
  let popupTransition: string | null = null
  let releaseGuardCleanup: (() => void) | undefined

  // Register swipe area as a trigger
  createEffect(swipeAreaId, (id) => {
    return ctx.registerTrigger({
      id,
      element: () => el(),
      payload: () => undefined,
    })
  })

  function resetDragDelta() {
    dragDelta.x = 0
    dragDelta.y = 0
  }

  function disableDismissForSwipe() {
    releaseGuardCleanup?.()
    drawerCtx.setOutsidePressEnabled(false)
  }

  function enableDismissAfterRelease() {
    releaseGuardCleanup?.()

    const doc = ownerDocument(untrack(el))

    function restore(event?: MouseEvent) {
      if (event?.type === 'click' && event.detail !== 0) {
        return
      }

      releaseGuardCleanup = undefined
      doc.removeEventListener('pointerdown', restore, true)
      doc.removeEventListener('click', restore, true)
      drawerCtx.setOutsidePressEnabled(true)
    }

    releaseGuardCleanup = restore
    doc.addEventListener('pointerdown', restore, true)
    doc.addEventListener('click', restore, true)
  }

  function getPopupSize(popupElement: HTMLElement): number | null {
    const dismissDir = untrack(dismissDirection)
    const isHorizontal = dismissDir === 'left' || dismissDir === 'right'
    const size = isHorizontal ? popupElement.offsetWidth : popupElement.offsetHeight
    return size <= 0 ? null : size
  }

  function resolvePopupSize(): number | null {
    const popupElement = untrack(ctx.popupElement)
    return popupElement ? getPopupSize(popupElement) : null
  }

  function resolveClosedOffset(popupElement: HTMLElement): number | null {
    const offset = getPopupSize(popupElement)
    if (offset === undefined || offset === null) {
      return null
    }

    const dismissDir = untrack(dismissDirection)
    const isHorizontal = dismissDir === 'left' || dismissDir === 'right'
    const transform = getElementTransform(popupElement)
    const transformOffset = isHorizontal ? transform.x : transform.y
    if (Number.isFinite(transformOffset) && Math.abs(transformOffset) > 0.5) {
      return Math.min(offset, Math.abs(transformOffset))
    }

    return offset
  }

  function resolveSwipeOpenThreshold(): number {
    const popupSize = resolvePopupSize()
    if (popupSize === undefined || popupSize === null) {
      return FALLBACK_SWIPE_OPEN_THRESHOLD
    }
    return popupSize * DEFAULT_SWIPE_OPEN_RATIO
  }

  function applySwipeMovement() {
    const popupElement = untrack(ctx.popupElement)
    if (!popupElement) {
      return
    }

    if (!untrack(ctx.open) || !untrack(ctx.mounted)) {
      return
    }

    if (closedOffset === undefined || closedOffset === null) {
      closedOffset = resolveClosedOffset(popupElement)
    }

    if (closedOffset === null) {
      return
    }

    const openDir = untrack(resolvedSwipeDirection)
    const dismissDir = untrack(dismissDirection)
    const frontmost = untrack(drawerCtx.frontmostHeight)

    const displacement = getDisplacement(openDir, dragDelta.x, dragDelta.y)
    const clampedDisplacement = Math.max(0, displacement)
    const dampedDisplacement =
      clampedDisplacement > closedOffset
        ? closedOffset + Math.sqrt(clampedDisplacement - closedOffset)
        : clampedDisplacement
    const remaining = closedOffset - dampedDisplacement
    const directionSign = dismissDir === 'left' || dismissDir === 'up' ? -1 : 1
    const movement = remaining * directionSign
    const isHorizontal = dismissDir === 'left' || dismissDir === 'right'
    const movementX = isHorizontal ? movement : 0
    const movementY = isHorizontal ? 0 : movement
    const openProgress = clamp(clampedDisplacement / closedOffset, 0, 1)
    const backdropProgress = clamp(1 - openProgress, 0, 1)

    popupElement.style.setProperty(DrawerPopupCssVars.swipeMovementX, `${movementX}px`)
    popupElement.style.setProperty(DrawerPopupCssVars.swipeMovementY, `${movementY}px`)
    popupElement.setAttribute(DrawerPopupDataAttributes.swiping, '')
    swipePopupElement = popupElement
    if (popupTransition === null) {
      popupTransition = popupElement.style.transition
    }
    popupElement.style.transition = 'none'

    const backdropElement = untrack(ctx.backdropElement)
    if (backdropElement) {
      backdropElement.setAttribute(DrawerPopupDataAttributes.swiping, '')
      swipeBackdropElement = backdropElement
      backdropElement.style.setProperty(DrawerBackdropCssVars.swipeProgress, `${backdropProgress}`)
      if (openProgress > 0 && frontmost > 0) {
        backdropElement.style.setProperty(DrawerPopupCssVars.height, `${frontmost}px`)
      } else {
        backdropElement.style.removeProperty(DrawerPopupCssVars.height)
      }
    }

    providerContext?.visualStateStore.set({
      swipeProgress: openProgress,
      frontmostHeight: openProgress > 0 ? frontmost : 0,
    })
    appliedSwipeStyles = true
    drawerCtx.setSwipeAreaActive(true)
  }

  function clearSwipeStyles() {
    if (swipePopupElement) {
      swipePopupElement.style.removeProperty(DrawerPopupCssVars.swipeMovementX)
      swipePopupElement.style.removeProperty(DrawerPopupCssVars.swipeMovementY)
      swipePopupElement.removeAttribute(DrawerPopupDataAttributes.swiping)

      if (popupTransition !== null) {
        swipePopupElement.style.transition = popupTransition
        popupTransition = null
      }
    }

    if (swipeBackdropElement) {
      swipeBackdropElement.removeAttribute(DrawerPopupDataAttributes.swiping)
      swipeBackdropElement.style.setProperty(DrawerBackdropCssVars.swipeProgress, '0')
      swipeBackdropElement.style.removeProperty(DrawerPopupCssVars.height)
    }

    providerContext?.visualStateStore.set({ swipeProgress: 0, frontmostHeight: 0 })
    appliedSwipeStyles = false
    swipePopupElement = null
    swipeBackdropElement = null
    drawerCtx.setSwipeAreaActive(false)
  }

  function openDrawer(event?: PointerEvent | TouchEvent) {
    openedBySwipe = true
    drawerCtx.setSwipeAreaActive(true)
    const details = createOverlayChangeEventDetails(DRAWER_SWIPE_REASON, event, untrack(el))
    ctx.setOpen(true, details as unknown as Parameters<typeof ctx.setOpen>[1])
  }

  function closeDrawer(event?: PointerEvent | TouchEvent) {
    const details = createOverlayChangeEventDetails(DRAWER_SWIPE_REASON, event, untrack(el))
    ctx.setOpen(false, details as unknown as Parameters<typeof ctx.setOpen>[1])
  }

  function resetSwipeInteractionState() {
    swipeStartEvent = null
    openedBySwipe = false
    closedOffset = null
    setSwipeActive(false)
  }

  function finishSwipeInteraction() {
    resetSwipeInteractionState()
    enableDismissAfterRelease()
    resetDragDelta()
    clearSwipeStyles()
  }

  const swipe = createSwipeDismiss({
    enabled: () => untrack(enabled),
    directions: () => [untrack(resolvedSwipeDirection)],
    element: () => untrack(el),
    trackDrag: false,
    movementCssVars: {
      x: DrawerPopupCssVars.swipeMovementX,
      y: DrawerPopupCssVars.swipeMovementY,
    },
    onSwipeStart(event) {
      disableDismissForSwipe()
      swipeStartEvent = event
      openedBySwipe = false
      setSwipeActive(true)
      resetDragDelta()
    },
    onProgress(_progress, details) {
      if (!details || !swipeStartEvent) {
        return
      }

      dragDelta.x = details.deltaX
      dragDelta.y = details.deltaY

      const openDir = untrack(resolvedSwipeDirection)
      if (details.direction !== openDir) {
        return
      }

      const displacement = getDisplacement(openDir, details.deltaX, details.deltaY)
      if (!openedBySwipe && displacement < MIN_SWIPE_START_DISTANCE) {
        return
      }

      if (!openedBySwipe && !untrack(ctx.open)) {
        openDrawer(swipeStartEvent)
      }

      applySwipeMovement()
    },
    onRelease({ event, direction, deltaX, deltaY, releaseVelocityX, releaseVelocityY }) {
      const openDir = untrack(resolvedSwipeDirection)
      const displacement = getDisplacement(openDir, deltaX, deltaY)
      const releaseVelocity = getDisplacement(openDir, releaseVelocityX, releaseVelocityY)
      const threshold = resolveSwipeOpenThreshold()
      const hasEnoughDistance = displacement >= threshold
      const hasEnoughVelocity = releaseVelocity >= VELOCITY_THRESHOLD
      const shouldOpen =
        direction === openDir && (hasEnoughDistance || hasEnoughVelocity) && !untrack(disabled)

      if (shouldOpen) {
        if (!untrack(ctx.open)) {
          openDrawer(event)
        }
      } else if (openedBySwipe && untrack(ctx.open)) {
        closeDrawer(event)
      }

      finishSwipeInteraction()
      return false
    },
    onCancel: finishSwipeInteraction,
  })

  // Re-assert swipe styles when popup mounts mid-gesture
  createEffect(
    () => ({ active: swipeActive(), popup: ctx.popupElement(), isOpen: ctx.open() }),
    ({ active }) => {
      if (active && (appliedSwipeStyles || openedBySwipe)) {
        applySwipeMovement()
      }
    },
  )

  // Reset if disabled mid-gesture
  createEffect(
    () => ({ isDisabled: disabled(), isOpen: ctx.open() }),
    ({ isDisabled, isOpen }) => {
      if (isDisabled || (isOpen && !untrack(swipeActive))) {
        if (untrack(swipeActive)) {
          enableDismissAfterRelease()
        }
        swipe.reset()
        resetDragDelta()
        clearSwipeStyles()
        resetSwipeInteractionState()
      }
    },
  )

  // Cleanup on unmount
  onCleanup(() => {
    releaseGuardCleanup?.()
    drawerCtx.setOutsidePressEnabled(true)
  })

  const state: DrawerSwipeAreaState = {
    get open() {
      return ctx.open()
    },
    get swiping() {
      return swipe.swiping()
    },
    get swipeDirection() {
      return resolvedSwipeDirection()
    },
    get disabled() {
      return disabled()
    },
  }

  const baseStyle = (): JSX.CSSProperties => {
    const base: JSX.CSSProperties = {
      'pointer-events': !enabled() ? 'none' : undefined,
      'touch-action': resolveTouchAction(resolvedSwipeDirection()),
    }
    return {
      ...base,
    }
  }

  const rest = omit(
    props,
    'disabled',
    'swipeDirection',
    'ref',
    'id',
    'onPointerDown',
    'onPointerMove',
    'onPointerUp',
    'onPointerCancel',
    'onTouchStart',
    'onTouchMove',
    'onTouchEnd',
    'onTouchCancel',
  )

  return (
    <Render
      defaultTag="div"
      state={state}
      id={swipeAreaId()}
      role="presentation"
      aria-hidden="true"
      data-open={ctx.open()}
      data-closed={!ctx.open()}
      data-swiping={swipe.swiping()}
      data-swipe-direction={resolvedSwipeDirection()}
      data-disabled={disabled()}
      {...rest}
      ref={[props.ref, (node) => setEl(node)]}
      baseStyle={baseStyle()}
      onPointerDown={composeHandlers(props.onPointerDown, (event) => {
        if (!event.composedPath().includes(event.currentTarget)) {
          return
        }
        if (event.pointerType === 'touch') {
          return
        }
        swipe.onPointerDown(event)
        if (event.cancelable) {
          event.preventDefault()
        }
      })}
      onPointerMove={composeHandlers(props.onPointerMove, (event) => {
        if (event.pointerType === 'touch') {
          return
        }
        swipe.onPointerMove(event)
      })}
      onPointerUp={composeHandlers(props.onPointerUp, (event) => {
        if (event.pointerType === 'touch') {
          return
        }
        swipe.onPointerUp(event)
      })}
      onPointerCancel={composeHandlers(props.onPointerCancel, (event) => {
        if (event.pointerType === 'touch') {
          return
        }
        swipe.onPointerCancel(event)
      })}
      onTouchStart={composeHandlers(props.onTouchStart, (event) => {
        swipe.onTouchStart(event)
      })}
      onTouchMove={composeHandlers(props.onTouchMove, (event) => {
        swipe.onTouchMove(event)
      })}
      onTouchEnd={composeHandlers(props.onTouchEnd, (event) => {
        swipe.onTouchEnd(event)
      })}
      onTouchCancel={composeHandlers(props.onTouchCancel, (event) => {
        swipe.onTouchCancel(event)
      })}
    />
  )
}

export namespace DrawerSwipeArea {
  export type Props = DrawerSwipeAreaProps
  export type State = DrawerSwipeAreaState
}
