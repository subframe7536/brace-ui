import type { Coords } from '@floating-ui/dom'
import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, onCleanup, untrack } from 'solid-js'

import {
  createOverlayChangeEventDetails,
  createOverlayDismissal,
} from '../../internals/overlay/dismissal'
import { containsComposed } from '../../internals/overlay/dom'
import { createHoverController } from '../../internals/overlay/hover'
import { isInsideOverlayLayer, isTopOverlay } from '../../internals/overlay/overlay-stack'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import {
  createDetachedOverlayRoot,
  hasDirectFunctionChildren,
} from '../../internals/overlay/root-state'
import { REASONS } from '../../internals/reasons'
import type { Align, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import type { PreviewCardHandle } from '../store/PreviewCardHandle'
import { CLOSE_DELAY } from '../utils/constants'

import {
  PreviewCardRootProvider,
  useOptionalPreviewCardRootContext,
} from './PreviewCardRootContext'
import type {
  PreviewCardContextValue,
  PreviewCardInstantType,
  PreviewCardRootActions,
  PreviewCardRootChangeEventDetails,
  PreviewCardRootChangeEventReason,
  PreviewCardTriggerRegistration,
} from './PreviewCardRootContext'

export type {
  PreviewCardRootActions,
  PreviewCardRootChangeEventDetails,
  PreviewCardRootChangeEventReason,
}

export interface PreviewCardRootState {}

export interface PreviewCardRootProps<Payload = unknown> {
  /**
   * Whether the preview card is initially open.
   *
   * To render a controlled preview card, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Whether the preview card ignores user interaction on its triggers.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the preview card is currently open.
   */
  open?: boolean | undefined
  /**
   * Event handler called when the preview card is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: PreviewCardRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the preview card is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A callback ref to imperative actions.
   * - `unmount`: Ends the closing phase of the preview card after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the preview card completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the preview card imperatively when called.
   */
  actionsRef?: ((actions: PreviewCardRootActions) => void) | undefined
  /**
   * A handle to associate the preview card with a trigger.
   * If specified, allows external triggers to control the card's open state.
   * Can be created with the `PreviewCard.createHandle()` method.
   */
  handle?: PreviewCardHandle<Payload> | undefined
  /**
   * The content of the preview card.
   * This can be a regular JSX node or a render function that receives the `payload` of the active trigger.
   */
  children?: JSX.Element | ((props: { payload: Payload | undefined }) => JSX.Element)
  /**
   * ID of the trigger that the preview card is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled preview card.
   * There's no need to specify this prop when the preview card is uncontrolled (that is, when the `open` prop is not set).
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that the preview card is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open preview card.
   */
  defaultTriggerId?: string | null | undefined
}

/**
 * Groups all parts of the preview card.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardRoot<Payload = unknown>(
  props: PreviewCardRootProps<Payload>,
): JSX.Element {
  const parentCtx = useOptionalPreviewCardRootContext()
  const rootId = createId(undefined, 'preview-card-root')()
  const disabled = createMemo(() => Boolean(props.disabled))

  const [instantType, setInstantType] = createSignal<PreviewCardInstantType>(undefined)
  const [previousTriggerRect, setPreviousTriggerRect] = createSignal<DOMRect | undefined>(undefined)
  const [popupElement, setPopupElement] = createSignal<HTMLElement | undefined>(undefined)
  const [positionerElement, setPositionerElement] = createSignal<HTMLElement | undefined>(undefined)
  const [closeDelay, setCloseDelay] = createSignal(CLOSE_DELAY)
  const [side, setSide] = createSignal<Side>('bottom')
  const [align, setAlign] = createSignal<Align>('center')

  // Imperative pointer/hover flags kept as plain booleans so synchronous event handlers
  // always observe the latest state immediately before SolidJS 2.0 flushes signal writes.
  let openedByHover = false
  let pointerInPopup = false
  let pointerInTrigger = false

  const hover = createHoverController()
  let pendingOpenTriggerId: string | null = null
  const childRoots = new Set<PreviewCardContextValue>()

  function scheduleOpen(delay: number, fn: () => void, ownerTriggerId?: string) {
    if (untrack(disabled)) {
      return
    }
    pendingOpenTriggerId = ownerTriggerId ?? null
    hover.scheduleOpen(delay, () => {
      pendingOpenTriggerId = null
      if (untrack(disabled)) {
        return
      }
      fn()
    })
  }

  function cancelPendingOpen(ownerTriggerId?: string) {
    if (ownerTriggerId === undefined || pendingOpenTriggerId === ownerTriggerId) {
      pendingOpenTriggerId = null
      hover.cancelOpen()
    }
  }

  function capturePreviousTriggerRect() {
    const el = untrack(triggerElement)
    if (el) {
      setPreviousTriggerRect(el.getBoundingClientRect())
    }
  }

  const root = createDetachedOverlayRoot<
    Payload,
    PreviewCardRootChangeEventReason,
    PreviewCardTriggerRegistration<Payload>
  >({
    open: () => props.open,
    defaultOpen: () => props.defaultOpen,
    triggerId: () => props.triggerId,
    defaultTriggerId: () => props.defaultTriggerId,
    handle: () => props.handle,
    actionsRef: () => props.actionsRef,
    notifyOnTriggerSwitchWhileOpen: true,
    onOpenChange: (nextOpen, eventDetails) => props.onOpenChange?.(nextOpen, eventDetails),
    onOpenChangeComplete: (nextOpen) => props.onOpenChangeComplete?.(nextOpen),
    onBeforeImperativeOpen() {
      capturePreviousTriggerRect()
      setInlineRectCoords(undefined)
    },
    onBeforeImperativeClose() {
      hover.cancelOpen()
    },
    onOpenWillCommit(nextOpen) {
      if (nextOpen) {
        hover.cancelClose()
      } else {
        hover.cancelOpen()
        hover.stopSafePolygon()
      }
    },
    onOpenCommitted(nextOpen, eventDetails) {
      if (nextOpen) {
        openedByHover = eventDetails.reason === REASONS.triggerHover
      } else {
        if (
          eventDetails.reason === REASONS.escapeKey ||
          eventDetails.reason === REASONS.triggerPress
        ) {
          setInstantType('dismiss')
        }
        openedByHover = false
        setInlineRectCoords(undefined)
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
  })

  const [inlineRectCoords, setInlineRectCoords] = createSignal<Coords | undefined>((prev) =>
    root.open() ? prev : undefined,
  )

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
    payload: payloadState,
    setPayload,
    triggersVersion,
    findTrigger,
    registerTrigger,
    setOpen,
  } = root

  // Derive payload reactively so controlled reopens moving to another trigger never flash `undefined`.
  const payload = createMemo<Payload | undefined>(() => {
    triggersVersion()
    props.handle?.triggersVersion()
    const id = activeTriggerId()
    if (id !== undefined && id !== null) {
      const entry = findTrigger(id)
      if (entry) {
        return entry.payload()
      }
    }
    return payloadState()
  })

  function isNodeInPopupSubtree(node: Node | null): boolean {
    if (!node) {
      return false
    }
    const popup = untrack(popupElement)
    const positioner = untrack(positionerElement)
    if (
      (popup && containsComposed(popup, node)) ||
      (positioner && containsComposed(positioner, node))
    ) {
      return true
    }
    for (const child of childRoots) {
      if (untrack(child.open) && child.isNodeInPopupSubtree(node)) {
        return true
      }
    }
    return false
  }

  function notifyAncestorPointerEnter() {
    if (parentCtx) {
      parentCtx.cancelPendingClose()
      parentCtx.stopSafePolygonTracking()
      parentCtx.notifyAncestorPointerEnter()
    }
  }

  function handleSubtreeMouseLeave(event: MouseEvent) {
    if (!untrack(open)) {
      return
    }
    const related = event.relatedTarget as Node | null
    const trigger = untrack(triggerElement)
    if (
      (trigger && related && containsComposed(trigger, related)) ||
      isNodeInPopupSubtree(related)
    ) {
      return
    }
    // The pointer is no longer inside this trigger, popup, or any open descendant popup subtree.
    pointerInPopup = false
    pointerInTrigger = false
    if (!openedByHover) {
      parentCtx?.handleSubtreeMouseLeave(event)
      return
    }
    const delayMs = untrack(closeDelay)
    hover.scheduleClose(delayMs, () => {
      if (delayMs <= 0 || (!pointerInPopup && !pointerInTrigger)) {
        setOpen(false, createOverlayChangeEventDetails(REASONS.triggerHover, event))
      }
    })
    parentCtx?.handleSubtreeMouseLeave(event)
  }

  function startSafePolygonTracking(origin: readonly [number, number], closeDelayMs: number) {
    hover.startSafePolygon({
      origin,
      isActive: () => untrack(open),
      getAnchor: () => untrack(triggerElement),
      getFloating: () => untrack(popupElement) ?? untrack(positionerElement),
      getSide: () => untrack(side),
      isInsideTarget: (target, anchor) =>
        Boolean((target && containsComposed(anchor, target)) || isNodeInPopupSubtree(target)),
      onExitSafeArea(event) {
        hover.scheduleClose(closeDelayMs, () => {
          if (closeDelayMs <= 0 || (!pointerInPopup && !pointerInTrigger)) {
            setOpen(false, createOverlayChangeEventDetails(REASONS.triggerHover, event))
          }
        })
      },
    })
  }

  function registerChild(child: PreviewCardContextValue): () => void {
    childRoots.add(child)
    return () => {
      childRoots.delete(child)
    }
  }

  // Clear timers, pointer flags, and safe-polygon tracking when closed.
  createEffect(open, (isOpen) => {
    if (!isOpen) {
      pendingOpenTriggerId = null
      hover.clearAll()
      openedByHover = false
      pointerInPopup = false
      pointerInTrigger = false
    }
  })

  createEffect(disabled, (isDisabled) => {
    if (isDisabled) {
      cancelPendingOpen()
    }
  })

  // Register overlay layer, Escape key dismissal, and outside-press dismissal.
  const layerEntry: OverlayStackEntry = {
    contentElement: popupElement,
    triggerElement,
  }

  createOverlayDismissal<PreviewCardRootChangeEventReason>({
    open,
    layerEntry,
    registerLayer: () => Boolean(popupElement()),
    outsidePressCapture: false,
    isOutsidePressEnabled: () =>
      untrack(open) && (!untrack(popupElement) || isTopOverlay(layerEntry)),
    isInside: (target) => {
      if (isNodeInPopupSubtree(target)) {
        return true
      }
      const trigger = untrack(triggerElement)
      if (trigger && containsComposed(trigger, target)) {
        return true
      }
      if (untrack(popupElement) && isInsideOverlayLayer(layerEntry, target)) {
        return true
      }
      return false
    },
    createDetails: (reason, event) =>
      createOverlayChangeEventDetails(reason, event, untrack(triggerElement)),
    onDismiss(_reason, _event, details) {
      setOpen(false, details)
    },
  })

  const contextValue: PreviewCardContextValue<Payload> = {
    rootId,
    disabled,
    open,
    mounted,
    transitionStatus,
    transition,
    instantType,
    setInstantType,
    lastOpenChangeReason,
    openedByTriggerHover: () => openedByHover,
    activeTriggerId,
    setActiveTriggerId,
    triggerElement,
    setTriggerElement,
    previousTriggerRect,
    capturePreviousTriggerRect,
    popupElement,
    setPopupElement,
    positionerElement,
    setPositionerElement,
    payload,
    setPayload,
    closeDelay,
    setCloseDelay,
    inlineRectCoords,
    setInlineRectCoords,
    side,
    setSide,
    align,
    setAlign,
    isPointerInPopup: () => pointerInPopup,
    setIsPointerInPopup: (inside) => {
      pointerInPopup = inside
    },
    isPointerInTrigger: () => pointerInTrigger,
    setIsPointerInTrigger: (inside) => {
      pointerInTrigger = inside
    },
    registerTrigger,
    registerChild,
    isNodeInPopupSubtree,
    notifyAncestorPointerEnter,
    handleSubtreeMouseLeave,
    setOpen,
    scheduleOpen,
    cancelPendingOpen,
    scheduleClose: hover.scheduleClose,
    cancelPendingClose: hover.cancelClose,
    startSafePolygonTracking,
    stopSafePolygonTracking: hover.stopSafePolygon,
  }

  // Register with parent PreviewCardRoot if nested.
  if (parentCtx) {
    onCleanup(parentCtx.registerChild(contextValue as unknown as PreviewCardContextValue))
  }

  root.registerHandle(contextValue)

  return (
    <PreviewCardRootProvider value={contextValue as unknown as PreviewCardContextValue}>
      {root.renderChildren(props.children, payload, hasDirectFunctionChildren(props))}
    </PreviewCardRootProvider>
  )
}

export namespace PreviewCardRoot {
  export type State = PreviewCardRootState
  export type Props<Payload = unknown> = PreviewCardRootProps<Payload>
  export type Actions = PreviewCardRootActions
  export type ChangeEventReason = PreviewCardRootChangeEventReason
  export type ChangeEventDetails = PreviewCardRootChangeEventDetails
}
