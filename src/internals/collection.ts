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
   * e.g. in virtualized Select, Combobox, Autocomplete, or Tree views).
   */
  items: Accessor<ReadonlyArray<Item>>
  /**
   * Optional logical disabled predicate. When an item at `index` is also mounted and exposes
   * a `disabled` accessor, the item is treated as disabled if either returns `true`.
   */
  isItemDisabled?: (item: Item, index: number) => boolean
  /**
   * Optional text resolver for logical typeahead matching across unmounted items.
   */
  getItemText?: (item: Item, index: number) => string
  /**
   * Optional equality comparator used by `findItemIndex`. Defaults to `Object.is`.
   */
  isItemEqual?: (a: Item, b: Item) => boolean
  /**
   * Optional callback invoked whenever a mounted entry is registered for `index`.
   */
  onMountIndex?: (index: number, entry: Mounted) => void
}

export type LogicalNavigationDirection = 'next' | 'prev' | 'first' | 'last'

export interface LogicalNavigationOptions {
  /** Wrap around at list boundaries when stepping `next` / `prev`. Defaults to `false`. */
  loop?: boolean
  /** Optional stride (e.g. for PageUp / PageDown). Defaults to `1`. */
  step?: number
}

export interface LogicalItemAriaPosition {
  'aria-posinset': number
  'aria-setsize': number
}

export interface LogicalCollection<
  Item,
  Mounted extends LogicalCollectionMountedItem = LogicalCollectionMountedItem,
> {
  items: Accessor<ReadonlyArray<Item>>
  count: () => number
  getItemAt: (index: number) => Item | undefined
  findIndex: (predicate: (item: Item, index: number) => boolean) => number
  findItemIndex: (target: Item) => number
  registerMounted: (index: number, entry: Mounted) => () => void
  clearMounted: () => void
  getMountedAt: (index: number) => Mounted | undefined
  getMountedElementAt: (index: number) => HTMLElement | null | undefined
  getMountedIdAt: (index: number) => string | undefined
  mountedCount: () => number
  mountedVersion: Accessor<number>
  isIndexDisabled: (index: number) => boolean
  getFirstEnabledIndex: () => number
  getLastEnabledIndex: () => number
  getNextEnabledIndex: (
    currentIndex: number | null | undefined,
    direction: LogicalNavigationDirection,
    options?: LogicalNavigationOptions,
  ) => number
  findTypeaheadIndex: (query: string, startIndex?: number | null) => number
  getItemAriaPosition: (index: number) => LogicalItemAriaPosition | undefined
}

/**
 * Separates a widget's logical item collection from the subset of DOM nodes currently
 * mounted in the viewport.
 *
 * Navigation, typeahead, active-index resolution, and `aria-posinset` / `aria-setsize`
 * operate on the full logical collection, while DOM-only operations (focus, scroll-into-view,
 * `aria-activedescendant` id lookup) resolve through the mounted registration map.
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

  const findIndex = (predicate: (item: Item, index: number) => boolean): number => {
    const list = readItems()
    for (let i = 0; i < list.length; i += 1) {
      if (predicate(list[i]!, i)) {
        return i
      }
    }
    return -1
  }

  const findItemIndex = (target: Item): number => {
    const eq = options.isItemEqual ?? Object.is
    return findIndex((item) => eq(item, target))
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

  const mountedCount = (): number => mountedByIndex.size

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
    const stride = Math.max(1, Math.floor(navOptions?.step ?? 1))
    const sign = direction === 'next' ? 1 : -1

    let idx = currentIndex ?? -1
    if (idx < 0 || idx >= total) {
      return sign > 0 ? getFirstEnabledIndex() : getLastEnabledIndex()
    }

    if (stride > 1) {
      let target = idx + sign * stride
      if (target < 0) {
        target = loop ? ((target % total) + total) % total : 0
      } else if (target >= total) {
        target = loop ? target % total : total - 1
      }
      if (!isIndexDisabled(target)) {
        return target
      }
      // Scan from target in the navigation direction, then opposite if non-looping.
      for (let offset = 1; offset < total; offset += 1) {
        let candidate = target + sign * offset
        if (candidate < 0 || candidate >= total) {
          if (!loop) {
            break
          }
          candidate = ((candidate % total) + total) % total
        }
        if (!isIndexDisabled(candidate)) {
          return candidate
        }
      }
      if (!loop) {
        for (let offset = 1; offset < total; offset += 1) {
          const candidate = target - sign * offset
          if (candidate < 0 || candidate >= total) {
            break
          }
          if (!isIndexDisabled(candidate)) {
            return candidate
          }
        }
      }
      return -1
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

  const getText = (item: Item, index: number): string => {
    if (options.getItemText) {
      return options.getItemText(item, index)
    }
    const mountedEl = getMountedElementAt(index)
    if (mountedEl?.textContent) {
      return mountedEl.textContent
    }
    return typeof item === 'string' ? item : String(item ?? '')
  }

  const findTypeaheadIndex = (query: string, startIndex?: number | null): number => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) {
      return -1
    }
    const list = readItems()
    const total = list.length
    if (total === 0) {
      return -1
    }

    const start =
      startIndex !== undefined && startIndex !== null && startIndex >= 0 && startIndex < total
        ? (startIndex + 1) % total
        : 0

    for (let offset = 0; offset < total; offset += 1) {
      const idx = (start + offset) % total
      if (isIndexDisabled(idx)) {
        continue
      }
      const text = getText(list[idx]!, idx).trim().toLowerCase()
      if (text.startsWith(normalized)) {
        return idx
      }
    }
    return -1
  }

  const getItemAriaPosition = (index: number): LogicalItemAriaPosition | undefined => {
    const total = count()
    if (index < 0 || index >= total) {
      return undefined
    }
    return {
      'aria-posinset': index + 1,
      'aria-setsize': total,
    }
  }

  return {
    items: options.items,
    count,
    getItemAt,
    findIndex,
    findItemIndex,
    registerMounted,
    clearMounted,
    getMountedAt,
    getMountedElementAt,
    getMountedIdAt,
    mountedCount,
    mountedVersion,
    isIndexDisabled,
    getFirstEnabledIndex,
    getLastEnabledIndex,
    getNextEnabledIndex,
    findTypeaheadIndex,
    getItemAriaPosition,
  }
}
