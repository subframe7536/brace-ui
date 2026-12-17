import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import type { InteractionType } from '../../internals/overlay/focus'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import type { Point } from '../../internals/overlay/safe-polygon'
import type { REASONS } from '../../internals/reasons'
import type {
  TransitionStatus,
  TransitionStatusController,
} from '../../internals/transition-status'
import type { Align, Side } from '../../internals/types'

export interface PopoverRootActions {
  /**
   * Ends the closing phase of the popover after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the popover completes closing on its own.
   */
  unmount: () => void
  /**
   * Closes the popover imperatively when called.
   */
  close: () => void
}

export type PopoverRootChangeEventReason =
  | typeof REASONS.triggerHover
  | typeof REASONS.triggerFocus
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.closePress
  | typeof REASONS.focusOut
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type PopoverRootChangeEventDetails = BaseUIChangeEventDetails<
  PopoverRootChangeEventReason,
  {
    /**
     * Prevents the popup from unmounting until the `unmount` action is called.
     */
    preventUnmountOnClose: () => void
  }
>

export type PopoverInstantType = 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined

export interface PopoverTriggerRegistration<Payload = unknown> {
  id: string
  element: Accessor<HTMLElement | undefined>
  payload: Accessor<Payload | undefined>
}

export interface PopoverHoverConfig {
  openOnHover: boolean
  closeDelay: number
}

export interface PopoverContextValue<Payload = unknown> {
  open: Accessor<boolean>
  mounted: Accessor<boolean>
  transitionStatus: Accessor<TransitionStatus>
  transition: TransitionStatusController
  modal: Accessor<boolean | 'trap-focus'>
  disabled: Accessor<boolean>
  trapsFocus: Accessor<boolean>
  openReason: Accessor<PopoverRootChangeEventReason | undefined>
  resolveInteractionType?: (targetOpen: boolean) => InteractionType
  instantType: Accessor<PopoverInstantType>
  /**
   * The stored `instantType`, including a `trigger-change` value that `instantType` hides while
   * closed.
   */
  rawInstantType: Accessor<PopoverInstantType>
  /**
   * Whether `target` is inside any trigger of this popover (local or detached via the handle).
   */
  isInsideAnyTrigger: (target: Node) => boolean
  activationDirection: Accessor<string | undefined>
  setInstantType: (value: PopoverInstantType) => void
  popupId: Accessor<string | undefined>
  setPopupId: (id: string | undefined) => void
  titleId: Accessor<string | undefined>
  setTitleId: (id: string | undefined) => void
  descriptionId: Accessor<string | undefined>
  setDescriptionId: (id: string | undefined) => void
  triggerElement: Accessor<HTMLElement | undefined>
  setTriggerElement: (el: HTMLElement | undefined) => void
  activeTriggerId: Accessor<string | null>
  setActiveTriggerId: (id: string | null) => void
  payload: Accessor<Payload | undefined>
  setPayload: (payload: Payload | undefined) => void
  registerTrigger: (entry: PopoverTriggerRegistration<Payload>) => () => void
  popupElement: Accessor<HTMLElement | undefined>
  setPopupElement: (el: HTMLElement | undefined) => void
  positionerElement: Accessor<HTMLElement | undefined>
  setPositionerElement: (el: HTMLElement | undefined) => void
  side: Accessor<Side>
  setSide: (side: Side) => void
  align: Accessor<Align>
  setAlign: (align: Align) => void
  hasClosePart: Accessor<boolean>
  registerClosePart: () => () => void
  setOpen: (nextOpen: boolean, eventDetails: PopoverRootChangeEventDetails) => void
  createEventDetails: (
    reason: PopoverRootChangeEventReason,
    event?: Event,
    trigger?: Element,
  ) => PopoverRootChangeEventDetails
  layerEntry: OverlayStackEntry
  // Hover & safe-polygon coordination
  activeHoverConfig: Accessor<PopoverHoverConfig>
  setActiveHoverConfig: (config: PopoverHoverConfig) => void
  stickIfOpen: Accessor<boolean>
  setStickIfOpen: (value: boolean) => void
  scheduleHoverOpen: (
    triggerId: string,
    triggerEl: HTMLElement,
    triggerPayload: Payload | undefined,
    hoverConfig: PopoverHoverConfig,
    delay: number,
    event: MouseEvent,
    isTriggerDisabled?: () => boolean,
  ) => void
  cancelHoverOpen: (ownerTriggerId?: string) => void
  scheduleHoverClose: (delay: number, event?: MouseEvent, leaveOrigin?: Point) => void
  cancelHoverTimers: () => void
  cancelHoverClose: () => void
}

const [PopoverProvider, usePopoverContext] =
  createContextProvider<PopoverContextValue<any>>('Popover')

export { PopoverProvider, usePopoverContext }

export const useOptionalPopoverContext = () => usePopoverContext(true)
