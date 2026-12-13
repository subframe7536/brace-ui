import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, untrack } from 'solid-js'

import { createLogicalCollection } from '../../internals/collection'
import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import {
  createFieldValueSync,
  useFieldRootContext,
  useRegisterFieldControl,
} from '../../internals/field-root-context'
import { getFilter } from '../../internals/filter'
import { useFormContext } from '../../internals/form-context'
import { createFormResetListener } from '../../internals/form-reset'
import { HiddenInput } from '../../internals/hidden-input'
import { createHighlightProjection } from '../../internals/highlight-projection'
import { compareDomPosition } from '../../internals/overlay/dom'
import { pushOverlayLayer } from '../../internals/overlay/overlay-stack'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import { createOverlayModalEffects, resolveOverlayPolicy } from '../../internals/overlay/policy'
import { REASONS } from '../../internals/reasons'
import { createTransitionStatus } from '../../internals/transition-status'
import type { Align, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import {
  SELECT_FILTER_POPUP_CLOSE_REASON,
  SelectFilterProviderContextProvider,
  useOptionalSelectFilterProviderContext,
} from '../filter-provider/SelectFilterProviderContext'
import type {
  SelectFilterContextValue,
  SelectFilterProviderChangeEventDetails,
} from '../filter-provider/SelectFilterProviderContext'

import { SelectProvider } from './SelectRootContext'
import type {
  SelectContextValue,
  SelectLogicalItem,
  SelectRegisteredItem,
  SelectRootChangeEventDetails,
  SelectRootChangeEventReason,
  SelectRootHighlightEventDetails,
  SelectRootHighlightEventReason,
  SelectRootOpenChangeEventDetails,
} from './SelectRootContext'

export type {
  SelectRootChangeEventDetails,
  SelectRootChangeEventReason,
  SelectRootHighlightEventDetails,
  SelectRootHighlightEventReason,
  SelectRootOpenChangeEventDetails,
}

export interface SelectRootState {}

export interface SelectRootActions {
  /**
   * Imperatively unmounts the select popup.
   */
  unmount: () => void
  /**
   * Imperatively closes the select popup.
   */
  close: () => void
}

export type SelectItemsInput<Value> =
  | Record<string, JSX.Element>
  | ReadonlyArray<{ label: JSX.Element; value: Value; disabled?: boolean | undefined }>

export type SelectRootValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Array<Value>
  : Value | null

export interface SelectRootProps<Value = string, Multiple extends boolean | undefined = false> {
  /**
   * The controlled value of the select.
   */
  value?: SelectRootValue<Value, Multiple> | null | undefined
  /**
   * The uncontrolled value of the select when it is initially rendered.
   *
   * To render a controlled select, use the `value` prop instead.
   */
  defaultValue?: SelectRootValue<Value, Multiple> | null | undefined
  /**
   * Callback fired when the value of the select changes.
   */
  onValueChange?:
    | ((
        value: SelectRootValue<Value, Multiple>,
        eventDetails: SelectRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   */
  onItemHighlighted?:
    | ((value: Value | undefined, eventDetails: SelectRootHighlightEventDetails) => void)
    | undefined
  /**
   * When `true`, multiple items can be selected at once.
   * @default false
   */
  multiple?: Multiple
  /**
   * Whether the select popup is currently open.
   */
  open?: boolean | undefined
  /**
   * Whether the select popup is initially open.
   *
   * To render a controlled select, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the select popup is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: SelectRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the select popup is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Data structure of the items rendered in the select popup, used for label lookup before the popup mounts.
   */
  items?: SelectItemsInput<Value> | undefined
  /**
   * Custom comparison logic used to determine if a select item value matches the current selected value.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * Converts an item value to its human-readable label string.
   */
  itemToStringLabel?: ((itemValue: Value) => string) | undefined
  /**
   * Converts an item value to its form submission string value.
   */
  itemToStringValue?: ((itemValue: Value) => string) | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * Custom predicate indicating whether an item value is disabled.
   */
  isItemDisabled?: ((itemValue: Value) => boolean) | undefined
  /**
   * Whether keyboard navigation loops from the end to the start of the list.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the list is virtualized and backed by the logical `items` collection.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Determines if the select enters a modal state when open.
   * @default true
   */
  modal?: boolean | undefined
  /**
   * Explicit scroll-lock override. Defaults to `modal === true` when omitted.
   */
  preventScroll?: boolean | undefined
  /**
   * Whether selecting an item closes the popup.
   * Defaults to `true` in single-select mode and `false` in multiple-select mode.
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
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to choose a different option from the select popup.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Hints at the type of data that might be entered by the user while editing the element or its contents.
   */
  autoComplete?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   */
  form?: string | undefined
  /**
   * A ref to the hidden `<input>` element.
   */
  inputRef?: JSX.Ref<HTMLInputElement> | undefined
  /**
   * The id of the select.
   */
  id?: string | undefined
  /**
   * A callback ref to imperative actions.
   */
  actionsRef?: ((actions: SelectRootActions) => void) | undefined
  children?: JSX.Element
}

function sortItemsByDomOrder(list: Array<SelectRegisteredItem>): Array<SelectRegisteredItem> {
  const len = list.length
  if (len <= 1) {
    return list
  }
  let sorted = true
  for (let i = 1; i < len; i += 1) {
    if (compareDomPosition(list[i - 1]!.element(), list[i]!.element()) > 0) {
      sorted = false
      break
    }
  }
  if (sorted) {
    return list
  }
  return [...list].sort((a, b) => compareDomPosition(a.element(), b.element()))
}

/**
 * Groups all parts of the select.
 * Doesn't render its own HTML element.
 */
export function SelectRoot<Value = string, Multiple extends boolean | undefined = false>(
  props: SelectRootProps<Value, Multiple>,
): JSX.Element {
  const filterProvider = useOptionalSelectFilterProviderContext()?.config ?? null
  const multiple = () => Boolean(props.multiple)
  const field = useFieldRootContext(true)
  const form = useFormContext()
  const disabled = () => Boolean(field.disabled() || props.disabled)
  const effectiveName = () => field.name() ?? props.name
  const readOnly = () => Boolean(props.readOnly)
  const required = () => Boolean(props.required)
  const modal = () => props.modal ?? true
  const virtualized = () => Boolean(props.virtualized)
  const loopFocus = () => props.loopFocus ?? true
  const closeOnSelect = () => props.closeOnSelect ?? !multiple()
  const highlightItemOnHover = () => props.highlightItemOnHover ?? true
  const isItemDisabledPredicate = (itemValue: unknown): boolean =>
    Boolean(props.isItemDisabled?.(itemValue as Value))
  const rootId = () => props.id

  const itemEquals = (a: unknown, b: unknown): boolean => {
    if (props.isItemEqualToValue) {
      return props.isItemEqualToValue(a as Value, b as Value)
    }
    return Object.is(a, b)
  }

  const [value, setValueState] = createControllableValue<unknown, SelectRootChangeEventDetails>({
    value: () => props.value,
    defaultValue: () =>
      props.defaultValue !== undefined ? props.defaultValue : multiple() ? [] : null,
    onChange(nextValue, eventDetails) {
      props.onValueChange?.(nextValue as SelectRootValue<Value, Multiple>, eventDetails)
    },
  })

  const preventUnmountFlag = new WeakSet<SelectRootOpenChangeEventDetails>()

  const [open, setOpenState] = createControllableValue<boolean, SelectRootOpenChangeEventDetails>({
    value: () => props.open,
    defaultValue: () => props.defaultOpen ?? false,
    onChange(nextOpen, eventDetails) {
      props.onOpenChange?.(nextOpen, eventDetails)
    },
  })

  const [unmountPrevented, setUnmountPrevented] = createSignal<boolean>((prev) =>
    open() || prev === undefined ? false : prev,
  )

  const transition = createTransitionStatus({
    open,
    onOpenChangeComplete(nextOpen) {
      props.onOpenChangeComplete?.(nextOpen)
    },
  })

  const mounted = createMemo(() => transition.mounted() || unmountPrevented())

  // The pointer type that opened the popup (`'touch'`, `'mouse'`, `''` for keyboard or virtual).
  // Held through the exit animation and reset once the popup unmounts.
  const [openMethod, setOpenMethod] = createSignal<string | null>((prev) =>
    mounted() ? (prev ?? null) : null,
  )

  const defaultListId = createId(() => (props.id ? `${props.id}-list` : undefined), 'select-list')
  const [listId, setListId] = createSignal(() => defaultListId())
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined)
  const [hasExplicitList, setHasExplicitList] = createSignal(false)
  const highlightProjection = createHighlightProjection<string>()
  const indexHighlightProjection = createHighlightProjection<number>()
  const highlightedId = highlightProjection.activeKey
  const [highlightedIndex, setHighlightedIndexSignal] = createSignal<number | null>(null)
  const registeredItemsMap = new Map<string, SelectRegisteredItem>()
  const [registeredItemsVersion, setRegisteredItemsVersion] = createSignal(0, { ownedWrite: true })
  const [triggerElement, setTriggerElement] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const [valueElement, setValueElement] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const [popupElement, setPopupElement] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const [listElement, setListElement] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const [positionerElement, setPositionerElement] = createSignal<HTMLElement | undefined>(
    undefined,
    { ownedWrite: true },
  )
  const [arrowElement, setArrowElement] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const [side, setSide] = createSignal<Side>('bottom')
  const [align, setAlign] = createSignal<Align>('center')
  const [alignItemWithTriggerActive, setAlignItemWithTriggerActive] = createSignal(false)

  const logicalItems = createMemo<ReadonlyArray<SelectLogicalItem>>(() => {
    const input = props.items
    if (!input) {
      return []
    }
    if (Array.isArray(input)) {
      return input.map((entry) => ({
        value: entry.value,
        label:
          typeof entry.label === 'string'
            ? entry.label
            : props.itemToStringLabel
              ? props.itemToStringLabel(entry.value)
              : String(entry.value ?? ''),
        disabled: Boolean(entry.disabled),
      }))
    }
    return Object.entries(input).map(([k, v]) => ({
      value: k,
      label: typeof v === 'string' ? v : k,
      disabled: false,
    }))
  })

  const isItemDisabled = (itemValue: unknown): boolean => {
    if (isItemDisabledPredicate(itemValue)) {
      return true
    }
    const logical = logicalItems()
    for (let i = 0; i < logical.length; i += 1) {
      const entry = logical[i]!
      if (entry.disabled && itemEquals(entry.value, itemValue)) {
        return true
      }
    }
    return false
  }

  const logicalCollection = createLogicalCollection<SelectLogicalItem, SelectRegisteredItem>({
    items: logicalItems,
    isItemDisabled: (entry) => entry.disabled || isItemDisabledPredicate(entry.value),
    getItemText: (entry) => entry.label,
    isItemEqual: (a, b) => itemEquals(a.value, b.value),
  })

  const registeredItemsList = createMemo(() => {
    registeredItemsVersion()
    return Array.from(registeredItemsMap.values())
  })
  const items = () => sortItemsByDomOrder(registeredItemsList())

  let highlightedLogicalValue: unknown = undefined
  let hasHighlightedLogicalValue = false

  function setHighlightedIndex(
    nextIndex: number | null,
    reason: SelectRootHighlightEventReason = REASONS.none,
    event?: Event,
  ) {
    const prevIndex = untrack(highlightedIndex)
    const logical =
      nextIndex !== null && nextIndex >= 0
        ? untrack(() => logicalCollection.getItemAt(nextIndex))
        : undefined
    if (logical) {
      highlightedLogicalValue = logical.value
      hasHighlightedLogicalValue = true
    } else {
      highlightedLogicalValue = undefined
      hasHighlightedLogicalValue = false
    }
    setHighlightedIndexSignal(nextIndex)
    indexHighlightProjection.setActive(nextIndex)
    const mounted =
      nextIndex !== null && nextIndex >= 0 ? logicalCollection.getMountedAt(nextIndex) : undefined
    highlightProjection.setActive(mounted?.id)
    if (prevIndex !== nextIndex && props.onItemHighlighted) {
      const details = createGenericEventDetails(reason, event as never, {
        index: nextIndex ?? -1,
      }) as SelectRootHighlightEventDetails
      untrack(() =>
        props.onItemHighlighted?.(logical ? (logical.value as Value) : undefined, details),
      )
    }
  }

  // Reconcile the active logical highlight when `items` changes dynamically while open:
  // preserve the highlighted item's identity across insertions/reorders, or fall back to
  // the nearest valid enabled item if it was removed or became disabled.
  createEffect(
    () => (virtualized() && open() ? logicalItems() : null),
    (nextItems) => {
      if (!nextItems) {
        return
      }
      const currentIdx = untrack(highlightedIndex)
      if (currentIdx === null) {
        return
      }
      if (hasHighlightedLogicalValue) {
        const preservedIdx = nextItems.findIndex(
          (entry, idx) =>
            itemEquals(entry.value, highlightedLogicalValue) &&
            !untrack(() => logicalCollection.isIndexDisabled(idx)),
        )
        if (preservedIdx >= 0) {
          if (preservedIdx !== currentIdx) {
            untrack(() => setHighlightedIndex(preservedIdx, REASONS.none))
          }
          return
        }
      }
      // Highlighted item was removed or became disabled: pick nearest enabled fallback.
      let fallback = -1
      const start = Math.min(currentIdx, nextItems.length - 1)
      for (let i = start; i < nextItems.length && i >= 0; i += 1) {
        if (!untrack(() => logicalCollection.isIndexDisabled(i))) {
          fallback = i
          break
        }
      }
      if (fallback < 0) {
        for (let i = start - 1; i >= 0; i -= 1) {
          if (!untrack(() => logicalCollection.isIndexDisabled(i))) {
            fallback = i
            break
          }
        }
      }
      const nextIdx = fallback >= 0 ? fallback : null
      if (nextIdx !== currentIdx || hasHighlightedLogicalValue) {
        untrack(() => setHighlightedIndex(nextIdx, REASONS.none))
      }
    },
  )

  function setHighlightedId(
    nextId: string | undefined,
    reason: SelectRootHighlightEventReason = REASONS.none,
    event?: Event,
  ) {
    // Compare against the synchronously-updated key: the reactive `highlightedId` still holds the
    // previous value until the next flush, so a focus handler running in the same frame would
    // otherwise report the same item twice.
    const prevId = highlightProjection.getActiveKey()
    highlightProjection.setActive(nextId)
    if (nextId === undefined) {
      highlightedLogicalValue = undefined
      hasHighlightedLogicalValue = false
      setHighlightedIndexSignal(null)
      indexHighlightProjection.setActive(null)
    } else if (untrack(virtualized)) {
      const mountedItem = registeredItemsMap.get(nextId)
      const mountedIdx = mountedItem?.index ? untrack(mountedItem.index) : undefined
      if (mountedIdx !== undefined && mountedIdx >= 0) {
        highlightedLogicalValue = mountedItem?.value
        hasHighlightedLogicalValue = true
        setHighlightedIndexSignal(mountedIdx)
        indexHighlightProjection.setActive(mountedIdx)
      }
    }
    if (prevId !== nextId && props.onItemHighlighted) {
      const list = untrack(items)
      const index = nextId ? list.findIndex((item) => item.id === nextId) : -1
      const item = index >= 0 ? list[index] : undefined
      const details = createGenericEventDetails(reason, event as never, {
        index,
      }) as SelectRootHighlightEventDetails
      untrack(() => props.onItemHighlighted?.(item ? (item.value as Value) : undefined, details))
    }
  }

  function registerItem(item: SelectRegisteredItem): () => void {
    const idx = item.index ? untrack(item.index) : undefined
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

  // Filtering runtime state when wrapped in <Select.FilterProvider>.
  let filterContextValue: SelectFilterContextValue | null = null
  if (filterProvider) {
    const [query, setQueryState] = createControllableValue<
      string,
      SelectFilterProviderChangeEventDetails
    >({
      value: () => filterProvider.value(),
      defaultValue: () => filterProvider.defaultValue() ?? '',
      onChange(nextQuery, eventDetails) {
        filterProvider.onValueChange()?.(nextQuery, eventDetails)
      },
    })

    const [inputElement, setInputElement] = createSignal<HTMLInputElement | undefined>(undefined, {
      ownedWrite: true,
    })
    const [inputFocusVisible, setInputFocusVisible] = createSignal(false)
    const [keyboardModality, setKeyboardModality] = createSignal(false)

    const effectiveQuery = createMemo(() => (transition.mounted() ? query() : ''))
    const isManualFilter = createMemo(() => filterProvider.filter() === null)
    const defaultFilter = createMemo(() => getFilter({ locale: filterProvider.locale() }))
    const isEmpty = createMemo(() => items().length === 0)

    const onQueryChange = (
      nextQuery: string,
      eventDetails: SelectFilterProviderChangeEventDetails,
    ): void => {
      setQueryState(nextQuery, eventDetails)
    }

    const matchesQuery = (text: string): boolean => {
      const customFilter = filterProvider!.filter()
      if (customFilter === null) {
        return true
      }
      const trimmed = effectiveQuery().trim()
      if (trimmed === '') {
        return true
      }
      if (typeof customFilter === 'function') {
        return Boolean(customFilter(text, trimmed))
      }
      return defaultFilter().contains(text, trimmed)
    }

    // Reset the filter query once the popup finishes closing.
    let wasMounted = untrack(transition.mounted)
    createEffect(transition.mounted, (isMounted) => {
      if (wasMounted && !isMounted && untrack(query) !== '') {
        onQueryChange('', createChangeEventDetails(SELECT_FILTER_POPUP_CLOSE_REASON))
      }
      wasMounted = isMounted
    })

    // Sync highlight when filtering changes the visible list or autoHighlight is enabled.
    createEffect(
      () => {
        const isOpen = open()
        const list = items()
        const trimmedQuery = effectiveQuery().trim()
        const auto = filterProvider.autoHighlight()
        const firstEnabledId = isOpen ? list.find((item) => !item.disabled())?.id : undefined
        return {
          isOpen,
          list,
          trimmedQuery,
          auto,
          firstEnabledId,
        }
      },
      ({ isOpen, list, trimmedQuery, auto, firstEnabledId }) => {
        if (!isOpen) {
          return
        }
        const shouldAuto = auto === 'always' || (auto === true && trimmedQuery !== '')
        const currentId = untrack(highlightedId)
        const stillPresent = currentId !== undefined && list.some((item) => item.id === currentId)
        if (shouldAuto) {
          if (firstEnabledId !== undefined && (!stillPresent || trimmedQuery !== '')) {
            setHighlightedId(firstEnabledId)
          } else if (firstEnabledId === undefined) {
            setHighlightedId(undefined)
          }
        } else if (currentId !== undefined && !stillPresent) {
          setHighlightedId(undefined)
        }
      },
    )

    filterContextValue = {
      query,
      effectiveQuery,
      onQueryChange,
      matchesQuery,
      isManualFilter,
      autoHighlight: filterProvider.autoHighlight,
      isEmpty,
      inputElement,
      setInputElement,
      inputFocusVisible,
      setInputFocusVisible,
      keyboardModality,
      setKeyboardModality,
    }
  }

  const hasValue = createMemo(() => {
    const current = value()
    if (multiple()) {
      return Array.isArray(current) && current.length > 0
    }
    if (current === null || current === undefined) {
      return false
    }
    if (props.itemToStringValue) {
      return props.itemToStringValue(current as Value) !== ''
    }
    if (
      typeof current === 'object' &&
      'value' in current &&
      (current as { value: unknown }).value === null
    ) {
      return false
    }
    return true
  })

  function isValueSelected(itemValue: unknown): boolean {
    const current = value()
    if (multiple()) {
      return Array.isArray(current) && current.some((entry) => itemEquals(itemValue, entry))
    }
    return current !== null && current !== undefined && itemEquals(itemValue, current)
  }

  function selectValue(itemValue: unknown, eventDetails: SelectRootChangeEventDetails): void {
    if (disabled() || readOnly()) {
      return
    }
    if (multiple()) {
      const current = Array.isArray(untrack(value)) ? [...(untrack(value) as Array<unknown>)] : []
      const existingIndex = current.findIndex((entry) => itemEquals(itemValue, entry))
      if (existingIndex >= 0) {
        current.splice(existingIndex, 1)
      } else {
        current.push(itemValue)
      }
      setValueState(current, eventDetails)
      if (
        filterContextValue &&
        !eventDetails.isCanceled &&
        untrack(filterContextValue.query).trim() !== ''
      ) {
        filterContextValue.onQueryChange(
          '',
          createChangeEventDetails(REASONS.inputClear, eventDetails.event, undefined, {
            isItemPress: true,
          }),
        )
      }
      return
    }
    setValueState(itemValue, eventDetails)
  }

  function setOpen(nextOpen: boolean, eventDetails: SelectRootChangeEventDetails): void {
    if (nextOpen && disabled()) {
      return
    }
    const openDetails: SelectRootOpenChangeEventDetails = Object.assign(eventDetails, {
      preventUnmountOnClose() {
        preventUnmountFlag.add(openDetails)
      },
    })
    setOpenState(nextOpen, openDetails)
    if (!openDetails.isCanceled) {
      if (!nextOpen && preventUnmountFlag.has(openDetails)) {
        setUnmountPrevented(true)
      } else if (nextOpen) {
        setUnmountPrevented(false)
      }
    }
  }

  function lookupItemsLabel(itemValue: unknown): JSX.Element | undefined {
    const input = props.items
    if (!input) {
      return undefined
    }
    if (Array.isArray(input)) {
      const match = input.find((entry) => itemEquals(entry.value, itemValue))
      if (match && match.label !== undefined && match.label !== null) {
        return match.label
      }
      return undefined
    }
    const key = String(itemValue)
    if (Object.hasOwn(input, key)) {
      const label = (input as Record<string, JSX.Element>)[key]
      if (label !== undefined && label !== null) {
        return label
      }
    }
    return undefined
  }

  function getLabelForValue(itemValue: unknown): JSX.Element | undefined {
    if (itemValue === undefined) {
      return undefined
    }
    if (itemValue === null) {
      return lookupItemsLabel(null)
    }
    if (props.itemToStringLabel) {
      return props.itemToStringLabel(itemValue as Value)
    }
    const fromItems = lookupItemsLabel(itemValue)
    if (fromItems !== undefined) {
      return fromItems
    }
    const registered = items().find((entry) => itemEquals(entry.value, itemValue))
    if (registered) {
      const label = registered.label()
      if (label) {
        return label
      }
    }
    if (typeof itemValue === 'object' && itemValue !== null) {
      if (
        'label' in itemValue &&
        (itemValue as { label?: unknown }).label !== undefined &&
        (itemValue as { label?: unknown }).label !== null
      ) {
        return String((itemValue as { label: unknown }).label)
      }
      if (
        'value' in itemValue &&
        (itemValue as { value?: unknown }).value !== undefined &&
        (itemValue as { value?: unknown }).value !== null
      ) {
        return String((itemValue as { value: unknown }).value)
      }
    }
    return String(itemValue)
  }

  const layerEntry: OverlayStackEntry = {
    contentElement: () => popupElement() ?? positionerElement(),
    triggerElement,
  }

  createEffect(
    () => ({ isOpen: open(), popup: popupElement() }),
    ({ isOpen, popup }) => {
      if (!isOpen || !popup) {
        return
      }
      return pushOverlayLayer(layerEntry)
    },
  )

  const overlayPolicy = resolveOverlayPolicy({
    modal,
    preventScroll: () => props.preventScroll,
    closeOnEscape: () => props.closeOnEscape,
    closeOnOutsidePress: () => props.closeOnOutsidePress,
  })
  createOverlayModalEffects({
    active: open,
    popupElement,
    shouldLockScroll: overlayPolicy.shouldLockScroll,
    shouldAriaHide: overlayPolicy.shouldAriaHide,
  })

  // oxlint-disable-next-line subf/solid-reactivity -- one-time read during setup; the prop is not expected to change
  if (props.actionsRef) {
    untrack(() =>
      props.actionsRef?.({
        close() {
          setOpen(false, createChangeEventDetails(REASONS.imperativeAction))
        },
        unmount() {
          setUnmountPrevented(false)
          if (untrack(open)) {
            setOpen(false, createChangeEventDetails(REASONS.imperativeAction))
          }
        },
      }),
    )
  }

  const serializedFormValue = createMemo(() => {
    const current = value()
    if (current === null || current === undefined) {
      return ''
    }
    if (Array.isArray(current)) {
      return current
        .map((entry) =>
          props.itemToStringValue ? props.itemToStringValue(entry as Value) : String(entry),
        )
        .join(',')
    }
    return props.itemToStringValue ? props.itemToStringValue(current as Value) : String(current)
  })

  const resolvedHighlightedId = createMemo(() => {
    if (virtualized()) {
      registeredItemsVersion()
      const idx = highlightedIndex()
      if (idx !== null && idx >= 0) {
        return logicalCollection.getMountedAt(idx)?.id
      }
      return filterProvider ? highlightedId() : undefined
    }
    return highlightedId()
  })

  const contextValue: SelectContextValue = {
    open,
    mounted,
    transitionStatus: transition.transitionStatus,
    transition,
    value,
    multiple,
    disabled,
    readOnly,
    required,
    modal,
    virtualized,
    loopFocus,
    closeOnSelect,
    closeOnEscape: overlayPolicy.closeOnEscape,
    closeOnOutsidePress: overlayPolicy.closeOnOutsidePress,
    highlightItemOnHover,
    hasValue,
    isItemDisabled,
    isItemEqualToValue: itemEquals,
    isValueSelected,
    selectValue,
    setOpen,
    getLabelForValue,
    highlightedId: resolvedHighlightedId,
    highlightedIndex,
    useItemHighlighted: highlightProjection.useHighlighted,
    useItemHighlightedByIndex: indexHighlightProjection.useHighlighted,
    setHighlightedId,
    setHighlightedIndex,
    items,
    logicalItems,
    logicalCollection,
    registerItem,
    rootId,
    triggerElement,
    setTriggerElement,
    valueElement,
    setValueElement,
    popupElement,
    setPopupElement,
    listElement,
    setListElement,
    positionerElement,
    setPositionerElement,
    arrowElement,
    setArrowElement,
    listId,
    setListId,
    labelId,
    setLabelId,
    hasExplicitList,
    setHasExplicitList,
    side,
    setSide,
    align,
    setAlign,
    alignItemWithTriggerActive,
    openMethod,
    setOpenMethod: (method) => setOpenMethod(() => method),
    selection: { allowSelectedMouseUp: false, allowUnselectedMouseUp: false, dragY: 0 },
    setAlignItemWithTriggerActive,
    instant: () => undefined,
    filter: filterContextValue,
    fieldState: field.state,
    layerEntry,
  }

  useRegisterFieldControl({
    field,
    enabled: () => !disabled(),
    id: () => rootId() || triggerElement()?.id || 'select-control',
    name: effectiveName,
    value,
    getControlElement: () => untrack(triggerElement) ?? null,
    getValue: () => untrack(value),
  })

  createFieldValueSync({
    field,
    value,
    name: effectiveName,
    isFilled: () => untrack(hasValue),
    isDirty: (nextVal, init) => !Object.is(nextVal, init),
  })

  createFormResetListener(triggerElement, (event) => {
    if (untrack(() => props.value !== undefined)) {
      return
    }
    const defaultVal = untrack(() =>
      props.defaultValue !== undefined ? props.defaultValue : untrack(multiple) ? [] : null,
    )
    const currentVal = untrack(value)
    const isUnchanged =
      Array.isArray(defaultVal) && Array.isArray(currentVal)
        ? defaultVal.length === currentVal.length &&
          defaultVal.every((v, i) => itemEquals(v, currentVal[i]))
        : itemEquals(defaultVal, currentVal)
    if (isUnchanged) {
      return
    }
    const details = createChangeEventDetails(REASONS.none, event)
    setValueState(defaultVal, details)
    if (details.isCanceled) {
      return
    }
    field.setDirty(false)
    form.clearErrors(untrack(effectiveName))
  })

  return (
    <SelectFilterProviderContextProvider value={{ config: null }}>
      <SelectProvider value={contextValue}>
        {props.children}
        <Show when={effectiveName() !== undefined}>
          <HiddenInput
            name={effectiveName()}
            value={serializedFormValue()}
            disabled={disabled()}
            required={required() && !hasValue()}
            autocomplete={props.autoComplete}
            form={props.form}
            ref={props.inputRef}
          />
        </Show>
      </SelectProvider>
    </SelectFilterProviderContextProvider>
  )
}

export namespace SelectRoot {
  export type Props<Value = string, Multiple extends boolean | undefined = false> = SelectRootProps<
    Value,
    Multiple
  >
  export type State = SelectRootState
  export type Actions = SelectRootActions
  export type ChangeEventReason = SelectRootChangeEventReason
  export type ChangeEventDetails = SelectRootChangeEventDetails
  export type OpenChangeEventDetails = SelectRootOpenChangeEventDetails
  export type HighlightEventReason = SelectRootHighlightEventReason
  export type HighlightEventDetails = SelectRootHighlightEventDetails
}
