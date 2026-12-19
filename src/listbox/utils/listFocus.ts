import { getActiveElement, getOwnerDocument } from './dom'
import { resolveItemReference } from './itemReference'
import type { ItemReference, ItemReferenceSource } from './itemReference'

/** The controller that `ListFocus` moves focus in. */
export interface ListFocusController<E> extends ItemReferenceSource {
  getActiveIndex: () => number | null
  getItemFocused: () => boolean
  getListElement: () => HTMLElement | null
  getDisabled: () => boolean
  getElementAt: (index: number) => HTMLElement | null | undefined
  /** Highlights the item that is about to receive focus. */
  highlightItem: (index: number, event: E | undefined) => void
  unhighlightItem: () => void
  setActiveIndex: (index: number) => void
  /** The item that receives focus when the list does. */
  getTabStopIndex: () => number
}

interface PendingFocus {
  /** The item the list holds focus for. */
  item: ItemReference
  /** Where the item last was, which is where focus stays when the item is removed. */
  lastIndex: number
}

/**
 * Decides where focus and the tab stop go in a list whose items come and go.
 *
 * When items are added, removed or reordered, focus and the tab stop follow the item they were
 * on. When the focused item stops rendering, the list holds focus in its place until the items
 * have registered again: the item takes it back when it rendered again, and otherwise focus
 * stays at its position, and the tab stop falls back to the item that receives focus by default.
 */
export class ListFocus<E = Event> {
  private readonly controller: ListFocusController<E>

  private pending: PendingFocus | null = null

  /** Whether the list received focus before any item was available to take it. */
  private awaitingItem: { fromPress: boolean } | null = null

  /** The position of the item that focus is being moved to, while its element takes focus. */
  private focusingIndex: number | null = null

  constructor(controller: ListFocusController<E>) {
    this.controller = controller
  }

  /** Moves focus to the item if it exists. */
  moveTo(index: number, event: E | undefined): boolean {
    const element = this.getElement(index)
    if (!element) {
      return false
    }
    this.pending = null
    this.awaitingItem = null
    this.controller.highlightItem(index, event)
    this.focusElement(element, index)
    return true
  }

  /**
   * The list element received focus, such as from a label press, or from a press on a gap between
   * items. Focus passes on to the item that holds the tab stop. A press leaves the list where it's
   * scrolled to.
   */
  listFocused(fromPress: boolean): void {
    // The list holds focus until the items have registered again.
    if (this.pending || this.controller.getDisabled()) {
      return
    }
    const index = this.controller.getActiveIndex() ?? this.controller.getTabStopIndex()
    const element = this.getElement(index)
    if (element) {
      this.awaitingItem = null
      focusAndReveal(element, fromPress)
    } else {
      this.awaitingItem = { fromPress }
    }
  }

  /** Whether the list holds focus for an item that stopped rendering. */
  isPending(): boolean {
    return this.pending !== null
  }

  /** An item rendered. It takes focus when the list held it for that item. */
  itemMounted(element: HTMLElement | null, value: unknown): void {
    const pending = this.pending
    if (!pending || !element || !Object.is(pending.item.value, value)) {
      return
    }
    const index = this.resolvePending(pending)
    if (index === -1) {
      return
    }
    const listElement = this.controller.getListElement()
    if (!listElement || getActiveElement(listElement) !== listElement) {
      return
    }
    // The user didn't ask to go back to the item, so the list stays where it was scrolled to.
    this.focusElement(element, index, true)
  }

  private focusElement(element: HTMLElement, index: number, preventScroll = false): void {
    this.focusingIndex = index
    try {
      focusAndReveal(element, preventScroll)
    } finally {
      this.focusingIndex = null
    }
  }

  /**
   * The position of an item that is receiving focus. An item that moved when the items changed
   * can take focus before it renders with its new position, which `index` is then behind.
   */
  getFocusedIndex(index: number): number {
    return this.focusingIndex ?? index
  }

  /**
   * An item is about to stop rendering. When it has focus, the list takes it and holds it until
   * the item renders again, or another item takes its place.
   */
  itemUnmounting(element: HTMLElement | null, value: unknown): void {
    const listElement = this.controller.getListElement()
    if (!element || !listElement || getActiveElement(element) !== element) {
      return
    }
    // A disabled list takes focus without forwarding it. When the window has lost focus,
    // the list waits until the window regains focus to pass it on to the tab stop.
    if (this.controller.getDisabled() || !this.controller.getItemFocused()) {
      this.controller.unhighlightItem()
      listElement.focus({ preventScroll: true })
      this.awaitingItem = null
      return
    }
    const index = this.controller.indexOfValue(value)
    this.pending = {
      item: { index, value },
      lastIndex: index === -1 ? (this.controller.getActiveIndex() ?? -1) : index,
    }
    listElement.focus({ preventScroll: true })
    if (getActiveElement(listElement) !== listElement) {
      this.pending = null
    }
  }

  /** Holds focus on the list while a mounted item swaps its underlying DOM element. */
  holdFocusForReplacement(value: unknown, lastIndex: number): void {
    const listElement = this.controller.getListElement()
    if (!listElement || this.controller.getDisabled() || !this.controller.getItemFocused()) {
      return
    }
    this.pending = {
      item: { index: lastIndex, value },
      lastIndex,
    }
    listElement.focus({ preventScroll: true })
    if (getActiveElement(listElement) !== listElement) {
      this.pending = null
    }
  }

  /** An item received focus, however it got there. */
  itemFocused(): void {
    this.pending = null
    this.awaitingItem = null
  }

  /** Stops waiting for an item, such as when focus leaves the list. */
  cancel(): void {
    this.pending = null
    this.awaitingItem = null
  }

  /**
   * The rendered items or the selection changed. Keeps the tab stop on an item that
   * exists: the item that receives focus by default while no item has focus, and the focused item
   * otherwise, wherever it moved to. `getIndex` returns the position of a rendered item's element.
   */
  itemsChanged(getIndex: (element: Element) => number | undefined): void {
    const { controller } = this
    const listElement = controller.getListElement()
    const focusedElement = listElement
      ? (getActiveElement(listElement) ?? getActiveElement(getOwnerDocument(listElement)))
      : null

    if (!controller.getItemFocused()) {
      const tabStopIndex = controller.getTabStopIndex()
      controller.setActiveIndex(tabStopIndex)
      if (
        this.awaitingItem &&
        !controller.getDisabled() &&
        listElement !== null &&
        focusedElement === listElement
      ) {
        const element = this.getElement(tabStopIndex)
        if (element) {
          const { fromPress } = this.awaitingItem
          this.awaitingItem = null
          this.focusElement(element, tabStopIndex, fromPress)
        }
      }
      return
    }

    // Items can move around the focused item, such as when reordering them, so the tab stop
    // follows the focused item to its new position.
    const focusedIndex = focusedElement ? getIndex(focusedElement) : undefined
    if (focusedIndex !== undefined) {
      controller.setActiveIndex(focusedIndex)
      return
    }

    const listHasFocus = focusedElement !== null && focusedElement === listElement
    let pendingRemoved = false
    if (listHasFocus && this.pending) {
      const pending = this.pending
      const pendingIndex = this.resolvePending(pending)
      if (pendingIndex === -1) {
        this.pending = null
        pendingRemoved = true
        const neighborIndex = this.findItemAtOrBefore(pending.lastIndex)
        if (neighborIndex !== null) {
          this.moveTo(neighborIndex, undefined)
          return
        }
      } else {
        if (pendingIndex !== controller.getActiveIndex()) {
          controller.setActiveIndex(pendingIndex)
        }
        this.itemMounted(this.getElement(pendingIndex) ?? null, pending.item.value)
        return
      }
    }

    const activeIndex = pendingRemoved ? -1 : (controller.getActiveIndex() ?? -1)
    if (this.getElement(activeIndex)) {
      if (listHasFocus) {
        this.moveTo(activeIndex, undefined)
      }
      return
    }

    const tabStopIndex = controller.getTabStopIndex()
    if (listHasFocus && this.getElement(tabStopIndex)) {
      this.moveTo(tabStopIndex, undefined)
    } else {
      this.pending = null
      controller.setActiveIndex(tabStopIndex)
    }
  }

  private getElement(index: number): HTMLElement | null | undefined {
    return this.controller.getElementAt(index)
  }

  /** The position of the item at `index`, or of the closest one before it, or `null`. */
  private findItemAtOrBefore(index: number): number | null {
    if (index < 0) {
      return null
    }
    for (let position = index; position >= 0; position -= 1) {
      if (this.getElement(position)) {
        return position
      }
    }
    return null
  }

  /** Looks up where a pending item is now, updating its remembered index. */
  private resolvePending(pending: PendingFocus): number {
    pending.item.index = resolveItemReference(this.controller, pending.item)
    if (pending.item.index !== -1) {
      pending.lastIndex = pending.item.index
    }
    return pending.item.index
  }
}

/**
 * Focuses an item and scrolls it into view by the smallest amount, since browsers choose their own
 * position for an element that `focus()` reveals, such as the middle of the list.
 */
function focusAndReveal(element: HTMLElement, preventScroll: boolean): void {
  element.focus({ preventScroll: true })
  if (!preventScroll) {
    element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }
}
