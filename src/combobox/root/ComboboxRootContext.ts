import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type {
  BaseUIChangeEventDetails,
  BaseUIHighlightEventDetails,
} from '../../internals/event-details'
import type { ItemEqualityComparer } from '../../internals/item-equality'
import type { InteractionType } from '../../internals/overlay/focus'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import type {
  TransitionStatusController,
  TransitionStatus,
} from '../../internals/transition-status'
import type { Align, Side } from '../../internals/types'

import type { Group } from './utils/resolveValueLabel'

export type ComboboxSelectionMode = 'single' | 'multiple' | 'none'

export type ComboboxAutoCompleteMode = 'list' | 'both' | 'inline' | 'none'

export type ComboboxChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'item-press'
  | 'close-press'
  | 'cancel-open'
  | 'imperative-action'
  | 'escape-key'
  | 'list-navigation'
  | 'focus-out'
  | 'input-change'
  | 'input-clear'
  | 'clear-press'
  | 'chip-remove-press'
  | 'input-press'
  | 'focus'
  | 'none'

export type ComboboxChangeEventDetails = BaseUIChangeEventDetails<
  ComboboxChangeEventReason,
  { isItemPress?: boolean }
>

export type ComboboxOpenChangeEventDetails = ComboboxChangeEventDetails & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}

export type ComboboxHighlightEventReason = 'keyboard' | 'pointer' | 'none'

export type ComboboxHighlightEventDetails = BaseUIHighlightEventDetails<
  ComboboxHighlightEventReason,
  { index: number }
>

export interface ComboboxRegisteredItem {
  id: string
  value: any
  disabled: Accessor<boolean>
  element: Accessor<HTMLElement | undefined>
  index: Accessor<number | undefined>
  onClick?: (event: MouseEvent) => void
}

export interface ComboboxRootContextValue {
  id: Accessor<string>
  listId: Accessor<string | undefined>
  setListId: (id: string | undefined) => void
  popupId: Accessor<string | undefined>
  setPopupId: (id: string | undefined) => void
  labelId: Accessor<string | undefined>
  setLabelId: (id: string | undefined) => void
  selectionMode: Accessor<ComboboxSelectionMode>
  multiple: Accessor<boolean>
  open: Accessor<boolean>
  mounted: Accessor<boolean>
  forceMounted: Accessor<boolean>
  transitionStatus: Accessor<TransitionStatus>
  transition: TransitionStatusController
  setOpen: (nextOpen: boolean, eventDetails: ComboboxChangeEventDetails) => void
  resolveInteractionType?: (targetOpen: boolean) => InteractionType
  selectedValue: Accessor<any>
  setSelectedValue: (nextValue: any, eventDetails: ComboboxChangeEventDetails) => void
  hasSelectedValue: Accessor<boolean>
  inputValue: Accessor<string>
  setInputValue: (nextValue: string, eventDetails: ComboboxChangeEventDetails) => void
  disabled: Accessor<boolean>
  readOnly: Accessor<boolean>
  required: Accessor<boolean>
  name: Accessor<string | undefined>
  form: Accessor<string | undefined>
  grid: Accessor<boolean>
  virtualized: Accessor<boolean>
  /** Whether virtualized items are resolved to indexes through the logical filtered items. */
  logicalVirtualized: Accessor<boolean>
  inline: Accessor<boolean>
  modal: Accessor<boolean>
  resetInputOnBlur: Accessor<boolean>
  openOnInputClick: Accessor<boolean>
  autoHighlight: Accessor<false | 'input-change' | 'always'>
  keepHighlight: Accessor<boolean>
  highlightItemOnHover: Accessor<boolean>
  loopFocus: Accessor<boolean>
  autoComplete: Accessor<ComboboxAutoCompleteMode>
  formAutoComplete: Accessor<string | undefined>
  fillInputOnItemPress: Accessor<boolean>
  submitOnItemClick: Accessor<boolean>
  itemToStringLabel: Accessor<((itemValue: any) => string) | undefined>
  itemToStringValue: Accessor<((itemValue: any) => string) | undefined>
  isItemEqualToValue: Accessor<ItemEqualityComparer>
  resolveItemValue: (value: any) => any
  resolveSourceItemValue: (item: any) => any
  isValueSelected: (value: any) => boolean
  /** Checks logical item disabled metadata without reading mounted item accessors. */
  isItemDisabled: (value: unknown) => boolean
  hasNullItemLabel: Accessor<boolean>
  hasSelectionChips: Accessor<boolean>
  // Active / highlighted item management
  activeIndex: Accessor<number | null>
  highlightedId: Accessor<string | undefined>
  useItemHighlighted?: (getId: Accessor<string | undefined>) => Accessor<boolean>
  useItemHighlightedByIndex?: (getIndex: Accessor<number | undefined>) => Accessor<boolean>
  setActiveIndex: (
    index: number | null,
    reason?: ComboboxHighlightEventReason,
    event?: Event,
  ) => void
  // Registered DOM items (in DOM/list order)
  items: Accessor<Array<ComboboxRegisteredItem>>
  getItemByIndex: (index: number) => ComboboxRegisteredItem | undefined
  registerItem: (item: ComboboxRegisteredItem) => () => void
  handleSelection: (
    itemValue: any,
    event: MouseEvent | PointerEvent | KeyboardEvent,
    reason?: ComboboxChangeEventReason,
  ) => void
  requestSubmit: () => void
  // DOM elements
  inputElement: Accessor<HTMLInputElement | undefined>
  setInputElement: (el: HTMLInputElement | undefined) => void
  inputGroupElement: Accessor<HTMLElement | undefined>
  setInputGroupElement: (el: HTMLElement | undefined) => void
  triggerElement: Accessor<HTMLElement | undefined>
  setTriggerElement: (el: HTMLElement | undefined) => void
  chipsElement: Accessor<HTMLElement | undefined>
  setChipsElement: (el: HTMLElement | undefined) => void
  positionerElement: Accessor<HTMLElement | undefined>
  setPositionerElement: (el: HTMLElement | undefined) => void
  popupElement: Accessor<HTMLElement | undefined>
  setPopupElement: (el: HTMLElement | undefined) => void
  setPortalContainer: (el: Element | ShadowRoot | undefined) => void
  listElement: Accessor<HTMLElement | undefined>
  setListElement: (el: HTMLElement | undefined) => void
  clearElement: Accessor<HTMLButtonElement | undefined>
  setClearElement: (el: HTMLButtonElement | undefined) => void
  /**
   * Registers an internal screen-reader dismiss button so presses on it are not treated as
   * outside presses. Returns the unregister function.
   */
  registerDismissElement: (el: HTMLElement) => () => void
  isDismissElement: (node: Node) => boolean
  inputInsidePopup: Accessor<boolean>
  setInputInsidePopup: (inside: boolean) => void
  // Positioning state
  side: Accessor<Side>
  setSide: (side: Side) => void
  align: Accessor<Align>
  setAlign: (align: Align) => void
  anchorHidden: Accessor<boolean>
  setAnchorHidden: (hidden: boolean) => void
  instantType: Accessor<'click' | 'dismiss' | undefined>
  setInstantType: (type: 'click' | 'dismiss' | undefined) => void
  // Overlay layer entry for nested overlays & Escape/outside-press
  layerEntry: OverlayStackEntry
  // Track whether input is currently focused (for Field integration & data-focused)
  inputFocused: Accessor<boolean>
  setInputFocused: (focused: boolean) => void
  // Store items (for ComboboxValue label resolution when items are not projected)
  storeItems: Accessor<ReadonlyArray<any> | ReadonlyArray<Group<any>> | undefined>
  flatItems: Accessor<ReadonlyArray<any>>
  filteredItems: Accessor<ReadonlyArray<any> | ReadonlyArray<Group<any>>>
  flatFilteredItems: Accessor<ReadonlyArray<any>>
  stringifyValueLabel: (item: any) => string
  isSourceItemDisabled: (item: any) => boolean
  // Selection event ref for keyboard Enter -> item.click() attribution
  getSelectionEvent: () => MouseEvent | PointerEvent | KeyboardEvent | null
  setSelectionEvent: (event: MouseEvent | PointerEvent | KeyboardEvent | null) => void
  // Trigger primary-pointer drag-to-select state (D11)
  isTriggerDragActive: () => boolean
  setTriggerDragActive: (active: boolean) => void
  // Clear selection / input helper
  handleClear: (event: MouseEvent | KeyboardEvent) => void
  // Navigation helpers
  navigateList: (
    direction: 'next' | 'prev' | 'first' | 'last' | 'up' | 'down',
    event: KeyboardEvent,
  ) => void
}

export const [ComboboxRootContextProvider, useComboboxRootContext] =
  createContextProvider<ComboboxRootContextValue>('ComboboxRoot')
