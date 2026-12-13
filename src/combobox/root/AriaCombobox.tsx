import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, For, onCleanup, Show, untrack } from 'solid-js'

import { createLogicalCollection } from '../../internals/collection'
import {
  findBoundaryEnabledIndex,
  findNextEnabledIndex,
  highlightListItemByIndex,
} from '../../internals/composite'
import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import { useFieldRootContext, useRegisterFieldControl } from '../../internals/field-root-context'
import { getFilter } from '../../internals/filter'
import { useFormContext } from '../../internals/form-context'
import { createFormResetListener, preserveNativeControlOnReset } from '../../internals/form-reset'
import { HiddenInput } from '../../internals/hidden-input'
import { createHighlightProjection } from '../../internals/highlight-projection'
import {
  compareItemEquality,
  defaultItemEquality,
  isSelectedValueDirty,
  itemHasValue,
  removeItem,
  selectedValueIncludes,
  stringifyAsLabel,
  stringifyAsValue,
} from '../../internals/item-equality'
import type { ItemEqualityComparer } from '../../internals/item-equality'
import { compareDomPosition } from '../../internals/overlay/dom'
import { pushOverlayLayer } from '../../internals/overlay/overlay-stack'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import { createOverlayModalEffects, resolveOverlayPolicy } from '../../internals/overlay/policy'
import { scrollIntoViewWithin } from '../../internals/overlay/scroll-into-view'
import { createTransitionStatus } from '../../internals/transition-status'
import type { Align, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import { findCollectionItem } from '../items/itemCollection'
import type { ComboboxItemCollection, ItemCollection } from '../items/itemCollection'

import { ComboboxRootContextProvider } from './ComboboxRootContext'
import type {
  ComboboxAutoCompleteMode,
  ComboboxChangeEventDetails,
  ComboboxChangeEventReason,
  ComboboxHighlightEventDetails,
  ComboboxHighlightEventReason,
  ComboboxOpenChangeEventDetails,
  ComboboxRegisteredItem,
  ComboboxRootContextValue,
  ComboboxSelectionMode,
} from './ComboboxRootContext'
import { createCollatorItemFilter, getComboboxPopupId } from './utils'
import type { FilterItemToString } from './utils'
import { flattenLeafItems, isGroupedItems } from './utils/resolveValueLabel'
import type { Group } from './utils/resolveValueLabel'

const EMPTY_ARRAY: ReadonlyArray<any> = Object.freeze([])

export interface AriaComboboxState {}

export interface AriaComboboxActions {
  /**
   * Ends the closing phase of the combobox after an externally controlled closing animation finishes.
   */
  unmount: () => void
  /**
   * Closes the combobox imperatively when called.
   */
  close: () => void
}

export type AriaComboboxChangeEventReason = ComboboxChangeEventReason
export type AriaComboboxChangeEventDetails = ComboboxChangeEventDetails
export type AriaComboboxOpenChangeEventDetails = ComboboxOpenChangeEventDetails
export type AriaComboboxHighlightEventReason = ComboboxHighlightEventReason
export type AriaComboboxHighlightEventDetails = ComboboxHighlightEventDetails

type ModeValue<Value, Mode extends ComboboxSelectionMode> = Mode extends 'multiple'
  ? ReadonlyArray<Value>
  : Mode extends 'single'
    ? Value | null
    : never

export interface AriaComboboxProps<
  Value = any,
  Mode extends ComboboxSelectionMode = 'none',
  Item = Value,
> {
  children?: JSX.Element
  /**
   * The id of the combobox root / input.
   */
  id?: string | undefined
  /**
   * Whether the popup is currently open.
   */
  open?: boolean | undefined
  /**
   * Whether the popup is initially open.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the popup is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: AriaComboboxOpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the popup is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions (`unmount`, `close`).
   */
  actionsRef?: ((actions: AriaComboboxActions) => void) | undefined
  /**
   * The selection mode of the combobox.
   */
  selectionMode: Mode
  /**
   * The controlled selected value.
   */
  selectedValue?: ModeValue<Value, Mode> | undefined
  /**
   * The uncontrolled default selected value.
   */
  defaultSelectedValue?: ModeValue<Value, Mode> | undefined
  /**
   * Event handler called when the selected value changes.
   */
  onSelectedValueChange?:
    | ((value: any, eventDetails: AriaComboboxChangeEventDetails) => void)
    | undefined
  /**
   * The controlled input value.
   */
  inputValue?: string | undefined
  /**
   * The uncontrolled default input value.
   */
  defaultInputValue?: string | undefined
  /** @internal */
  isInputValueControlled?: boolean | undefined
  /**
   * Event handler called when the input value changes.
   */
  onInputValueChange?:
    | ((inputValue: string, eventDetails: AriaComboboxChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   */
  onItemHighlighted?:
    | ((
        highlightedValue: Value | undefined,
        eventDetails: AriaComboboxHighlightEventDetails,
      ) => void)
    | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   */
  form?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to choose a different option.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Ref to the input element.
   */
  inputRef?: JSX.Ref<HTMLInputElement> | undefined
  /**
   * Whether the items are arranged in a 2D grid.
   * @default false
   */
  grid?: boolean | undefined
  /**
   * The items to be displayed in the list.
   */
  items?:
    | ReadonlyArray<Item>
    | ReadonlyArray<Group<Item>>
    | ComboboxItemCollection<Item, Value>
    | undefined
  /**
   * Externally filtered items to display in the list.
   */
  filteredItems?: ReadonlyArray<Item> | ReadonlyArray<Group<Item>> | undefined
  /**
   * Filter function used to match items against the input query, or `null` to disable filtering.
   */
  filter?:
    | ((itemValue: Item, query: string, itemToString?: (itemValue: Item) => string) => boolean)
    | null
    | undefined
  /**
   * Internal override for the filter query (used by Autocomplete inline mode).
   */
  filterQuery?: string | undefined
  /**
   * Whether the popup opens when clicking the input.
   * @default true
   */
  openOnInputClick?: boolean | undefined
  /**
   * Whether the first matching item is highlighted automatically while filtering.
   * @default false
   */
  autoHighlight?: boolean | 'always' | undefined
  /**
   * Whether the highlighted item should be preserved when the pointer leaves the list.
   * @default false
   */
  keepHighlight?: boolean | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * Whether keyboard navigation loops focus from the end to the start of the list.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Converts an item value to a string label for display in the input.
   */
  itemToStringLabel?: ((itemValue: Value) => string) | undefined
  /**
   * Converts an item value to a string value for form submission.
   */
  itemToStringValue?: ((itemValue: Value) => string) | undefined
  /**
   * Custom comparison logic used to determine if an item value matches the selected value.
   */
  isItemEqualToValue?: ItemEqualityComparer<Value> | undefined
  /**
   * Whether the list is virtualized.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Whether the list is rendered inline without using the component's own popup.
   * @default false
   */
  inline?: boolean | undefined
  /**
   * Whether pressing an item fills the input with its label.
   * @default true
   */
  fillInputOnItemPress?: boolean | undefined
  /**
   * Determines if the popup enters a modal state when open.
   * @default false
   */
  modal?: boolean | undefined
  /**
   * Explicit scroll-lock override. Defaults to `modal === true` when omitted.
   */
  preventScroll?: boolean | undefined
  /**
   * Whether selecting an item closes the popup.
   * Defaults to `false` in multiple mode and `true` otherwise.
   */
  closeOnSelect?: boolean | undefined
  /**
   * Whether pressing Escape dismisses the popup.
   * @default true
   */
  closeOnEscape?: boolean | undefined
  /**
   * Whether pressing outside the popup dismisses it.
   * @default true
   */
  closeOnOutsidePress?: boolean | undefined
  /**
   * Whether blurring the input in single-selection mode resets the input text to the selected item's label.
   * @default true
   */
  resetInputOnBlur?: boolean | undefined
  /**
   * Keeps suggestions persistently open when `open` is uncontrolled.
   * @default false
   */
  alwaysShow?: boolean | undefined
  /**
   * Maximum character length accepted for search input.
   */
  searchMaxLength?: number | undefined
  /**
   * Maximum number of selected values allowed in `multiple` mode.
   */
  maxValues?: number | undefined
  /**
   * Delimiters used to split pasted text into multiple tokens/items.
   */
  tokenSeparators?: ReadonlyArray<string> | undefined
  /**
   * Factory that turns free-form input text into a new item value when creating items on Enter or paste.
   */
  createItem?: ((inputValue: string) => Value | null | undefined) | undefined
  /**
   * Callback fired when a new item is created via `createItem`.
   */
  onCreateItem?: ((item: Value, eventDetails: AriaComboboxChangeEventDetails) => void) | undefined
  /**
   * Callback fired when an item is selected (especially useful for command-palette autocomplete without filling the input).
   */
  onItemSelect?:
    | ((itemValue: Value, eventDetails: AriaComboboxChangeEventDetails) => void)
    | undefined
  /**
   * The maximum number of filtered items to display (`-1` for unlimited).
   * @default -1
   */
  limit?: number | undefined
  /**
   * Controls ARIA autocomplete mode.
   * @default 'list'
   */
  autoComplete?: ComboboxAutoCompleteMode | undefined
  /**
   * HTML `autocomplete` attribute hint for browser autofill.
   */
  formAutoComplete?: string | undefined
  /**
   * Locale used for string filtering.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Whether clicking an item submits the owning form.
   * @default false
   */
  submitOnItemClick?: boolean | undefined
}

/**
 * @internal
 */
export function AriaCombobox<
  Value = any,
  Mode extends ComboboxSelectionMode = 'none',
  Item = Value,
>(props: AriaComboboxProps<Value, Mode, Item>): JSX.Element {
  const formCtx = useFormContext()
  const fieldCtx = useFieldRootContext()

  const id = createId(() => props.id, 'combobox')
  const [customListId, setListId] = createSignal<string | undefined>(undefined)
  const [customPopupId, setPopupId] = createSignal<string | undefined>(undefined)
  const listId = createMemo(() => customListId() ?? `${id()}-list`)
  const popupId = createMemo(() => customPopupId() ?? getComboboxPopupId(id()) ?? `${id()}-popup`)
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined)

  const selectionMode = (): ComboboxSelectionMode => props.selectionMode
  const multiple = (): boolean => selectionMode() === 'multiple'
  const single = (): boolean => selectionMode() === 'single'
  const disabled = (): boolean => Boolean(fieldCtx.disabled() || props.disabled)
  const readOnly = (): boolean => Boolean(props.readOnly)
  const required = (): boolean => Boolean(props.required)
  const name = (): string | undefined => fieldCtx.name() ?? props.name
  const form = (): string | undefined => props.form
  const grid = (): boolean => Boolean(props.grid)
  const virtualized = (): boolean => Boolean(props.virtualized)
  const inline = (): boolean => Boolean(props.inline)
  const modal = (): boolean => Boolean(props.modal)
  const closeOnSelect = (): boolean => props.closeOnSelect ?? !multiple()
  const resetInputOnBlur = (): boolean => props.resetInputOnBlur ?? true
  const alwaysShow = (): boolean => Boolean(props.alwaysShow)
  const searchMaxLength = (): number | undefined =>
    props.searchMaxLength !== undefined && props.searchMaxLength > 0
      ? props.searchMaxLength
      : undefined
  const tokenSeparators = (): ReadonlyArray<string> | undefined => props.tokenSeparators
  const maxValues = (): number | undefined =>
    props.maxValues !== undefined && props.maxValues >= 0 ? props.maxValues : undefined
  const canCreateItem = (): boolean => typeof props.createItem === 'function'
  const openOnInputClick = (): boolean => props.openOnInputClick ?? true
  const keepHighlight = (): boolean => Boolean(props.keepHighlight)
  const highlightItemOnHover = (): boolean => props.highlightItemOnHover ?? true
  const loopFocus = (): boolean => props.loopFocus ?? true
  const autoComplete = (): ComboboxAutoCompleteMode => props.autoComplete ?? 'list'
  const formAutoComplete = (): string | undefined => props.formAutoComplete
  const fillInputOnItemPress = (): boolean => props.fillInputOnItemPress ?? true
  const submitOnItemClick = (): boolean => Boolean(props.submitOnItemClick)
  const limit = (): number => props.limit ?? -1
  const isItemEqualToValue = (): ItemEqualityComparer =>
    props.isItemEqualToValue ?? defaultItemEquality

  const autoHighlight = createMemo<false | 'input-change' | 'always'>(() => {
    if (props.autoHighlight === 'always') {
      return 'always'
    }
    return props.autoHighlight ? 'input-change' : false
  })

  const collatorFilter = createMemo(() => getFilter({ locale: props.locale }))

  // Resolve collection vs plain array items
  const collection = createMemo<ItemCollection<Item, Value> | null>(() => {
    const raw = props.items
    if (raw === undefined || Array.isArray(raw)) {
      return null
    }
    const col = raw as unknown as ItemCollection<Item, Value>
    if (typeof col.label !== 'function') {
      throw new TypeError(
        'Base UI: the `items` prop received an object that is not a collection, ' +
          'so its items cannot be read. Pass an array of items, an array of groups with items, ' +
          'or the result of `createItems()`.',
      )
    }
    return col
  })

  const items = createMemo<ReadonlyArray<Item> | ReadonlyArray<Group<Item>> | undefined>(() => {
    const col = collection()
    return col
      ? col.data
      : (props.items as ReadonlyArray<Item> | ReadonlyArray<Group<Item>> | undefined)
  })

  const itemToValue = createMemo(() => collection()?.value)
  const storeItems = createMemo(() => (itemToValue() ? undefined : items()))
  const hasItems = createMemo(() => items() !== undefined)

  const externalWindow = createMemo(() => {
    const filtered = props.filteredItems
    const toVal = itemToValue()
    if (!filtered || !toVal) {
      return undefined
    }
    const flat = flattenLeafItems(filtered)
    const values = flat.map(toVal)
    let valueToItem: Map<any, any> | undefined

    return {
      values,
      findItem(itemValue: any, isEqual: ItemEqualityComparer) {
        if (!valueToItem) {
          valueToItem = new Map()
          for (let i = 0; i < values.length; i += 1) {
            if (!valueToItem.has(values[i])) {
              valueToItem.set(values[i], flat[i])
            }
          }
        }
        return findCollectionItem(valueToItem, itemValue, isEqual)
      },
    }
  })

  const itemToStringLabel = createMemo<((itemValue: any) => string) | undefined>(() => {
    // oxlint-disable-next-line subf/solid-reactivity -- snapshot is intentional; the memo re-runs when the source changes
    const col = collection()
    const propFn = props.itemToStringLabel
    if (!col) {
      return propFn
    }
    // oxlint-disable-next-line subf/solid-reactivity -- snapshot is intentional; the memo re-runs when the source changes
    const eq = isItemEqualToValue()
    // oxlint-disable-next-line subf/solid-reactivity -- snapshot is intentional; the memo re-runs when the source changes
    const ext = externalWindow()
    return (itemValue: Value) =>
      col.label(itemValue, eq, (unresolvedValue: any) => {
        const externalItem = ext?.findItem(unresolvedValue, eq)
        if (externalItem !== undefined && externalItem !== null) {
          return col.itemLabel(externalItem)
        }
        return stringifyAsLabel(unresolvedValue, propFn)
      })
  })

  const filterItemToString = createMemo<FilterItemToString | undefined>(() => {
    const col = collection()
    const propFn = props.itemToStringLabel
    if (!col) {
      return propFn
    }
    const labelFn = itemToStringLabel()
    return Object.assign((item: any) => col.itemLabel(item), {
      selected: (val: any) => stringifyAsLabel(val, labelFn),
    })
  })

  const stringifyValueLabel = (item: any): string => stringifyAsLabel(item, itemToStringLabel())

  const defaultSelected = untrack(() =>
    multiple() ? (props.defaultSelectedValue ?? EMPTY_ARRAY) : (props.defaultSelectedValue ?? null),
  )

  const [selectedValue, setSelectedValueInternal] = createControllableValue<any>({
    value: () => props.selectedValue,
    defaultValue: () => defaultSelected,
  })

  const hasExplicitInputValue = untrack(
    () => props.inputValue !== undefined || props.defaultInputValue !== undefined,
  )

  const initialInputValue = untrack(() => {
    if (hasExplicitInputValue) {
      return props.defaultInputValue ?? ''
    }
    if (single()) {
      return stringifyValueLabel(selectedValue())
    }
    return ''
  })

  const [inputValue, setInputValueInternal] = createControllableValue<string>({
    value: () => props.inputValue,
    defaultValue: () => initialInputValue,
  })

  const [open, setOpenInternal] = createControllableValue<boolean>({
    value: () => props.open,
    defaultValue: () => props.defaultOpen ?? false,
  })

  const [queryChangedAfterOpen, setQueryChangedAfterOpen] = createSignal(false)
  const [closeQuery, setCloseQuery] = createSignal<string | null>(null)
  const [activeIndex, setActiveIndexSignal] = createSignal<number | null>(null)
  const registeredItemsMap = new Map<string, ComboboxRegisteredItem>()
  const [registeredItemsVersion, setRegisteredItemsVersion] = createSignal(0)
  const registeredItems = createMemo<Array<ComboboxRegisteredItem>>(() => {
    registeredItemsVersion()
    const next = Array.from(registeredItemsMap.values())
    if (next.length < 2) {
      return next
    }
    next.sort((a, b) => {
      const idxA = untrack(a.index)
      const idxB = untrack(b.index)
      if (idxA !== undefined && idxB !== undefined) {
        return idxA - idxB
      }
      const elA = untrack(a.element)
      const elB = untrack(b.element)
      return compareDomPosition(elA, elB)
    })
    return next
  })

  // DOM element signals
  const [inputElement, setInputElement] = createSignal<HTMLInputElement | undefined>(undefined)
  const [inputGroupElement, setInputGroupElement] = createSignal<HTMLElement | undefined>(undefined)
  const [triggerElement, setTriggerElement] = createSignal<HTMLElement | undefined>(undefined)
  const [chipsElement, setChipsElement] = createSignal<HTMLElement | undefined>(undefined)
  const [positionerElement, setPositionerElement] = createSignal<HTMLElement | undefined>(undefined)
  const [popupElement, setPopupElement] = createSignal<HTMLElement | undefined>(undefined)
  const [listElement, setListElement] = createSignal<HTMLElement | undefined>(undefined)
  const [clearElement, setClearElement] = createSignal<HTMLButtonElement | undefined>(undefined)
  const dismissElements = new Set<HTMLElement>()
  const [hiddenInputElement, setHiddenInputElement] = createSignal<HTMLInputElement | undefined>(
    undefined,
  )
  const [inputInsidePopup, setInputInsidePopup] = createSignal(false)
  const [inputFocused, setInputFocused] = createSignal(false)

  // Positioning state
  const [side, setSide] = createSignal<Side>('bottom')
  const [align, setAlign] = createSignal<Align>('start')
  const [anchorHidden, setAnchorHidden] = createSignal(false)
  const [instantType, setInstantType] = createSignal<'click' | 'dismiss' | undefined>(undefined)

  let selectionEvent: MouseEvent | PointerEvent | KeyboardEvent | null = null

  const [unmountPrevented, setUnmountPrevented] = createSignal(false)

  const isAlwaysOpen = (): boolean => (alwaysShow() && props.open === undefined) || inline()

  const effectiveOpen = (): boolean =>
    (props.open !== undefined ? open() : open() || alwaysShow()) || inline()

  const transition = createTransitionStatus({
    open: effectiveOpen,
    onOpenChangeComplete: (isOpen) => {
      if (!isOpen) {
        setCloseQuery(null)
      }
      props.onOpenChangeComplete?.(isOpen)
    },
  })

  const [portalContainer, setPortalContainer] = createSignal<Element | ShadowRoot | undefined>(
    undefined,
  )

  const resolvedOwnerDocument = createMemo(
    () =>
      portalContainer()?.ownerDocument ??
      popupElement()?.ownerDocument ??
      (inputGroupElement() ?? chipsElement() ?? inputElement() ?? triggerElement())
        ?.ownerDocument ??
      (typeof document !== 'undefined' ? document : undefined),
  )

  // Overlay layer registration for Escape & outside press
  const layerEntry: OverlayStackEntry = {
    contentElement: popupElement,
    triggerElement: () =>
      inputGroupElement() ?? chipsElement() ?? inputElement() ?? triggerElement(),
    ownerDocument: resolvedOwnerDocument,
  }

  createEffect(
    () => {
      if (!effectiveOpen() || inline()) {
        return null
      }
      const hasAnchor = Boolean(
        popupElement() ??
        inputGroupElement() ??
        chipsElement() ??
        inputElement() ??
        triggerElement(),
      )
      return hasAnchor ? (resolvedOwnerDocument() ?? null) : null
    },
    (ownerDoc) => {
      if (!ownerDoc) {
        return
      }
      const release = pushOverlayLayer(layerEntry)
      return () => {
        release()
      }
    },
  )

  const overlayPolicy = resolveOverlayPolicy({
    modal,
    preventScroll: () => props.preventScroll,
    closeOnEscape: () => (isAlwaysOpen() ? false : props.closeOnEscape),
    closeOnOutsidePress: () => (isAlwaysOpen() ? false : props.closeOnOutsidePress),
  })
  createOverlayModalEffects({
    active: () => effectiveOpen() && !inline(),
    popupElement,
    shouldLockScroll: overlayPolicy.shouldLockScroll,
    shouldAriaHide: () => false,
  })

  const assignInputRef = (
    ref: JSX.Ref<HTMLInputElement> | undefined,
    value: HTMLInputElement | null,
  ): void => {
    if (Array.isArray(ref)) {
      for (const item of ref) {
        assignInputRef(item, value)
      }
      return
    }
    if (typeof ref === 'function') {
      ;(ref as (el: HTMLInputElement | null) => void)(value)
    }
  }

  // Forward inputRef prop when inputElement changes
  createEffect(inputElement, (el) => {
    const refProp = props.inputRef
    assignInputRef(refProp, el ?? null)
    return () => {
      assignInputRef(refProp, null)
    }
  })

  // Expose imperative actionsRef
  const actions: AriaComboboxActions = {
    unmount() {
      setUnmountPrevented(false)
      setOpenInternal(false)
    },
    close() {
      setOpen(false, createChangeEventDetails('none'))
    },
  }

  createEffect(
    () => props.actionsRef,
    (refProp) => {
      refProp?.(actions)
    },
  )

  const setOpen = (nextOpen: boolean, eventDetails: ComboboxChangeEventDetails) => {
    if (untrack(disabled) && nextOpen) {
      return
    }
    if (!nextOpen && untrack(isAlwaysOpen)) {
      return
    }
    const currentOpen = untrack(effectiveOpen)
    if (currentOpen === nextOpen) {
      return
    }
    let preventUnmount = false
    setUnmountPrevented(false)
    const openDetails: ComboboxOpenChangeEventDetails = Object.assign(eventDetails, {
      preventUnmountOnClose() {
        preventUnmount = true
        setUnmountPrevented(true)
      },
    })
    props.onOpenChange?.(nextOpen, openDetails)
    if (openDetails.isCanceled) {
      return
    }
    if (!nextOpen && openDetails.reason === 'escape-key') {
      setInstantType('dismiss')
    } else if (nextOpen && openDetails.reason === 'list-navigation') {
      setInstantType('click')
    } else {
      setInstantType(undefined)
    }
    if (!nextOpen) {
      setCloseQuery(String(untrack(inputValue)).trim())
      setQueryChangedAfterOpen(false)
      if (preventUnmount) {
        // Keep mounted until actions.unmount() is called
        setOpenInternal(false)
        return
      }
    } else {
      setCloseQuery(null)
      setQueryChangedAfterOpen(
        eventDetails.reason === 'input-change' || eventDetails.reason === 'input-clear',
      )
    }
    setOpenInternal(nextOpen)
  }

  const setInputValue = (nextValue: string, eventDetails: ComboboxChangeEventDetails) => {
    const maxLen = untrack(searchMaxLength)
    const clampedValue =
      maxLen !== undefined && eventDetails.reason === 'input-change' && nextValue.length > maxLen
        ? nextValue.slice(0, maxLen)
        : nextValue
    if (eventDetails.reason === 'input-change' && clampedValue === untrack(inputValue)) {
      return
    }
    props.onInputValueChange?.(clampedValue, eventDetails)
    if (eventDetails.isCanceled) {
      return
    }
    setInputValueInternal(clampedValue)
    if (untrack(effectiveOpen)) {
      setQueryChangedAfterOpen(true)
    }
  }

  const setSelectedValue = (nextValue: any, eventDetails: ComboboxChangeEventDetails) => {
    props.onSelectedValueChange?.(nextValue, eventDetails)
    if (eventDetails.isCanceled) {
      return
    }
    setSelectedValueInternal(nextValue)
    const fieldName = untrack(name)
    if (fieldName) {
      formCtx.clearErrors(fieldName)
    }
    if (fieldCtx.shouldValidateOnChange()) {
      fieldCtx.validation.change(nextValue)
    }
  }

  // Sync single-mode input value when controlled selectedValue changes externally
  let prevSingleSelected: any = untrack(selectedValue)
  createEffect(
    () => ({ isSingle: single(), val: selectedValue() }),
    ({ isSingle, val }) => {
      if (
        !isSingle ||
        !untrack(fillInputOnItemPress) ||
        hasExplicitInputValue ||
        props.inputValue !== undefined
      ) {
        prevSingleSelected = val
        return
      }
      if (!compareItemEquality(val, prevSingleSelected, untrack(isItemEqualToValue))) {
        prevSingleSelected = val
        setInputValueInternal(stringifyAsLabel(val, untrack(itemToStringLabel)))
      }
    },
    { defer: true },
  )

  // Field state synchronization
  const initialSelectedForDirty = untrack(selectedValue)
  const hasSelectedValue = createMemo(() => {
    if (selectionMode() === 'none') {
      return String(inputValue()).length > 0
    }
    return itemHasValue(selectedValue(), multiple(), props.itemToStringValue)
  })

  if (fieldCtx.hasProvider) {
    createEffect(
      () => ({
        filled: hasSelectedValue(),
        mode: selectionMode(),
        inVal: inputValue(),
        selVal: selectedValue(),
        eq: isItemEqualToValue(),
      }),
      ({ filled, mode, inVal, selVal, eq }) => {
        fieldCtx.setFilled(filled)
        if (mode === 'none') {
          fieldCtx.setDirty(inVal !== initialInputValue)
        } else {
          fieldCtx.setDirty(isSelectedValueDirty(selVal, initialSelectedForDirty, eq))
        }
      },
    )
  }

  useRegisterFieldControl({
    field: fieldCtx,
    enabled: () => true,
    id,
    name,
    value: () => (selectionMode() === 'none' ? inputValue() : selectedValue()),
    getControlElement: () =>
      untrack(inputElement) ?? untrack(triggerElement) ?? untrack(hiddenInputElement) ?? null,
    getValue: () =>
      untrack(selectionMode) === 'none' ? untrack(inputValue) : untrack(selectedValue),
  })

  // Form reset listener
  const [formResetTick, setFormResetTick] = createSignal(0)
  const hiddenInputs = new Map<HTMLInputElement, () => string>()
  createFormResetListener(
    () => hiddenInputElement() ?? inputElement(),
    (event) => {
      if (selectionMode() !== 'none' && untrack(() => props.selectedValue === undefined)) {
        const nextDefault = Array.isArray(defaultSelected) ? [...defaultSelected] : defaultSelected
        const currentSelected = untrack(selectedValue)
        const eq = untrack(isItemEqualToValue)
        const selectionUnchanged =
          Array.isArray(nextDefault) && Array.isArray(currentSelected)
            ? nextDefault.length === currentSelected.length &&
              nextDefault.every((v, i) => compareItemEquality(v, currentSelected[i], eq))
            : compareItemEquality(nextDefault, currentSelected, eq)
        if (!selectionUnchanged) {
          const details = createChangeEventDetails('none', event)
          setSelectedValue(nextDefault, details)
        }
      }
      const isInputControlled = untrack(
        () => props.isInputValueControlled ?? props.inputValue !== undefined,
      )
      if (isInputControlled) {
        preserveNativeControlOnReset(untrack(inputElement), untrack(inputValue))
      } else if (untrack(inputValue) !== initialInputValue) {
        const inputDetails = createChangeEventDetails('none', event)
        setInputValue(initialInputValue, inputDetails)
        if (inputDetails.isCanceled) {
          preserveNativeControlOnReset(untrack(inputElement), untrack(inputValue))
        }
      }
      for (const [el, getExpected] of hiddenInputs) {
        if (el.isConnected) {
          preserveNativeControlOnReset(el, getExpected())
        }
      }
      setFormResetTick((t) => t + 1)
    },
  )

  createEffect(formResetTick, (tick) => {
    if (tick === 0) {
      return
    }
    for (const [el, getExpected] of hiddenInputs) {
      if (!el.isConnected) {
        hiddenInputs.delete(el)
        continue
      }
      const expected = getExpected()
      if (el.value !== expected) {
        el.value = expected
      }
    }
    const inputEl = untrack(inputElement)
    if (inputEl && inputEl.isConnected) {
      const expectedInput = untrack(inputValue)
      if (inputEl.value !== expectedInput) {
        inputEl.value = expectedInput
      }
    }
  })

  // Filtering logic
  const isGrouped = createMemo(() => isGroupedItems(items()))

  const filterFn = createMemo(() => {
    if (props.filter === null) {
      return () => true
    }
    if (props.filter !== undefined) {
      return props.filter
    }
    return createCollatorItemFilter(collatorFilter(), filterItemToString())
  })

  const query = createMemo(() => {
    const cq = closeQuery()
    if (!open() && cq !== null) {
      return cq
    }
    return String(inputValue()).trim()
  })

  const selectedLabelString = createMemo(() =>
    single() ? stringifyValueLabel(selectedValue()) : '',
  )

  const shouldBypassFiltering = createMemo(() => {
    if (!single() || queryChangedAfterOpen()) {
      return false
    }
    const q = query()
    const selLabel = selectedLabelString()
    return q !== '' && selLabel.length === q.length && collatorFilter().contains(selLabel, q)
  })

  const filterQuery = createMemo(() =>
    shouldBypassFiltering() ? '' : (props.filterQuery ?? query()),
  )

  const shouldIgnoreExternalFiltering = createMemo(() => {
    if (!hasItems() || props.filteredItems === undefined || !shouldBypassFiltering()) {
      return false
    }
    const col = collection()
    return !col || col.hasValue(selectedValue(), isItemEqualToValue())
  })

  const flatItems = createMemo<ReadonlyArray<Item>>(() => {
    const current = items()
    return current ? flattenLeafItems<Item>(current) : EMPTY_ARRAY
  })

  const filteredItems = createMemo<ReadonlyArray<Item> | ReadonlyArray<Group<Item>>>(() => {
    if (props.filteredItems !== undefined && !shouldIgnoreExternalFiltering()) {
      return props.filteredItems
    }

    const currentItems = items()
    if (!currentItems) {
      return EMPTY_ARRAY
    }

    const q = filterQuery()
    const maxLimit = limit()
    const fn = filterFn()
    const toStr = filterItemToString()
    const hasCustomFilter = props.filter !== undefined && props.filter !== null

    if (isGrouped()) {
      const groupedItems = currentItems as ReadonlyArray<Group<Item>>
      const resultingGroups: Array<Group<Item>> = []
      let currentCount = 0

      for (const group of groupedItems) {
        if (maxLimit > -1 && currentCount >= maxLimit) {
          break
        }
        const remainingLimit = maxLimit > -1 ? maxLimit - currentCount : Infinity
        const bypassEmpty = q === '' && !hasCustomFilter
        const itemsToTake = bypassEmpty ? group.items.slice(0, remainingLimit) : []

        if (!bypassEmpty) {
          for (const item of group.items) {
            if (itemsToTake.length >= remainingLimit) {
              break
            }
            if (fn(item, q, toStr)) {
              itemsToTake.push(item)
            }
          }
        }

        if (itemsToTake.length > 0) {
          resultingGroups.push({ ...group, items: itemsToTake })
          currentCount += itemsToTake.length
        }
      }

      return resultingGroups
    }

    const flat = flatItems()
    if (q === '' && !hasCustomFilter) {
      return maxLimit > -1 ? flat.slice(0, maxLimit) : flat
    }

    const limitedItems: Array<Item> = []
    for (const item of flat) {
      if (maxLimit > -1 && limitedItems.length >= maxLimit) {
        break
      }
      if (fn(item, q, toStr)) {
        limitedItems.push(item)
      }
    }
    return limitedItems
  })

  const flatFilteredItems = createMemo<ReadonlyArray<Item>>(() =>
    flattenLeafItems<Item>(filteredItems()),
  )
  const isLogicalVirtualized = (): boolean =>
    virtualized() && (hasItems() || props.filteredItems !== undefined)

  const hasNullItemLabel = createMemo(() => {
    const currentItems = storeItems()
    if (!currentItems) {
      return false
    }
    const flat = flattenLeafItems(currentItems)
    return flat.some(
      (item) =>
        item !== undefined &&
        item !== null &&
        typeof item === 'object' &&
        'value' in item &&
        (item as { value: unknown }).value === null &&
        'label' in item &&
        (item as { label: unknown }).label !== undefined &&
        (item as { label: unknown }).label !== null &&
        (item as { label: unknown }).label !== '',
    )
  })

  const hasSelectionChips = createMemo(
    () => multiple() && Array.isArray(selectedValue()) && selectedValue().length > 0,
  )

  const resolveItemValue = (rawValue: any): any => {
    const toVal = itemToValue()
    if (!toVal || rawValue === null || rawValue === undefined) {
      return rawValue
    }
    if (typeof rawValue === 'object') {
      return toVal(rawValue)
    }
    return rawValue
  }

  const isValueSelected = (val: any): boolean => {
    const mode = selectionMode()
    if (mode === 'none') {
      return false
    }
    const resolvedVal = resolveItemValue(val)
    const current = selectedValue()
    const eq = isItemEqualToValue()
    if (mode === 'multiple') {
      return Array.isArray(current) && selectedValueIncludes(current, resolvedVal, eq)
    }
    return compareItemEquality(resolvedVal, current, eq)
  }

  const highlightProjection = createHighlightProjection<string>()
  const indexHighlightProjection = createHighlightProjection<number>()
  const highlightedId = highlightProjection.activeKey

  const logicalCollection = createLogicalCollection<Item, ComboboxRegisteredItem>({
    items: flatFilteredItems,
    onMountIndex: (idx, item) => {
      if (untrack(isLogicalVirtualized) && untrack(activeIndex) === idx) {
        highlightProjection.setActive(item.id)
      }
    },
  })

  // Register/unregister DOM items sorted lazily in document order
  const registerItem = (item: ComboboxRegisteredItem) => {
    const idx = untrack(item.index)
    const unregisterMounted =
      idx !== undefined && idx >= 0 ? logicalCollection.registerMounted(idx, item) : undefined
    registeredItemsMap.set(item.id, item)
    setRegisteredItemsVersion((v) => v + 1)
    return () => {
      unregisterMounted?.()
      if (registeredItemsMap.get(item.id) === item) {
        registeredItemsMap.delete(item.id)
        setRegisteredItemsVersion((v) => v + 1)
      }
    }
  }

  createEffect(
    () => {
      const idx = activeIndex()
      if (idx === undefined || idx === null) {
        return undefined
      }
      if (isLogicalVirtualized()) {
        logicalCollection.mountedVersion()
        return logicalCollection.getMountedIdAt(idx)
      }
      return registeredItems()[idx]?.id
    },
    (id) => {
      highlightProjection.setActive(id)
    },
    { defer: true },
  )

  let lastNotifiedValue: any = undefined
  let lastNotifiedIndex: number = -1

  const setActiveIndex = (
    index: number | null,
    reason: ComboboxHighlightEventReason = 'none',
    event?: Event,
  ) => {
    setActiveIndexSignal(index)
    indexHighlightProjection.setActive(index)

    let nextVal: any
    if (untrack(isLogicalVirtualized)) {
      const mounted =
        index !== undefined && index !== null ? logicalCollection.getMountedAt(index) : undefined
      highlightProjection.setActive(mounted?.id)
      nextVal =
        mounted !== undefined
          ? mounted.value
          : index !== undefined && index !== null
            ? logicalCollection.getItemAt(index)
            : undefined
    } else {
      const list = untrack(registeredItems)
      const item = index !== undefined && index !== null ? list[index] : undefined
      highlightProjection.setActive(item?.id)
      nextVal = item ? item.value : undefined
    }

    const nextIdx = index ?? -1

    if (nextIdx !== lastNotifiedIndex || !Object.is(nextVal, lastNotifiedValue)) {
      lastNotifiedIndex = nextIdx
      lastNotifiedValue = nextVal
      props.onItemHighlighted?.(
        nextVal,
        createGenericEventDetails(reason, event, {
          index: nextIdx,
        }) as ComboboxHighlightEventDetails,
      )
    }
  }

  // Auto-highlight effect
  createEffect(
    () => {
      const isOpen = open() || inline()
      const mode = autoHighlight()
      const q = inputValue()
      const logical = isLogicalVirtualized()
      return {
        isOpen,
        mode,
        q,
        logical,
        flat: logical ? flatFilteredItems() : undefined,
        list: logical ? undefined : registeredItems(),
      }
    },
    ({ isOpen, mode, logical, flat, list }) => {
      if (!isOpen) {
        if (untrack(activeIndex) !== null) {
          setActiveIndex(null, 'none')
        }
        return
      }
      if (logical && flat) {
        const current = untrack(activeIndex)
        if (mode === 'always' || (mode === 'input-change' && untrack(queryChangedAfterOpen))) {
          const firstEnabled = logicalCollection.getFirstEnabledIndex()
          if (firstEnabled >= 0) {
            setActiveIndex(firstEnabled, 'none')
          } else if (current !== null) {
            setActiveIndex(null, 'none')
          }
        } else if (current !== null && (current < 0 || current >= flat.length)) {
          setActiveIndex(null, 'none')
        }
        return
      }
      if (
        list &&
        (mode === 'always' || (mode === 'input-change' && untrack(queryChangedAfterOpen)))
      ) {
        const firstEnabled = list.findIndex((item) => !untrack(item.disabled))
        if (firstEnabled >= 0) {
          setActiveIndex(firstEnabled, 'none')
        } else if (untrack(activeIndex) !== null) {
          setActiveIndex(null, 'none')
        }
      }
    },
  )

  const navigateList = (direction: 'next' | 'prev' | 'first' | 'last', event: KeyboardEvent) => {
    if (untrack(isLogicalVirtualized)) {
      if (logicalCollection.count() === 0) {
        return
      }
      const nextIndex = logicalCollection.getNextEnabledIndex(untrack(activeIndex), direction, {
        loop: untrack(loopFocus),
      })

      if (nextIndex >= 0) {
        setActiveIndex(nextIndex, 'keyboard', event)
        const mountedEl = logicalCollection.getMountedElementAt(nextIndex)
        const scrollContainer = untrack(listElement) ?? untrack(popupElement)
        if (mountedEl && scrollContainer) {
          scrollIntoViewWithin(mountedEl, scrollContainer)
        }
      }
      return
    }

    const list = untrack(registeredItems)
    if (list.length === 0) {
      return
    }
    const current = untrack(activeIndex)
    const shouldLoop = untrack(loopFocus)
    const nextIndex =
      direction === 'first' || direction === 'last'
        ? findBoundaryEnabledIndex(list, direction === 'last')
        : findNextEnabledIndex(list, current ?? -1, direction === 'next' ? 1 : -1, shouldLoop)

    if (nextIndex >= 0) {
      highlightListItemByIndex(list, nextIndex, {
        onHighlight(_item, idx) {
          setActiveIndex(idx, 'keyboard', event)
        },
        scrollContainer: untrack(listElement) ?? untrack(popupElement),
      })
    }
  }

  const requestSubmit = () => {
    const el = untrack(inputElement) ?? untrack(hiddenInputElement)
    const owningForm = el?.form ?? el?.closest('form')
    if (owningForm) {
      if (typeof owningForm.requestSubmit === 'function') {
        owningForm.requestSubmit()
      } else {
        owningForm.submit()
      }
    }
  }

  const handleSelection = (
    itemValue: any,
    event: MouseEvent | PointerEvent | KeyboardEvent,
    reason: ComboboxChangeEventReason = 'item-press',
  ) => {
    if (untrack(disabled) || untrack(readOnly)) {
      return
    }

    const resolvedItemValue = untrack(() => resolveItemValue(itemValue))
    const mode = untrack(selectionMode)
    const details = createChangeEventDetails(reason, event)

    if (mode === 'none') {
      props.onItemSelect?.(resolvedItemValue, details)
      if (details.isCanceled) {
        return
      }
      if (untrack(fillInputOnItemPress)) {
        const label = stringifyValueLabel(resolvedItemValue)
        setInputValue(label, details)
      }
      if (!details.isCanceled) {
        if (!untrack(inline) && untrack(closeOnSelect)) {
          setOpen(false, createChangeEventDetails('item-press', event))
        }
        if (untrack(submitOnItemClick)) {
          requestSubmit()
        }
      }
      return
    }

    if (mode === 'multiple') {
      const current = Array.isArray(untrack(selectedValue)) ? untrack(selectedValue) : []
      const eq = untrack(isItemEqualToValue)
      const alreadySelected = selectedValueIncludes(current, resolvedItemValue, eq)
      const limitCount = untrack(maxValues)
      if (!alreadySelected && limitCount !== undefined && current.length >= limitCount) {
        return
      }
      const nextValues = alreadySelected
        ? removeItem(current, resolvedItemValue, eq)
        : [...current, resolvedItemValue]

      setSelectedValue(nextValues, details)
      if (!details.isCanceled) {
        props.onItemSelect?.(resolvedItemValue, details)
        if (untrack(fillInputOnItemPress) && untrack(inputValue) !== '') {
          setInputValue('', createChangeEventDetails('item-press', event))
        }
        if (!untrack(inline) && untrack(closeOnSelect)) {
          setOpen(false, createChangeEventDetails('item-press', event))
        }
      }
      return
    }

    // Single selection mode
    setSelectedValue(resolvedItemValue, details)
    if (!details.isCanceled) {
      props.onItemSelect?.(resolvedItemValue, details)
      if (untrack(fillInputOnItemPress) && props.selectedValue === undefined) {
        const label = stringifyValueLabel(resolvedItemValue)
        setInputValue(label, createChangeEventDetails('item-press', event))
      }
      if (!untrack(inline) && untrack(closeOnSelect)) {
        setOpen(false, createChangeEventDetails('item-press', event))
      }
    }
  }

  const isOptionDisabled = (item: any): boolean => {
    if (
      typeof item === 'object' &&
      item !== null &&
      'disabled' in item &&
      Boolean((item as { disabled?: unknown }).disabled)
    ) {
      return true
    }
    const resolvedVal = resolveItemValue(item)
    const eq = untrack(isItemEqualToValue)
    const mounted = untrack(registeredItems)
    for (let i = 0; i < mounted.length; i += 1) {
      const entry = mounted[i]!
      if (compareItemEquality(resolveItemValue(entry.value), resolvedVal, eq)) {
        if (untrack(entry.disabled)) {
          return true
        }
      }
    }
    return false
  }

  const handleCreateItem = (rawInput: string, event: Event): boolean => {
    if (
      untrack(disabled) ||
      untrack(readOnly) ||
      untrack(selectionMode) === 'none' ||
      typeof props.createItem !== 'function'
    ) {
      return false
    }
    const trimmed = rawInput.trim()
    if (!trimmed) {
      return false
    }

    const isMultiple = untrack(multiple)
    const current =
      isMultiple && Array.isArray(untrack(selectedValue)) ? untrack(selectedValue) : []
    const limitCount = untrack(maxValues)
    if (isMultiple && limitCount !== undefined && current.length >= limitCount) {
      return false
    }

    const labelFn = untrack(itemToStringLabel)
    const eq = untrack(isItemEqualToValue)
    const available = untrack(flatItems)
    const matched = available.find(
      (item) => stringifyAsLabel(item, labelFn).toLowerCase() === trimmed.toLowerCase(),
    )
    if (matched !== undefined && isOptionDisabled(matched)) {
      return false
    }

    const created = props.createItem(trimmed)
    if (created === null || created === undefined) {
      return false
    }
    if (isMultiple && selectedValueIncludes(current, created, eq)) {
      return false
    }

    const details = createChangeEventDetails('input-change', event)
    props.onCreateItem?.(created, details)
    if (details.isCanceled) {
      return true
    }
    handleSelection(created, event as KeyboardEvent, 'input-change')
    return true
  }

  const handleTokenizeInput = (text: string, event: Event): boolean => {
    if (untrack(disabled) || untrack(readOnly) || untrack(selectionMode) === 'none') {
      return false
    }
    const separators = untrack(tokenSeparators)
    if (!separators || separators.length === 0) {
      return false
    }
    const activeSeparators = separators.filter((sep) => sep.length > 0)
    const hasSep = activeSeparators.some((sep) => text.includes(sep))
    if (!hasSep) {
      return false
    }
    const escaped = activeSeparators.map((sep) =>
      sep.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`),
    )
    if (escaped.length === 0) {
      return false
    }
    const tokens = text
      .split(new RegExp(escaped.join('|')))
      .map((part) => part.trim())
      .filter((part) => part.length > 0)
    if (tokens.length === 0) {
      return false
    }

    const available = untrack(flatItems)
    const labelFn = untrack(itemToStringLabel)
    const eq = untrack(isItemEqualToValue)

    if (untrack(multiple)) {
      const current = Array.isArray(untrack(selectedValue)) ? [...untrack(selectedValue)] : []
      const limitCount = untrack(maxValues)
      const accepted: Array<any> = []
      const unconsumed: Array<string> = []

      for (const token of tokens) {
        const atCapacity =
          limitCount !== undefined && current.length + accepted.length >= limitCount
        const matched = available.find(
          (item) => stringifyAsLabel(item, labelFn).toLowerCase() === token.toLowerCase(),
        )
        if (matched !== undefined) {
          if (isOptionDisabled(matched)) {
            unconsumed.push(token)
            continue
          }
          const resolvedVal = resolveItemValue(matched)
          if (
            selectedValueIncludes(current, resolvedVal, eq) ||
            selectedValueIncludes(accepted, resolvedVal, eq)
          ) {
            continue
          }
          if (atCapacity) {
            unconsumed.push(token)
            continue
          }
          accepted.push(resolvedVal)
        } else if (typeof props.createItem === 'function') {
          if (atCapacity) {
            unconsumed.push(token)
            continue
          }
          const created = props.createItem(token)
          if (created === null || created === undefined) {
            unconsumed.push(token)
            continue
          }
          if (
            selectedValueIncludes(current, created, eq) ||
            selectedValueIncludes(accepted, created, eq)
          ) {
            continue
          }
          const createDetails = createChangeEventDetails('input-change', event)
          props.onCreateItem?.(created, createDetails)
          if (createDetails.isCanceled) {
            unconsumed.push(token)
            continue
          }
          accepted.push(created)
        } else {
          unconsumed.push(token)
        }
      }

      if (accepted.length === 0) {
        // Nothing was accepted: fall back to native paste so user text is not discarded.
        return false
      }

      const details = createChangeEventDetails('input-change', event)
      setSelectedValue([...current, ...accepted], details)
      if (details.isCanceled) {
        return false
      }

      for (const item of accepted) {
        props.onItemSelect?.(item, details)
      }

      if (unconsumed.length > 0) {
        const joinSep = activeSeparators[0] === ' ' ? ' ' : `${activeSeparators[0]} `
        setInputValue(unconsumed.join(joinSep), createChangeEventDetails('input-change', event))
      } else if (untrack(fillInputOnItemPress)) {
        setInputValue('', createChangeEventDetails('input-change', event))
      }

      if (!untrack(isAlwaysOpen) && untrack(closeOnSelect)) {
        setOpen(false, createChangeEventDetails('input-change', event))
      }
      return true
    }

    // Single selection mode: select the first valid non-disabled, non-canceled token.
    for (const token of tokens) {
      const matched = available.find(
        (item) => stringifyAsLabel(item, labelFn).toLowerCase() === token.toLowerCase(),
      )
      if (matched !== undefined) {
        if (isOptionDisabled(matched)) {
          continue
        }
        const resolvedVal = resolveItemValue(matched)
        const details = createChangeEventDetails('input-change', event)
        setSelectedValue(resolvedVal, details)
        if (details.isCanceled) {
          return false
        }
        props.onItemSelect?.(resolvedVal, details)
        if (untrack(fillInputOnItemPress) && props.selectedValue === undefined) {
          setInputValue(
            stringifyValueLabel(resolvedVal),
            createChangeEventDetails('input-change', event),
          )
        }
        if (!untrack(isAlwaysOpen) && untrack(closeOnSelect)) {
          setOpen(false, createChangeEventDetails('input-change', event))
        }
        return true
      }
      if (typeof props.createItem === 'function') {
        const created = props.createItem(token)
        if (created === null || created === undefined) {
          continue
        }
        const createDetails = createChangeEventDetails('input-change', event)
        props.onCreateItem?.(created, createDetails)
        if (createDetails.isCanceled) {
          continue
        }
        const details = createChangeEventDetails('input-change', event)
        setSelectedValue(created, details)
        if (details.isCanceled) {
          return false
        }
        props.onItemSelect?.(created, details)
        if (untrack(fillInputOnItemPress) && props.selectedValue === undefined) {
          setInputValue(
            stringifyValueLabel(created),
            createChangeEventDetails('input-change', event),
          )
        }
        if (!untrack(isAlwaysOpen) && untrack(closeOnSelect)) {
          setOpen(false, createChangeEventDetails('input-change', event))
        }
        return true
      }
    }

    return false
  }

  const handleClear = (event: MouseEvent | KeyboardEvent) => {
    if (untrack(disabled) || untrack(readOnly)) {
      return
    }
    const mode = untrack(selectionMode)
    const clearDetails = createChangeEventDetails('clear-press', event)
    if (mode === 'multiple') {
      setSelectedValue([], clearDetails)
    } else if (mode === 'single') {
      setSelectedValue(null, clearDetails)
    }
    if (!clearDetails.isCanceled) {
      setInputValue('', createChangeEventDetails('clear-press', event))
    }
    setActiveIndex(null, 'none', event)
    untrack(inputElement)?.focus()
  }

  const serializedHiddenValues = createMemo<Array<string>>(() => {
    if (selectionMode() === 'none') {
      return []
    }
    const val = selectedValue()
    if (multiple()) {
      if (!Array.isArray(val) || val.length === 0) {
        return []
      }
      return val.map((v) => stringifyAsValue(v, props.itemToStringValue))
    }
    return [stringifyAsValue(val, props.itemToStringValue)]
  })

  const rootContextValue: ComboboxRootContextValue = {
    id,
    listId,
    setListId,
    popupId,
    setPopupId,
    labelId,
    setLabelId,
    selectionMode,
    multiple,
    open: effectiveOpen,
    mounted: () => transition.mounted() || unmountPrevented() || inline(),
    transitionStatus: transition.transitionStatus,
    transition,
    setOpen,
    selectedValue,
    setSelectedValue,
    hasSelectedValue,
    inputValue,
    setInputValue,
    disabled,
    readOnly,
    required,
    name,
    form,
    grid,
    virtualized,
    inline,
    modal,
    closeOnSelect,
    closeOnEscape: overlayPolicy.closeOnEscape,
    closeOnOutsidePress: overlayPolicy.closeOnOutsidePress,
    resetInputOnBlur,
    alwaysShow,
    searchMaxLength,
    tokenSeparators,
    maxValues,
    canCreateItem,
    handleCreateItem,
    handleTokenizeInput,
    openOnInputClick,
    autoHighlight,
    keepHighlight,
    highlightItemOnHover,
    loopFocus,
    autoComplete,
    formAutoComplete,
    fillInputOnItemPress,
    submitOnItemClick,
    itemToStringLabel,
    itemToStringValue: () => props.itemToStringValue,
    isItemEqualToValue,
    isValueSelected,
    hasNullItemLabel,
    hasSelectionChips,
    activeIndex,
    highlightedId,
    useItemHighlighted: highlightProjection.useHighlighted,
    useItemHighlightedByIndex: indexHighlightProjection.useHighlighted,
    setActiveIndex,
    items: registeredItems,
    getItemByIndex: (idx) => logicalCollection.getMountedAt(idx),
    registerItem,
    handleSelection,
    requestSubmit,
    inputElement,
    setInputElement,
    inputGroupElement,
    setInputGroupElement,
    triggerElement,
    setTriggerElement,
    chipsElement,
    setChipsElement,
    positionerElement,
    setPositionerElement,
    popupElement,
    setPopupElement,
    setPortalContainer,
    listElement,
    setListElement,
    clearElement,
    setClearElement,
    registerDismissElement(el) {
      dismissElements.add(el)
      return () => {
        dismissElements.delete(el)
      }
    },
    isDismissElement(node) {
      for (const el of dismissElements) {
        if (el === node || el.contains(node)) {
          return true
        }
      }
      return false
    },
    inputInsidePopup,
    setInputInsidePopup,
    side,
    setSide,
    align,
    setAlign,
    anchorHidden,
    setAnchorHidden,
    instantType,
    setInstantType,
    layerEntry,
    inputFocused,
    setInputFocused,
    storeItems,
    filteredItems,
    flatFilteredItems,
    getSelectionEvent: () => selectionEvent,
    setSelectionEvent: (event) => {
      selectionEvent = event
    },
    handleClear,
    navigateList,
  }

  onCleanup(() => {
    registeredItemsMap.clear()
    logicalCollection.clearMounted()
    hiddenInputs.clear()
  })

  return (
    <ComboboxRootContextProvider value={rootContextValue}>
      {props.children}
      <Show when={Boolean(name()) && selectionMode() !== 'none'}>
        <Show
          when={multiple()}
          fallback={
            <HiddenInput
              ref={(el) => {
                setHiddenInputElement(el)
                hiddenInputs.set(el, () => untrack(serializedHiddenValues)[0] ?? '')
              }}
              name={name()}
              form={form()}
              value={serializedHiddenValues()[0] ?? ''}
              disabled={disabled()}
              required={required()}
            />
          }
        >
          <Show
            when={serializedHiddenValues().length > 0}
            fallback={
              <HiddenInput
                ref={(el) => setHiddenInputElement(el)}
                name={name()}
                form={form()}
                value=""
                disabled={disabled()}
                required={required()}
              />
            }
          >
            <For each={serializedHiddenValues()}>
              {(val, idx) => {
                let itemEl: HTMLInputElement | undefined
                onCleanup(() => {
                  if (itemEl) {
                    hiddenInputs.delete(itemEl)
                  }
                })
                return (
                  <HiddenInput
                    ref={(el) => {
                      itemEl = el
                      if (untrack(idx) === 0) {
                        setHiddenInputElement(el)
                      }
                      hiddenInputs.set(el, () => val)
                    }}
                    name={name()}
                    form={form()}
                    value={val}
                    disabled={disabled()}
                  />
                )
              }}
            </For>
          </Show>
        </Show>
      </Show>
    </ComboboxRootContextProvider>
  )
}

export namespace AriaCombobox {
  export type Props<
    Value = any,
    Mode extends ComboboxSelectionMode = 'none',
    Item = Value,
  > = AriaComboboxProps<Value, Mode, Item>
  export type State = AriaComboboxState
  export type Actions = AriaComboboxActions
  export type ChangeEventReason = AriaComboboxChangeEventReason
  export type ChangeEventDetails = AriaComboboxChangeEventDetails
  export type OpenChangeEventDetails = AriaComboboxOpenChangeEventDetails
  export type HighlightEventReason = AriaComboboxHighlightEventReason
  export type HighlightEventDetails = AriaComboboxHighlightEventDetails
}
