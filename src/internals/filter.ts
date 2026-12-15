import { stringifyAsLabel } from './item-equality'
import { serializeSortedOptions, stringifyLocale } from './number-format'

export { stringifyLocale }

const MAX_FILTER_CACHE_SIZE = 100
const filterCache = new Map<string, Filter>()
const ASCII_ALNUM_SPACE_RE = /^[a-zA-Z0-9 ]*$/

/**
 * Creates or returns a cached locale-aware string filter powered by `Intl.Collator`.
 */
export function getFilter(options: GetFilterParameters = {}): Filter {
  const { locale, ...restOptions } = options
  const collatorOptions: Intl.CollatorOptions = {
    usage: 'search',
    sensitivity: 'base',
    ignorePunctuation: true,
    ...restOptions,
  }

  const cacheKey = `${stringifyLocale(locale)}|${serializeSortedOptions(collatorOptions)}`
  const cachedFilter = filterCache.get(cacheKey)

  if (cachedFilter) {
    filterCache.delete(cacheKey)
    filterCache.set(cacheKey, cachedFilter)
    return cachedFilter
  }

  const collator = new Intl.Collator(locale, collatorOptions)
  const resolved = collator.resolvedOptions()
  const canUseAsciiFastPath =
    !resolved.numeric &&
    (resolved.sensitivity === 'base' || resolved.sensitivity === 'accent') &&
    collator.compare('a', 'A') === 0 &&
    collator.compare('I', 'i') === 0
  const ignoresAsciiSpaces = canUseAsciiFastPath && collator.compare(' ', '') === 0

  const filter: Filter = {
    contains<Item>(item: Item, query: string, itemToString?: (item: Item) => string) {
      if (!query) {
        return true
      }

      const itemString = stringifyAsLabel(item, itemToString)
      const queryLength = query.length
      if (itemString.length < queryLength) {
        return false
      }

      if (
        canUseAsciiFastPath &&
        ASCII_ALNUM_SPACE_RE.test(query) &&
        ASCII_ALNUM_SPACE_RE.test(itemString)
      ) {
        const itemLower = itemString.toLowerCase()
        const queryLower = query.toLowerCase()
        if (!ignoresAsciiSpaces || !queryLower.includes(' ')) {
          return itemLower.includes(queryLower)
        }
        if (itemLower.includes(queryLower)) {
          return true
        }
        const queryCompact = queryLower.replaceAll(' ', '')
        if (queryCompact.length === 0) {
          return false
        }
        if (!itemLower.replaceAll(' ', '').includes(queryCompact)) {
          return false
        }
        for (let i = 0; i <= itemLower.length - queryLength; i += 1) {
          if (itemLower.slice(i, i + queryLength).replaceAll(' ', '') === queryCompact) {
            return true
          }
        }
        return false
      }

      for (let i = 0; i <= itemString.length - queryLength; i += 1) {
        if (collator.compare(itemString.slice(i, i + queryLength), query) === 0) {
          return true
        }
      }

      return false
    },
    startsWith<Item>(item: Item, query: string, itemToString?: (item: Item) => string) {
      if (!query) {
        return true
      }

      const itemString = stringifyAsLabel(item, itemToString)
      if (
        canUseAsciiFastPath &&
        ASCII_ALNUM_SPACE_RE.test(query) &&
        ASCII_ALNUM_SPACE_RE.test(itemString)
      ) {
        const prefixLower = itemString.slice(0, query.length).toLowerCase()
        const queryLower = query.toLowerCase()
        if (!ignoresAsciiSpaces) {
          return itemString.length >= query.length && prefixLower === queryLower
        }
        return prefixLower.replaceAll(' ', '') === queryLower.replaceAll(' ', '')
      }

      return collator.compare(itemString.slice(0, query.length), query) === 0
    },
    endsWith<Item>(item: Item, query: string, itemToString?: (item: Item) => string) {
      if (!query) {
        return true
      }

      const itemString = stringifyAsLabel(item, itemToString)
      const queryLength = query.length
      if (itemString.length < queryLength) {
        return false
      }

      if (
        canUseAsciiFastPath &&
        ASCII_ALNUM_SPACE_RE.test(query) &&
        ASCII_ALNUM_SPACE_RE.test(itemString)
      ) {
        const suffixLower = itemString.slice(itemString.length - queryLength).toLowerCase()
        const queryLower = query.toLowerCase()
        if (!ignoresAsciiSpaces) {
          return suffixLower === queryLower
        }
        return suffixLower.replaceAll(' ', '') === queryLower.replaceAll(' ', '')
      }

      return collator.compare(itemString.slice(itemString.length - queryLength), query) === 0
    },
  }

  if (filterCache.size >= MAX_FILTER_CACHE_SIZE) {
    const firstKey = filterCache.keys().next().value
    if (firstKey !== undefined) {
      filterCache.delete(firstKey)
    }
  }
  filterCache.set(cacheKey, filter)
  return filter
}

/**
 * Matches items against a query using `Intl.Collator` for robust string matching.
 * Base UI compatibility alias for `getFilter`.
 */
export const useFilter = getFilter

export interface GetFilterParameters extends Intl.CollatorOptions {
  /**
   * The locale to use for string comparison.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
}

export type FilterOptions = GetFilterParameters
export type UseFilterOptions = GetFilterParameters

export interface Filter {
  /** Returns whether the item matches the query anywhere. */
  contains: <Item>(item: Item, query: string, itemToString?: (item: Item) => string) => boolean
  /** Returns whether the item starts with the query. */
  startsWith: <Item>(item: Item, query: string, itemToString?: (item: Item) => string) => boolean
  /** Returns whether the item ends with the query. */
  endsWith: <Item>(item: Item, query: string, itemToString?: (item: Item) => string) => boolean
}
