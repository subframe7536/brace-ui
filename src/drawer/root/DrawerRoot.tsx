import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, onSettled, untrack } from 'solid-js'

import { DialogRoot } from '../../dialog/root/DialogRoot'
import { useDialogContext } from '../../dialog/root/DialogRootContext'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { attachEventListener } from '../../internals/event-listener'
import { createOverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import { renderOverlayChildren } from '../../internals/overlay/root-state'
import { REASONS } from '../../internals/reasons'
import { hasDirectFunctionChildren } from '../../internals/utils'
import type { DrawerHandle } from '../handle'
import { useDrawerProviderContext } from '../provider/DrawerProviderContext'
import { isAndroid, ownerWindow } from '../utils/swipe-dismiss'
import type { DRAWER_SWIPE_REASON } from '../utils/swipe-dismiss'

import { DrawerRootProvider, useDrawerRootContext } from './DrawerRootContext'
import type {
  DrawerNestedChannel,
  DrawerRootContextValue,
  DrawerSnapPoint,
  DrawerSwipeDirection,
} from './DrawerRootContext'
import { createDrawerSnapPoints } from './useDrawerSnapPoints'

export interface DrawerRootState {}

export interface DrawerRootActions {
  unmount: () => void
  close: () => void
}

export type DrawerRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.closeWatcher
  | typeof REASONS.closePress
  | typeof REASONS.focusOut
  | typeof REASONS.imperativeAction
  | typeof DRAWER_SWIPE_REASON
  | typeof REASONS.none

export type DrawerRootChangeEventDetails = BaseUIChangeEventDetails<DrawerRootChangeEventReason> & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}

export type DrawerRootSnapPointChangeEventReason = DrawerRootChangeEventReason

export type DrawerRootSnapPointChangeEventDetails =
  BaseUIChangeEventDetails<DrawerRootSnapPointChangeEventReason>

export interface DrawerRootProps<Payload = unknown> {
  /**
   * Whether the drawer is currently open.
   */
  open?: boolean | undefined
  /**
   * Whether the drawer is initially open.
   *
   * To render a controlled drawer, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Determines if the drawer enters a modal state when open.
   * - `true`: user interaction is limited to just the drawer: focus is trapped, document page scroll is locked, and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the drawer, but document page scroll is not locked and pointer interactions outside of it remain enabled.
   * @default true
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether document scroll is prevented while the drawer is open.
   * Defaults to `true` when `modal` is `true`, and `false` otherwise.
   */
  preventScroll?: boolean | undefined
  /**
   * Event handler called when the drawer is opened or closed.
   */
  onOpenChange?: ((open: boolean, eventDetails: DrawerRootChangeEventDetails) => void) | undefined
  /**
   * Event handler called after any animations complete when the drawer is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Whether to prevent the drawer from closing on outside presses.
   * For non-modal drawers, this also prevents the drawer from closing when focus moves outside of it.
   * @default false
   */
  disablePointerDismissal?: boolean | undefined
  /**
   * A callback ref to imperative actions.
   * - `unmount`: Ends the closing phase of the drawer after an externally controlled closing animation finishes.
   * - `close`: Closes the drawer imperatively when called.
   */
  actionsRef?: ((actions: DrawerRootActions) => void) | undefined
  /**
   * A handle to associate the drawer with a trigger.
   * If specified, allows detached triggers to control the drawer's open state.
   * Can be created with the Drawer.createHandle() method.
   */
  handle?: DrawerHandle<Payload> | undefined
  /**
   * ID of the trigger that the drawer is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled drawer.
   * There's no need to specify this prop when the drawer is uncontrolled (that is, when the `open` prop is not set).
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that the drawer is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open drawer.
   */
  defaultTriggerId?: string | null | undefined
  /**
   * The content of the drawer, or a render function receiving `{ payload }`.
   */
  children?: JSX.Element | ((props: { payload: Payload | undefined }) => JSX.Element)
  /**
   * The swipe direction used to dismiss the drawer.
   * @default 'down'
   */
  swipeDirection?: DrawerSwipeDirection | undefined
  /**
   * Snap points used to position the drawer.
   * Use numbers between 0 and 1 to represent fractions of the viewport height,
   * numbers greater than 1 as pixel values, or strings in `px`/`rem` units
   * (for example, `'148px'` or `'30rem'`).
   */
  snapPoints?: Array<DrawerSnapPoint> | undefined
  /**
   * Disables velocity-based snap skipping so drag distance determines the next snap point.
   * @default false
   */
  snapToSequentialPoints?: boolean | undefined
  /**
   * The currently active snap point. Use with `onSnapPointChange` to control the snap point.
   */
  snapPoint?: DrawerSnapPoint | null | undefined
  /**
   * The initial snap point value when uncontrolled.
   */
  defaultSnapPoint?: DrawerSnapPoint | null | undefined
  /**
   * Callback fired when the snap point changes.
   */
  onSnapPointChange?:
    | ((
        snapPoint: DrawerSnapPoint | null,
        eventDetails: DrawerRootSnapPointChangeEventDetails,
      ) => void)
    | undefined
}

function DrawerProviderReporter(props: {
  parentDrawerCtx: DrawerRootContextValue | undefined
}): JSX.Element | null {
  const providerContext = useDrawerProviderContext()
  const dialogCtx = useDialogContext()
  const drawerCtx = useDrawerRootContext()

  const isTopmost = createMemo(() => drawerCtx.nestedChannel.openCount() === 0)

  // Re-measure snap points when mount/open changes so viewport layout is current.
  createEffect(
    () => [dialogCtx.mounted(), dialogCtx.open()] as const,
    () => {
      drawerCtx.snapPointsController.measureViewportHeight()
    },
  )

  // Register open state with Drawer.Provider
  createEffect(dialogCtx.open, (isOpen) => {
    providerContext?.setDrawerOpen(dialogCtx, isOpen)
  })

  if (providerContext) {
    onSettled(() => () => {
      providerContext.removeDrawer(dialogCtx)
    })
  }

  // Register nested open drawer count with parent Drawer.Root (distinct from plain Dialogs)
  createEffect(dialogCtx.open, (isOpen) => {
    if (!isOpen || !props.parentDrawerCtx) {
      return
    }
    return props.parentDrawerCtx.nestedChannel.registerOpen()
  })

  function handleCancel(event: Event) {
    if (!untrack(dialogCtx.open)) {
      return
    }

    const eventDetails = createOverlayChangeEventDetails(REASONS.closeWatcher, event)

    if (!event.cancelable) {
      eventDetails.cancel = () => {}
    }

    dialogCtx.setOpen(false, eventDetails as unknown as Parameters<typeof dialogCtx.setOpen>[1])

    if (eventDetails.isCanceled) {
      event.preventDefault()
    }
  }

  // CloseWatcher enables the Android back gesture (Chromium-only).
  createEffect(
    () => ({
      isOpen: dialogCtx.open(),
      topmost: isTopmost(),
      popupEl: dialogCtx.popupElement(),
    }),
    ({ isOpen, topmost, popupEl }) => {
      if (!isOpen || !topmost || !isAndroid()) {
        return
      }

      const win = ownerWindow(popupEl)
      const CloseWatcherCtor = (
        win as Window & {
          CloseWatcher?: (new () => EventTarget & { destroy: () => void }) | undefined
        }
      ).CloseWatcher

      if (!CloseWatcherCtor) {
        return
      }

      const closeWatcher = new CloseWatcherCtor()
      // Browsers without recent user activation skip `cancel` and dispatch only `close`.
      // Guard so a normal `cancel` followed by its paired `close` only notifies once.
      let cancelHandled = false
      const unsubscribeCancel = attachEventListener(closeWatcher, 'cancel', (event) => {
        cancelHandled = true
        handleCancel(event)
        if (event.defaultPrevented) {
          cancelHandled = false
        }
      })
      const unsubscribeClose = attachEventListener(closeWatcher, 'close', (event) => {
        if (cancelHandled) {
          cancelHandled = false
          return
        }
        handleCancel(event)
      })

      return () => {
        unsubscribeCancel()
        unsubscribeClose()
        closeWatcher.destroy()
      }
    },
  )

  return null
}

/**
 * Groups all parts of the drawer.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerRoot<Payload = unknown>(props: DrawerRootProps<Payload>): JSX.Element {
  const parentDrawerRootContext = useDrawerRootContext(true)

  const swipeDirection = createMemo<DrawerSwipeDirection>(() => props.swipeDirection ?? 'down')
  const snapToSequentialPoints = createMemo(() => props.snapToSequentialPoints ?? false)
  const snapPoints = createMemo(() => props.snapPoints)

  const [popupHeight, setPopupHeight] = createSignal(0)
  const [frontmostHeight, setFrontmostHeight] = createSignal(0)
  const [hasNestedDrawer, setHasNestedDrawer] = createSignal(false)
  const [nestedOpenDrawerCount, setNestedOpenDrawerCount] = createSignal(0)
  const [nestedSwiping, setNestedSwiping] = createSignal(false)
  const [viewportElement, setViewportElement] = createSignal<HTMLElement | undefined>(undefined)
  const [nestedSwipeProgress, setNestedSwipeProgress] = createSignal(0)

  const resolvedDefaultSnapPoint = createMemo<DrawerSnapPoint | null>(() =>
    props.defaultSnapPoint !== undefined ? props.defaultSnapPoint : (props.snapPoints?.[0] ?? null),
  )

  const [uncontrolledSnapPoint, setUncontrolledSnapPoint] = createSignal<DrawerSnapPoint | null>(
    untrack(resolvedDefaultSnapPoint),
  )
  const isSnapPointControlled = () => props.snapPoint !== undefined

  let isNestedDrawerOpen = false
  let swipeAreaActive = false
  let outsidePressEnabled = true

  function setActiveSnapPoint(
    nextSnapPoint: DrawerSnapPoint | null,
    eventDetails?: DrawerRootSnapPointChangeEventDetails,
  ) {
    const resolvedEventDetails =
      eventDetails ??
      (createChangeEventDetails(REASONS.none) as DrawerRootSnapPointChangeEventDetails)

    props.onSnapPointChange?.(nextSnapPoint, resolvedEventDetails)

    if (resolvedEventDetails.isCanceled) {
      return
    }

    if (!isSnapPointControlled()) {
      setUncontrolledSnapPoint(() => nextSnapPoint)
    }
  }

  const resolvedActiveSnapPoint = createMemo<DrawerSnapPoint | null>(() => {
    if (isSnapPointControlled()) {
      return props.snapPoint ?? null
    }

    const current = uncontrolledSnapPoint()
    const points = snapPoints()
    if (!points || points.length === 0) {
      return current
    }

    if (current === null || !points.some((point) => Object.is(point, current))) {
      return resolvedDefaultSnapPoint()
    }

    return current
  })

  function onPopupHeightChange(height: number) {
    setPopupHeight(height)

    if (!isNestedDrawerOpen) {
      setFrontmostHeight(height > 0 ? height : 0)
    }
  }

  const nestedChannel: DrawerNestedChannel = {
    hasNestedDrawer,
    openCount: nestedOpenDrawerCount,
    swiping: nestedSwiping,
    swipeProgress: nestedSwipeProgress,
    registerOpen: () => {
      setNestedOpenDrawerCount((count) => count + 1)
      const unregisterParent = parentDrawerRootContext?.nestedChannel.registerOpen()
      return () => {
        unregisterParent?.()
        setNestedOpenDrawerCount((count) => Math.max(0, count - 1))
      }
    },
    reportPresence: (present) => {
      setHasNestedDrawer(present)
    },
    reportFrontmostHeight: (height) => {
      if (height > 0) {
        isNestedDrawerOpen = true
        setFrontmostHeight(height)
        return
      }

      isNestedDrawerOpen = false
      const ownHeight = untrack(popupHeight)
      setFrontmostHeight(ownHeight > 0 ? ownHeight : 0)
    },
    reportSwiping: (swiping) => {
      setNestedSwiping(swiping)
      parentDrawerRootContext?.nestedChannel.reportSwiping(swiping)
    },
    reportSwipeProgress: (progress) => {
      setNestedSwipeProgress(Number.isFinite(progress) ? progress : 0)
      parentDrawerRootContext?.nestedChannel.reportSwipeProgress(progress)
    },
    parent: parentDrawerRootContext?.nestedChannel,
  }

  const snapPointsController = createDrawerSnapPoints({
    snapPoints,
    activeSnapPoint: resolvedActiveSnapPoint,
    setActiveSnapPoint,
    popupHeight,
    viewportElement,
  })

  let pendingSnapResetDetails: {
    reason: DrawerRootSnapPointChangeEventReason
    event: Event | undefined
    trigger: Element | undefined
  } | null = null

  function handleOpenChange(nextOpen: boolean, eventDetails: DrawerRootChangeEventDetails) {
    props.onOpenChange?.(nextOpen, eventDetails)

    if (eventDetails.isCanceled) {
      return
    }

    if (nextOpen) {
      pendingSnapResetDetails = null
      return
    }

    const points = untrack(snapPoints)
    if (points && points.length > 0) {
      pendingSnapResetDetails = {
        reason: eventDetails.reason,
        event: eventDetails.event,
        trigger: eventDetails.trigger,
      }
    } else {
      pendingSnapResetDetails = null
    }
  }

  function handleOpenChangeComplete(nextOpen: boolean) {
    if (nextOpen) {
      pendingSnapResetDetails = null
    } else if (pendingSnapResetDetails) {
      const pending = pendingSnapResetDetails
      pendingSnapResetDetails = null
      const points = untrack(snapPoints)
      if (points && points.length > 0) {
        setActiveSnapPoint(
          untrack(resolvedDefaultSnapPoint),
          createChangeEventDetails<DrawerRootSnapPointChangeEventReason>(
            pending.reason,
            pending.event,
            pending.trigger,
          ),
        )
      }
    }
    props.onOpenChangeComplete?.(nextOpen)
  }

  const contextValue: DrawerRootContextValue = {
    swipeDirection,
    isSwipeAreaActive: () => swipeAreaActive,
    setSwipeAreaActive: (active) => {
      swipeAreaActive = active
    },
    isOutsidePressEnabled: () => outsidePressEnabled,
    setOutsidePressEnabled: (enabled) => {
      outsidePressEnabled = enabled
    },
    snapToSequentialPoints,
    snapPoints,
    activeSnapPoint: resolvedActiveSnapPoint,
    setActiveSnapPoint,
    frontmostHeight,
    popupHeight,
    nested: () => parentDrawerRootContext !== undefined,
    onPopupHeightChange,
    nestedChannel,
    viewportElement,
    setViewportElement,
    snapPointsController,
  }

  const handleActionsRef = (actions: { close: () => void; unmount: () => void }) => {
    props.actionsRef?.({
      close: actions.close,
      unmount: actions.unmount,
    })
  }

  // Pass a render function to DialogRoot so DialogRoot never double-evaluates JSX children getters.
  const renderChildren = (payloadProps: { payload: Payload | undefined }): JSX.Element => (
    <>
      <DrawerProviderReporter parentDrawerCtx={parentDrawerRootContext} />
      {renderOverlayChildren(
        props.children,
        () => payloadProps.payload,
        true,
        hasDirectFunctionChildren(props),
      )}
    </>
  )

  return (
    <DrawerRootProvider value={contextValue}>
      <DialogRoot
        open={props.open}
        defaultOpen={props.defaultOpen}
        onOpenChange={handleOpenChange}
        onOpenChangeComplete={handleOpenChangeComplete}
        disablePointerDismissal={props.disablePointerDismissal}
        modal={props.modal}
        preventScroll={props.preventScroll}
        actionsRef={props.actionsRef ? handleActionsRef : undefined}
        handle={props.handle}
        triggerId={props.triggerId}
        defaultTriggerId={props.defaultTriggerId}
      >
        {renderChildren}
      </DialogRoot>
    </DrawerRootProvider>
  )
}

export namespace DrawerRoot {
  export type State = DrawerRootState
  export type Props<Payload = unknown> = DrawerRootProps<Payload>
  export type Actions = DrawerRootActions
  export type ChangeEventReason = DrawerRootChangeEventReason
  export type ChangeEventDetails = DrawerRootChangeEventDetails
  export type SnapPointChangeEventReason = DrawerRootSnapPointChangeEventReason
  export type SnapPointChangeEventDetails = DrawerRootSnapPointChangeEventDetails
  export type SnapPoint = DrawerSnapPoint
}
