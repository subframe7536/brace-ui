import type { JSX } from '@solidjs/web'
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  flush,
  onCleanup,
  untrack,
} from 'solid-js'
import type { Accessor } from 'solid-js'

import { flattenLeafItems } from '../../combobox/root/utils/resolveValueLabel'
import type { Group } from '../../combobox/root/utils/resolveValueLabel'
import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import {
  createFieldValueSync,
  useFieldRootContext,
  useRegisterFieldControl,
} from '../../internals/field-root-context'
import { getFilter } from '../../internals/filter'
import { useFormContext } from '../../internals/form-context'
import {
  createFormResetListener,
  getResetFormFromEvent,
  preserveNativeControlOnReset,
} from '../../internals/form-reset'
import { HiddenInput } from '../../internals/hidden-input'
import {
  ABSENT_SELECTION_KEY,
  createHighlightProjection,
  createSelectionProjection,
} from '../../internals/highlight-projection'
import { compareItemEquality } from '../../internals/item-equality'
import type { ItemEqualityComparer } from '../../internals/item-equality'
import { compareDomPosition } from '../../internals/overlay/dom'
import { acquireInteractionTypeTracker } from '../../internals/overlay/focus'
import { getPressPopupInstantType } from '../../internals/overlay/instant'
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
  | ReadonlyArray<Group<{ label: JSX.Element; value: Value; disabled?: boolean | undefined }>>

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
   * Whether keyboard navigation skips disabled options.
   * @default false
   */
  skipDisabled?: boolean | undefined
  /**
   * Determines if the select enters a modal state when open.
   * @default true
   */
  modal?: boolean | undefined
  /**
   * Whether document scroll is prevented while the select is open.
   * Defaults to `true` when `modal` is `true`, and `false` otherwise.
   */
  preventScroll?: boolean | undefined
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
   * - `unmount`: Ends the closing phase of the select after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the select completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the select imperatively when called.
   */
  actionsRef?: ((actions: SelectRootActions) => void) | undefined
  children?: JSX.Element
}

const NEGATIVE_ZERO_KEY = Symbol('select-negative-zero')

function toSelectionKey(val: unknown): unknown {
  return Object.is(val, -0) ? NEGATIVE_ZERO_KEY : val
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
  const highlightItemOnHover = () => props.highlightItemOnHover ?? true
  const skipDisabled = () => Boolean(props.skipDisabled)
  const rootId = () => props.id

  const itemEquals = (a: unknown, b: unknown): boolean =>
    compareItemEquality(a, b, props.isItemEqualToValue as ItemEqualityComparer | undefined)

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

  // Only consume a request when the matching open state actually commits.
  let pendingOpen: { target: boolean; details: SelectRootOpenChangeEventDetails } | undefined
  const instant = createMemo(() => {
    const isOpen = open()
    const request = pendingOpen
    if (!request || request.target !== isOpen || request.details.isCanceled) {
      return undefined
    }
    return getPressPopupInstantType(isOpen, request.details.reason, request.details.event)
  })

  const [unmountPrevented, setUnmountPreventedSignal] = createSignal<boolean>((prev) =>
    open() || prev === undefined ? false : prev,
  )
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
    open,
    onOpenChangeComplete(nextOpen) {
      if (nextOpen) {
        exitCompletedWhilePrevented = false
        unmountPreventedSync = false
      } else if (unmountPreventedSync) {
        exitCompletedWhilePrevented = true
        return
      }
      props.onOpenChangeComplete?.(nextOpen)
    },
  })

  const mounted = createMemo(() => transition.mounted() || unmountPrevented())

  // The pointer type that opened the popup (`'touch'`, `'mouse'`, `''` for keyboard or virtual).
  // Held through the exit animation and reset once the popup unmounts.
  const [forceMounted, setForceMounted] = createSignal(false)
  const [openMethod, setOpenMethod] = createSignal<string | null>((prev) =>
    mounted() ? (prev ?? null) : null,
  )

  const defaultListId = createId(() => (props.id ? `${props.id}-list` : undefined), 'select-list')
  const [listId, setListId] = createSignal<string | undefined>(() => defaultListId())
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined)
  const [hasExplicitList, setHasExplicitList] = createSignal(false)
  // Count mounted arrows so unmounting one does not clear the state while the other remains.
  const [scrollArrowCount, setScrollArrowCount] = createSignal(0)
  const hasScrollArrows = (): boolean => scrollArrowCount() > 0
  const registerScrollArrow = (): (() => void) => {
    setScrollArrowCount((count) => count + 1)
    return () => setScrollArrowCount((count) => Math.max(0, count - 1))
  }
  const highlightProjection = createHighlightProjection()
  const highlightedId = highlightProjection.activeKey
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

  const registeredItemsList = createMemo(() => {
    registeredItemsVersion()
    return Array.from(registeredItemsMap.values())
  })
  const items = () => sortItemsByDomOrder(registeredItemsList())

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
    if (prevId !== nextId && props.onItemHighlighted) {
      const list = untrack(items)
      const index = nextId ? list.findIndex((item) => item.id === nextId) : -1
      const item = index >= 0 ? list[index] : undefined
      const details = createGenericEventDetails(reason, event as never, {
        index,
      }) as SelectRootHighlightEventDetails
      props.onItemHighlighted(item ? (item.value as Value) : undefined, details)
    }
  }

  function registerItem(item: SelectRegisteredItem): () => void {
    registeredItemsMap.set(item.id, item)
    setRegisteredItemsVersion((v) => v + 1)
    return () => {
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
      const customFilter = filterProvider.filter()
      if (customFilter === null) {
        return true
      }
      const trimmed = effectiveQuery().trim()
      if (trimmed === '') {
        return true
      }
      if (typeof customFilter === 'function') {
        return customFilter(text, trimmed)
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
    if (typeof current === 'object' && 'value' in current && current.value === null) {
      return false
    }
    return true
  })

  const selectedKeys = createMemo<ReadonlySet<unknown>>(() => {
    const nextKeys = new Set<unknown>()
    if (props.isItemEqualToValue) {
      return nextKeys
    }
    const current = value()
    if (multiple()) {
      if (Array.isArray(current)) {
        current.forEach((entry) => {
          nextKeys.add(toSelectionKey(entry))
        })
      }
    } else if (current !== null && current !== undefined) {
      nextKeys.add(toSelectionKey(current))
    }
    return nextKeys
  })
  const selectionProjection = createSelectionProjection(selectedKeys)

  function isValueSelectedCustom(itemValue: unknown): boolean {
    const current = value()
    if (multiple()) {
      return Array.isArray(current) && current.some((entry) => itemEquals(itemValue, entry))
    }
    return current !== null && current !== undefined && itemEquals(itemValue, current)
  }

  function isValueSelected(itemValue: unknown): boolean {
    if (props.isItemEqualToValue) {
      return isValueSelectedCustom(itemValue)
    }
    return selectionProjection.isSelected(toSelectionKey(itemValue))
  }

  function useItemSelected(getItemValue: Accessor<unknown>): Accessor<boolean> {
    const projectedSelected = selectionProjection.useSelected(() =>
      props.isItemEqualToValue ? ABSENT_SELECTION_KEY : toSelectionKey(getItemValue()),
    )
    const customSelected = createMemo((): boolean => {
      if (!props.isItemEqualToValue) {
        return false
      }
      return isValueSelectedCustom(getItemValue())
    })
    return () => (props.isItemEqualToValue ? customSelected() : projectedSelected())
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
    const request = { target: nextOpen, details: openDetails }
    pendingOpen = request
    const clearPending = () => {
      if (pendingOpen === request) {
        pendingOpen = undefined
      }
    }
    try {
      if (setOpenState(nextOpen, openDetails)) {
        // Expire ignored controlled requests before a later prop update.
        queueMicrotask(clearPending)
      } else {
        clearPending()
      }
    } catch (error) {
      clearPending()
      throw error
    }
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
      const flat = flattenLeafItems(input)
      const match = flat.find((entry) => itemEquals(entry.value, itemValue))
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
        return String(itemValue.label)
      }
      if (
        'value' in itemValue &&
        (itemValue as { value?: unknown }).value !== undefined &&
        (itemValue as { value?: unknown }).value !== null
      ) {
        return String(itemValue.value)
      }
    }
    return String(itemValue)
  }

  const layerEntry: OverlayStackEntry = {
    contentElement: () => popupElement() ?? positionerElement(),
    triggerElement,
  }

  createEffect(
    () =>
      (popupElement() ?? positionerElement() ?? triggerElement())?.ownerDocument ??
      (typeof document !== 'undefined' ? document : undefined),
    (doc) => acquireInteractionTypeTracker(doc),
  )

  const overlayPolicy = resolveOverlayPolicy({
    modal,
    preventScroll: () => props.preventScroll,
  })

  createOverlayModalEffects({
    active: open,
    scrollLockActive: () => open() || mounted(),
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
      }),
    )
  }

  const stringifySelectValue = (entry: unknown): string => {
    if (entry === null || entry === undefined) {
      return ''
    }
    if (props.itemToStringValue) {
      return props.itemToStringValue(entry as Value) ?? ''
    }
    if (typeof entry === 'object' && 'value' in entry && 'label' in entry) {
      const inner = (entry as { value: unknown }).value
      return inner === null || inner === undefined ? '' : String(inner)
    }
    return String(entry)
  }

  const serializedMultiValues = createMemo<Array<string>>(() => {
    const current = value()
    if (!multiple() || !Array.isArray(current)) {
      return []
    }
    return current.map((entry) => stringifySelectValue(entry))
  })

  const serializedFormValue = createMemo(() => {
    const current = value()
    if (current === null || current === undefined) {
      return ''
    }
    if (multiple() && Array.isArray(current)) {
      return serializedMultiValues().join(',')
    }
    return stringifySelectValue(current)
  })

  const [hiddenInputElement, setHiddenInputElement] = createSignal<HTMLInputElement | null>(null)

  createEffect(hiddenInputElement, (el) => {
    if (!el) {
      return
    }
    return field.validation.registerInput(el, {
      getControlElement: () => untrack(triggerElement) ?? null,
      value: undefined,
    })
  })

  let lastAutofillInputValue: string | undefined
  let lastAutofillTimer: ReturnType<typeof setTimeout> | undefined
  const clearLastAutofill = (): void => {
    if (lastAutofillTimer !== undefined) {
      clearTimeout(lastAutofillTimer)
      lastAutofillTimer = undefined
    }
    lastAutofillInputValue = undefined
  }
  onCleanup(clearLastAutofill)
  const handleHiddenInputAutofill = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (event.defaultPrevented || untrack(disabled) || untrack(readOnly) || untrack(multiple)) {
      return
    }
    const inputEl = event.currentTarget
    const nextValue = inputEl.value
    const expectedBefore = untrack(serializedFormValue)
    if (event.type === 'change' && lastAutofillInputValue !== undefined) {
      const handledInputValue = lastAutofillInputValue
      clearLastAutofill()
      if (nextValue === handledInputValue || nextValue === expectedBefore) {
        if (inputEl.value !== expectedBefore) {
          inputEl.value = expectedBefore
        }
        return
      }
    }
    if (event.type === 'input') {
      clearLastAutofill()
      lastAutofillInputValue = nextValue
      lastAutofillTimer = setTimeout(() => {
        lastAutofillTimer = undefined
        lastAutofillInputValue = undefined
      }, 0)
    }
    const nextLower = nextValue.toLowerCase()
    const details = createChangeEventDetails(REASONS.none, event)
    if (!untrack(forceMounted) && untrack(items).length === 0) {
      setForceMounted(true)
      flush()
    }
    const mountedItems = untrack(items)
    let matched: Value | undefined
    for (const item of mountedItems) {
      const serialized = stringifySelectValue(item.value).toLowerCase()
      const label = item.label().toLowerCase()
      if (serialized === nextLower || label === nextLower) {
        matched = item.value as Value
        break
      }
    }
    if (matched === undefined && props.items) {
      const propItems = props.items
      if (Array.isArray(propItems)) {
        for (const entry of flattenLeafItems(propItems)) {
          const candidate =
            entry && typeof entry === 'object' && 'value' in entry && 'label' in entry
              ? (entry as { value: Value; label: unknown }).value
              : (entry as Value)
          const serialized = stringifySelectValue(candidate).toLowerCase()
          const label = String(getLabelForValue(candidate) ?? '').toLowerCase()
          if (serialized === nextLower || label === nextLower) {
            matched = candidate
            break
          }
        }
      } else {
        for (const [key, label] of Object.entries(propItems)) {
          if (key.toLowerCase() === nextLower || String(label ?? '').toLowerCase() === nextLower) {
            matched = key as Value
            break
          }
        }
      }
    }
    if (matched !== undefined && !itemEquals(matched, untrack(value))) {
      setValueState(matched, details)
    }
    const expectedAfter = untrack(serializedFormValue)
    if (inputEl.value !== expectedAfter) {
      inputEl.value = expectedAfter
    }
    queueMicrotask(() => {
      const currentExpected = untrack(serializedFormValue)
      if (inputEl.isConnected && inputEl.value !== currentExpected) {
        inputEl.value = currentExpected
      }
    })
  }

  function toTypeaheadText(label: JSX.Element, fallbackValue: unknown): string {
    if (typeof label === 'string') {
      return label
    }
    if (typeof label === 'number') {
      return String(label)
    }
    if (props.itemToStringLabel && fallbackValue !== undefined && fallbackValue !== null) {
      return props.itemToStringLabel(fallbackValue as Value)
    }
    return ''
  }

  function getFallbackTypeaheadItems(): Array<{
    value: unknown
    label: string
    disabled: boolean
  }> {
    const input = props.items
    if (!input) {
      return []
    }
    if (Array.isArray(input)) {
      return flattenLeafItems(input).map((entry) => ({
        value: entry.value,
        label: toTypeaheadText(entry.label, entry.value),
        disabled: Boolean(entry.disabled),
      }))
    }
    return Object.entries(input).map(([key, label]) => ({
      value: key,
      label: toTypeaheadText(label, key),
      disabled: false,
    }))
  }

  const contextValue: SelectContextValue = {
    open,
    mounted,
    forceMounted,
    setForceMounted,
    transitionStatus: transition.transitionStatus,
    transition,
    value,
    multiple,
    disabled,
    readOnly,
    required,
    modal,
    highlightItemOnHover,
    skipDisabled,
    hasValue,
    isValueSelected,
    useItemSelected,
    selectValue,
    setOpen,
    getLabelForValue,
    getFallbackTypeaheadItems,
    highlightedId,
    useItemHighlighted: highlightProjection.useHighlighted,
    setHighlightedId,
    items,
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
    hasScrollArrows,
    registerScrollArrow,
    side,
    setSide,
    align,
    setAlign,
    alignItemWithTriggerActive,
    openMethod,
    setOpenMethod: (method) => setOpenMethod(() => method),
    selection: { allowSelectedMouseUp: false, allowUnselectedMouseUp: false, dragY: 0 },
    setAlignItemWithTriggerActive,
    instant,
    filter: filterContextValue,
    fieldState: field.state,
    layerEntry,
  }

  useRegisterFieldControl({
    field,
    enabled: () => !disabled(),
    id: () => rootId() || triggerElement()?.id || 'select-control',
    name: effectiveName,
    form: () => props.form,
    value,
    getControlElement: () => untrack(triggerElement) ?? null,
    getValue: () => untrack(value),
  })

  createFieldValueSync({
    field,
    value,
    name: effectiveName,
    getControlElement: () => untrack(hiddenInputElement),
    isFilled: () => untrack(hasValue),
    isDirty: (nextVal, init) => !Object.is(nextVal, init),
  })

  createFormResetListener(
    () => hiddenInputElement() ?? triggerElement(),
    (event) => {
      const resetForm = getResetFormFromEvent(event)
      if (untrack(() => props.value !== undefined)) {
        preserveNativeControlOnReset(
          untrack(hiddenInputElement),
          untrack(serializedFormValue),
          resetForm,
        )
        return
      }
      const isMulti = untrack(multiple)
      const defaultVal = untrack(() =>
        props.defaultValue !== undefined ? props.defaultValue : isMulti ? [] : null,
      )
      const currentVal = untrack(value)
      const isUnchanged =
        isMulti && Array.isArray(defaultVal) && Array.isArray(currentVal)
          ? defaultVal.length === currentVal.length &&
            defaultVal.every((v, i) => itemEquals(v, currentVal[i]))
          : itemEquals(defaultVal, currentVal)
      if (isUnchanged) {
        preserveNativeControlOnReset(
          untrack(hiddenInputElement),
          untrack(serializedFormValue),
          resetForm,
        )
        return
      }
      const details = createChangeEventDetails(REASONS.none, event)
      setValueState(defaultVal, details)
      if (details.isCanceled) {
        preserveNativeControlOnReset(
          untrack(hiddenInputElement),
          untrack(serializedFormValue),
          resetForm,
        )
        return
      }
      const expectedAfterReset =
        isMulti && Array.isArray(defaultVal)
          ? defaultVal.map((entry) => stringifySelectValue(entry)).join(',')
          : stringifySelectValue(defaultVal)
      preserveNativeControlOnReset(untrack(hiddenInputElement), expectedAfterReset, resetForm)
      field.setDirty(false)
      form.clearErrors(untrack(effectiveName), untrack(hiddenInputElement))
    },
    () => props.form,
  )

  return (
    <SelectFilterProviderContextProvider value={{ config: null }}>
      <SelectProvider value={contextValue}>
        {props.children}
        <HiddenInput
          name={multiple() ? undefined : effectiveName()}
          value={serializedFormValue()}
          disabled={disabled()}
          readonly={readOnly()}
          required={required() && !hasValue()}
          autocomplete={props.autoComplete}
          form={props.form}
          ref={[props.inputRef, (el: HTMLInputElement) => setHiddenInputElement(el)]}
          onFocus={() => untrack(triggerElement)?.focus()}
          onInput={handleHiddenInputAutofill}
          onChange={handleHiddenInputAutofill}
        />
        <Show
          when={multiple() && effectiveName() !== undefined && serializedMultiValues().length > 0}
        >
          <For each={serializedMultiValues()}>
            {(val) => (
              <input
                type="hidden"
                name={effectiveName()}
                form={props.form}
                value={val}
                disabled={disabled()}
              />
            )}
          </For>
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
