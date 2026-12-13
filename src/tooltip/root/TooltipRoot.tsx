import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, onCleanup, untrack } from 'solid-js'

import {
  createOverlayChangeEventDetails,
  createOverlayDismissal,
} from '../../internals/overlay/dismissal'
import { createHoverController } from '../../internals/overlay/hover'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import {
  createDetachedOverlayRoot,
  hasDirectFunctionChildren,
} from '../../internals/overlay/root-state'
import { REASONS } from '../../internals/reasons'
import type { Align, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useOptionalTooltipProviderContext } from '../provider/TooltipProviderContext'
import type { TooltipHandle } from '../store/TooltipHandle'

import { TooltipRootProvider } from './TooltipRootContext'
import type {
  TooltipContextValue,
  TooltipInstantType,
  TooltipRootActions,
  TooltipRootChangeEventDetails,
  TooltipRootChangeEventReason,
  TooltipTriggerRegistration,
} from './TooltipRootContext'

export type { TooltipRootActions, TooltipRootChangeEventDetails, TooltipRootChangeEventReason }

export interface TooltipRootState {}

export interface TooltipRootProps<Payload = unknown> {
  /**
   * Whether the tooltip is initially open.
   *
   * To render a controlled tooltip, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Whether the tooltip is currently open.
   */
  open?: boolean | undefined
  /**
   * Event handler called when the tooltip is opened or closed.
   */
  onOpenChange?: ((open: boolean, eventDetails: TooltipRootChangeEventDetails) => void) | undefined
  /**
   * Event handler called after any animations complete when the tooltip is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Whether the tooltip contents can be hovered without closing the tooltip.
   * @default false
   */
  disableHoverablePopup?: boolean | undefined
  /**
   * Determines which axis the tooltip should track the cursor on.
   * @default 'none'
   */
  trackCursorAxis?: 'none' | 'x' | 'y' | 'both' | undefined
  /**
   * A callback ref to imperative actions.
   * - `unmount`: Ends the closing phase of the tooltip after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the tooltip completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the tooltip imperatively when called.
   */
  actionsRef?: ((actions: TooltipRootActions) => void) | undefined
  /**
   * Whether the tooltip is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A handle to associate the tooltip with a trigger.
   * If specified, allows external triggers to control the tooltip's open state.
   * Can be created with the `Tooltip.createHandle()` method.
   */
  handle?: TooltipHandle<Payload> | undefined
  /**
   * The content of the tooltip.
   * This can be a regular JSX node or a render function that receives the `payload` of the active trigger.
   */
  children?: JSX.Element | ((props: { payload: Payload | undefined }) => JSX.Element)
  /**
   * ID of the trigger that the tooltip is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled tooltip.
   * There's no need to specify this prop when the tooltip is uncontrolled (that is, when the `open` prop is not set).
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that the tooltip is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open tooltip.
   */
  defaultTriggerId?: string | null | undefined
}

/**
 * Groups all parts of the tooltip.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipRoot<Payload = unknown>(props: TooltipRootProps<Payload>): JSX.Element {
  const providerCtx = useOptionalTooltipProviderContext()
  const rootId = createId(undefined, 'tooltip-root')()

  const disabled = () => props.disabled ?? false
  const disableHoverablePopup = () => props.disableHoverablePopup ?? false
  const trackCursorAxis = () => props.trackCursorAxis ?? 'none'

  const [baseInstantType, setInstantType] = createSignal<TooltipInstantType>(undefined)
  const [popupId, setPopupId] = createSignal<string | undefined>(undefined)
  const [popupElement, setPopupElement] = createSignal<HTMLElement | undefined>(undefined)
  const [positionerElement, setPositionerElement] = createSignal<HTMLElement | undefined>(undefined)
  const [cursorCoords, setCursorCoords] = createSignal<{ x: number; y: number } | undefined>(
    undefined,
  )
  const [side, setSide] = createSignal<Side>('top')
  const [align, setAlign] = createSignal<Align>('center')

  let previousTriggerRectVal: DOMRect | undefined
  let closeDelayVal = 0
  let closeOnClickVal = true
  let pointerOriginVal: readonly [number, number] | undefined
  let isPointerInPopupVal = false
  let isPointerInTriggerVal = false

  const previousTriggerRect = () => previousTriggerRectVal
  const setPreviousTriggerRect = (rect: DOMRect | undefined) => {
    previousTriggerRectVal = rect
  }
  const closeDelay = () => closeDelayVal
  const setCloseDelay = (delay: number) => {
    closeDelayVal = delay
  }
  const closeOnClick = () => closeOnClickVal
  const setCloseOnClick = (close: boolean) => {
    closeOnClickVal = close
  }
  const pointerOrigin = () => pointerOriginVal
  const setPointerOrigin = (pt: readonly [number, number] | undefined) => {
    pointerOriginVal = pt
  }
  const isPointerInPopup = () => isPointerInPopupVal
  const setIsPointerInPopup = (inside: boolean) => {
    isPointerInPopupVal = inside
  }
  const isPointerInTrigger = () => isPointerInTriggerVal
  const setIsPointerInTrigger = (inside: boolean) => {
    isPointerInTriggerVal = inside
  }

  const hover = createHoverController()

  const root = createDetachedOverlayRoot<
    Payload,
    TooltipRootChangeEventReason,
    TooltipTriggerRegistration<Payload>
  >({
    open: () => props.open,
    defaultOpen: () => props.defaultOpen,
    triggerId: () => props.triggerId,
    defaultTriggerId: () => props.defaultTriggerId,
    disabled,
    handle: () => props.handle,
    actionsRef: () => props.actionsRef,
    resetTriggerOnOpenWithPayload: false,
    clearPayloadOnTriggerNull: true,
    notifyOnTriggerSwitchWhileOpen: true,
    onOpenChange: (nextOpen, eventDetails) => props.onOpenChange?.(nextOpen, eventDetails),
    onOpenChangeComplete: (nextOpen) => props.onOpenChangeComplete?.(nextOpen),
    onOpenWillCommit(nextOpen) {
      if (nextOpen) {
        hover.cancelClose()
      } else {
        hover.cancelOpen()
        hover.stopSafePolygon()
      }
    },
    onTriggerUnmount(entry, activeId, isOpen) {
      if (activeId === entry.id) {
        hover.cancelOpen()
        if (isOpen) {
          root.setOpen(false, createOverlayChangeEventDetails(REASONS.none))
        }
      }
    },
    onBeforeImperativeOpen: capturePreviousTriggerRect,
  })

  const {
    open,
    mounted,
    transitionStatus,
    transition,
    lastOpenChangeReason,
    activeTriggerId,
    setActiveTriggerId,
    triggerElement,
    setTriggerElement,
    payload,
    setPayload,
    registerTrigger,
    setOpen,
  } = root

  function capturePreviousTriggerRect() {
    const el = untrack(triggerElement)
    if (el) {
      setPreviousTriggerRect(el.getBoundingClientRect())
    }
  }

  function startSafePolygonTracking(origin: readonly [number, number], closeDelayMs: number) {
    hover.startSafePolygon({
      origin,
      isActive: () => untrack(open),
      getAnchor: () => untrack(triggerElement),
      getFloating: () => untrack(popupElement) ?? untrack(positionerElement),
      getSide: () => untrack(side),
      onExitSafeArea(event) {
        hover.scheduleClose(closeDelayMs, () => {
          if (closeDelayMs <= 0 || (!untrack(isPointerInPopup) && !untrack(isPointerInTrigger))) {
            setOpen(false, createOverlayChangeEventDetails(REASONS.triggerHover, event))
          }
        })
      },
    })
  }

  // Close when disabled becomes true while open.
  createEffect(disabled, (isDisabled) => {
    if (isDisabled && untrack(open)) {
      setOpen(false, createOverlayChangeEventDetails(REASONS.disabled))
    }
  })

  // Coordinate with Tooltip.Provider delay group.
  if (providerCtx) {
    onCleanup(
      providerCtx.registerTooltip(rootId, () => {
        if (untrack(open)) {
          setInstantType('delay')
          setOpen(false, createOverlayChangeEventDetails(REASONS.none))
        }
      }),
    )
  }

  let prevOpenForProvider = untrack(open)
  createEffect(open, (isOpen) => {
    if (!isOpen) {
      hover.clearAll()
    }
    if (!providerCtx) {
      prevOpenForProvider = isOpen
      return
    }
    if (isOpen && !prevOpenForProvider) {
      providerCtx.notifyOpen(rootId)
    } else if (!isOpen && prevOpenForProvider) {
      providerCtx.notifyClose(rootId)
    }
    prevOpenForProvider = isOpen
  })

  onCleanup(() => {
    if (providerCtx && prevOpenForProvider) {
      prevOpenForProvider = false
      providerCtx.notifyClose(rootId)
    }
  })

  // Derive instantType with delay group instant phase.
  const instantType = createMemo<TooltipInstantType>(() => {
    const status = transitionStatus()
    const inInstantPhase = providerCtx?.isInstantPhase() ?? false
    const reason = lastOpenChangeReason()
    if (
      (status === 'ending' && reason === REASONS.none) ||
      (status !== 'ending' && inInstantPhase)
    ) {
      return 'delay'
    }
    return baseInstantType()
  })

  // Register overlay layer & Escape key dismissal.
  const layerEntry: OverlayStackEntry = {
    contentElement: popupElement,
    triggerElement,
  }

  createOverlayDismissal<TooltipRootChangeEventReason>({
    open,
    enabled: () => !disabled(),
    layerEntry,
    registerLayer: () => Boolean(popupElement()),
    outsidePress: false,
    createDetails: (reason, event) => createOverlayChangeEventDetails(reason, event),
    onDismiss(_reason, _event, details) {
      setInstantType('dismiss')
      setOpen(false, details)
    },
  })

  const contextValue: TooltipContextValue<Payload> = {
    rootId,
    open,
    mounted,
    transitionStatus,
    transition,
    disabled,
    disableHoverablePopup,
    trackCursorAxis,
    instantType,
    setInstantType,
    lastOpenChangeReason,
    activeTriggerId,
    setActiveTriggerId,
    triggerElement,
    setTriggerElement,
    previousTriggerRect,
    capturePreviousTriggerRect,
    popupId,
    setPopupId,
    popupElement,
    setPopupElement,
    positionerElement,
    setPositionerElement,
    payload,
    setPayload,
    closeDelay,
    setCloseDelay,
    closeOnClick,
    setCloseOnClick,
    cursorCoords,
    setCursorCoords,
    pointerOrigin,
    setPointerOrigin,
    side,
    setSide,
    align,
    setAlign,
    isPointerInPopup,
    setIsPointerInPopup,
    isPointerInTrigger,
    setIsPointerInTrigger,
    registerTrigger,
    setOpen,
    scheduleOpen: hover.scheduleOpen,
    cancelPendingOpen: hover.cancelOpen,
    scheduleClose: hover.scheduleClose,
    cancelPendingClose: hover.cancelClose,
    startSafePolygonTracking,
    stopSafePolygonTracking: hover.stopSafePolygon,
  }

  root.registerHandle(contextValue)

  return (
    <TooltipRootProvider value={contextValue as unknown as TooltipContextValue}>
      {root.renderChildren(props.children, undefined, hasDirectFunctionChildren(props))}
    </TooltipRootProvider>
  )
}

export namespace TooltipRoot {
  export type State = TooltipRootState
  export type Props<Payload = unknown> = TooltipRootProps<Payload>
  export type Actions = TooltipRootActions
  export type ChangeEventReason = TooltipRootChangeEventReason
  export type ChangeEventDetails = TooltipRootChangeEventDetails
}
