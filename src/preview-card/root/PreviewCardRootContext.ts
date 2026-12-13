import type { Coords } from '@floating-ui/dom'
import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import type { REASONS } from '../../internals/reasons'
import type {
  TransitionStatus,
  TransitionStatusController,
} from '../../internals/transition-status'
import type { Align, Side } from '../../internals/types'

export type PreviewCardInstantType = 'dismiss' | 'focus' | undefined

export type PreviewCardRootChangeEventReason =
  | typeof REASONS.triggerHover
  | typeof REASONS.triggerFocus
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type PreviewCardRootChangeEventDetails =
  BaseUIChangeEventDetails<PreviewCardRootChangeEventReason> & {
    /**
     * Prevents the popup from unmounting until the `unmount` action is called.
     */
    preventUnmountOnClose: () => void
  }

export interface PreviewCardRootActions {
  unmount: () => void
  close: () => void
}

export interface PreviewCardTriggerRegistration<Payload = unknown> {
  id: string
  element: Accessor<HTMLElement | undefined>
  payload: Accessor<Payload | undefined>
  closeDelay: Accessor<number>
}

export interface PreviewCardContextValue<Payload = unknown> {
  rootId: string
  disabled: Accessor<boolean>
  open: Accessor<boolean>
  mounted: Accessor<boolean>
  transitionStatus: Accessor<TransitionStatus>
  transition: TransitionStatusController
  instantType: Accessor<PreviewCardInstantType>
  setInstantType: (value: PreviewCardInstantType) => void
  lastOpenChangeReason: Accessor<PreviewCardRootChangeEventReason | undefined>
  openedByTriggerHover: Accessor<boolean>
  activeTriggerId: Accessor<string | null>
  setActiveTriggerId: (id: string | null) => void
  triggerElement: Accessor<HTMLElement | undefined>
  setTriggerElement: (el: HTMLElement | undefined) => void
  previousTriggerRect: Accessor<DOMRect | undefined>
  capturePreviousTriggerRect: () => void
  popupElement: Accessor<HTMLElement | undefined>
  setPopupElement: (el: HTMLElement | undefined) => void
  positionerElement: Accessor<HTMLElement | undefined>
  setPositionerElement: (el: HTMLElement | undefined) => void
  payload: Accessor<Payload | undefined>
  setPayload: (payload: Payload | undefined) => void
  closeDelay: Accessor<number>
  setCloseDelay: (delay: number) => void
  inlineRectCoords: Accessor<Coords | undefined>
  setInlineRectCoords: (coords: Coords | undefined) => void
  side: Accessor<Side>
  setSide: (side: Side) => void
  align: Accessor<Align>
  setAlign: (align: Align) => void
  isPointerInPopup: Accessor<boolean>
  setIsPointerInPopup: (inside: boolean) => void
  isPointerInTrigger: Accessor<boolean>
  setIsPointerInTrigger: (inside: boolean) => void
  registerTrigger: (entry: PreviewCardTriggerRegistration<Payload>) => () => void
  registerChild: (child: PreviewCardContextValue) => () => void
  isNodeInPopupSubtree: (node: Node | null) => boolean
  notifyAncestorPointerEnter: () => void
  handleSubtreeMouseLeave: (event: MouseEvent) => void
  setOpen: (nextOpen: boolean, eventDetails: PreviewCardRootChangeEventDetails) => void
  scheduleOpen: (delay: number, fn: () => void, ownerTriggerId?: string) => void
  cancelPendingOpen: (ownerTriggerId?: string) => void
  scheduleClose: (delay: number, fn: () => void) => void
  cancelPendingClose: () => void
  startSafePolygonTracking: (origin: readonly [number, number], closeDelayMs: number) => void
  stopSafePolygonTracking: () => void
}

export const [PreviewCardRootProvider, usePreviewCardRootContext] =
  createContextProvider<PreviewCardContextValue>('PreviewCardRoot')

export const useOptionalPreviewCardRootContext = () => usePreviewCardRootContext(true)
