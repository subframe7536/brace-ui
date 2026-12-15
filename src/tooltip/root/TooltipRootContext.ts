import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import type { REASONS } from '../../internals/reasons'
import type {
  TransitionStatus,
  TransitionStatusController,
} from '../../internals/transition-status'
import type { Align, Side } from '../../internals/types'

export type TooltipInstantType = 'delay' | 'focus' | 'dismiss' | undefined

export type TooltipRootChangeEventReason =
  | typeof REASONS.triggerHover
  | typeof REASONS.triggerFocus
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.disabled
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type TooltipRootChangeEventDetails =
  BaseUIChangeEventDetails<TooltipRootChangeEventReason> & {
    /**
     * Prevents the popup from unmounting until the `unmount` action is called.
     */
    preventUnmountOnClose: () => void
  }

export interface TooltipRootActions {
  unmount: () => void
  close: () => void
}

export interface TooltipTriggerRegistration<Payload = unknown> {
  id: string
  element: Accessor<HTMLElement | undefined>
  payload: Accessor<Payload | undefined>
  closeOnClick: Accessor<boolean>
  closeDelay: Accessor<number>
}

export interface TooltipContextValue<Payload = unknown> {
  rootId: string
  open: Accessor<boolean>
  mounted: Accessor<boolean>
  transitionStatus: Accessor<TransitionStatus>
  transition: TransitionStatusController
  disabled: Accessor<boolean>
  disableHoverablePopup: Accessor<boolean>
  trackCursorAxis: Accessor<'none' | 'x' | 'y' | 'both'>
  instantType: Accessor<TooltipInstantType>
  setInstantType: (value: TooltipInstantType) => void
  setIsInstantPhase: (value: boolean) => void
  lastOpenChangeReason: Accessor<TooltipRootChangeEventReason | undefined>
  activeTriggerId: Accessor<string | null>
  setActiveTriggerId: (id: string | null) => void
  triggerElement: Accessor<HTMLElement | undefined>
  setTriggerElement: (el: HTMLElement | undefined) => void
  previousTriggerRect: Accessor<DOMRect | undefined>
  capturePreviousTriggerRect: () => void
  popupId: Accessor<string | undefined>
  setPopupId: (id: string | undefined) => void
  popupElement: Accessor<HTMLElement | undefined>
  setPopupElement: (el: HTMLElement | undefined) => void
  positionerElement: Accessor<HTMLElement | undefined>
  setPositionerElement: (el: HTMLElement | undefined) => void
  payload: Accessor<Payload | undefined>
  setPayload: (payload: Payload | undefined) => void
  closeDelay: Accessor<number>
  setCloseDelay: (delay: number) => void
  closeOnClick: Accessor<boolean>
  setCloseOnClick: (close: boolean) => void
  cursorCoords: Accessor<{ x: number; y: number } | undefined>
  setCursorCoords: (coords: { x: number; y: number } | undefined) => void
  pointerOrigin: Accessor<readonly [number, number] | undefined>
  setPointerOrigin: (pt: readonly [number, number] | undefined) => void
  side: Accessor<Side>
  setSide: (side: Side) => void
  align: Accessor<Align>
  setAlign: (align: Align) => void
  isPointerInPopup: Accessor<boolean>
  setIsPointerInPopup: (inside: boolean) => void
  isPointerInTrigger: Accessor<boolean>
  setIsPointerInTrigger: (inside: boolean) => void
  registerTrigger: (entry: TooltipTriggerRegistration<Payload>) => () => void
  setOpen: (nextOpen: boolean, eventDetails: TooltipRootChangeEventDetails) => void
  scheduleOpen: (delay: number, fn: () => void) => void
  cancelPendingOpen: () => void
  scheduleClose: (delay: number, fn: () => void) => void
  cancelPendingClose: () => void
  startSafePolygonTracking: (origin: readonly [number, number], closeDelayMs: number) => void
  stopSafePolygonTracking: () => void
}

export const [TooltipRootProvider, useTooltipRootContext] =
  createContextProvider<TooltipContextValue>('TooltipRoot')

export const useOptionalTooltipRootContext = () => useTooltipRootContext(true)
