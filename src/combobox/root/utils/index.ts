import { stringifyAsLabel } from '../../../internals/item-equality'

import type { Filter } from './useFilter'

export type FilterItemToString = ((item: any) => string) & {
  selected?: ((value: any) => string) | undefined
}

/**
 * Derives the default id assigned to `Combobox.Popup` when the input is rendered inside it.
 * Shared by the popup (which applies it) and the trigger (which references it via `aria-controls`)
 * so the convention only lives in one place.
 */
export function getComboboxPopupId(rootId: string | null | undefined): string | undefined {
  return rootId === undefined || rootId === null ? undefined : `${rootId}-popup`
}

/**
 * Enhanced filter using Intl.Collator for more robust string matching.
 * Uses the provided `itemToStringLabel` function if available, otherwise falls back to:
 * - When `item` is an object with a `label` or `value` property, that property is used.
 * - When `item` is a primitive (e.g. `string`), it is used directly.
 */
export function createCollatorItemFilter(
  collatorFilter: Filter,
  itemToStringLabel?: FilterItemToString,
): (item: any, query: string) => boolean {
  return (item: any, query: string) => {
    if (item === undefined || item === null) {
      return false
    }

    return collatorFilter.contains(item, query, itemToStringLabel)
  }
}

/**
 * Enhanced filter for single selection mode using Intl.Collator that shows all items
 * when query is empty or matches the current selection, making it easier to browse options.
 */
export function createSingleSelectionCollatorFilter(
  collatorFilter: Filter,
  itemToStringLabel?: FilterItemToString,
  selectedValue?: any,
): (item: any, query: string) => boolean {
  return (item: any, query: string) => {
    if (item === undefined || item === null) {
      return false
    }
    if (!query) {
      return true
    }

    const selectedValueToString = itemToStringLabel?.selected ?? itemToStringLabel
    const selectedString =
      selectedValue !== undefined && selectedValue !== null
        ? stringifyAsLabel(selectedValue, selectedValueToString).trim()
        : ''

    if (
      selectedString &&
      collatorFilter.contains(selectedString, query) &&
      selectedString.length === query.length
    ) {
      return true
    }

    return collatorFilter.contains(item, query, itemToStringLabel)
  }
}
