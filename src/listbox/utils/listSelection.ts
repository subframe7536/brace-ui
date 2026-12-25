import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { REASONS } from '../../internals/reasons'

import { createItemReference, resolveItemReference } from './itemReference'
import type { ItemReference, ItemReferenceSource } from './itemReference'

/** Which modifiers were held during a press. */
export interface PressModifiers {
  shiftKey?: boolean | undefined
  /** Ctrl, or Cmd on macOS. */
  ctrlKey?: boolean | undefined
}

/** What caused a selection change. */
export type SelectionReason = typeof REASONS.itemPress | typeof REASONS.listNavigation

export interface ListSelectionController extends ItemReferenceSource {
  getMultiple: () => boolean | 'opt-in'
  getSelectedValues: () => Array<unknown>
  getCount: () => number
  isItemDisabled: (index: number) => boolean
  getTabStopIndex: () => number
  commitSelection: (
    nextValue: Array<unknown>,
    reason: SelectionReason,
    event: MouseEvent | KeyboardEvent,
  ) => BaseUIChangeEventDetails<SelectionReason>
}

const selectedValueSets = new WeakMap<Array<unknown>, Set<unknown>>()

/**
 * The selected values as a set, built once per `value` array, so that checking whether an item is
 * selected doesn't scan the selection.
 */
export function getSelectedValueSet(value: Array<unknown>): Set<unknown> {
  let set = selectedValueSets.get(value)
  if (!set) {
    set = new Set(value)
    selectedValueSets.set(value, set)
  }
  return set
}

type SelectionEvent = MouseEvent | KeyboardEvent

interface KeyboardRange {
  anchorIndex: number
  previousRange: Array<unknown> | null
}

/**
 * The selection gestures of a list of options, as the APG listbox pattern describes them. Turns
 * presses and keyboard commands into the next selected values, and remembers the item that
 * Shift+press extends a range from.
 */
export class ListSelection {
  private readonly controller: ListSelectionController

  /** The last pressed or selected item, which Shift+press extends a range from. */
  private pressAnchor: ItemReference | null = null

  /** The item that had focus when `pressAnchor` was last set or kept. */
  private anchorFocus: ItemReference | null = null

  /** Enabled values in the last range. Filtering or reordering can change what's between its endpoints. */
  private activeRange: Array<unknown> | null = null

  constructor(controller: ListSelectionController) {
    this.controller = controller
  }

  /** A click, tap, or Enter/Space on an item. */
  press(index: number, modifiers: PressModifiers, event: SelectionEvent): void {
    const { shiftKey = false, ctrlKey = false } = modifiers
    const { controller } = this
    const multiple = controller.getMultiple()
    const value = controller.getSelectedValues()

    let nextValue: Array<unknown>
    let nextAnchor = index
    let nextRange: Array<unknown> | null = null
    if (shiftKey && multiple) {
      // Before the first press, extend from the item that receives focus on Tab.
      const anchor = this.resolveAnchor(this.pressAnchor)
      nextAnchor = anchor ?? controller.getTabStopIndex()
      const range = enabledValuesBetween(controller, nextAnchor, index)
      if (ctrlKey) {
        // Ctrl+Shift+click only adds to the selection.
        nextValue = addRange(value, range)
      } else {
        nextRange = range
        nextValue = resizeRange(controller, anchor === null ? null : this.activeRange, range)
      }
      // A press that changes nothing mustn't start or reset the active range.
      if (nextValue === value) {
        return
      }
    } else if (multiple === true || (multiple === 'opt-in' && ctrlKey)) {
      // `multiple` toggles on every press; opt-in mode toggles with Ctrl/Cmd.
      nextValue = toggle(value, controller, index)
    } else {
      nextValue = select(value, controller, index)
    }

    // A rejected change leaves the anchor where it was, with the selection it belongs to.
    if (controller.commitSelection(nextValue, REASONS.itemPress, event).isCanceled) {
      return
    }

    this.pressAnchor = this.createAnchor(nextAnchor)
    this.anchorFocus = this.createAnchor(index)
    this.activeRange = nextRange
  }

  /** Remembers the item at a position as an anchor. */
  private createAnchor(index: number): ItemReference {
    return createItemReference(this.controller, index)
  }

  /** Where an anchor's item is now, or `null` when there's no anchor or its item is gone. */
  private resolveAnchor(anchor: ItemReference | null): number | null {
    if (anchor === null) {
      return null
    }
    const index = resolveItemReference(this.controller, anchor)
    return index === -1 ? null : index
  }

  /**
   * Where a range extended from the focused item starts: the anchor while focus is still on the
   * item that set or kept it, so Shift+Arrow continues a range, and the focused item once focus
   * has moved another way, such as by typing.
   */
  getKeyboardRange(focusedIndex: number): KeyboardRange {
    const pressIndex = this.resolveAnchor(this.pressAnchor)
    const continuing = pressIndex !== null && this.resolveAnchor(this.anchorFocus) === focusedIndex
    return {
      anchorIndex: continuing ? pressIndex : focusedIndex,
      previousRange: continuing ? this.activeRange : null,
    }
  }

  /** Moving focus ends Shift+Arrow continuation but keeps the anchor for Shift+press. */
  endKeyboardRange(): void {
    this.anchorFocus = null
  }

  /** Moves the selection with keyboard focus, clearing it when focus lands on a disabled item. */
  moveTo(index: number, event: SelectionEvent): BaseUIChangeEventDetails<SelectionReason> {
    const { controller } = this
    let nextValue: Array<unknown>
    if (controller.isItemDisabled(index)) {
      // The root tracks an empty single selection as [null]. With multiple selection,
      // keep any pre-selected disabled items since users can't deselect them.
      nextValue =
        controller.getMultiple() === false
          ? [null]
          : replaceWith(controller.getSelectedValues(), controller, [])
    } else {
      nextValue = select(controller.getSelectedValues(), controller, index)
    }
    const details = controller.commitSelection(nextValue, REASONS.listNavigation, event)
    if (!details.isCanceled) {
      this.pressAnchor = this.createAnchor(index)
      this.anchorFocus = this.pressAnchor
      this.activeRange = null
    }
    return details
  }

  /** Extends the keyboard range, keeping its anchor for Shift+press. */
  extendTo(index: number, range: KeyboardRange, event: SelectionEvent): void {
    const { controller } = this
    const { anchorIndex, previousRange } = range
    const nextRange = enabledValuesBetween(controller, anchorIndex, index)
    const nextValue = resizeRange(controller, previousRange, nextRange)
    if (controller.commitSelection(nextValue, REASONS.listNavigation, event).isCanceled) {
      return
    }
    this.pressAnchor = this.createAnchor(anchorIndex)
    this.anchorFocus = this.createAnchor(index)
    this.activeRange = nextRange
  }

  /** Adds a range to the selection. `anchorIndex` is where the next Shift+press extends from. */
  selectRange(from: number, to: number, anchorIndex: number, event: SelectionEvent): void {
    const { controller } = this
    if (
      controller.commitSelection(
        addRange(controller.getSelectedValues(), enabledValuesBetween(controller, from, to)),
        REASONS.listNavigation,
        event,
      ).isCanceled
    ) {
      return
    }
    this.pressAnchor = this.createAnchor(anchorIndex)
    this.anchorFocus = this.createAnchor(anchorIndex)
    this.activeRange = null
  }

  /** Disabled items keep their state: the selected ones stay selected, and the others aren't. */
  selectAll(event: SelectionEvent): void {
    const { controller } = this
    const selected = getSelectedValueSet(controller.getSelectedValues())
    const count = controller.getCount()
    const nextValue: Array<unknown> = []
    for (let i = 0; i < count; i += 1) {
      const itemValue = controller.getValueAt(i)
      if (itemValue !== undefined && (!controller.isItemDisabled(i) || selected.has(itemValue))) {
        nextValue.push(itemValue)
      }
    }
    if (!controller.commitSelection(nextValue, REASONS.listNavigation, event).isCanceled) {
      this.activeRange = null
    }
  }
}

/** The value of an item that can be selected, or `undefined` when it's disabled or missing. */
function enabledValueAt(controller: ListSelectionController, index: number): unknown {
  const itemValue = controller.getValueAt(index)
  return itemValue === undefined || controller.isItemDisabled(index) ? undefined : itemValue
}

/** The values of the items between two positions that can be selected. */
function enabledValuesBetween(
  controller: ListSelectionController,
  from: number,
  to: number,
): Array<unknown> {
  const values: Array<unknown> = []
  const end = Math.max(from, to)
  for (let i = Math.min(from, to); i <= end; i += 1) {
    const itemValue = enabledValueAt(controller, i)
    if (itemValue !== undefined) {
      values.push(itemValue)
    }
  }
  return values
}

/**
 * Replaces the selection with `values`, which are never disabled. With multiple selection, the
 * selected disabled items stay selected, since users can't deselect them.
 */
function replaceWith(
  currentValue: Array<unknown>,
  controller: ListSelectionController,
  values: Array<unknown>,
): Array<unknown> {
  if (controller.getMultiple() === false || currentValue.length === 0) {
    return values
  }
  const disabledValues = new Set<unknown>()
  const count = controller.getCount()
  for (let i = 0; i < count; i += 1) {
    if (controller.isItemDisabled(i)) {
      disabledValues.add(controller.getValueAt(i))
    }
  }
  const selectedDisabled = currentValue.filter((value) => disabledValues.has(value))
  return selectedDisabled.length === 0 ? values : [...values, ...selectedDisabled]
}

/** Makes an item the selection. Nothing changes when it can't be selected. */
function select(
  currentValue: Array<unknown>,
  controller: ListSelectionController,
  index: number,
): Array<unknown> {
  const itemValue = enabledValueAt(controller, index)
  return itemValue === undefined ? currentValue : replaceWith(currentValue, controller, [itemValue])
}

function toggle(
  currentValue: Array<unknown>,
  controller: ListSelectionController,
  index: number,
): Array<unknown> {
  const itemValue = enabledValueAt(controller, index)
  if (itemValue === undefined) {
    return currentValue
  }
  const nextValue = currentValue.filter((v) => !Object.is(v, itemValue))
  return nextValue.length === currentValue.length ? [...currentValue, itemValue] : nextValue
}

/** Shift+click and Shift+Arrow deselect every enabled item that leaves the range. */
function resizeRange(
  controller: ListSelectionController,
  previousRange: Array<unknown> | null,
  range: Array<unknown>,
): Array<unknown> {
  const value = controller.getSelectedValues()
  if (!previousRange) {
    return addRange(value, range)
  }

  const leaving = new Set(previousRange)
  for (const item of range) {
    leaving.delete(item)
  }
  if (leaving.size === 0) {
    return addRange(value, range)
  }

  const removed = new Set<unknown>()
  const count = controller.getCount()
  for (let i = 0; i < count && removed.size < leaving.size; i += 1) {
    const item = enabledValueAt(controller, i)
    if (leaving.has(item)) {
      removed.add(item)
    }
  }
  const retained = removed.size === 0 ? value : value.filter((item) => !removed.has(item))
  return addRange(retained, range)
}

function addRange(currentValue: Array<unknown>, range: Array<unknown>): Array<unknown> {
  const selected = getSelectedValueSet(currentValue)
  const added = range.filter((value) => !selected.has(value))
  return added.length === 0 ? currentValue : currentValue.concat(added)
}
