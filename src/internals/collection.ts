import { createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

export interface LogicalCollectionMountedItem {
  id: string
  element: Accessor<HTMLElement | null | undefined>
  disabled?: Accessor<boolean>
}

export interface LogicalCollectionOptions<
  Item,
  Mounted extends LogicalCollectionMountedItem = LogicalCollectionMountedItem,
> {
  /**
   * Complete logical item list (may contain items that are not currently mounted in the DOM,
   * e.g. in virtualized Combobox or Autocomplete views).
   */
  items: Accessor<ReadonlyArray<Item>>
  /**
   * Optional logical disabled predicate. When an item at `index` is also mounted and exposes
   * a `disabled` accessor, the item is treated as disabled if either returns `true`.
   */
  isItemDisabled?: (item: Item, index: number) => boolean
  /**
   * Optional callback invoked whenever a mounted entry is registered for `index`.
   */
  onMountIndex?: (index: number, entry: Mounted) => void
}

export type LogicalNavigationDirection = 'next' | 'prev' | 'first' | 'last'

export interface LogicalNavigationOptions {
  /** Wrap around at list boundaries when stepping `next` / `prev`. Defaults to `false`. */
  loop?: boolean
}

export interface LogicalCollection<
  Item,
  Mounted extends LogicalCollectionMountedItem = LogicalCollectionMountedItem,
> {
  count: () => number
  getItemAt: (index: number) => Item | undefined
  registerMounted: (index: number, entry: Mounted) => () => void
  clearMounted: () => void
  getMountedAt: (index: number) => Mounted | undefined
  getMountedElementAt: (index: number) => HTMLElement | null | undefined
  getMountedIdAt: (index: number) => string | undefined
  mountedVersion: Accessor<number>
  getFirstEnabledIndex: () => number
  getNextEnabledIndex: (
    currentIndex: number | null | undefined,
    direction: LogicalNavigationDirection,
    options?: LogicalNavigationOptions,
  ) => number
}

/**
 * Separates a widget's logical item collection from the subset of DOM nodes currently
 * mounted in the viewport.
 *
 * Navigation and active-index resolution operate on the full logical collection, while DOM-only
 * operations (scroll-into-view, `aria-activedescendant` id lookup) resolve through the mounted
 * registration map.
 */
export function createLogicalCollection<
  Item,
  Mounted extends LogicalCollectionMountedItem = LogicalCollectionMountedItem,
>(options: LogicalCollectionOptions<Item, Mounted>): LogicalCollection<Item, Mounted> {
  const mountedByIndex = new Map<number, Mounted>()
  const [mountedVersion, setMountedVersion] = createSignal(0, { ownedWrite: true })

  const readItems = (): ReadonlyArray<Item> => options.items()

  const count = (): number => readItems().length

  const getItemAt = (index: number): Item | undefined => {
    const list = readItems()
    if (index < 0 || index >= list.length) {
      return undefined
    }
    return list[index]
  }

  const registerMounted = (index: number, entry: Mounted): (() => void) => {
    if (index >= 0) {
      mountedByIndex.set(index, entry)
      setMountedVersion((v) => v + 1)
      options.onMountIndex?.(index, entry)
    }
    return () => {
      if (index >= 0 && mountedByIndex.get(index) === entry) {
        mountedByIndex.delete(index)
        setMountedVersion((v) => v + 1)
      }
    }
  }

  const clearMounted = (): void => {
    if (mountedByIndex.size > 0) {
      mountedByIndex.clear()
      setMountedVersion((v) => v + 1)
    }
  }

  const getMountedAt = (index: number): Mounted | undefined => mountedByIndex.get(index)

  const getMountedElementAt = (index: number): HTMLElement | null | undefined => {
    const entry = mountedByIndex.get(index)
    return entry ? untrack(entry.element) : undefined
  }

  const getMountedIdAt = (index: number): string | undefined => mountedByIndex.get(index)?.id

  const isIndexDisabled = (index: number): boolean => {
    const list = readItems()
    if (index < 0 || index >= list.length) {
      return true
    }
    const mounted = mountedByIndex.get(index)
    if (mounted?.disabled && untrack(mounted.disabled)) {
      return true
    }
    if (options.isItemDisabled) {
      return options.isItemDisabled(list[index]!, index)
    }
    return false
  }

  const getFirstEnabledIndex = (): number => {
    const total = count()
    for (let i = 0; i < total; i += 1) {
      if (!isIndexDisabled(i)) {
        return i
      }
    }
    return -1
  }

  const getLastEnabledIndex = (): number => {
    const total = count()
    for (let i = total - 1; i >= 0; i -= 1) {
      if (!isIndexDisabled(i)) {
        return i
      }
    }
    return -1
  }

  const getNextEnabledIndex = (
    currentIndex: number | null | undefined,
    direction: LogicalNavigationDirection,
    navOptions?: LogicalNavigationOptions,
  ): number => {
    const total = count()
    if (total === 0) {
      return -1
    }

    if (direction === 'first') {
      return getFirstEnabledIndex()
    }
    if (direction === 'last') {
      return getLastEnabledIndex()
    }

    const loop = navOptions?.loop ?? false
    const sign = direction === 'next' ? 1 : -1

    let idx = currentIndex ?? -1
    if (idx < 0 || idx >= total) {
      return sign > 0 ? getFirstEnabledIndex() : getLastEnabledIndex()
    }

    for (let attempt = 0; attempt < total; attempt += 1) {
      let candidate = idx + sign
      if (candidate < 0 || candidate >= total) {
        if (!loop) {
          return -1
        }
        candidate = ((candidate % total) + total) % total
      }
      idx = candidate
      if (!isIndexDisabled(idx)) {
        return idx
      }
    }

    return -1
  }

  return {
    count,
    getItemAt,
    registerMounted,
    clearMounted,
    getMountedAt,
    getMountedElementAt,
    getMountedIdAt,
    mountedVersion,
    getFirstEnabledIndex,
    getNextEnabledIndex,
  }
}
