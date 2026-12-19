import { untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createTimeout } from './timeout-manager'

export type TypeaheadPrefixMatcher = (label: string, query: string) => boolean

export interface CreateTypeaheadCoreOptions {
  /**
   * Returns the label of the item at an index, or `null` when it has none.
   * Labels are read lazily one at a time, stopping at the first match.
   */
  getLabel: (index: number) => string | null
  /**
   * Returns how many items are in the collection.
   */
  getCount: () => number
  /**
   * Returns the index of the currently active (focused or highlighted) item, or `null` / `-1`.
   */
  getActiveIndex: () => number | null
  /**
   * Optional predicate indicating whether the item at `index` should be skipped while matching.
   */
  isDisabled?: (index: number) => boolean
  /**
   * Optional selected item index accessor (takes precedence over `getActiveIndex` when non-null).
   */
  selectedIndex?: () => number | null
  /**
   * Callback invoked with the matching index and triggering keyboard event.
   */
  onMatch?: (index: number, event: KeyboardEvent) => void
  /**
   * Callback invoked when typing activity starts or ends.
   */
  onTyping?: (isTyping: boolean) => void
  /**
   * Milliseconds of inactivity before ending the current typing session.
   * @default 500
   */
  resetMs?: number | undefined
  /**
   * Prefix matching policy.
   * Defaults to locale-independent case-insensitive prefix matching (`startsWithCaseInsensitive`).
   */
  matchPrefix?: TypeaheadPrefixMatcher | undefined
  /**
   * Whether a new typing session starts searching from `activeIndex + 1` (Base UI `useTypeahead`
   * default) or from `Math.max(0, activeIndex)` (preserving current-item prefix matching while
   * repeated-letter cycling still advances from `matchIndex + 1`).
   * @default true
   */
  startFromNextOnNewSession?: boolean | undefined
  /**
   * Whether typing keys (other than Space) stop propagation and prevent default.
   * @default false
   */
  stopTypingKeys?: boolean | Accessor<boolean> | undefined
  /**
   * Whether Space stops propagation and prevents default while a typing session is active.
   * @default true
   */
  stopSpaceWhileTyping?: boolean | undefined
}

export interface TypeaheadCoreController {
  /**
   * Handles a keydown event and returns `true` if a matching item was found.
   */
  handleKeyDown: (event: KeyboardEvent) => boolean
  /**
   * Whether a typing session is currently active.
   */
  isTyping: () => boolean
  /**
   * Ends the current typing session while preserving the last matched index.
   */
  endSession: () => void
  /**
   * Ends the current typing session and clears the last matched index.
   */
  reset: () => void
}

export interface CreateTypeaheadOptions<TItem> {
  items: Accessor<Array<TItem>>
  getText: (item: TItem) => string
  isDisabled?: (item: TItem) => boolean
  getActiveIndex?: () => number
  onMatch: (item: TItem, index: number, event: KeyboardEvent) => void
  onTyping?: (isTyping: boolean) => void
  timeoutMs?: number
  matchPrefix?: TypeaheadPrefixMatcher
  startFromNextOnNewSession?: boolean
  stopTypingKeys?: boolean | Accessor<boolean>
  stopSpaceWhileTyping?: boolean
  selectedIndex?: () => number | null
}

export interface TypeaheadController {
  handleKeyDown: (event: KeyboardEvent) => boolean
  endSession: () => void
  reset: () => void
  readonly isTyping: boolean
}

let defaultCollator: Intl.Collator | undefined

function getDefaultCollator(): Intl.Collator {
  defaultCollator ??= new Intl.Collator(undefined, {
    usage: 'search',
    sensitivity: 'base',
  })
  return defaultCollator
}

/**
 * Locale-independent case-insensitive prefix check aligned with Base UI `useTypeahead`.
 */
export function startsWithCaseInsensitive(text: string, query: string): boolean {
  if (!query) {
    return true
  }
  return text.toLowerCase().startsWith(query.toLowerCase())
}

/**
 * Accent-insensitive, trimmed prefix check using `Intl.Collator`.
 */
export function startsWithCollator(text: string, query: string): boolean {
  if (!query) {
    return true
  }
  const normalized = text.trim()
  if (normalized.length < query.length) {
    return false
  }
  return getDefaultCollator().compare(normalized.slice(0, query.length), query) === 0
}

export function isTypeaheadKey(event: KeyboardEvent): boolean {
  return event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey
}

/**
 * Shared typeahead matching and session core aligned with Base UI v1.10.0 `useTypeahead`.
 *
 * Single source of truth for lazy prefix traversal, repeated-letter cycling (only blocked when
 * the doubled letter itself matches an available item), timeout cleanup, and session lifecycle.
 */
export function createTypeaheadCore(options: CreateTypeaheadCoreOptions): TypeaheadCoreController {
  const resetMs = options.resetMs ?? 500
  const matchPrefix = options.matchPrefix ?? startsWithCaseInsensitive
  const startFromNextOnNewSession = options.startFromNextOnNewSession ?? true
  const stopSpaceWhileTyping = options.stopSpaceWhileTyping ?? true
  const timeout = createTimeout()

  let query = ''
  let prevIndex: number | null = -1
  let matchIndex: number | null = null

  function getMatchingIndex(search: string, startIndex = 0): number {
    const count = options.getCount()
    if (count === 0) {
      return -1
    }

    const normalizedStart = ((startIndex % count) + count) % count
    for (let offset = 0; offset < count; offset += 1) {
      const index = (normalizedStart + offset) % count
      const label = options.getLabel(index)
      if (label === null || !matchPrefix(label, search) || options.isDisabled?.(index)) {
        continue
      }
      return index
    }
    return -1
  }

  function handleKeyDown(event: KeyboardEvent): boolean {
    if (query.length > 0 && event.key === ' ') {
      if (stopSpaceWhileTyping) {
        event.preventDefault()
        event.stopPropagation()
      }
      options.onTyping?.(true)
    }

    if (!isTypeaheadKey(event)) {
      return false
    }

    if (query.length === 0 && event.key === ' ') {
      return false
    }

    const shouldStopTypingKeys =
      typeof options.stopTypingKeys === 'function'
        ? untrack(options.stopTypingKeys)
        : Boolean(options.stopTypingKeys)

    if (shouldStopTypingKeys && event.key !== ' ') {
      event.preventDefault()
      event.stopPropagation()
      options.onTyping?.(true)
    }

    const isNewSession = query === ''
    const activeIndex = options.selectedIndex?.() ?? options.getActiveIndex() ?? -1
    if (isNewSession) {
      prevIndex = activeIndex
    }

    // Cycle on a repeated letter unless the doubled prefix itself matches an available item.
    // For example, "aa" matches "Aaron", while an unrelated doubled label like "Eel" does not
    // prevent cycling through "Apple" -> "Apricot" with "a", "a".
    let isCycling = false
    if (
      query.length === 1 &&
      query.toLowerCase() === event.key.toLowerCase() &&
      getMatchingIndex(event.key + event.key) === -1
    ) {
      query = ''
      prevIndex = matchIndex ?? activeIndex
      isCycling = true
    }

    query += event.key
    timeout.start(resetMs, () => {
      query = ''
      prevIndex = matchIndex
      options.onTyping?.(false)
    })

    let startIndex: number
    if (isCycling || startFromNextOnNewSession) {
      const baseIndex = isNewSession ? activeIndex : prevIndex
      startIndex = (baseIndex ?? 0) + 1
    } else {
      const baseIndex = isNewSession ? activeIndex : (prevIndex ?? activeIndex)
      startIndex = Math.max(0, baseIndex)
    }

    const index = getMatchingIndex(query, startIndex)
    if (index !== -1) {
      options.onMatch?.(index, event)
      matchIndex = index
      return true
    }

    if (event.key !== ' ') {
      query = ''
      options.onTyping?.(false)
    }
    return false
  }

  function endSession(): void {
    timeout.clear()
    query = ''
    prevIndex = matchIndex
    options.onTyping?.(false)
  }

  function reset(): void {
    timeout.clear()
    matchIndex = null
    if (query !== '') {
      query = ''
      options.onTyping?.(false)
    }
  }

  return {
    handleKeyDown,
    isTyping: () => query !== '',
    endSession,
    reset,
  }
}

/**
 * Item-array typeahead adapter built on `createTypeaheadCore`.
 * Preserves accent-insensitive + trimmed prefix matching (`startsWithCollator`) and
 * current-item search origin for non-popup list consumers such as Tree.
 */
export function createTypeahead<TItem>(
  options: CreateTypeaheadOptions<TItem>,
): TypeaheadController {
  let snapshot: Array<TItem> = []

  const core = createTypeaheadCore({
    getLabel: (index) => {
      const item = snapshot[index]
      return item !== undefined ? options.getText(item) : null
    },
    getCount: () => snapshot.length,
    isDisabled: options.isDisabled
      ? (index) => {
          const item = snapshot[index]
          return item !== undefined ? options.isDisabled!(item) : false
        }
      : undefined,
    getActiveIndex: () => options.getActiveIndex?.() ?? -1,
    selectedIndex: options.selectedIndex,
    onMatch: (index, event) => {
      const item = snapshot[index]
      if (item !== undefined) {
        options.onMatch(item, index, event)
      }
    },
    onTyping: options.onTyping,
    resetMs: options.timeoutMs,
    matchPrefix: options.matchPrefix ?? startsWithCollator,
    startFromNextOnNewSession: options.startFromNextOnNewSession ?? false,
    stopTypingKeys: options.stopTypingKeys,
    stopSpaceWhileTyping: options.stopSpaceWhileTyping ?? false,
  })

  return {
    handleKeyDown(event: KeyboardEvent): boolean {
      snapshot = untrack(options.items)
      try {
        return core.handleKeyDown(event)
      } finally {
        snapshot = []
      }
    },
    endSession: core.endSession,
    reset: core.reset,
    get isTyping() {
      return core.isTyping()
    },
  }
}
