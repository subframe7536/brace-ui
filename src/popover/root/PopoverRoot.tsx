import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, untrack } from 'solid-js'

import { containsComposed } from '../../internals/overlay/dom'
import { acquireInteractionTypeTracker } from '../../internals/overlay/focus'
import { createHoverController } from '../../internals/overlay/hover'
import { getPressPopupInstantType } from '../../internals/overlay/instant'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import { createOverlayModalEffects, resolveOverlayPolicy } from '../../internals/overlay/policy'
import {
  calculateRelativePosition,
  getActivationDirection,
} from '../../internals/overlay/popup-viewport'
import {
  createDetachedOverlayRoot,
  hasDirectFunctionChildren,
} from '../../internals/overlay/root-state'
import type { Point } from '../../internals/overlay/safe-polygon'
import { REASONS } from '../../internals/reasons'
import { createTimeout } from '../../internals/timeout-manager'
import type { Align, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import type { PopoverHandle } from '../store/PopoverHandle'

import { PopoverProvider } from './PopoverRootContext'
import type {
  PopoverContextValue,
  PopoverHoverConfig,
  PopoverInstantType,
  PopoverRootActions,
  PopoverRootChangeEventDetails,
  PopoverRootChangeEventReason,
  PopoverTriggerRegistration,
} from './PopoverRootContext'

export type { PopoverRootActions, PopoverRootChangeEventDetails, PopoverRootChangeEventReason }

export interface PopoverRootState {}

export interface PopoverRootProps<Payload = unknown> {
  /**
   * Whether the popover is initially open.
   *
   * To render a controlled popover, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Whether the popover is currently open.
   */
  open?: boolean | undefined
  /**
   * Event handler called when the popover is opened or closed.
   */
  onOpenChange?: ((open: boolean, eventDetails: PopoverRootChangeEventDetails) => void) | undefined
  /**
   * Event handler called after any animations complete when the popover is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A callback ref to imperative actions.
   * - `unmount`: Ends the closing phase of the popover after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the popover completes closing on its own.
   * - `close`: Closes the popover imperatively when called.
   */
  actionsRef?: ((actions: PopoverRootActions) => void) | undefined
  /**
   * Determines if the popover enters a modal state when open.
   * - `true`: user interaction is limited to the popover: document page scroll is locked, and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the popover, but document page scroll is not locked and pointer interactions outside of it remain enabled.
   * @default false
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether the popover ignores user interaction on its triggers.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Explicit scroll-lock override. Defaults to `modal === true` when omitted.
   */
  preventScroll?: boolean | undefined
  /**
   * Explicit focus-trap override.
   */
  trapFocus?: boolean | undefined
  /**
   * ID of the trigger that the popover is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled popover.
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that the popover is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open popover.
   */
  defaultTriggerId?: string | null | undefined
  /**
   * A handle to associate the popover with a trigger.
   * If specified, allows external triggers to control the popover's open state.
   */
  handle?: PopoverHandle<Payload> | undefined
  /**
   * The content of the popover.
   * This can be a regular JSX node or a render function that receives `{ payload }` of the active trigger.
   */
  children?: JSX.Element | ((props: { payload: Payload | undefined }) => JSX.Element)
}

/**
 * Groups all parts of the popover.
 * Doesn't render its own HTML element.
 */
export function PopoverRoot<Payload = unknown>(props: PopoverRootProps<Payload>): JSX.Element {
  const modal = createMemo(() => props.modal ?? false)
  const disabled = createMemo(() => Boolean(props.disabled))

  const defaultPopupId = createId(undefined, 'popover-popup')
  const [popupId, setPopupId] = createSignal<string | undefined>(defaultPopupId())
  const [titleId, setTitleId] = createSignal<string | undefined>(undefined)
  const [descriptionId, setDescriptionId] = createSignal<string | undefined>(undefined)
  const [popupElement, setPopupElement] = createSignal<HTMLElement | undefined>(undefined)
  const [positionerElement, setPositionerElement] = createSignal<HTMLElement | undefined>(undefined)
  const [side, setSide] = createSignal<Side>('bottom')
  const [align, setAlign] = createSignal<Align>('center')
  const [rawInstantType, setInstantType] = createSignal<PopoverInstantType>(undefined)
  const [closePartCount, setClosePartCount] = createSignal(0)
  const [activeHoverConfig, setActiveHoverConfig] = createSignal<PopoverHoverConfig>({
    openOnHover: false,
    closeDelay: 0,
  })

  const root = createDetachedOverlayRoot<
    Payload,
    PopoverRootChangeEventReason,
    PopoverTriggerRegistration<Payload>,
    PopoverRootChangeEventDetails
  >({
    open: () => props.open,
    defaultOpen: () => props.defaultOpen,
    triggerId: () => props.triggerId,
    defaultTriggerId: () => props.defaultTriggerId,
    handle: () => props.handle,
    actionsRef: () => props.actionsRef,
    getOwnerDocument: () => (untrack(popupElement) ?? untrack(positionerElement))?.ownerDocument,
    notifyOnTriggerSwitchWhileOpen: true,
    onOpenChange: (nextOpen, eventDetails) => props.onOpenChange?.(nextOpen, eventDetails),
    onOpenChangeComplete: (nextOpen) => props.onOpenChangeComplete?.(nextOpen),
    onTriggerElementChange(prevEl, nextEl, isOpen) {
      if (isOpen && prevEl && nextEl && prevEl !== nextEl) {
        // Calculate the relative position between the previous and new trigger,
        // so the viewport can use it for direction-aware animations.
        setActivationDirection(
          getActivationDirection(
            calculateRelativePosition(
              prevEl.getBoundingClientRect(),
              nextEl.getBoundingClientRect(),
            ),
          ),
        )
      }
    },
    onBeforeImperativeClose() {
      cancelHoverOpen()
    },
    onOpenCommitted(nextOpen, eventDetails) {
      setInstantType(
        eventDetails.reason === REASONS.focusOut
          ? 'focus'
          : getPressPopupInstantType(nextOpen, eventDetails.reason, eventDetails.event),
      )
    },
  })

  const {
    open,
    mounted,
    transitionStatus,
    transition,
    lastOpenChangeReason: openReason,
    resolveInteractionType,
    activeTriggerId,
    setActiveTriggerId,
    triggerElement,
    setTriggerElement,
    payload,
    setPayload,
    registerTrigger,
    setOpen,
    createEventDetails,
  } = root

  // `trigger-change` describes a popup moving between triggers, which only has
  // meaning while it is open. Dropping it once closed keeps a late or stale
  // restoration from marking a closing popup instant and skipping its exit
  // transition, including on close paths that never reach `setOpen` — a
  // controlled consumer committing `open={false}` goes straight through the prop.
  const instantType = (): PopoverInstantType => {
    const value = rawInstantType()
    return value === 'trigger-change' && !open() ? undefined : value
  }

  // Kept through the exit transition and cleared once unmounted, like upstream's viewport state.
  const [activationDirection, setActivationDirection] = createSignal<string | undefined>((prev) =>
    mounted() ? prev : undefined,
  )
  const PATIENT_CLICK_THRESHOLD = 500
  const stickIfOpenTimeout = createTimeout()
  let stickIfOpenState = false
  const stickIfOpen = (): boolean => stickIfOpenState && open()
  function setStickIfOpen(value: boolean) {
    if (!value) {
      stickIfOpenTimeout.clear()
    }
    stickIfOpenState = value
  }

  const hasClosePart = createMemo(() => closePartCount() > 0)

  function registerClosePart(): () => void {
    setClosePartCount((count) => count + 1)
    return () => {
      setClosePartCount((count) => Math.max(0, count - 1))
    }
  }

  const layerEntry: OverlayStackEntry = {
    contentElement: popupElement,
    triggerElement,
  }

  createEffect(
    () =>
      (popupElement() ?? positionerElement() ?? triggerElement())?.ownerDocument ??
      (typeof document !== 'undefined' ? document : undefined),
    (doc) => acquireInteractionTypeTracker(doc),
  )

  const hover = createHoverController()
  let pendingHoverOpenTriggerId: string | null = null

  function cancelHoverClose() {
    hover.cancelClose()
  }

  function cancelHoverOpen(ownerTriggerId?: string) {
    if (ownerTriggerId === undefined || pendingHoverOpenTriggerId === ownerTriggerId) {
      pendingHoverOpenTriggerId = null
      hover.cancelOpen()
    }
  }

  function cancelHoverTimers() {
    pendingHoverOpenTriggerId = null
    hover.clearAll()
  }

  createEffect(open, (isOpen) => {
    if (!isOpen) {
      cancelHoverTimers()
      setStickIfOpen(false)
    }
  })
  // Like upstream, the patient-click guard re-arms once the popup unmounts, so a popover reopened
  // without a trigger keeps the press of a trigger that last opened it by hover sticky. A popup
  // last opened by a press still toggles closed on the next press.
  let lastOpenWasHover = false
  createEffect(
    () => (open() ? openReason() : undefined),
    (reason) => {
      if (reason !== undefined && reason !== REASONS.none) {
        lastOpenWasHover = reason === REASONS.triggerHover
      }
    },
  )
  createEffect(mounted, (isMounted) => {
    if (!isMounted && lastOpenWasHover) {
      stickIfOpenState = true
    }
  })

  createEffect(disabled, (isDisabled) => {
    if (isDisabled) {
      cancelHoverOpen()
    }
  })

  const trapsFocus = createMemo(() => {
    if (openReason() === REASONS.triggerHover) {
      return false
    }
    if (props.trapFocus !== undefined) {
      return props.trapFocus
    }
    const currentModal = modal()
    return currentModal === 'trap-focus' || (currentModal === true && hasClosePart())
  })

  const overlayPolicy = resolveOverlayPolicy({
    modal,
    preventScroll: () => props.preventScroll,
    trapFocus: () => props.trapFocus,
    suspendModal: () => openReason() === REASONS.triggerHover,
  })
  createOverlayModalEffects({
    active: open,
    scrollLockActive: () => open() || mounted(),
    popupElement,
    shouldLockScroll: overlayPolicy.shouldLockScroll,
    shouldAriaHide: overlayPolicy.shouldAriaHide,
  })

  function scheduleHoverOpen(
    triggerId: string,
    triggerEl: HTMLElement,
    triggerPayload: Payload | undefined,
    hoverConfig: PopoverHoverConfig,
    delay: number,
    event: MouseEvent,
    isTriggerDisabled?: () => boolean,
  ) {
    if (untrack(disabled) || isTriggerDisabled?.() || !triggerEl.isConnected) {
      return
    }
    pendingHoverOpenTriggerId = triggerId
    hover.scheduleOpen(delay, () => {
      pendingHoverOpenTriggerId = null
      if (untrack(disabled) || isTriggerDisabled?.() || !triggerEl.isConnected) {
        return
      }
      const details = createEventDetails(REASONS.triggerHover, event, triggerEl)
      setOpen(true, details)
      if (details.isCanceled) {
        return
      }
      setActiveTriggerId(triggerId)
      setTriggerElement(triggerEl)
      setActiveHoverConfig(hoverConfig)
      setPayload(triggerPayload)
      setStickIfOpen(true)
      stickIfOpenTimeout.start(PATIENT_CLICK_THRESHOLD, () => {
        stickIfOpenState = false
      })
    })
  }

  function startHoverCloseTimer(delay: number, event?: MouseEvent) {
    hover.scheduleClose(delay, () => {
      if (!untrack(open) || untrack(openReason) !== REASONS.triggerHover) {
        return
      }
      setOpen(false, createEventDetails(REASONS.triggerHover, event, untrack(triggerElement)))
    })
  }

  function scheduleHoverClose(delay: number, event?: MouseEvent, leaveOrigin?: Point) {
    hover.cancelOpen()
    if (!untrack(open) || untrack(openReason) !== REASONS.triggerHover) {
      return
    }

    const triggerEl = untrack(triggerElement)
    const popupEl = untrack(popupElement)

    if (leaveOrigin && triggerEl && popupEl) {
      hover.startSafePolygon({
        origin: leaveOrigin,
        isActive: () => untrack(open) && untrack(openReason) === REASONS.triggerHover,
        getAnchor: () => untrack(triggerElement),
        getFloating: () => untrack(popupElement),
        getSide: () => untrack(side),
        isInsideTarget: (target, anchor, floating) =>
          Boolean(
            target && (containsComposed(anchor, target) || containsComposed(floating, target)),
          ),
        onEnterInside: cancelHoverClose,
        onExitSafeArea: (moveEvent) => startHoverCloseTimer(delay, moveEvent),
      })
      return
    }

    startHoverCloseTimer(delay, event)
  }

  const contextValue: PopoverContextValue<Payload> = {
    open,
    mounted,
    transitionStatus,
    transition,
    modal,
    disabled,
    trapsFocus,
    openReason,
    resolveInteractionType,
    instantType,
    rawInstantType,
    isInsideAnyTrigger: root.isInsideAnyTrigger,
    activationDirection,
    setInstantType,
    popupId,
    setPopupId,
    titleId,
    setTitleId,
    descriptionId,
    setDescriptionId,
    triggerElement,
    setTriggerElement,
    activeTriggerId,
    setActiveTriggerId,
    payload,
    setPayload,
    registerTrigger,
    popupElement,
    setPopupElement,
    positionerElement,
    setPositionerElement,
    side,
    setSide,
    align,
    setAlign,
    hasClosePart,
    registerClosePart,
    setOpen,
    createEventDetails,
    layerEntry,
    activeHoverConfig,
    setActiveHoverConfig,
    stickIfOpen,
    setStickIfOpen,
    scheduleHoverOpen,
    cancelHoverOpen,
    scheduleHoverClose,
    cancelHoverTimers,
    cancelHoverClose,
  }

  root.registerHandle(contextValue)

  return (
    <PopoverProvider value={contextValue}>
      {root.renderChildren(props.children, undefined, hasDirectFunctionChildren(props))}
    </PopoverProvider>
  )
}

export namespace PopoverRoot {
  export type State = PopoverRootState
  export type Props<Payload = unknown> = PopoverRootProps<Payload>
  export type Actions = PopoverRootActions
  export type ChangeEventReason = PopoverRootChangeEventReason
  export type ChangeEventDetails = PopoverRootChangeEventDetails
}
