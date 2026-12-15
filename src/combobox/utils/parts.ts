import { untrack } from 'solid-js'

import type { Side } from '../../internals/types'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import type { ComboboxRootContextValue } from '../root/ComboboxRootContext'

/**
 * The popup side is only meaningful while the positioner is mounted.
 */
export function usePopupSide(ctx: ComboboxRootContextValue): Side | null {
  const mounted = ctx.mounted()
  const side = ctx.side()
  const positionerElement = ctx.positionerElement()

  return mounted && positionerElement ? side : null
}

/**
 * Whether the filtered list has no items to show.
 */
export function useListEmpty(): boolean {
  return useComboboxRootContext().filteredItems().length === 0
}

/**
 * The arrow keys that move the chip highlight backwards and forwards, in that order.
 */
export function getChipNavigationKeys(direction: 'ltr' | 'rtl'): readonly [string, string] {
  return direction === 'rtl'
    ? (['ArrowRight', 'ArrowLeft'] as const)
    : (['ArrowLeft', 'ArrowRight'] as const)
}

/**
 * Where the highlight lands once the chip at `index` is removed, or `undefined` for no highlight.
 */
export function getIndexAfterChipRemoval(index: number, chipCount: number): number | undefined {
  const nextIndex = index >= chipCount - 1 ? chipCount - 2 : index
  return nextIndex >= 0 ? nextIndex : undefined
}

/**
 * Commits the highlighted item by clicking it, tagging the originating event so the item's
 * handler can attribute the selection to it.
 */
export function clickHighlightedItem(
  ctx: ComboboxRootContextValue,
  activeIndex: number,
  nativeEvent: KeyboardEvent,
): void {
  if (ctx.virtualized && untrack(ctx.virtualized)) {
    const mounted = ctx.getItemByIndex(activeIndex)
    const listItem = mounted ? untrack(mounted.element) : undefined
    if (listItem) {
      ctx.setSelectionEvent(nativeEvent)
      listItem.click()
      ctx.setSelectionEvent(null)
      return
    }
    const logicalItems = untrack(ctx.flatFilteredItems)
    if (activeIndex >= 0 && activeIndex < logicalItems.length) {
      ctx.handleSelection(
        untrack(() => ctx.resolveSourceItemValue(logicalItems[activeIndex])),
        nativeEvent,
        'item-press',
      )
    }
    return
  }

  const list = untrack(ctx.items)
  const item = list[activeIndex]
  const listItem = item ? untrack(item.element) : undefined

  if (listItem) {
    ctx.setSelectionEvent(nativeEvent)
    listItem.click()
    ctx.setSelectionEvent(null)
  }
}
