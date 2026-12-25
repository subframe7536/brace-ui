import { stringifyAsLabel } from '../../internals/item-equality'
import type { ItemEqualityComparer } from '../../internals/item-equality'
import { flattenLeafItems } from '../root/utils/resolveValueLabel'

import { findCollectionItem } from './itemCollection'
import type { ComboboxItemCollection } from './itemCollection'

export type ComboboxPrimitiveValue = string | number | bigint | boolean

type RemoveIndexSignature<Type> = {
  [
    Key in keyof Type as string extends Key
      ? never
      : number extends Key
        ? never
        : symbol extends Key
          ? never
          : Key
  ]: Type[Key]
}

/** Whether any constituent of `Item` explicitly declares an `items` field that may be an array. */
type HasGroupShape<Item> = Item extends object
  ? 'items' extends keyof RemoveIndexSignature<Item>
    ? [Extract<NonNullable<Item['items']>, ReadonlyArray<unknown>>] extends [never]
      ? Array<never> extends NonNullable<Item['items']>
        ? true
        : never
      : true
    : never
  : never

type IsAny<T> = 0 extends 1 & T ? true : false

type GroupShapedItemsError =
  'Base UI: items passed to createItems() cannot have an `items` array property because it marks a group. Rename the field or cast the data.'

type RejectGroupShapedItems<Item> =
  IsAny<Item> extends true
    ? unknown
    : true extends HasGroupShape<Item>
      ? GroupShapedItemsError
      : unknown

type ComboboxItemsData<Item> =
  | (Extract<Item, { items: ReadonlyArray<unknown> }> extends never ? ReadonlyArray<Item> : never)
  | ReadonlyArray<{ items: ReadonlyArray<Item> }>

export interface CreateComboboxItemsOptions<
  Item,
  Value extends ComboboxPrimitiveValue = ComboboxPrimitiveValue,
> {
  /**
   * Projects an item to the primitive value that identifies it, used as the item's
   * selection value.
   *
   * `null` and `undefined` are reserved for no selection, and each item must derive a unique
   * value. Prefer stable IDs from your application data.
   */
  getValue: (item: Item) => Value
  /**
   * Projects an item to the label string that represents it in the input and when matching the
   * typed query. The root's `itemToStringLabel` prop is the fallback for values whose item is in
   * neither the data nor the current `filteredItems`.
   */
  getLabel: (item: Item) => string
}

/**
 * Creates a collection for the root's `items` prop. Values and labels are derived on first use.
 *
 * Accepts either a flat item array or an array of groups. The `getValue` and `getLabel` accessors
 * receive items, not groups.
 *
 * Items cannot have an `items` array property because they would be interpreted as groups.
 * Rename that field or cast the data when the runtime values are known not to contain arrays.
 *
 * The data must not contain nullish entries: remove them before creating the collection, as for
 * the root's `items` prop.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function createComboboxItems<Item, Value extends ComboboxPrimitiveValue>(
  data: (ComboboxItemsData<Item> & RejectGroupShapedItems<Item>) | undefined,
  options: CreateComboboxItemsOptions<Item, Value>,
): ComboboxItemCollection<Item, Value> {
  const { getValue, getLabel } = options

  let valueToItem: Map<Value, Item> | null = null

  function ensureDerived() {
    if (valueToItem === null) {
      const derived = new Map<Value, Item>()
      const leafItems = data ? flattenLeafItems<Item>(data) : []

      for (const item of leafItems) {
        if (item === undefined || item === null) {
          continue
        }

        const derivedValue = getValue(item)
        if (!derived.has(derivedValue)) {
          derived.set(derivedValue, item)
        } else if (process.env.NODE_ENV !== 'production') {
          console.error(
            `Two items passed to createItems() derived the value ${String(derivedValue)}, so selection and label ` +
              'resolution cannot tell them apart: the first item wins the label and every item ' +
              'carrying the value renders as selected. Return a unique value from `getValue`.',
          )
        }
      }

      valueToItem = derived
    }

    return valueToItem
  }

  function value(item: Item): Value {
    if (item === undefined || item === null) {
      return item as unknown as Value
    }
    return getValue(item)
  }

  return {
    data,
    value,
    hasValue(itemValue: Value, isEqual: ItemEqualityComparer<Value>) {
      return findCollectionItem(ensureDerived(), itemValue, isEqual) !== undefined
    },
    itemLabel: getLabel,
    label(
      itemValue: Value,
      isEqual: ItemEqualityComparer<Value>,
      fallback?: (itemValue: Value) => string,
    ) {
      const item = findCollectionItem(ensureDerived(), itemValue, isEqual)
      if (item !== undefined) {
        return getLabel(item)
      }

      return stringifyAsLabel(itemValue, fallback)
    },
  } as unknown as ComboboxItemCollection<Item, Value>
}
