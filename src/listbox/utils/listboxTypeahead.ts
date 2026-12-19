import { createTimeout } from '../../internals/timeout-manager'

export interface ListboxTypeaheadOptions {
  getLabel: (index: number) => string | null
  getCount: () => number
  getActiveIndex: () => number | null
  resetMs?: number | undefined
  onMatch: (index: number, event: KeyboardEvent) => void
}

export interface ListboxTypeaheadController {
  handleKeyDown: (event: KeyboardEvent) => void
  isTyping: () => boolean
  endSession: () => void
  reset: () => void
}

/**
 * Listbox-local typeahead aligned with Base UI v1.10.0 `useTypeahead`:
 * typing the same letter again cycles through matching items unless the doubled
 * prefix of *that* letter itself matches an item (unrelated doubled labels do not
 * block cycling).
 */
export function createListboxTypeahead(
  options: ListboxTypeaheadOptions,
): ListboxTypeaheadController {
  const resetMs = options.resetMs ?? 500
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
    const lowerSearch = search.toLowerCase()
    for (let offset = 0; offset < count; offset += 1) {
      const index = (normalizedStart + offset) % count
      const label = options.getLabel(index)
      if (label?.toLowerCase().startsWith(lowerSearch)) {
        return index
      }
    }
    return -1
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (query.length > 0 && event.key === ' ') {
      event.preventDefault()
      event.stopPropagation()
    }

    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) {
      return
    }

    const isNewSession = query === ''
    if (isNewSession) {
      prevIndex = options.getActiveIndex() ?? -1
    }

    // Cycle on a repeated letter unless the doubled prefix itself matches an item.
    if (
      query.length === 1 &&
      query.toLowerCase() === event.key.toLowerCase() &&
      getMatchingIndex(event.key + event.key) === -1
    ) {
      query = ''
      prevIndex = matchIndex
    }

    query += event.key
    timeout.start(resetMs, () => {
      query = ''
      prevIndex = matchIndex
    })

    const baseIndex = isNewSession ? (options.getActiveIndex() ?? -1) : prevIndex
    const startIndex = (baseIndex ?? 0) + 1
    const index = getMatchingIndex(query, startIndex)

    if (index !== -1) {
      options.onMatch(index, event)
      matchIndex = index
    } else if (event.key !== ' ') {
      query = ''
    }
  }

  function endSession(): void {
    timeout.clear()
    query = ''
    prevIndex = matchIndex
  }

  function reset(): void {
    timeout.clear()
    matchIndex = null
    query = ''
  }

  return {
    handleKeyDown,
    isTyping: () => query !== '',
    endSession,
    reset,
  }
}
