import type { Accessor } from 'solid-js'

import type { ContextMenuRootContextValue } from '../../context-menu/root/ContextMenuRootContext'
import { createContextProvider } from '../../internals/create-context-provider'
import type {
  BaseUIChangeEventDetails,
  BaseUIHighlightEventDetails,
} from '../../internals/event-details'
import type { InteractionType } from '../../internals/overlay/focus'
import type { REASONS } from '../../internals/reasons'
import type {
  TransitionStatus,
  TransitionStatusController,
} from '../../internals/transition-status'
import type { Align, Side } from '../../internals/types'
import type { MenubarContextValue } from '../../menubar/MenubarContext'
import type { MenuFilterContextValue } from '../filter-root/MenuFilterContext'

export type MenuRootOrientation = 'horizontal' | 'vertical'

export type MenuRootChangeEventReason =
  | typeof REASONS.triggerHover
  | typeof REASONS.triggerFocus
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.focusOut
  | typeof REASONS.listNavigation
  | typeof REASONS.escapeKey
  | typeof REASONS.itemPress
  | typeof REASONS.closePress
  | typeof REASONS.siblingOpen
  | typeof REASONS.cancelOpen
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type MenuRootChangeEventDetails = BaseUIChangeEventDetails<MenuRootChangeEventReason> & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}

export type MenuRootHighlightEventReason =
  | typeof REASONS.keyboard
  | typeof REASONS.pointer
  | typeof REASONS.none

export type MenuRootHighlightEventDetails = BaseUIHighlightEventDetails<
  MenuRootHighlightEventReason,
  {
    /**
     * The highlighted item's `label` prop, or its text content when the prop is not set.
     */
    label: string | undefined
  }
>

export interface MenuRootActions {
  unmount: () => void
  close: () => void
}

export type MenuInstantType = 'dismiss' | 'click' | 'group' | 'trigger-change' | undefined

export type MenuParent =
  | { type: 'menu'; context: MenuRootContextValue }
  | { type: 'menubar'; context: MenubarContextValue }
  | { type: 'context-menu'; context: ContextMenuRootContextValue }
  | { type: undefined }

export interface MenuItemEntry {
  id: string
  element: Accessor<HTMLElement | undefined>
  disabled: Accessor<boolean>
  label: Accessor<string>
  visible?: Accessor<boolean>
  isSubmenuTrigger?: boolean
  openSubmenu?: (reason: MenuRootChangeEventReason, event?: Event) => void
}

export interface MenuTriggerRegistration<Payload = unknown> {
  id: string
  element: Accessor<HTMLElement | undefined>
  payload: Accessor<Payload | undefined>
  openOnHover?: Accessor<boolean>
  delay?: Accessor<number>
  closeDelay?: Accessor<number>
}

export interface MenuHoverConfig {
  openOnHover: boolean
  closeDelay: number
}

export interface MenuRootContextValue<Payload = unknown> {
  open: Accessor<boolean>
  mounted: Accessor<boolean>
  transitionStatus: Accessor<TransitionStatus>
  transition: TransitionStatusController
  disabled: Accessor<boolean>
  modal: Accessor<boolean>
  loopFocus: Accessor<boolean>
  highlightItemOnHover: Accessor<boolean>
  orientation: Accessor<MenuRootOrientation>
  closeParentOnEsc: Accessor<boolean>
  parent: Accessor<MenuParent>
  nested: Accessor<boolean>
  isSubmenu: boolean
  rootId: Accessor<string>
  popupId: Accessor<string | undefined>
  setPopupId: (id: string | undefined) => void
  listId: Accessor<string | undefined>
  setListId: (id: string | undefined) => void
  listElement: Accessor<HTMLElement | undefined>
  setListElement: (el: HTMLElement | undefined) => void
  triggerElement: Accessor<HTMLElement | undefined>
  setTriggerElement: (el: HTMLElement | undefined) => void
  activeTriggerId: Accessor<string | null>
  setActiveTriggerId: (id: string | null) => void
  payload: Accessor<Payload | undefined>
  setPayload: (payload: Payload | undefined) => void
  popupElement: Accessor<HTMLElement | undefined>
  setPopupElement: (el: HTMLElement | undefined) => void
  setPortalContainer: (el: Element | ShadowRoot | undefined) => void
  positionerElement: Accessor<HTMLElement | undefined>
  setPositionerElement: (el: HTMLElement | undefined) => void
  side: Accessor<Side>
  setSide: (side: Side) => void
  align: Accessor<Align>
  setAlign: (align: Align) => void
  openReason: Accessor<MenuRootChangeEventReason | undefined>
  openedByKeyboard: () => boolean
  /** The interaction type of the event that last closed the menu. */
  closeInteractionType: () => InteractionType
  instantType: Accessor<MenuInstantType>
  activationDirection: Accessor<string | undefined>
  activeHoverConfig: Accessor<MenuHoverConfig>
  stickIfOpen: Accessor<boolean>
  setStickIfOpen: (value: boolean) => void
  virtualFocus: Accessor<boolean>
  filterContext: MenuFilterContextValue | null
  highlightedIndex: Accessor<number | null>
  highlightedItemId: Accessor<string | undefined>
  useItemHighlighted?: (getId: Accessor<string | undefined>) => Accessor<boolean>
  setHighlightedIndex: (
    index: number | null,
    reason?: MenuRootHighlightEventReason,
    event?: Event,
    focusItem?: boolean,
  ) => void
  highlightItemById: (
    id: string,
    reason?: MenuRootHighlightEventReason,
    event?: Event,
    focusItem?: boolean,
  ) => void
  items: Accessor<Array<MenuItemEntry>>
  registerItem: (entry: MenuItemEntry) => () => void
  sortItems: () => void
  registerTrigger: (entry: MenuTriggerRegistration<Payload>) => () => void
  setOpen: (
    nextOpen: boolean,
    reason: MenuRootChangeEventReason,
    event?: Event,
    triggerEl?: HTMLElement,
    options?: { triggerId?: string | null; payload?: Payload; instant?: MenuInstantType },
  ) => boolean
  closeTree: (reason: MenuRootChangeEventReason, event?: Event) => boolean
  scheduleHoverOpen: (
    delay: number,
    event: Event,
    triggerEl: HTMLElement | undefined,
    triggerId: string,
    payload: Payload | undefined,
    closeDelay: number,
  ) => void
  scheduleHoverClose: (closeDelay: number, event: Event) => void
  cancelHoverClose: () => void
  cancelHoverTimers: () => void
  /** Cancels only a pending hover open, leaving any pending hover close running. */
  cancelPendingOpen: () => void
  /** The `type` of the event that last opened the menu, kept until it closes. */
  openEventType: () => string | undefined
  handlePopupKeyDown: (event: KeyboardEvent) => void
  handleTypeaheadKeyDown: (event: KeyboardEvent) => boolean
  typeaheadSpaceState: { consumed: boolean }
  allowMouseUpTriggerState: { allow: boolean }
  consumeTypeaheadSpaceKeyDown: (event: KeyboardEvent) => boolean
  consumeTypeaheadSpaceKeyUp: (event: KeyboardEvent) => boolean
  registerSubmenu: (entry: {
    id: string
    close: (reason: MenuRootChangeEventReason, event?: Event) => void
    popupElement: Accessor<HTMLElement | undefined>
  }) => () => void
  closeOtherSubmenus: (exceptId: string, reason: MenuRootChangeEventReason, event?: Event) => void
  closeAllSubmenus: (reason: MenuRootChangeEventReason, event?: Event) => void
  containsInTree: (target: EventTarget | null) => boolean
  unmount: () => void
}

const [MenuRootProvider, useMenuRootContext] =
  createContextProvider<MenuRootContextValue>('MenuRoot')

export { MenuRootProvider, useMenuRootContext }

export const useOptionalMenuRootContext = () => useMenuRootContext(true)
