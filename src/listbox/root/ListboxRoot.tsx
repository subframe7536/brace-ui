import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, latest, untrack } from 'solid-js'

import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/event-details'
import { REASONS } from '../../internals/reasons'
import { createId } from '../../internals/utils'
import { getActiveElement, getItemText, getOwnerDocument } from '../utils/dom'
import { resolveItemReference } from '../utils/itemReference'
import { ListFocus } from '../utils/listFocus'
import type { ListKeyCommand } from '../utils/listKeyCommand'
import { ListSelection, getSelectedValueSet } from '../utils/listSelection'
import type { SelectionReason } from '../utils/listSelection'
import { RenderedItems } from '../utils/renderedItems'
import type { RenderedItem } from '../utils/renderedItems'

import { ListboxRootContextProvider } from './ListboxRootContext'
import type { ListboxRootContextValue } from './ListboxRootContext'

type ListboxInputValue<Value, Multiple extends boolean | 'opt-in' | undefined> = Multiple extends
  | true
  | 'opt-in'
  ? ReadonlyArray<Value>
  : Value

type ListboxOutputValue<Value, Multiple extends boolean | 'opt-in' | undefined> = Multiple extends
  | true
  | 'opt-in'
  ? Array<Value>
  : Value

type ListboxItemValue<Value, Multiple> = Multiple extends true | 'opt-in' ? Value : Value | null

export interface ListboxRootProps<Value, Multiple extends boolean | 'opt-in' | undefined = false> {
  children?: JSX.Element
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether multiple items can be selected, and how selecting an item affects the current selection.
   * Space and Enter act like a click. During typeahead, Space continues the search.
   * - `false`: only one item can be selected.
   * - `true`: each item is toggled independently.
   * - `'opt-in'`: clicking or tapping an item replaces the selection. Hold a modifier key
   *   to select more than one item.
   * @default false
   */
  multiple?: Multiple | undefined
  /**
   * Whether moving focus with the arrow keys, Home, End, or typeahead selects the focused item.
   * Moving focus to a disabled item clears the selection.
   * In both multiple selection modes, moving to an enabled item replaces other enabled selections.
   * @default false
   */
  activateOnFocus?: boolean | undefined
  /**
   * The orientation of the listbox for keyboard navigation.
   * @default 'vertical'
   */
  orientation?: 'vertical' | 'horizontal' | undefined
  /**
   * The uncontrolled value of the listbox when it's initially rendered.
   *
   * To render a controlled listbox, use the `value` prop instead.
   */
  defaultValue?: ListboxInputValue<Value, Multiple> | null | undefined
  /**
   * The value of the listbox. Use when controlled.
   */
  value?: ListboxInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the value of the listbox changes.
   */
  onValueChange?:
    | ((
        value:
          | ListboxOutputValue<Value, Multiple>
          | (Multiple extends true | 'opt-in' ? never : null),
        eventDetails: ListboxRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   * Receives the highlighted item's value, which can be `null` in single selection mode,
   * or `undefined` if no item is highlighted. The event details describe why the highlight changed.
   * The `reason` can be:
   * - `'keyboard'`: the highlight changed due to keyboard navigation or typeahead.
   * - `'none'`: the highlight changed for another reason, such as an item receiving or losing focus.
   *
   * `eventDetails.index` is `-1` when no item is highlighted.
   */
  onItemHighlighted?:
    | ((
        highlightedValue: ListboxItemValue<Value, Multiple> | undefined,
        eventDetails: ListboxRootHighlightEventDetails,
      ) => void)
    | undefined
}

export interface ListboxRootState extends Record<string, unknown> {}

export type ListboxRootChangeEventReason = typeof REASONS.itemPress | typeof REASONS.listNavigation

export type ListboxRootChangeEventDetails = BaseUIChangeEventDetails<ListboxRootChangeEventReason>

export type ListboxRootHighlightEventReason = typeof REASONS.keyboard | typeof REASONS.none

export type ListboxRootHighlightEventDetails = BaseUIGenericEventDetails<
  ListboxRootHighlightEventReason,
  {
    /**
     * The index of the highlighted item in the list, or `-1` when no item is highlighted.
     */
    index: number
  }
>

function isSameSelection(a: Array<unknown>, b: Array<unknown>): boolean {
  if (a === b) {
    return true
  }
  if (a.length !== b.length) {
    return false
  }
  const selected = getSelectedValueSet(b)
  return a.every((value) => selected.has(value))
}

function compareDomOrder(a: HTMLElement, b: HTMLElement): number {
  if (a === b) {
    return 0
  }
  const position = a.compareDocumentPosition(b)
  if (position & Node.DOCUMENT_POSITION_FOLLOWING) {
    return -1
  }
  if (position & Node.DOCUMENT_POSITION_PRECEDING) {
    return 1
  }
  return 0
}

/**
 * Groups all parts of the listbox.
 * Doesn't render its own HTML element.
 */
function noop() {}

export function ListboxRoot<Value, Multiple extends boolean | 'opt-in' | undefined = false>(
  props: ListboxRootProps<Value, Multiple>,
): JSX.Element {
  const generatedId = createId(undefined, 'brace-ui-listbox')

  const multipleProp = (): boolean | 'opt-in' => props.multiple ?? false
  const isMultiple = (): boolean => multipleProp() !== false
  const disabled = (): boolean => Boolean(props.disabled)
  const activateOnFocus = (): boolean => Boolean(props.activateOnFocus)
  const orientation = (): 'vertical' | 'horizontal' => props.orientation ?? 'vertical'

  const initialMultiple = untrack(isMultiple)
  const initialDefault = untrack(() => props.defaultValue)
  const initialEmpty: unknown = initialMultiple ? [] : null
  const initialValue: unknown = initialDefault !== undefined ? initialDefault : initialEmpty

  let latestUncontrolled: unknown = initialValue
  const [uncontrolledValue, setUncontrolledValueSignal] = createSignal<unknown>(
    (typeof initialValue === 'function' ? () => initialValue : initialValue) as never,
    { equals: Object.is },
  )

  function setUncontrolledValue(nextValue: unknown): void {
    latestUncontrolled = nextValue
    setUncontrolledValueSignal(() => nextValue)
  }

  let previousMultiple = initialMultiple
  createEffect(isMultiple, (nextMultiple) => {
    if (previousMultiple === nextMultiple) {
      return
    }
    previousMultiple = nextMultiple
    if (untrack(() => props.value) === undefined) {
      const current = latestUncontrolled
      if (nextMultiple) {
        const next: unknown = current === null || current === undefined ? [] : [current]
        setUncontrolledValue(next)
      } else if (Array.isArray(current)) {
        const next: unknown = current[0] ?? null
        setUncontrolledValue(next)
      }
    }
  })

  const publicValue = createMemo<unknown>(() => {
    const controlled = props.value
    return controlled !== undefined ? controlled : uncontrolledValue()
  })

  function getLatestSelectedValues(): Array<unknown> {
    const controlled = untrack(() => props.value)
    const val = controlled !== undefined ? controlled : latestUncontrolled
    if (untrack(isMultiple)) {
      return Array.isArray(val) ? (val as Array<unknown>) : []
    }
    return [val]
  }

  const selectedValues = createMemo<Array<unknown>>(() => {
    const val = publicValue()
    if (isMultiple()) {
      return Array.isArray(val) ? (val as Array<unknown>) : []
    }
    return [val]
  })

  const selectedValueSet = createMemo(() => getSelectedValueSet(selectedValues()))

  const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true })
  let currentActiveIndex: number | null = null
  let currentItemFocused = false
  let currentListElement: HTMLElement | null = null
  const [activeIndex, setActiveIndexSignal] = createSignal<number | null>(null, {
    ownedWrite: true,
  })
  const [itemFocused, setItemFocusedSignal] = createSignal(false, { ownedWrite: true })
  const [listElement, setListElementSignal] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  })
  function setActiveIndexRaw(next: number | null): void {
    currentActiveIndex = next
    setActiveIndexSignal(next)
  }
  function setItemFocused(next: boolean): void {
    currentItemFocused = next
    setItemFocusedSignal(next)
  }
  function setListElement(next: HTMLElement | null): void {
    currentListElement = next
    setListElementSignal(next)
  }
  const [indexMap, setIndexMap] = createSignal<Map<HTMLElement, number>>(new Map(), {
    ownedWrite: true,
  })
  const [collectionVersion, setCollectionVersion] = createSignal(0, { ownedWrite: true })

  const highlightedIndex = createMemo<number | null>(() =>
    itemFocused() && !disabled() ? activeIndex() : null,
  )

  const registeredMap = new Map<HTMLElement, RenderedItem>()
  let elements: Array<HTMLElement> = []
  let itemsDirty = false
  let pointerPressed = false
  let finishPreventedKeyDownFn: () => void = noop
  let highlightEvent: Event | undefined
  let lastReportedHighlight: { index: number; value: unknown } = { index: -1, value: undefined }

  const rendered = new RenderedItems()

  function bumpCollectionVersion(): void {
    setCollectionVersion((v) => v + 1)
  }

  function reportHighlightedItem(settled: boolean): void {
    let index = (currentItemFocused && !untrack(disabled) ? currentActiveIndex : null) ?? -1
    const last = lastReportedHighlight
    if (!settled && index === last.index) {
      return
    }
    if (index !== -1 && !rendered.has(index)) {
      if (!settled) {
        return
      }
      index = -1
    }
    const value = rendered.valueAt(index)
    if (index === last.index && Object.is(value, last.value)) {
      return
    }
    lastReportedHighlight = { index, value }
    const cb = untrack(() => props.onItemHighlighted)
    if (!cb) {
      return
    }
    const event = highlightEvent
    const reason: ListboxRootHighlightEventReason =
      event?.type === 'keydown' ? REASONS.keyboard : REASONS.none
    cb(
      value as ListboxItemValue<Value, Multiple> | undefined,
      createGenericEventDetails<ListboxRootHighlightEventReason, { index: number }>(reason, event, {
        index,
      }),
    )
  }

  function updateHighlightState(
    patch: { activeIndex?: number | null; itemFocused?: boolean },
    event: Event | undefined,
  ): void {
    const prevEvent = highlightEvent
    highlightEvent = event
    try {
      if ('activeIndex' in patch) {
        setActiveIndexRaw(patch.activeIndex ?? null)
      }
      if ('itemFocused' in patch && patch.itemFocused !== undefined) {
        setItemFocused(patch.itemFocused)
      }
      reportHighlightedItem(false)
    } finally {
      highlightEvent = prevEvent
    }
  }

  function getTabStopIndex(): number {
    const values = getLatestSelectedValues()
    let tabStopIndex = -1
    if (values.length > 0) {
      const selectedSet = getSelectedValueSet(values)
      tabStopIndex = rendered.findIndex((itemValue) => selectedSet.has(itemValue))
    }
    if (tabStopIndex !== -1) {
      return tabStopIndex
    }
    const count = rendered.size
    for (let index = 0; index < count; index += 1) {
      if (rendered.has(index) && !rendered.isDisabled(index)) {
        return index
      }
    }
    return 0
  }

  function isItemDisabled(index: number): boolean {
    return untrack(disabled) || rendered.isDisabled(index)
  }

  function commitSelection(
    nextSelectedValues: Array<unknown>,
    reason: SelectionReason,
    event: MouseEvent | KeyboardEvent,
  ): ListboxRootChangeEventDetails {
    const details = createChangeEventDetails<ListboxRootChangeEventReason>(reason, event)
    if (isSameSelection(nextSelectedValues, getLatestSelectedValues())) {
      return details
    }
    const nextValue = untrack(isMultiple) ? nextSelectedValues : (nextSelectedValues[0] ?? null)
    untrack(() => {
      props.onValueChange?.(
        nextValue as
          | ListboxOutputValue<Value, Multiple>
          | (Multiple extends true | 'opt-in' ? never : null),
        details,
      )
    })
    if (details.isCanceled) {
      return details
    }
    if (untrack(() => props.value) === undefined) {
      setUncontrolledValue(nextValue)
    }
    return details
  }

  const selection = new ListSelection({
    getMultiple: () => untrack(multipleProp),
    getSelectedValues: () => getLatestSelectedValues(),
    getCount: () => rendered.size,
    getValueAt: (index) => rendered.valueAt(index),
    indexOfValue: (value) => rendered.indexOf(value),
    isItemDisabled,
    getTabStopIndex,
    commitSelection,
  })

  function highlightItem(index: number, event?: Event): void {
    if (index !== currentActiveIndex) {
      selection.endKeyboardRange()
    }
    updateHighlightState({ activeIndex: index, itemFocused: true }, event)
  }

  function unhighlightItem(event?: Event): void {
    updateHighlightState({ itemFocused: false }, event)
  }

  function setActiveIndex(index: number | null, event?: Event): void {
    updateHighlightState({ activeIndex: index }, event)
  }

  const focus = new ListFocus<Event>({
    getActiveIndex: () => currentActiveIndex,
    getItemFocused: () => currentItemFocused,
    getListElement: () => currentListElement,
    getDisabled: () => untrack(disabled),
    getElementAt: (index) => elements[index],
    getValueAt: (index) => rendered.valueAt(index),
    indexOfValue: (value) => rendered.indexOf(value),
    highlightItem,
    unhighlightItem,
    setActiveIndex: (index) => setActiveIndex(index),
    getTabStopIndex,
  })

  function getItemIndex(index: number, value: unknown): number {
    const resolvedIndex = resolveItemReference(
      {
        getValueAt: (i) => rendered.valueAt(i),
        indexOfValue: (v) => rendered.indexOf(v),
      },
      { index, value },
    )
    return resolvedIndex === -1 ? index : resolvedIndex
  }

  function syncRenderedItems(): void {
    const entries = Array.from(registeredMap.entries())
    let isSorted = true
    for (let i = 1; i < entries.length; i += 1) {
      const prevEl = entries[i - 1]![0]
      const currEl = entries[i]![0]
      if (prevEl.nextElementSibling !== currEl && compareDomOrder(prevEl, currEl) > 0) {
        isSorted = false
        break
      }
    }
    const sorted = isSorted ? entries : entries.sort(([a], [b]) => compareDomOrder(a, b))
    const nextElements: Array<HTMLElement> = []
    const nextMap = new Map<HTMLElement, number>()
    const nextEntries: Array<RenderedItem & { index: number }> = []

    for (let index = 0; index < sorted.length; index += 1) {
      const [el, item] = sorted[index]!
      nextElements.push(el)
      nextMap.set(el, index)
      nextEntries.push({
        index,
        value: item.value,
        disabled: item.disabled,
        label: item.label,
      })
    }

    const previousIndex = currentActiveIndex
    const focusedItem =
      currentItemFocused && previousIndex !== null ? elements[previousIndex] : undefined
    const movedIndex = focusedItem && nextMap.get(focusedItem)
    elements = nextElements
    setIndexMap(nextMap)
    rendered.replaceAll(nextEntries)
    rendered.reportDuplicates()
    itemsDirty = false
    // Moving a keyed DOM node can drop focus to the body without firing blur.
    // Restore only that same option, never a replacement or an outside focus.
    if (
      focusedItem &&
      movedIndex !== undefined &&
      movedIndex !== previousIndex &&
      !untrack(disabled) &&
      getActiveElement(focusedItem) === focusedItem.ownerDocument.body
    ) {
      focus.moveTo(movedIndex, undefined)
    }
    focus.itemsChanged((el) => nextMap.get(el as HTMLElement))
    reportHighlightedItem(true)
  }

  function registerItem(element: HTMLElement, item: RenderedItem): void {
    registeredMap.set(element, {
      value: item.value,
      disabled: item.disabled,
      label: item.label,
    })
    bumpCollectionVersion()
  }

  function replaceItemElement(
    prevElement: HTMLElement,
    nextElement: HTMLElement,
    item: RenderedItem,
  ): void {
    const prevIdx = untrack(() => latest(indexMap)).get(prevElement) ?? -1
    const activeEl = getActiveElement(prevElement)
    const doc = getOwnerDocument(nextElement)
    const listEl = currentListElement
    const heldFocus =
      !untrack(disabled) &&
      currentItemFocused &&
      (activeEl === prevElement ||
        (prevIdx !== -1 &&
          currentActiveIndex === prevIdx &&
          (activeEl === null ||
            activeEl === doc.body ||
            activeEl === doc.documentElement ||
            activeEl === listEl)))

    registeredMap.delete(prevElement)
    registeredMap.set(nextElement, {
      value: item.value,
      disabled: item.disabled,
      label: item.label,
    })
    if (heldFocus) {
      focus.holdFocusForReplacement(item.value, prevIdx)
    }
    bumpCollectionVersion()
  }

  function unregisterItem(element: HTMLElement): void {
    if (registeredMap.delete(element)) {
      bumpCollectionVersion()
    }
  }

  function itemPropsChanged(
    element: HTMLElement,
    item: RenderedItem,
    affectsTabStop: boolean,
  ): void {
    registeredMap.set(element, {
      value: item.value,
      disabled: item.disabled,
      label: item.label,
    })
    const idx = untrack(() => latest(indexMap)).get(element)
    if (idx !== undefined) {
      rendered.set(idx, item)
    }
    if (affectsTabStop && !itemsDirty) {
      itemsDirty = true
      bumpCollectionVersion()
    }
  }

  function navigateToItem(
    index: number,
    event: KeyboardEvent,
  ): BaseUIChangeEventDetails<SelectionReason> | undefined {
    if (focus.moveTo(index, event) && untrack(activateOnFocus)) {
      return selection.moveTo(index, event)
    }
    return undefined
  }

  function runKeyCommand(command: ListKeyCommand, event: KeyboardEvent): void {
    switch (command.type) {
      case 'move':
        if (command.focusOnly) {
          focus.moveTo(command.index, event)
        } else {
          navigateToItem(command.index, event)
        }
        break
      case 'extend': {
        const current = currentActiveIndex as number
        const range = selection.getKeyboardRange(current)
        focus.moveTo(command.index, event)
        selection.extendTo(command.index, range, event)
        break
      }
      case 'selectRange':
        selection.selectRange(command.from, command.to, command.focusIndex, event)
        focus.moveTo(command.focusIndex, event)
        break
      case 'selectAll':
        selection.selectAll(event)
        break
      default:
    }
  }

  createEffect(disabled, () => {
    reportHighlightedItem(true)
  })

  const contextValue: ListboxRootContextValue = {
    id: generatedId,
    labelId,
    setLabelId,
    multiple: multipleProp,
    activateOnFocus,
    orientation,
    disabled,
    selectedValues,
    activeIndex,
    getActiveIndex: () => currentActiveIndex,
    itemFocused,
    highlightedIndex,
    listElement,
    setListElement,
    collectionVersion,
    isSelected: (value) => selectedValueSet().has(value),
    isActive: (index) => activeIndex() === index,
    isHighlighted: (index) => highlightedIndex() === index,
    getIndexForElement: (element) => (element ? (indexMap().get(element) ?? -1) : -1),
    getCount: () => rendered.size,
    getElementAt: (index) => elements[index],
    getLabelAt: (index) => rendered.getLabel(index) ?? getItemText(elements[index]),
    isItemDisabled,
    isHoldingFocus: () => currentActiveIndex !== null && focus.isPending(),
    setPointerPressed: (pressed) => {
      pointerPressed = pressed
    },
    setFinishPreventedKeyDown: (fn) => {
      finishPreventedKeyDownFn = fn
    },
    finishPreventedKeyDown: () => {
      finishPreventedKeyDownFn()
    },
    registerItem,
    replaceItemElement,
    unregisterItem,
    itemPropsChanged,
    itemMounted: (element, value) => {
      focus.itemMounted(element, value)
    },
    itemUnmounting: (element, value) => {
      focus.itemUnmounting(element, value)
    },
    syncRenderedItems,
    pressItem: (index, modifiers, event) => {
      if (!isItemDisabled(index)) {
        selection.press(index, modifiers, event)
      }
    },
    focusItem: (index, value, event) => {
      const focusedIndex = focus.getFocusedIndex(getItemIndex(index, value))
      highlightItem(focusedIndex, event)
      focus.itemFocused()
    },
    unhighlightItem,
    focusList: () => {
      focus.listFocused(pointerPressed)
    },
    leaveList: (options, event) => {
      focus.cancel()
      if (options.unhighlight) {
        unhighlightItem(event)
      }
      if (options.resetTabStop) {
        setActiveIndex(getTabStopIndex(), event)
      }
    },
    navigateToItem,
    runKeyCommand,
  }

  return (
    <ListboxRootContextProvider value={contextValue}>{props.children}</ListboxRootContextProvider>
  )
}

export namespace ListboxRoot {
  export type Props<
    Value,
    Multiple extends boolean | 'opt-in' | undefined = false,
  > = ListboxRootProps<Value, Multiple>
  export type State = ListboxRootState
  export type ChangeEventReason = ListboxRootChangeEventReason
  export type ChangeEventDetails = ListboxRootChangeEventDetails
  export type HighlightEventReason = ListboxRootHighlightEventReason
  export type HighlightEventDetails = ListboxRootHighlightEventDetails
}
