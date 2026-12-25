import type { JSX } from '@solidjs/web'
import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type {
  BaseUIChangeEventDetails,
  BaseUIHighlightEventDetails,
} from '../../internals/event-details'
import type { FieldRootState } from '../../internals/field-root-context'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import type { REASONS } from '../../internals/reasons'
import type {
  TransitionStatus,
  TransitionStatusController,
} from '../../internals/transition-status'
import type { Align, Side } from '../../internals/types'
import type { SelectFilterContextValue } from '../filter-provider/SelectFilterProviderContext'

export interface SelectMouseSelectionState {
  /**
   * Whether releasing the mouse over the already-selected item commits it.
   */
  allowSelectedMouseUp: boolean
  /**
   * Whether releasing the mouse over an unselected item commits it.
   */
  allowUnselectedMouseUp: boolean
  /**
   * Accumulated vertical pointer movement while dragging with the button held.
   */
  dragY: number
  /**
   * Pending initial highlight direction when opened via ArrowUp/ArrowDown with no selected value.
   */
  openDirection?: 'first' | 'last' | undefined
}

export type SelectRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.windowResize
  | typeof REASONS.itemPress
  | typeof REASONS.focusOut
  | typeof REASONS.listNavigation
  | typeof REASONS.cancelOpen
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type SelectRootChangeEventDetails = BaseUIChangeEventDetails<SelectRootChangeEventReason>

export type SelectRootOpenChangeEventDetails = SelectRootChangeEventDetails & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}

export type SelectRootHighlightEventReason =
  | typeof REASONS.keyboard
  | typeof REASONS.pointer
  | typeof REASONS.none

export type SelectRootHighlightEventDetails = BaseUIHighlightEventDetails<
  SelectRootHighlightEventReason,
  {
    /**
     * The index of the highlighted item among the rendered items, or `-1` when no item is
     * highlighted. In a filterable select, only the items that match the query are rendered.
     */
    index: number
  }
>

export interface SelectRegisteredItem {
  id: string
  value: unknown
  label: () => string
  disabled: () => boolean
  element: () => HTMLElement | undefined
  textElement?: () => HTMLElement | undefined
}

export interface SelectContextValue {
  open: Accessor<boolean>
  mounted: Accessor<boolean>
  forceMounted: Accessor<boolean>
  setForceMounted: (value: boolean) => void
  transitionStatus: Accessor<TransitionStatus>
  transition: TransitionStatusController
  value: Accessor<unknown>
  multiple: Accessor<boolean>
  disabled: Accessor<boolean>
  readOnly: Accessor<boolean>
  required: Accessor<boolean>
  modal: Accessor<boolean>
  highlightItemOnHover: Accessor<boolean>
  skipDisabled: Accessor<boolean>
  hasValue: Accessor<boolean>
  isValueSelected: (itemValue: unknown) => boolean
  useItemSelected?: (getItemValue: Accessor<unknown>) => Accessor<boolean>
  selectValue: (itemValue: unknown, eventDetails: SelectRootChangeEventDetails) => void
  setOpen: (nextOpen: boolean, eventDetails: SelectRootChangeEventDetails) => void
  getLabelForValue: (itemValue: unknown) => JSX.Element | undefined
  getFallbackTypeaheadItems: () => Array<{ value: unknown; label: string; disabled: boolean }>
  highlightedId: Accessor<string | undefined>
  useItemHighlighted?: (getId: Accessor<string | undefined>) => Accessor<boolean>
  setHighlightedId: (
    id: string | undefined,
    reason?: SelectRootHighlightEventReason,
    event?: Event,
  ) => void
  items: Accessor<Array<SelectRegisteredItem>>
  registerItem: (item: SelectRegisteredItem) => () => void
  rootId: Accessor<string | undefined>
  triggerElement: Accessor<HTMLElement | undefined>
  setTriggerElement: (el: HTMLElement | undefined) => void
  valueElement: Accessor<HTMLElement | undefined>
  setValueElement: (el: HTMLElement | undefined) => void
  popupElement: Accessor<HTMLElement | undefined>
  setPopupElement: (el: HTMLElement | undefined) => void
  listElement: Accessor<HTMLElement | undefined>
  setListElement: (el: HTMLElement | undefined) => void
  positionerElement: Accessor<HTMLElement | undefined>
  setPositionerElement: (el: HTMLElement | undefined) => void
  arrowElement: Accessor<HTMLElement | undefined>
  setArrowElement: (el: HTMLElement | undefined) => void
  listId: Accessor<string | undefined>
  setListId: (id: string | undefined) => void
  labelId: Accessor<string | undefined>
  setLabelId: (id: string | undefined) => void
  hasExplicitList: Accessor<boolean>
  setHasExplicitList: (value: boolean) => void
  hasScrollArrows: Accessor<boolean>
  /** Registers a mounted scroll arrow and returns its unregister function. */
  registerScrollArrow: () => () => void
  side: Accessor<Side>
  setSide: (side: Side) => void
  align: Accessor<Align>
  setAlign: (align: Align) => void
  alignItemWithTriggerActive: Accessor<boolean>
  /**
   * The pointer type that opened the popup, or `''` for keyboard and virtual opens.
   * `null` while closed.
   */
  openMethod: Accessor<string | null>
  setOpenMethod: (method: string) => void
  /**
   * Mouseup (drag-to-select) bookkeeping shared by the trigger and items. Plain mutable state:
   * it is only read and written inside event handlers.
   */
  selection: SelectMouseSelectionState
  setAlignItemWithTriggerActive: (active: boolean) => void
  instant: Accessor<'click' | 'dismiss' | undefined>
  filter: SelectFilterContextValue | null
  fieldState: FieldRootState
  layerEntry: OverlayStackEntry
}

export const [SelectProvider, useSelectContext] =
  createContextProvider<SelectContextValue>('Select')

export interface SelectItemContextValue {
  selected: Accessor<boolean>
  highlighted: Accessor<boolean>
  disabled: Accessor<boolean>
  setTextLabel: (label: string) => void
  setTextElement: (el: HTMLElement | undefined) => void
}

export const [SelectItemProvider, useSelectItemContext] =
  createContextProvider<SelectItemContextValue>('SelectItem')

export interface SelectGroupContextValue {
  labelId: Accessor<string | undefined>
  setLabelId: (id: string | undefined) => void
  registerVisibleItem: () => () => void
}

export const [SelectGroupProvider, useSelectGroupContext] =
  createContextProvider<SelectGroupContextValue>('SelectGroup')

export const useOptionalSelectContext = () => useSelectContext(true)

export const useOptionalSelectGroupContext = () => useSelectGroupContext(true)
