import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { OverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import type { InteractionType } from '../../internals/overlay/focus'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import type { REASONS } from '../../internals/reasons'
import type {
  TransitionStatus,
  TransitionStatusController,
} from '../../internals/transition-status'

export type DialogRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.closePress
  | typeof REASONS.focusOut
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type DialogRootChangeEventDetails = OverlayChangeEventDetails<DialogRootChangeEventReason>

export interface DialogRootActions {
  close: () => void
  unmount: () => void
}

export interface DialogTriggerRegistration<Payload = unknown> {
  id: string
  element: Accessor<HTMLElement | undefined>
  payload: Accessor<Payload | undefined>
}

export interface DialogContextValue<Payload = unknown> {
  open: Accessor<boolean>
  openReason?: Accessor<string | undefined>
  openEvent?: Accessor<Event | undefined>
  resolveInteractionType?: (targetOpen: boolean) => InteractionType
  ownerDocument?: Accessor<Document | undefined>
  syncOwnerDocument?: () => void
  portalDocument?: Accessor<Document | undefined>
  registerPortalDocument?: (getter: Accessor<Document | undefined>) => () => void
  mounted: Accessor<boolean>
  transitionStatus: Accessor<TransitionStatus>
  transition: TransitionStatusController
  modal: Accessor<boolean | 'trap-focus'>
  disablePointerDismissal: Accessor<boolean>
  shouldTrapFocus: Accessor<boolean>
  role: Accessor<'dialog' | 'alertdialog'>
  nested: Accessor<boolean>
  nestedOpenDialogCount: Accessor<number>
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
  registerTrigger: (entry: DialogTriggerRegistration<Payload>) => () => void
  popupElement: Accessor<HTMLElement | undefined>
  setPopupElement: (el: HTMLElement | undefined) => void
  backdropElement: Accessor<HTMLElement | undefined>
  setBackdropElement: (el: HTMLElement | undefined) => void
  viewportElement: Accessor<HTMLElement | undefined>
  setViewportElement: (el: HTMLElement | undefined) => void
  setOpen: (nextOpen: boolean, eventDetails: DialogRootChangeEventDetails) => void
  registerNestedOpen: () => () => void
  hasMatchingTrigger: (target: Node) => boolean
  isSuppressedOutsideClick: (event: Event) => boolean
  notifyDescendantOpenEvent: (event: Event) => void
  layerEntry: OverlayStackEntry
}

export const [DialogProvider, useDialogContext] =
  createContextProvider<DialogContextValue<any>>('Dialog')

export const useOptionalDialogContext = () => useDialogContext(true)
