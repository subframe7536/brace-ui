import { createEffect, createSignal, untrack } from 'solid-js'
import type { Accessor, Setter } from 'solid-js'

export interface HighlightProjection<Key = string> {
  /**
   * Reactive accessor returning the currently highlighted key (`undefined` when cleared).
   */
  activeKey: Accessor<Key | undefined>
  /**
   * Reads the currently highlighted key without tracking dependencies.
   */
  getActiveKey: () => Key | undefined
  /**
   * Updates the highlighted key in O(1), notifying only the previously active and newly active keys.
   */
  setActive: (nextKey: Key | null | undefined) => void
  /**
   * Returns a reactive O(1) boolean accessor that becomes `true` only when `getKey()` equals the
   * active key, cleaning up stale registry entries automatically on key change or unmount.
   */
  useHighlighted: (getKey: Accessor<Key | null | undefined>) => Accessor<boolean>
  /**
   * Number of keys currently tracked in the internal registry (for leak-free cleanup verification).
   */
  entryCount: () => number
}

/**
 * Sentinel representing an absent selection key, distinct from a legitimate `undefined` value.
 */
export const ABSENT_SELECTION_KEY: unique symbol = Symbol('absent-selection-key')

export type SelectionKeyInput<Key> = Key | typeof ABSENT_SELECTION_KEY

export interface SelectionProjection<Key = unknown> {
  /**
   * Checks whether `key` is currently selected, tracking the underlying selection source.
   */
  isSelected: (key: SelectionKeyInput<Key>) => boolean
  /**
   * Returns a reactive O(1) boolean accessor that becomes `true` only when `getKey()` is in the
   * active selection set, cleaning up stale registry entries automatically on key change or unmount.
   */
  useSelected: (getKey: Accessor<SelectionKeyInput<Key>>) => Accessor<boolean>
  /**
   * Number of keys currently tracked in the internal registry (for leak-free cleanup verification).
   */
  entryCount: () => number
}

interface HighlightCell {
  count: number
  read: Accessor<boolean>
  write: Setter<boolean>
}

/**
 * Lightweight O(1) highlight projection built purely on fine-grained Solid 2 signals (`Map<Key, HighlightCell>`)
 * without pulling in `@solidjs/signals/store`.
 */
export function createHighlightProjection<Key = string>(
  initialKey?: Key | null | undefined,
): HighlightProjection<Key> {
  const normalizedInitial = initialKey ?? undefined
  let currentKey: Key | undefined = normalizedInitial
  const [activeKey, setActiveKey] = createSignal<Key | undefined>(normalizedInitial as never)
  const cells = new Map<Key, HighlightCell>()

  function getCell(key: Key): HighlightCell {
    let cell = cells.get(key)
    if (!cell) {
      const [read, write] = createSignal(Object.is(currentKey, key))
      cell = { count: 0, read, write }
      cells.set(key, cell)
    }
    return cell
  }

  function setActive(next: Key | null | undefined): void {
    const nextKey = next ?? undefined
    if (Object.is(currentKey, nextKey)) {
      return
    }

    const prevKey = currentKey
    currentKey = nextKey

    if (prevKey !== undefined) {
      const prevCell = cells.get(prevKey)
      if (prevCell) {
        prevCell.write(false)
      }
    }

    if (nextKey !== undefined) {
      const nextCell = cells.get(nextKey)
      if (nextCell) {
        nextCell.write(true)
      }
    }

    setActiveKey(() => nextKey)
  }

  function useHighlighted(getKey: Accessor<Key | null | undefined>): Accessor<boolean> {
    const [cell, setCell] = createSignal<HighlightCell | undefined>(undefined)

    createEffect(
      () => getKey() ?? undefined,
      (key) => {
        if (key === undefined) {
          setCell(undefined)
          return
        }
        const entry = getCell(key)
        entry.count += 1
        setCell(entry)
        return () => {
          entry.count -= 1
          if (entry.count <= 0) {
            cells.delete(key)
          }
          setCell(undefined)
        }
      },
    )

    return () => {
      const currentCell = cell()
      if (currentCell) {
        return currentCell.read()
      }
      const key = getKey() ?? undefined
      return key !== undefined && Object.is(activeKey(), key)
    }
  }

  return {
    activeKey,
    getActiveKey: () => currentKey,
    setActive,
    useHighlighted,
    entryCount: () => cells.size,
  }
}

/**
 * Ref-counted per-key selection projection built on Solid 2 signals (`Map<Key, HighlightCell>`).
 *
 * Complexity:
 * - Per-key lookup: amortized O(1).
 * - Single-selection registry update: amortized O(1), excluding subscriber notification cost.
 * - Multiple-selection update: O(M_old + M_new).
 * - Subscriber notification: proportional to the number of affected subscribers.
 * - Registry space: O(K), where K is the number of distinct keys with active subscribers.
 */
export function createSelectionProjection<Key = unknown>(
  getSelectedKeys: Accessor<ReadonlySet<Key>>,
): SelectionProjection<Key> {
  let currentKeys: ReadonlySet<Key> = untrack(getSelectedKeys)
  const cells = new Map<Key, HighlightCell>()

  function getCell(key: Key): HighlightCell {
    let cell = cells.get(key)
    if (!cell) {
      const [read, write] = createSignal(untrack(getSelectedKeys).has(key))
      cell = { count: 0, read, write }
      cells.set(key, cell)
    }
    return cell
  }

  createEffect(
    () => getSelectedKeys(),
    (nextKeys) => {
      const prevKeys = currentKeys
      currentKeys = nextKeys

      for (const prevKey of prevKeys) {
        if (!nextKeys.has(prevKey)) {
          cells.get(prevKey)?.write(false)
        }
      }

      for (const nextKey of nextKeys) {
        if (!prevKeys.has(nextKey)) {
          cells.get(nextKey)?.write(true)
        }
      }
    },
  )

  function isSelected(key: SelectionKeyInput<Key>): boolean {
    if (key === ABSENT_SELECTION_KEY) {
      return false
    }
    return getSelectedKeys().has(key)
  }

  function useSelected(getKey: Accessor<SelectionKeyInput<Key>>): Accessor<boolean> {
    const [cell, setCell] = createSignal<HighlightCell | undefined>(undefined)

    createEffect(
      () => getKey(),
      (key) => {
        if (key === ABSENT_SELECTION_KEY) {
          setCell(undefined)
          return
        }
        const entry = getCell(key)
        entry.count += 1
        setCell(entry)
        return () => {
          entry.count -= 1
          if (entry.count <= 0) {
            cells.delete(key)
          }
          setCell(undefined)
        }
      },
    )

    return () => {
      const currentCell = cell()
      if (currentCell) {
        return currentCell.read()
      }
      return isSelected(getKey())
    }
  }

  return {
    isSelected,
    useSelected,
    entryCount: () => cells.size,
  }
}
