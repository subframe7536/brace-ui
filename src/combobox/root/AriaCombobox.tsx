import type { JSX } from '@solidjs/web'
import {
  createEffect,
  createMemo,
  createSignal,
  flush,
  For,
  onCleanup,
  Show,
  untrack,
} from 'solid-js'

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
import {
  createFormResetListener,
  getResetFormFromEvent,
  preserveNativeControlOnReset,
} from '../../internals/form-reset'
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
import { compareDomPosition, getEventTarget, isElement, isNode } from '../../internals/overlay/dom'
import {
  acquireInteractionTypeTracker,
  getLastInteractionType,
} from '../../internals/overlay/focus'
import type { InteractionType } from '../../internals/overlay/focus'
import { getPressPopupInstantType } from '../../internals/overlay/instant'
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
import { flattenLeafItems, isGroupedItems, resolveSelectedLabel } from './utils/resolveValueLabel'
import type { Group } from './utils/resolveValueLabel'

function buildGridRows(
  list: ReadonlyArray<ComboboxRegisteredItem>,
  useLogicalIndex: boolean,
): Array<Array<{ index: number; disabled: boolean }>> {
  const rowMap = new Map<Element | number, Array<{ index: number; disabled: boolean }>>()
  let syntheticRowKey = 0
  for (let i = 0; i < list.length; i += 1) {
    const entry = list[i]!
    const el = untrack(entry.element)
    const rowEl = el?.closest('[role="row"]')
    const key: Element | number = rowEl ?? syntheticRowKey++
    let row = rowMap.get(key)
    if (!row) {
      row = []
      rowMap.set(key, row)
    }
    const idx = useLogicalIndex ? (untrack(entry.index) ?? i) : i
    row.push({ index: idx, disabled: untrack(entry.disabled) })
  }
  return Array.from(rowMap.values())
}

function findGridVerticalTarget(
  rows: ReadonlyArray<ReadonlyArray<{ index: number; disabled: boolean }>>,
  current: number,
  direction: 'up' | 'down',
  shouldLoop: boolean,
): number {
  let curRow = -1
  let curCol = -1
  for (let r = 0; r < rows.length; r += 1) {
    const c = rows[r]!.findIndex((cell) => cell.index === current)
    if (c >= 0) {
      curRow = r
      curCol = c
      break
    }
  }
  if (curRow < 0 || rows.length === 0) {
    return -1
  }
  const delta = direction === 'down' ? 1 : -1
  for (let step = 1; step <= rows.length; step += 1) {
    let targetRowIdx = curRow + delta * step
    if (targetRowIdx < 0 || targetRowIdx >= rows.length) {
      if (!shouldLoop) {
        break
      }
      targetRowIdx = ((targetRowIdx % rows.length) + rows.length) % rows.length
    }
    if (targetRowIdx === curRow) {
      break
    }
    const targetRow = rows[targetRowIdx]!
    if (targetRow.length === 0) {
      continue
    }
    const clampedCol = Math.min(curCol, targetRow.length - 1)
    for (let offset = 0; offset < targetRow.length; offset += 1) {
      const leftIdx = clampedCol - offset
      if (leftIdx >= 0 && !targetRow[leftIdx]!.disabled) {
        return targetRow[leftIdx]!.index
      }
      if (offset > 0) {
        const rightIdx = clampedCol + offset
        if (rightIdx < targetRow.length && !targetRow[rightIdx]!.disabled) {
          return targetRow[rightIdx]!.index
        }
      }
    }
  }
  return -1
}

function inferVirtualGridStride(
  rows: ReadonlyArray<ReadonlyArray<{ index: number; disabled: boolean }>>,
  totalCount: number,
): number | null {
  if (rows.length === 0) {
    return null
  }
  const sortedRows = [...rows].sort((a, b) => (a[0]?.index ?? 0) - (b[0]?.index ?? 0))
  for (const row of sortedRows) {
    if (row.length === 0) {
      return null
    }
    for (let c = 1; c < row.length; c += 1) {
      if (row[c]!.index !== row[0]!.index + c) {
        return null
      }
    }
  }
  const lastRow = sortedRows.at(-1)!
  const lastRowEndsCollection = lastRow.at(-1)!.index === totalCount - 1
  if (sortedRows.length === 1 && lastRowEndsCollection) {
    return null
  }
  const fullRows =
    sortedRows.length > 1 && lastRowEndsCollection && lastRow.length < sortedRows[0]!.length
      ? sortedRows.slice(0, -1)
      : sortedRows
  const stride = fullRows[0]!.length
  if (stride <= 1) {
    return null
  }
  for (const row of fullRows) {
    if (row.length !== stride || row[0]!.index % stride !== 0) {
      return null
    }
  }
  if (lastRowEndsCollection && (lastRow.length > stride || lastRow[0]!.index % stride !== 0)) {
    return null
  }
  return stride
}

function findVirtualGridVerticalTarget(
  stride: number,
  totalCount: number,
  current: number,
  direction: 'up' | 'down',
  shouldLoop: boolean,
  isIndexDisabled: (index: number) => boolean,
): number {
  const rowCount = Math.ceil(totalCount / stride)
  if (rowCount <= 1) {
    return -1
  }
  const curRow = Math.floor(current / stride)
  const curCol = current % stride
  const delta = direction === 'down' ? 1 : -1
  for (let step = 1; step <= rowCount; step += 1) {
    let targetRow = curRow + delta * step
    if (targetRow < 0 || targetRow >= rowCount) {
      if (!shouldLoop) {
        break
      }
      targetRow = ((targetRow % rowCount) + rowCount) % rowCount
    }
    if (targetRow === curRow) {
      break
    }
    const rowStart = targetRow * stride
    const rowEnd = Math.min(totalCount - 1, rowStart + stride - 1)
    const rowLen = rowEnd - rowStart + 1
    const clampedCol = Math.min(curCol, rowLen - 1)
    for (let offset = 0; offset < rowLen; offset += 1) {
      const leftCol = clampedCol - offset
      if (leftCol >= 0 && !isIndexDisabled(rowStart + leftCol)) {
        return rowStart + leftCol
      }
      if (offset > 0) {
        const rightCol = clampedCol + offset
        if (rightCol < rowLen && !isIndexDisabled(rowStart + rightCol)) {
          return rowStart + rightCol
        }
      }
    }
  }
  return -1
}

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
  /** Updates Autocomplete's inline completion independently of the public highlight reason. */
  onInlineHighlight?: ((value: Value | undefined) => void) | undefined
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
   * Whether blurring the input in single-selection mode resets the input text to the selected item's label.
   * @default true
   */
  resetInputOnBlur?: boolean | undefined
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
function hasDisabledMetadata(item: unknown): boolean {
  return (
    typeof item === 'object' &&
    item !== null &&
    'disabled' in item &&
    Boolean((item as { disabled?: unknown }).disabled)
  )
}

export function AriaCombobox<
  Value = any,
  Mode extends ComboboxSelectionMode = 'none',
  Item = Value,
>(props: AriaComboboxProps<Value, Mode, Item>): JSX.Element {
  // Per-document interaction tracker is registered below after element signals.
  const formCtx = useFormContext()
  const fieldCtx = useFieldRootContext()

  const UNSET_DOM_ID = Symbol('unset-dom-id')
  const id = createId(() => props.id, 'combobox')
  const [registeredListId, setRegisteredListId] = createSignal<
    string | undefined | typeof UNSET_DOM_ID
  >(UNSET_DOM_ID)
  const [registeredPopupId, setRegisteredPopupId] = createSignal<
    string | undefined | typeof UNSET_DOM_ID
  >(UNSET_DOM_ID)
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
  const resetInputOnBlur = (): boolean => props.resetInputOnBlur ?? true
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

  const [forceMounted, setForceMounted] = createSignal(false)
  const [queryChangedAfterOpen, setQueryChangedAfterOpen] = createSignal(false)
  const [closeQuery, setCloseQuery] = createSignal<string | null>(null)
  const [activeIndex, setActiveIndexSignal] = createSignal<number | null>(null)
  let pendingOpenHighlight: { direction: 'next' | 'prev'; event: KeyboardEvent } | null = null
  let pendingInitialSelectionHighlight = false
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
  const listId = createMemo(() => {
    if (!listElement()) {
      return `${id()}-list`
    }
    const registered = registeredListId()
    return registered === UNSET_DOM_ID ? `${id()}-list` : registered
  })
  const setListId = (nextId: string | undefined): void => {
    setRegisteredListId(nextId)
  }
  const popupId = createMemo(() => {
    const fallback = getComboboxPopupId(id()) ?? `${id()}-popup`
    if (!popupElement()) {
      return fallback
    }
    const registered = registeredPopupId()
    return registered === UNSET_DOM_ID ? fallback : registered
  })
  const setPopupId = (nextId: string | undefined): void => {
    setRegisteredPopupId(nextId)
  }
  const [clearElement, setClearElement] = createSignal<HTMLButtonElement | undefined>(undefined)
  const dismissElements = new Set<HTMLElement>()
  const [hiddenInputElement, setHiddenInputElement] = createSignal<HTMLInputElement | undefined>(
    undefined,
  )
  const [inputInsidePopupSignal, setInputInsidePopupSignal] = createSignal(false)
  const inputInsidePopup = inputInsidePopupSignal
  let hasUserEditedInput = false
  let inputValueIsUserTyped = false
  let selectionRevision = 0
  let inputRevision = 0
  const rollbackSelectionSync: { fn?: (val: any) => void } = {}
  let pendingResetRollback:
    | {
        event: Event
        selectionRevision: number
        inputRevision: number
        prevHasUserEditedInput: boolean
        prevInputValueIsUserTyped: boolean
        prevQueryChangedAfterOpen: boolean
        prevSelected: any
        selectedChanged: boolean
        prevInput: string
        inputChanged: boolean
        prevInputDomValue: string | undefined
        prevHiddenDomValue: string | undefined
      }
    | undefined

  const reconcilePendingReset = (finalize = false) => {
    const pending = pendingResetRollback
    if (!pending) {
      return
    }
    if (pending.event.defaultPrevented) {
      pendingResetRollback = undefined
      const canRestoreSelection = pending.selectionRevision === selectionRevision
      const canRestoreInput = pending.inputRevision === inputRevision
      if (pending.selectedChanged && canRestoreSelection) {
        setSelectedValueInternal(pending.prevSelected)
        rollbackSelectionSync.fn?.(pending.prevSelected)
      }
      if (canRestoreInput) {
        hasUserEditedInput = pending.prevHasUserEditedInput
        inputValueIsUserTyped = pending.prevInputValueIsUserTyped
        setQueryChangedAfterOpen(pending.prevQueryChangedAfterOpen)
        if (pending.inputChanged) {
          setInputValueInternal(pending.prevInput)
        }
        const inputEl = untrack(inputElement)
        if (inputEl && pending.prevInputDomValue !== undefined) {
          inputEl.value = pending.prevInputDomValue
        }
      }
      const hiddenEl = untrack(hiddenInputElement)
      if (
        hiddenEl &&
        pending.prevHiddenDomValue !== undefined &&
        (untrack(selectionMode) === 'none' ? canRestoreInput : canRestoreSelection)
      ) {
        hiddenEl.value = pending.prevHiddenDomValue
      }
      return
    }
    if (finalize && pending.event.eventPhase === 0) {
      pendingResetRollback = undefined
    }
  }

  const setInputInsidePopup = (inside: boolean) => {
    setInputInsidePopupSignal(inside)
    reconcilePendingReset()
    if (
      inside &&
      !hasUserEditedInput &&
      (!hasExplicitInputValue || untrack(inputValue) !== initialInputValue) &&
      props.inputValue === undefined &&
      untrack(single) &&
      untrack(inputValue) !== ''
    ) {
      setInputValueInternal('')
    }
  }
  const [inputFocused, setInputFocused] = createSignal(false)
  let triggerDragActive = false

  // Positioning state
  const [side, setSide] = createSignal<Side>('bottom')
  const [align, setAlign] = createSignal<Align>('start')
  const [anchorHidden, setAnchorHidden] = createSignal(false)
  const [instantType, setInstantType] = createSignal<'click' | 'dismiss' | undefined>(undefined)

  let selectionEvent: MouseEvent | PointerEvent | KeyboardEvent | null = null

  const [unmountPrevented, setUnmountPreventedSignal] = createSignal(false)
  // Mirrors `unmountPrevented` synchronously so the `unmount` action and exit completion see a
  // `preventUnmountOnClose()` opt-out made earlier in the same batch.
  let unmountPreventedSync = false
  // Set when the exit transition finished while unmounting was prevented, so the `unmount`
  // action reports the deferred `onOpenChangeComplete(false)` exactly once.
  let exitCompletedWhilePrevented = false
  function setUnmountPrevented(next: boolean): void {
    unmountPreventedSync = next
    setUnmountPreventedSignal(next)
  }

  const transition = createTransitionStatus({
    open: () => open() || inline(),
    onOpenChangeComplete: (isOpen) => {
      if (isOpen) {
        exitCompletedWhilePrevented = false
        // A reopen (including a controlled one) clears a pending opt-out.
        if (unmountPreventedSync) {
          setUnmountPrevented(false)
        }
      }
      if (!isOpen && !untrack(open) && !untrack(inline)) {
        setCloseQuery(null)
        reconcilePendingReset()
        if (
          untrack(inputInsidePopup) &&
          props.inputValue === undefined &&
          untrack(inputValue) !== '' &&
          (!hasExplicitInputValue ||
            hasUserEditedInput ||
            untrack(inputValue) !== initialInputValue)
        ) {
          setInputValue(
            '',
            createChangeEventDetails('input-clear', undefined, undefined, { isItemPress: false }),
          )
        }
      }
      if (!isOpen && unmountPreventedSync) {
        exitCompletedWhilePrevented = true
        return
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
  createEffect(
    () =>
      (popupElement() ?? inputElement() ?? triggerElement())?.ownerDocument ??
      (typeof document !== 'undefined' ? document : undefined),
    (doc) => acquireInteractionTypeTracker(doc),
  )

  const layerEntry: OverlayStackEntry = {
    contentElement: popupElement,
    triggerElement: () =>
      inputGroupElement() ?? chipsElement() ?? inputElement() ?? triggerElement(),
    ownerDocument: resolvedOwnerDocument,
  }

  const overlayPolicy = resolveOverlayPolicy({
    modal,
    preventScroll: () => props.preventScroll,
  })
  createOverlayModalEffects({
    active: () => open() && !inline(),
    scrollLockActive: () => (open() || transition.mounted() || unmountPrevented()) && !inline(),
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

  // Forward inputRef prop when hiddenInputElement changes
  createEffect(hiddenInputElement, (el) => {
    const refProp = props.inputRef
    assignInputRef(refProp, el ?? null)
    return () => {
      assignInputRef(refProp, null)
    }
  })

  // Expose imperative actionsRef
  const actions: AriaComboboxActions = {
    // Ends the closing phase after an externally controlled exit animation. It is ignored
    // while the popup is open, matching Base UI.
    unmount() {
      const wasPrevented = unmountPreventedSync
      if (wasPrevented) {
        setUnmountPrevented(false)
      }
      if (wasPrevented && exitCompletedWhilePrevented && !untrack(open)) {
        exitCompletedWhilePrevented = false
        props.onOpenChangeComplete?.(false)
      }
    },
    close() {
      setOpen(false, createChangeEventDetails('imperative-action'))
    },
  }

  createEffect(
    () => props.actionsRef,
    (refProp) => {
      refProp?.(actions)
    },
  )

  let pendingAcceptedInteraction: {
    token: number
    target: boolean
    interactionType: InteractionType
    instantType: 'click' | 'dismiss' | undefined
    isCanceled: () => boolean
  } | null = null
  let pendingAcceptedInteractionToken = 0
  let committedInteractionToken = 0
  let committedInteractionTarget = untrack(open)
  let committedInteractionType: InteractionType = ''

  const resolveInteractionType = (targetOpen: boolean): InteractionType => {
    if (
      pendingAcceptedInteraction &&
      !pendingAcceptedInteraction.isCanceled() &&
      pendingAcceptedInteraction.target === targetOpen
    ) {
      return pendingAcceptedInteraction.interactionType
    }
    if (committedInteractionTarget === targetOpen) {
      return committedInteractionType
    }
    return ''
  }

  createEffect(open, (isOpen, prevOpen) => {
    const pending = pendingAcceptedInteraction
    pendingAcceptedInteraction = null
    committedInteractionTarget = isOpen
    if (pending && !pending.isCanceled() && pending.target === isOpen) {
      committedInteractionToken = pending.token
      committedInteractionType = pending.interactionType
      setInstantType(pending.instantType)
    } else {
      committedInteractionToken = 0
      committedInteractionType = ''
      if (prevOpen !== undefined && isOpen !== prevOpen) {
        setInstantType(undefined)
      }
    }
  })

  const setOpen = (nextOpen: boolean, eventDetails: ComboboxChangeEventDetails) => {
    if (untrack(disabled) && nextOpen) {
      return
    }
    const currentOpen = untrack(open)
    if (currentOpen === nextOpen) {
      return
    }
    if (!nextOpen && !eventDetails.trigger) {
      const closeTrigger = untrack(inputInsidePopup)
        ? untrack(triggerElement)
        : (untrack(inputElement) ?? untrack(triggerElement))
      if (closeTrigger?.isConnected) {
        eventDetails.trigger = closeTrigger
      }
    }
    let preventUnmount = false
    const openDetails: ComboboxOpenChangeEventDetails = Object.assign(eventDetails, {
      preventUnmountOnClose() {
        preventUnmount = true
      },
    })
    const nextInstantType = getPressPopupInstantType(
      nextOpen,
      openDetails.reason,
      openDetails.event,
    )
    const interactionToken = ++pendingAcceptedInteractionToken
    const clearPendingIfCurrent = () => {
      if (pendingAcceptedInteraction?.token === interactionToken) {
        pendingAcceptedInteraction = null
      }
    }
    const finalizePendingInteraction = () => {
      queueMicrotask(clearPendingIfCurrent)
    }
    pendingAcceptedInteraction = {
      token: interactionToken,
      target: nextOpen,
      interactionType: getLastInteractionType(
        untrack(resolvedOwnerDocument) ?? (typeof document !== 'undefined' ? document : undefined),
        openDetails.reason,
        openDetails.event,
      ),
      instantType: nextInstantType,
      isCanceled: () => openDetails.isCanceled,
    }
    try {
      props.onOpenChange?.(nextOpen, openDetails)
    } catch (error) {
      clearPendingIfCurrent()
      throw error
    }
    if (openDetails.isCanceled) {
      clearPendingIfCurrent()
      if (committedInteractionToken === interactionToken) {
        committedInteractionToken = 0
        committedInteractionType = ''
        setInstantType(undefined)
      }
      return
    }
    // A canceled request must not apply its opt-out.
    setUnmountPrevented(!nextOpen && preventUnmount)
    if (!nextOpen) {
      pendingOpenHighlight = null
      pendingInitialSelectionHighlight = false
      triggerDragActive = false
      pendingControlledTypedQuery = undefined
      // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- runtime callers may pass numeric inputValue
      const currentQuery = String(untrack(inputValue)).trim()
      const hadQueryChange = untrack(queryChangedAfterOpen)
      if (!untrack(inline)) {
        setCloseQuery(currentQuery)
      }
      setQueryChangedAfterOpen(false)
      if (
        untrack(multiple) &&
        currentQuery !== '' &&
        (hadQueryChange || eventDetails.reason === 'item-press') &&
        (!untrack(inputInsidePopup) || untrack(inline))
      ) {
        setInputValue(
          '',
          createChangeEventDetails('input-clear', eventDetails.event, undefined, {
            isItemPress: eventDetails.reason === 'item-press',
          }),
        )
      }
      if (preventUnmount) {
        // Keep mounted until actions.unmount() is called
        setOpenInternal(false)
        finalizePendingInteraction()
        return
      }
    } else {
      if (
        eventDetails.reason === 'list-navigation' &&
        untrack(selectionMode) !== 'none' &&
        eventDetails.event &&
        'key' in eventDetails.event &&
        (eventDetails.event.key === 'ArrowDown' || eventDetails.event.key === 'ArrowUp')
      ) {
        pendingOpenHighlight = {
          direction: eventDetails.event.key === 'ArrowUp' ? 'prev' : 'next',
          event: eventDetails.event,
        }
        pendingInitialSelectionHighlight = false
      } else {
        pendingOpenHighlight = null
        pendingInitialSelectionHighlight =
          (untrack(inputInsidePopup) || !untrack(inputElement)) &&
          untrack(selectionMode) !== 'none' &&
          untrack(hasSelectedValue) &&
          eventDetails.reason !== 'input-change'
      }
      setCloseQuery(null)
      setQueryChangedAfterOpen(
        eventDetails.reason === 'input-change' || eventDetails.reason === 'input-clear',
      )
    }
    setOpenInternal(nextOpen)
    finalizePendingInteraction()
  }

  let pendingQueryHighlight:
    | {
        hasQuery: boolean
        selection?: boolean
        toggledValue?: any
      }
    | undefined
  const [queryTransitionTick, setQueryTransitionTick] = createSignal(0)
  let pendingControlledTypedQuery: { prevValue: string; token: number } | undefined
  let controlledTypedQueryToken = 0

  createEffect(
    () => ({ isOpen: open(), val: inputValue() }),
    ({ isOpen, val }) => {
      if (!isOpen) {
        pendingControlledTypedQuery = undefined
        return
      }
      if (pendingControlledTypedQuery && val !== pendingControlledTypedQuery.prevValue) {
        pendingControlledTypedQuery = undefined
        inputRevision += 1
        hasUserEditedInput = true
        inputValueIsUserTyped = true
        setQueryChangedAfterOpen(val.trim() !== '')
      }
    },
    { defer: true },
  )

  const setInputValue = (nextValue: string, eventDetails: ComboboxChangeEventDetails) => {
    const prevValue = untrack(inputValue)
    if (eventDetails.reason === 'input-change' && nextValue === prevValue) {
      return
    }
    props.onInputValueChange?.(nextValue, eventDetails)
    if (eventDetails.isCanceled) {
      return
    }
    inputRevision += 1
    setInputValueInternal(nextValue)
    const isControlled = props.inputValue !== undefined
    if (!isControlled) {
      if (eventDetails.reason === 'input-change') {
        hasUserEditedInput = true
        inputValueIsUserTyped = true
      } else if (eventDetails.reason === 'input-clear' && eventDetails.isItemPress === undefined) {
        hasUserEditedInput = true
        inputValueIsUserTyped = true
      } else {
        inputValueIsUserTyped = false
      }
    } else if (
      eventDetails.reason !== 'input-change' &&
      (eventDetails.reason !== 'input-clear' || eventDetails.isItemPress !== undefined)
    ) {
      inputValueIsUserTyped = false
    }
    const isTyped = eventDetails.reason === 'input-change' || eventDetails.reason === 'input-clear'
    const hadQuery = prevValue.trim() !== ''
    const hasQuery = nextValue.trim() !== ''
    if (isTyped && (hasQuery || hadQuery)) {
      manualHighlight = undefined
      pendingQueryHighlight = { hasQuery }
      setQueryTransitionTick((t) => t + 1)
    }
    if (untrack(open)) {
      if (isControlled) {
        const currentControlled = untrack(inputValue)
        if (isTyped) {
          if (currentControlled !== prevValue) {
            pendingControlledTypedQuery = undefined
            hasUserEditedInput = true
            inputValueIsUserTyped = true
            setQueryChangedAfterOpen(currentControlled.trim() !== '')
          } else {
            const token = ++controlledTypedQueryToken
            pendingControlledTypedQuery = { prevValue, token }
            queueMicrotask(() => {
              if (pendingControlledTypedQuery?.token === token) {
                pendingControlledTypedQuery = undefined
              }
            })
          }
        } else if (currentControlled.trim() !== '') {
          setQueryChangedAfterOpen(true)
        }
      } else {
        setQueryChangedAfterOpen(isTyped ? hasQuery : hasQuery || untrack(queryChangedAfterOpen))
      }
    }
  }

  const setSelectedValue = (nextValue: any, eventDetails: ComboboxChangeEventDetails) => {
    props.onSelectedValueChange?.(nextValue, eventDetails)
    if (eventDetails.isCanceled) {
      return
    }
    selectionRevision += 1
    setSelectedValueInternal(nextValue)
    const fieldName = untrack(name)
    if (fieldName) {
      formCtx.clearErrors(
        fieldName,
        untrack(hiddenInputElement) ?? untrack(inputElement) ?? untrack(triggerElement),
      )
    }
    if (fieldCtx.shouldValidateOnChange()) {
      fieldCtx.validation.change(nextValue)
    }
  }

  const selectedLabelString = createMemo(() => {
    if (!single()) {
      return ''
    }
    const val = selectedValue()
    const customLabel = itemToStringLabel()
    if (customLabel) {
      return stringifyAsLabel(val, customLabel)
    }
    const resolved = resolveSelectedLabel(val, items(), undefined, isItemEqualToValue())
    return typeof resolved === 'string' ? resolved : stringifyAsLabel(val, undefined)
  })

  // Sync single-mode input value when selectedValue changes externally or item labels refresh
  let prevSingleSelected: any = untrack(selectedValue)
  let prevResolvedLabel: string = untrack(selectedLabelString)
  rollbackSelectionSync.fn = (val: any) => {
    prevSingleSelected = val
    prevResolvedLabel = untrack(selectedLabelString)
  }
  createEffect(
    () => ({ isSingle: single(), val: selectedValue(), label: selectedLabelString() }),
    ({ isSingle, val, label }) => {
      if (
        !isSingle ||
        !untrack(fillInputOnItemPress) ||
        hasExplicitInputValue ||
        props.inputValue !== undefined ||
        untrack(inputInsidePopup)
      ) {
        prevSingleSelected = val
        prevResolvedLabel = label
        return
      }
      reconcilePendingReset()
      const selectionChanged = !compareItemEquality(
        val,
        prevSingleSelected,
        untrack(isItemEqualToValue),
      )
      const labelRefreshed =
        !inputValueIsUserTyped &&
        label !== prevResolvedLabel &&
        untrack(inputValue) === prevResolvedLabel
      prevSingleSelected = val
      prevResolvedLabel = label
      if (selectionChanged || labelRefreshed) {
        if (selectionChanged) {
          inputValueIsUserTyped = false
        }
        setInputValueInternal(label)
      }
    },
    { defer: true },
  )

  // Field state synchronization
  const initialSelectedForDirty = untrack(selectedValue)
  const hasSelectedValue = createMemo(() => {
    if (selectionMode() === 'none') {
      // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- runtime callers may pass numeric inputValue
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
          fieldCtx.setDirty(
            isSelectedValueDirty(selVal, initialSelectedForDirty, eq, mode === 'multiple'),
          )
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

  const inputOwnsFormValue = createMemo(
    () => selectionMode() === 'none' && Boolean(inputElement()) && !inputInsidePopup(),
  )
  const hiddenInputOwnsValue = createMemo(() => !multiple() && !inputOwnsFormValue())

  createEffect(
    () => (inputOwnsFormValue() ? inputElement() : hiddenInputElement()),
    (el) => {
      if (!el) {
        return
      }
      return fieldCtx.validation.registerInput(el, {
        getControlElement: () =>
          untrack(inputElement) ?? untrack(triggerElement) ?? untrack(hiddenInputElement) ?? null,
        value: undefined,
      })
    },
  )

  // Form reset listener
  const serializeSelectionForHiddenInput = (val: unknown): string => {
    if (untrack(multiple)) {
      if (!Array.isArray(val) || val.length === 0) {
        return ''
      }
      return val.map((v) => stringifyAsValue(v as Value, props.itemToStringValue)).join(',')
    }
    return stringifyAsValue(val as Value, props.itemToStringValue)
  }
  createFormResetListener(
    () => (inputOwnsFormValue() ? inputElement() : hiddenInputElement()) ?? inputElement(),
    (event) => {
      reconcilePendingReset(true)
      const prevSelected = untrack(selectedValue)
      const prevInput = untrack(inputValue)
      const prevHasUserEditedInput = hasUserEditedInput
      const prevInputValueIsUserTyped = inputValueIsUserTyped
      const prevQueryChangedAfterOpen = untrack(queryChangedAfterOpen)
      const prevInputDomValue = untrack(inputElement)?.value
      const prevHiddenDomValue = untrack(hiddenInputElement)?.value

      const mode = untrack(selectionMode)
      const isMultiple = mode === 'multiple'
      let nextSelectedAfterReset = prevSelected
      let selectionResetCanceled = false
      let selectedChanged = false
      if (mode !== 'none' && untrack(() => props.selectedValue === undefined)) {
        const nextDefault =
          isMultiple && Array.isArray(defaultSelected) ? [...defaultSelected] : defaultSelected
        const currentSelected = untrack(selectedValue)
        const eq = untrack(isItemEqualToValue)
        const selectionUnchanged = !isSelectedValueDirty(
          nextDefault,
          currentSelected,
          eq,
          isMultiple,
        )
        if (!selectionUnchanged) {
          const details = createChangeEventDetails('none', event)
          setSelectedValue(nextDefault, details)
          if (!details.isCanceled) {
            nextSelectedAfterReset = nextDefault
            selectedChanged = true
          } else {
            selectionResetCanceled = true
          }
        }
      }
      const resetForm = getResetFormFromEvent(event)
      const isInputControlled = untrack(
        () => props.isInputValueControlled ?? props.inputValue !== undefined,
      )
      const isDerivedSingleText =
        mode === 'single' &&
        !hasExplicitInputValue &&
        !isInputControlled &&
        untrack(fillInputOnItemPress) &&
        !untrack(inputInsidePopup)
      let nextInputAfterReset = prevInput
      let inputChanged = false
      let clearedOwnership = false
      const targetInputAfterReset = isDerivedSingleText
        ? nextSelectedAfterReset !== undefined && nextSelectedAfterReset !== null
          ? (() => {
              const customLabel = untrack(itemToStringLabel)
              if (customLabel) {
                return stringifyAsLabel(nextSelectedAfterReset, customLabel)
              }
              const resolved = resolveSelectedLabel(
                nextSelectedAfterReset,
                untrack(items),
                undefined,
                untrack(isItemEqualToValue),
              )
              return typeof resolved === 'string'
                ? resolved
                : stringifyAsLabel(nextSelectedAfterReset, undefined)
            })()
          : ''
        : initialInputValue
      if (isInputControlled) {
        preserveNativeControlOnReset(untrack(inputElement), nextInputAfterReset, resetForm)
      } else if (nextInputAfterReset !== targetInputAfterReset) {
        const inputDetails = createChangeEventDetails('none', event)
        setInputValue(targetInputAfterReset, inputDetails)
        if (!inputDetails.isCanceled) {
          nextInputAfterReset = targetInputAfterReset
          inputChanged = true
          if (!selectionResetCanceled) {
            hasUserEditedInput = false
            inputValueIsUserTyped = false
            setQueryChangedAfterOpen(false)
            clearedOwnership = true
          }
        }
        preserveNativeControlOnReset(untrack(inputElement), nextInputAfterReset, resetForm)
      } else {
        if (!selectionResetCanceled) {
          hasUserEditedInput = false
          inputValueIsUserTyped = false
          setQueryChangedAfterOpen(false)
          clearedOwnership = true
        }
        preserveNativeControlOnReset(untrack(inputElement), targetInputAfterReset, resetForm)
      }
      if (selectedChanged || inputChanged || clearedOwnership) {
        pendingResetRollback = {
          event,
          selectionRevision,
          inputRevision,
          prevHasUserEditedInput,
          prevInputValueIsUserTyped,
          prevQueryChangedAfterOpen,
          prevSelected,
          selectedChanged,
          prevInput,
          inputChanged,
          prevInputDomValue,
          prevHiddenDomValue,
        }
        const finalizePendingReset = () => {
          if (pendingResetRollback?.event !== event) {
            return
          }
          if (event.eventPhase !== 0) {
            setTimeout(finalizePendingReset, 0)
            return
          }
          reconcilePendingReset(true)
        }
        queueMicrotask(finalizePendingReset)
      }
      const expectedHiddenValue =
        mode === 'none'
          ? // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- runtime callers may pass numeric inputValue
            String(nextInputAfterReset ?? '')
          : serializeSelectionForHiddenInput(nextSelectedAfterReset)
      const hiddenEl = untrack(hiddenInputElement)
      if (hiddenEl && hiddenEl.isConnected) {
        preserveNativeControlOnReset(hiddenEl, expectedHiddenValue, resetForm)
      }
    },
    form,
    {
      onLateCancel: () => {
        reconcilePendingReset(true)
      },
    },
  )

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
    // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- runtime callers may pass numeric inputValue
    return String(inputValue()).trim()
  })

  const shouldBypassFiltering = createMemo(() => {
    if (!single() || queryChangedAfterOpen()) {
      return false
    }
    const q = query()
    const selLabel = selectedLabelString().trim()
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

  const filteredItems = createMemo<ReadonlyArray<Item> | ReadonlyArray<Group<Item>>>((previous) => {
    // A new selection can turn the previous label into a search query. Keep the
    // visible results stable until the popup finishes exiting or reopens.
    if (previous && single() && transition.transitionStatus() === 'ending') {
      return previous
    }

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

  const resolveSourceItemValue = (item: any): any => {
    const toVal = itemToValue()
    if (!toVal || item === null || item === undefined) {
      return item
    }
    return toVal(item)
  }

  const resolveItemValueUntracked = (rawValue: any): any =>
    untrack(() => resolveItemValue(rawValue))

  const resolveSourceItemValueUntracked = (item: any): any =>
    untrack(() => resolveSourceItemValue(item))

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

  const highlightProjection = createHighlightProjection()
  const indexHighlightProjection = createHighlightProjection<number>()
  const highlightedId = highlightProjection.activeKey

  const logicalDisabledItems = createMemo(() => {
    const source = flatItems()
    const filtered = props.filteredItems !== undefined ? flatFilteredItems() : undefined
    if (!filtered) {
      return source.filter(hasDisabledMetadata)
    }
    const disabledEntries: Array<Item> = []
    for (let i = 0; i < source.length; i += 1) {
      if (hasDisabledMetadata(source[i])) {
        disabledEntries.push(source[i]!)
      }
    }
    for (let i = 0; i < filtered.length; i += 1) {
      if (hasDisabledMetadata(filtered[i])) {
        disabledEntries.push(filtered[i]!)
      }
    }
    return disabledEntries
  })

  const isLogicalValueDisabled = (resolvedVal: any): boolean => {
    const disabledEntries = logicalDisabledItems()
    if (disabledEntries.length === 0) {
      return false
    }
    const eq = isItemEqualToValue()
    for (let i = 0; i < disabledEntries.length; i += 1) {
      const entry = disabledEntries[i]
      if (compareItemEquality(resolveSourceItemValue(entry), resolvedVal, eq)) {
        return true
      }
    }
    return false
  }

  // Non-circular logical disabled check shared with ComboboxItem so item metadata (`{ disabled: true }`)
  // applies consistently across rendered ARIA/state, pointer highlight, virtualized navigation, and selection.
  const isLogicalItemDisabled = (itemOrValue: unknown): boolean => {
    if (hasDisabledMetadata(itemOrValue)) {
      return true
    }
    return isLogicalValueDisabled(resolveItemValue(itemOrValue))
  }

  const isValueDisabledUntracked = (resolvedVal: any): boolean => {
    if (untrack(() => isLogicalValueDisabled(resolvedVal))) {
      return true
    }
    const eq = untrack(isItemEqualToValue)
    const mounted = untrack(registeredItems)
    for (let i = 0; i < mounted.length; i += 1) {
      const entry = mounted[i]!
      if (compareItemEquality(resolveItemValueUntracked(entry.value), resolvedVal, eq)) {
        if (untrack(entry.disabled)) {
          return true
        }
      }
    }
    return false
  }

  const isSourceItemDisabled = (item: any): boolean => {
    if (hasDisabledMetadata(item)) {
      return true
    }
    return isValueDisabledUntracked(resolveSourceItemValueUntracked(item))
  }

  const logicalCollection = createLogicalCollection<Item, ComboboxRegisteredItem>({
    items: flatFilteredItems,
    isItemDisabled: (item) => isSourceItemDisabled(item),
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
  const navigationQuery = () => props.filterQuery ?? inputValue()
  let manualHighlight: { value: any; reason: 'keyboard' | 'pointer'; query: string } | undefined

  const setActiveIndex = (
    index: number | null,
    reason: ComboboxHighlightEventReason = 'none',
    event?: Event,
  ) => {
    // The exiting popup can move out from under the pointer.
    if (reason === 'pointer' && untrack(transition.transitionStatus) === 'ending') {
      return
    }
    setActiveIndexSignal(index)
    indexHighlightProjection.setActive(index)

    let resolvedNextVal: any
    if (untrack(isLogicalVirtualized)) {
      const mounted =
        index !== undefined && index !== null ? logicalCollection.getMountedAt(index) : undefined
      highlightProjection.setActive(mounted?.id)
      if (mounted !== undefined) {
        resolvedNextVal = resolveItemValueUntracked(mounted.value)
      } else if (index !== undefined && index !== null) {
        const sourceItem = untrack(() => logicalCollection.getItemAt(index))
        resolvedNextVal = resolveSourceItemValueUntracked(sourceItem)
      } else {
        resolvedNextVal = undefined
      }
    } else {
      const list = untrack(registeredItems)
      const item = index !== undefined && index !== null ? list[index] : undefined
      highlightProjection.setActive(item?.id)
      resolvedNextVal = item ? resolveItemValueUntracked(item.value) : undefined
    }

    const nextIdx = index ?? -1
    if (index !== null && (reason === 'pointer' || reason === 'keyboard')) {
      manualHighlight = { value: resolvedNextVal, reason, query: untrack(navigationQuery) }
      pendingQueryHighlight = undefined
    } else {
      manualHighlight = undefined
    }

    const eq = untrack(isItemEqualToValue)
    if (
      nextIdx !== lastNotifiedIndex ||
      !compareItemEquality(resolvedNextVal, lastNotifiedValue, eq)
    ) {
      lastNotifiedIndex = nextIdx
      lastNotifiedValue = resolvedNextVal
      untrack(() => {
        props.onItemHighlighted?.(
          resolvedNextVal,
          createGenericEventDetails(event ? reason : 'none', event, {
            index: nextIdx,
          }) as ComboboxHighlightEventDetails,
        )
        if (reason !== 'pointer') {
          props.onInlineHighlight?.(resolvedNextVal)
        }
      })
    }
  }

  const findEnabledIndexByValue = (
    target: any,
    flat: ReadonlyArray<Item> | undefined,
    list: ReadonlyArray<ComboboxRegisteredItem> | undefined,
  ): number => {
    if (target === undefined || target === null) {
      return -1
    }
    const eq = untrack(isItemEqualToValue)
    if (flat) {
      return flat.findIndex(
        (item) =>
          compareItemEquality(resolveSourceItemValueUntracked(item), target, eq) &&
          !isSourceItemDisabled(item),
      )
    }
    if (list) {
      return list.findIndex(
        (item) =>
          compareItemEquality(resolveItemValueUntracked(item.value), target, eq) &&
          !untrack(item.disabled),
      )
    }
    return -1
  }

  const findSelectionAnchorIndex = (
    flat: ReadonlyArray<Item> | undefined,
    list: ReadonlyArray<ComboboxRegisteredItem> | undefined,
  ): number => {
    const selMode = untrack(selectionMode)
    if (selMode === 'none') {
      return -1
    }
    const currentSelected = untrack(selectedValue)
    if (selMode === 'multiple') {
      if (!Array.isArray(currentSelected) || currentSelected.length === 0) {
        return -1
      }
      const eq = untrack(isItemEqualToValue)
      if (flat) {
        return flat.findIndex(
          (item) =>
            selectedValueIncludes(currentSelected, resolveSourceItemValueUntracked(item), eq) &&
            !isSourceItemDisabled(item),
        )
      }
      if (list) {
        return list.findIndex(
          (item) =>
            selectedValueIncludes(currentSelected, resolveItemValueUntracked(item.value), eq) &&
            !untrack(item.disabled),
        )
      }
      return -1
    }
    return findEnabledIndexByValue(currentSelected, flat, list)
  }

  const isCollectionSettled = (
    list: ReadonlyArray<ComboboxRegisteredItem>,
    expectedFlat: ReadonlyArray<Item>,
  ): boolean => {
    if (list.length !== expectedFlat.length) {
      return false
    }
    const eq = untrack(isItemEqualToValue)
    const hasCollection = untrack(itemToValue) !== undefined
    return list.every((entry, idx) => {
      const resolvedEntry = resolveItemValueUntracked(entry.value)
      const resolvedExpected = resolveSourceItemValueUntracked(expectedFlat[idx])
      if (hasCollection) {
        return compareItemEquality(resolvedEntry, resolvedExpected, eq)
      }
      if (
        resolvedEntry !== null &&
        resolvedExpected !== null &&
        typeof resolvedEntry !== typeof resolvedExpected
      ) {
        return true
      }
      return compareItemEquality(resolvedEntry, resolvedExpected, eq)
    })
  }

  // Auto-highlight and query/collection highlight reconciliation effect
  createEffect(
    () => {
      const isOpen = open() || inline()
      const mode = autoHighlight()
      const q = navigationQuery()
      // Typing can restart autoHighlight even when the trimmed search text is unchanged.
      inputValue()
      queryTransitionTick()
      const logical = isLogicalVirtualized()
      const list = logical ? undefined : registeredItems()
      if (isOpen) {
        logicalDisabledItems()
        for (const item of list ?? []) {
          item.disabled()
        }
      }
      const expectedFlat =
        !logical && (hasItems() || props.filteredItems !== undefined)
          ? flatFilteredItems()
          : undefined
      return {
        isOpen,
        exiting: !isOpen && transition.mounted(),
        mode,
        q,
        logical,
        flat: logical ? flatFilteredItems() : undefined,
        expectedFlat,
        list,
      }
    },
    ({ isOpen, exiting, mode, logical, flat, expectedFlat, list, q }) => {
      if (!isOpen) {
        pendingOpenHighlight = null
        pendingInitialSelectionHighlight = false
        pendingQueryHighlight = undefined
        if (!exiting && untrack(activeIndex) !== null) {
          setActiveIndex(null, 'none')
        }
        return
      }
      if (pendingInitialSelectionHighlight) {
        const hasItemsReady = logical
          ? Boolean(flat && flat.length > 0)
          : Boolean(list && list.length > 0)
        if (hasItemsReady) {
          const anchor = findSelectionAnchorIndex(flat, list)
          pendingInitialSelectionHighlight = false
          if (anchor >= 0) {
            setActiveIndex(anchor, 'none')
            return
          }
        }
      }
      if (pendingOpenHighlight !== null) {
        const hasItems = logical
          ? Boolean(flat && flat.length > 0)
          : Boolean(list && list.length > 0)
        if (hasItems) {
          const pending = pendingOpenHighlight
          pendingOpenHighlight = null
          if (untrack(activeIndex) === null) {
            navigateList(pending.direction, pending.event)
          }
          return
        }
      }
      const pendingQuery = pendingQueryHighlight
      if (pendingQuery) {
        // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- runtime callers may pass numeric inputValue
        const currentHasQuery = String(q).trim() !== ''
        if (pendingQuery.hasQuery === currentHasQuery) {
          // Wait until the DOM item list reflects the settled filtered collection.
          if (
            !logical &&
            expectedFlat !== undefined &&
            list !== undefined &&
            !isCollectionSettled(list, expectedFlat)
          ) {
            return
          }
          pendingQueryHighlight = undefined
          if (pendingQuery.hasQuery) {
            if (mode === 'always' || mode === 'input-change') {
              const firstEnabled =
                logical && flat
                  ? logicalCollection.getFirstEnabledIndex()
                  : (list?.findIndex((item) => !untrack(item.disabled)) ?? -1)
              setActiveIndex(firstEnabled >= 0 ? firstEnabled : null, 'none')
              return
            }
          } else {
            setQueryChangedAfterOpen(false)
            const clearedBySelection = Boolean(pendingQuery.selection)
            const selMode = untrack(selectionMode)
            const currentSelected = untrack(selectedValue)
            const hasSelection =
              selMode === 'multiple'
                ? Array.isArray(currentSelected) && currentSelected.length > 0
                : selMode !== 'none' && currentSelected !== null && currentSelected !== undefined

            if (hasSelection) {
              const toggledIndex =
                pendingQuery.toggledValue !== undefined
                  ? findEnabledIndexByValue(pendingQuery.toggledValue, flat, list)
                  : -1
              const targetIndex =
                toggledIndex >= 0 ? toggledIndex : findSelectionAnchorIndex(flat, list)
              setActiveIndex(targetIndex >= 0 ? targetIndex : null, 'none')
              return
            }
            if (clearedBySelection) {
              setActiveIndex(null, 'none')
              return
            }
            if (mode === 'always' || mode === 'input-change') {
              const firstEnabled =
                logical && flat
                  ? logicalCollection.getFirstEnabledIndex()
                  : (list?.findIndex((item) => !untrack(item.disabled)) ?? -1)
              setActiveIndex(firstEnabled >= 0 ? firstEnabled : null, 'none')
              return
            }
            if (untrack(activeIndex) !== null) {
              setActiveIndex(null, 'none')
            }
            return
          }
        }
      }
      // A refresh can move the highlighted value to another index, or replace its DOM node.
      const manual = manualHighlight
      if (manual && manual.query === q) {
        const eq = untrack(isItemEqualToValue)
        const index = flat
          ? flat.findIndex((item) =>
              compareItemEquality(resolveSourceItemValueUntracked(item), manual.value, eq),
            )
          : (list?.findIndex((item) =>
              compareItemEquality(resolveItemValueUntracked(item.value), manual.value, eq),
            ) ?? -1)
        const item = list?.[index]
        if (
          index >= 0 &&
          (flat ? !isSourceItemDisabled(flat[index]) : item && !untrack(item.disabled))
        ) {
          setActiveIndex(index, manual.reason)
          return
        }
        if (
          !logical &&
          expectedFlat !== undefined &&
          list !== undefined &&
          list.length < expectedFlat.length
        ) {
          return
        }
        setActiveIndex(null, 'none')
      } else if (manual) {
        manualHighlight = undefined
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
        } else if (current !== null) {
          if (current < 0 || current >= flat.length || isSourceItemDisabled(flat[current])) {
            setActiveIndex(null, 'none')
          } else if (
            current !== lastNotifiedIndex ||
            !compareItemEquality(
              resolveSourceItemValueUntracked(flat[current]),
              lastNotifiedValue,
              untrack(isItemEqualToValue),
            )
          ) {
            setActiveIndex(current, 'none')
          }
        }
        return
      }
      // Reconcile disabled metadata only after relocating the choice: its former index
      // can now be out of bounds or occupied by an unrelated disabled item.
      if (list) {
        const current = untrack(activeIndex)
        // Item.disabled already includes root and logical disabled metadata, tracked above.
        if (mode === 'always' || (mode === 'input-change' && untrack(queryChangedAfterOpen))) {
          const first = list.findIndex((item) => !untrack(item.disabled))
          setActiveIndex(first < 0 ? null : first, 'none')
        } else if (current !== null) {
          const entry = list[current]
          if (!entry) {
            if (
              expectedFlat !== undefined &&
              current < expectedFlat.length &&
              list.length < expectedFlat.length
            ) {
              return
            }
            setActiveIndex(null, 'none')
          } else if (untrack(entry.disabled)) {
            setActiveIndex(null, 'none')
          } else if (
            current !== lastNotifiedIndex ||
            !compareItemEquality(
              resolveItemValueUntracked(entry.value),
              lastNotifiedValue,
              untrack(isItemEqualToValue),
            )
          ) {
            setActiveIndex(current, 'none')
          }
        }
      }
    },
  )

  const navigateList = (
    direction: 'next' | 'prev' | 'first' | 'last' | 'up' | 'down',
    event: KeyboardEvent,
  ) => {
    if (untrack(isLogicalVirtualized)) {
      const totalCount = logicalCollection.count()
      if (totalCount === 0) {
        return
      }
      const shouldLoop = untrack(loopFocus)
      const current = untrack(activeIndex)
      let nextIndex: number

      if (untrack(grid) && (direction === 'up' || direction === 'down')) {
        const mounted = untrack(registeredItems)
        if (current === null || current < 0 || current >= totalCount) {
          nextIndex = logicalCollection.getNextEnabledIndex(
            null,
            direction === 'up' ? 'prev' : 'next',
            { loop: shouldLoop },
          )
        } else {
          const rows = buildGridRows(mounted, true)
          const stride =
            mounted.length < totalCount ? inferVirtualGridStride(rows, totalCount) : null
          if (stride !== null) {
            const isVirtualIndexDisabled = (idx: number): boolean => {
              const mountedItem = logicalCollection.getMountedAt(idx)
              if (mountedItem && untrack(mountedItem.disabled)) {
                return true
              }
              const sourceItem = logicalCollection.getItemAt(idx)
              return sourceItem !== undefined ? isSourceItemDisabled(sourceItem) : true
            }
            nextIndex = findVirtualGridVerticalTarget(
              stride,
              totalCount,
              current,
              direction,
              shouldLoop,
              isVirtualIndexDisabled,
            )
          } else {
            nextIndex = findGridVerticalTarget(
              rows,
              current,
              direction,
              mounted.length >= totalCount ? shouldLoop : false,
            )
            if (nextIndex < 0 && mounted.length < totalCount) {
              const linearDir = direction === 'down' ? 'next' : 'prev'
              nextIndex = logicalCollection.getNextEnabledIndex(current, linearDir, {
                loop: shouldLoop,
              })
            }
          }
        }
      } else {
        const linearDir = direction === 'down' ? 'next' : direction === 'up' ? 'prev' : direction
        const allowEscape = shouldLoop && !untrack(autoHighlight)
        if (
          allowEscape &&
          (linearDir === 'next' || linearDir === 'prev') &&
          current !== null &&
          current >= 0 &&
          current < totalCount
        ) {
          nextIndex = logicalCollection.getNextEnabledIndex(current, linearDir, { loop: false })
          if (nextIndex < 0) {
            setActiveIndex(null, 'keyboard', event)
            return
          }
        } else {
          nextIndex = logicalCollection.getNextEnabledIndex(current, linearDir, {
            loop: shouldLoop,
          })
        }
      }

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
    let nextIndex: number

    if (untrack(grid) && (direction === 'up' || direction === 'down')) {
      if (current === null || current < 0 || current >= list.length) {
        nextIndex = findBoundaryEnabledIndex(list, direction === 'up')
      } else {
        const rows = buildGridRows(list, false)
        nextIndex = findGridVerticalTarget(rows, current, direction, shouldLoop)
      }
    } else {
      const linearDir = direction === 'down' ? 'next' : direction === 'up' ? 'prev' : direction
      const allowEscape = shouldLoop && !untrack(autoHighlight)
      if (linearDir === 'first' || linearDir === 'last') {
        nextIndex = findBoundaryEnabledIndex(list, linearDir === 'last')
      } else {
        const delta = linearDir === 'next' ? 1 : -1
        if (allowEscape && current !== null && current >= 0 && current < list.length) {
          nextIndex = findNextEnabledIndex(list, current, delta, false)
          if (nextIndex < 0) {
            setActiveIndex(null, 'keyboard', event)
            return
          }
        } else {
          nextIndex = findNextEnabledIndex(list, current ?? -1, delta, shouldLoop)
        }
      }
    }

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
    resolvedItemValue: any,
    event: MouseEvent | PointerEvent | KeyboardEvent,
    reason: ComboboxChangeEventReason = 'item-press',
  ) => {
    if (untrack(disabled) || untrack(readOnly) || isValueDisabledUntracked(resolvedItemValue)) {
      return
    }

    const targetEl = getEventTarget(event)
    const overrideEvent = selectionEvent ?? event
    selectionEvent = null
    const mode = untrack(selectionMode)
    const details = createChangeEventDetails(reason, overrideEvent)

    // Let the link handle the click.
    const anchor = isElement(targetEl)
      ? targetEl.closest('a')
      : isNode(targetEl) && isElement(targetEl.parentElement)
        ? targetEl.parentElement.closest('a')
        : null
    const href = anchor?.getAttribute('href')
    if (href) {
      if (href.startsWith('#')) {
        setOpen(false, details)
      }
      return
    }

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
        if (!untrack(inline)) {
          setOpen(false, createChangeEventDetails('item-press', overrideEvent))
        }
        if (untrack(submitOnItemClick)) {
          flush()
          requestSubmit()
        }
      }
      return
    }

    if (mode === 'multiple') {
      const current = Array.isArray(untrack(selectedValue)) ? untrack(selectedValue) : []
      const eq = untrack(isItemEqualToValue)
      const alreadySelected = selectedValueIncludes(current, resolvedItemValue, eq)
      const nextValues = alreadySelected
        ? removeItem(current, resolvedItemValue, eq)
        : [...current, resolvedItemValue]

      setSelectedValue(nextValues, details)
      if (details.isCanceled) {
        return
      }
      const wasFiltering = untrack(inputValue).trim() !== ''
      if (!wasFiltering) {
        return
      }
      if (untrack(inputInsidePopup) || untrack(inline)) {
        if (untrack(fillInputOnItemPress)) {
          const clearDetails = createChangeEventDetails('input-clear', overrideEvent, undefined, {
            isItemPress: true,
          })
          setInputValue('', clearDetails)
          if (!clearDetails.isCanceled) {
            manualHighlight = undefined
            if (untrack(inputValue).trim() === '') {
              setQueryChangedAfterOpen(false)
            }
            pendingQueryHighlight = {
              hasQuery: false,
              selection: true,
              toggledValue: alreadySelected ? undefined : resolvedItemValue,
            }
            setQueryTransitionTick((t) => t + 1)
          }
        }
      } else {
        setOpen(false, createChangeEventDetails('item-press', overrideEvent))
      }
      return
    }

    // Single selection mode
    setSelectedValue(resolvedItemValue, details)
    if (!details.isCanceled) {
      if (
        untrack(fillInputOnItemPress) &&
        props.selectedValue === undefined &&
        !untrack(inputInsidePopup)
      ) {
        const label = stringifyValueLabel(resolvedItemValue)
        setInputValue(label, createChangeEventDetails('item-press', overrideEvent))
      }
      if (!untrack(inline)) {
        setOpen(false, createChangeEventDetails('item-press', overrideEvent))
      }
    }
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
    pendingQueryHighlight = undefined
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
    open: () => open() || inline(),
    mounted: () => transition.mounted() || unmountPrevented() || inline(),
    forceMounted,
    transitionStatus: transition.transitionStatus,
    transition,
    setOpen,
    resolveInteractionType,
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
    logicalVirtualized: isLogicalVirtualized,
    inline,
    modal,
    resetInputOnBlur,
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
    resolveItemValue,
    resolveSourceItemValue,
    isValueSelected,
    isItemDisabled: isLogicalItemDisabled,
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
    flatItems,
    filteredItems,
    flatFilteredItems,
    stringifyValueLabel,
    isSourceItemDisabled,
    getSelectionEvent: () => selectionEvent,
    setSelectionEvent: (event) => {
      selectionEvent = event
    },
    isTriggerDragActive: () => triggerDragActive,
    setTriggerDragActive: (active) => {
      triggerDragActive = active
    },
    handleClear,
    navigateList,
  }

  let lastAutofillValue: string | null = null
  let lastAutofillTimer: ReturnType<typeof setTimeout> | undefined
  const clearLastAutofill = (): void => {
    if (lastAutofillTimer !== undefined) {
      clearTimeout(lastAutofillTimer)
      lastAutofillTimer = undefined
    }
    lastAutofillValue = null
  }

  onCleanup(() => {
    clearLastAutofill()
    registeredItemsMap.clear()
    logicalCollection.clearMounted()
  })

  const handleHiddenInputAutofill = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    const mode = untrack(selectionMode)
    if (
      event.defaultPrevented ||
      untrack(disabled) ||
      untrack(readOnly) ||
      !untrack(hiddenInputOwnsValue)
    ) {
      return
    }
    const inputEl = event.currentTarget
    const nextValue = inputEl.value
    const getExpectedHiddenValue = (): string =>
      mode === 'none'
        ? // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- runtime callers may pass numeric inputValue
          String(untrack(inputValue) ?? '')
        : (untrack(serializedHiddenValues)[0] ?? '')

    if (event.type === 'change' && lastAutofillValue !== null) {
      const handledInputValue = lastAutofillValue
      clearLastAutofill()
      const currentExpected = getExpectedHiddenValue()
      if (handledInputValue === nextValue || nextValue === currentExpected) {
        if (inputEl.value !== currentExpected) {
          inputEl.value = currentExpected
        }
        return
      }
    }
    if (event.type === 'input') {
      clearLastAutofill()
      lastAutofillValue = nextValue
      lastAutofillTimer = setTimeout(() => {
        lastAutofillTimer = undefined
        lastAutofillValue = null
      }, 0)
    }

    const details = createChangeEventDetails('none', event)
    if (mode === 'none') {
      if (nextValue !== untrack(inputValue)) {
        setInputValue(nextValue, details)
      }
      const currentExpected = getExpectedHiddenValue()
      if (inputEl.value !== currentExpected) {
        inputEl.value = currentExpected
      }
      queueMicrotask(() => {
        const expected = getExpectedHiddenValue()
        if (inputEl.isConnected && inputEl.value !== expected) {
          inputEl.value = expected
        }
      })
      return
    }

    const nextLower = nextValue.toLowerCase()
    const toVal = props.itemToStringValue
    const toLabel = untrack(itemToStringLabel)
    let matched: any
    let found = false
    for (const candidate of untrack(flatItems)) {
      const resolved = resolveSourceItemValueUntracked(candidate)
      const valStr = stringifyAsValue(resolved, toVal).toLowerCase()
      const labelStr = stringifyAsLabel(candidate, toLabel).toLowerCase()
      if (valStr === nextLower || labelStr === nextLower) {
        matched = resolved
        found = true
        break
      }
    }
    const matchRegisteredItems = (): void => {
      for (const entry of untrack(registeredItems)) {
        const valStr = stringifyAsValue(entry.value, toVal).toLowerCase()
        const labelStr = (
          entry.element()?.textContent?.trim() || stringifyAsLabel(entry.value, toLabel)
        ).toLowerCase()
        if (valStr === nextLower || labelStr === nextLower) {
          matched = resolveItemValue(entry.value)
          found = true
          break
        }
      }
    }
    if (!found) {
      matchRegisteredItems()
    }
    if (!found && !untrack(forceMounted)) {
      setForceMounted(true)
      flush()
      matchRegisteredItems()
    }
    if (found) {
      const eq = untrack(isItemEqualToValue)
      if (!compareItemEquality(matched, untrack(selectedValue), eq)) {
        setSelectedValue(matched, details)
        const accepted =
          !details.isCanceled && compareItemEquality(untrack(selectedValue), matched, eq)
        if (
          accepted &&
          !hasExplicitInputValue &&
          props.inputValue === undefined &&
          untrack(fillInputOnItemPress) &&
          !untrack(inputInsidePopup)
        ) {
          setInputValue(stringifyAsLabel(matched, toLabel), details)
        }
      }
    }
    const expectedAfter = getExpectedHiddenValue()
    if (inputEl.value !== expectedAfter) {
      inputEl.value = expectedAfter
    }
    queueMicrotask(() => {
      const currentExpected = getExpectedHiddenValue()
      if (inputEl.isConnected && inputEl.value !== currentExpected) {
        inputEl.value = currentExpected
      }
    })
  }

  return (
    <ComboboxRootContextProvider value={rootContextValue}>
      {props.children}
      <HiddenInput
        ref={(el) => {
          setHiddenInputElement(el)
        }}
        name={hiddenInputOwnsValue() ? name() : undefined}
        form={form()}
        autocomplete={hiddenInputOwnsValue() ? formAutoComplete() : undefined}
        value={
          selectionMode() === 'none'
            ? // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- runtime callers may pass numeric inputValue
              String(inputValue() ?? '')
            : multiple()
              ? serializedHiddenValues().join(',')
              : (serializedHiddenValues()[0] ?? '')
        }
        disabled={disabled()}
        readonly={readOnly()}
        required={
          selectionMode() === 'none'
            ? hiddenInputOwnsValue()
              ? required()
              : undefined
            : required() && (!multiple() || !hasSelectedValue())
        }
        onFocus={() => (untrack(inputElement) ?? untrack(triggerElement))?.focus()}
        onInput={handleHiddenInputAutofill}
        onChange={handleHiddenInputAutofill}
      />
      <Show
        when={
          selectionMode() !== 'none' &&
          multiple() &&
          Boolean(name()) &&
          serializedHiddenValues().length > 0
        }
      >
        <For each={serializedHiddenValues()}>
          {(val) => (
            <input type="hidden" name={name()} form={form()} value={val} disabled={disabled()} />
          )}
        </For>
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
