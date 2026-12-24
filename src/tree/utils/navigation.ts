import { createMemo, createProjection, createSignal, onSettled, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { createGenericEventDetails } from '../../internals/event-details'
import type { BaseUIHighlightEventDetails } from '../../internals/event-details'
import { attachEventListener } from '../../internals/event-listener'
import { REASONS } from '../../internals/reasons'
import { createTypeahead } from '../../internals/typeahead'

import { getSiblingKeys } from './registry'
import type { TreeRegistry, TreeSelectionMode } from './registry'

const PENDING_FOCUS_TIMEOUT = 1000
/** Number of visible, navigable items that `PageUp` / `PageDown` move focus by. */
const PAGE_STEP = 10

export type TreeFocusEventReason =
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type TreeRootFocusEventDetails = BaseUIHighlightEventDetails<
  TreeFocusEventReason,
  { index: number }
>

export interface TreeFocusOptions {
  dom?: boolean | undefined
  reason?: TreeFocusEventReason | undefined
  event?: Event | undefined
}

export interface TreeNavigationDeps<T, ItemHandle> {
  getSelectionMode: () => TreeSelectionMode
  isCheckable: () => boolean
  isTypeaheadEnabled: () => boolean
  loopFocus: () => boolean
  onAction: (item: ItemHandle) => void
  onItemFocused?: (item: ItemHandle | undefined, details: TreeRootFocusEventDetails) => void
  registry: Accessor<TreeRegistry<T>>
  flattenedKeys: Accessor<ReadonlyArray<string>>
  selectedKeys: Accessor<ReadonlyArray<string>>
  getFocusedKey: () => string | undefined
  setFocusedKey: (key: string | undefined) => void
  isExpanded: (key: string) => boolean
  expand: (key: string, event?: Event) => void
  expandMany: (keys: ReadonlyArray<string>, event?: Event) => void
  collapse: (key: string, event?: Event) => void
  toggle: (key: string, event?: Event) => void
  select: (key: string, event?: Event) => void
  selectOnly: (key: string, event?: Event) => void
  toggleSelect: (key: string, event?: Event) => void
  selectAll: (event?: Event) => void
  selectRange: (key: string, from: string, event?: Event) => void
  toggleCheck: (key: string, event?: Event) => void
  getItem: (key: string) => ItemHandle | undefined
}

export interface TreeNavigation {
  /** Key of the item that is reachable with `Tab`. */
  tabStopKey: Accessor<string | undefined>
  /** Key of the item that currently holds DOM focus. */
  focusedKey: Accessor<string | undefined>
  /** O(1) reactive check for whether `key` is the current tab stop. */
  isTabStop: (key: string) => boolean
  /** O(1) reactive check for whether `key` is currently focused. */
  isFocused: (key: string) => boolean
  focus: (key: string, options?: TreeFocusOptions) => void
  onKeyDown: (event: KeyboardEvent, key: string) => void
  registerElement: (key: string, element: HTMLElement) => () => void
  /** Tracks focus within the tree root; returns a release function. */
  registerRoot: (element: HTMLElement) => () => void
  isFocusWithin: () => boolean
}

export function createTreeNavigation<T, ItemHandle>(
  deps: TreeNavigationDeps<T, ItemHandle>,
): TreeNavigation {
  const direction = useDirection()
  const elements = new Map<string, HTMLElement>()
  const [mountedVersion, setMountedVersion] = createSignal(0)
  let root: HTMLElement | undefined
  let removeRootListeners: (() => void) | undefined
  let pendingFocus: { key: string; expires: number } | undefined

  const isDisabled = (key: string): boolean => Boolean(deps.registry().nodes.get(key)?.disabled)
  const visibleKeys = createMemo(() => new Set(deps.flattenedKeys()))
  const navigableKeys = createMemo(() => deps.flattenedKeys().filter((key) => !isDisabled(key)))

  const logicalTabStopKey = createMemo<string | undefined>(() => {
    let candidate = deps.getFocusedKey()
    while (candidate !== undefined && (!visibleKeys().has(candidate) || isDisabled(candidate))) {
      candidate = deps.registry().nodes.get(candidate)?.parentKey
    }
    if (candidate !== undefined) {
      return candidate
    }
    const keys = navigableKeys()
    const selected = new Set(deps.selectedKeys())
    return keys.find((key) => selected.has(key)) ?? keys[0]
  })

  const tabStopKey = createMemo<string | undefined>(() => {
    mountedVersion()
    const candidate = logicalTabStopKey()
    if (candidate === undefined || elements.size === 0 || elements.has(candidate)) {
      return candidate
    }
    return navigableKeys().find((key) => elements.has(key)) ?? candidate
  })

  const [hasFocusWithin, setHasFocusWithin] = createSignal(false)
  const focusedKey = createMemo<string | undefined>(() => {
    const key = deps.getFocusedKey()
    if (key === undefined) {
      return undefined
    }
    const tabStop = logicalTabStopKey()
    if (tabStop === undefined) {
      return undefined
    }
    return hasFocusWithin() || !root ? tabStop : undefined
  })

  let previousTabStop: string | undefined
  const tabStopMap = createProjection<Record<string, boolean>>((draft) => {
    const next = tabStopKey()
    if (previousTabStop !== undefined && previousTabStop !== next) {
      delete draft[previousTabStop]
    }
    if (next !== undefined) {
      draft[next] = true
    }
    previousTabStop = next
  }, {})
  const isTabStop = (key: string): boolean => tabStopMap[key] === true

  let previousFocused: string | undefined
  const focusedMap = createProjection<Record<string, boolean>>((draft) => {
    const next = focusedKey()
    if (previousFocused !== undefined && previousFocused !== next) {
      delete draft[previousFocused]
    }
    if (next !== undefined) {
      draft[next] = true
    }
    previousFocused = next
  }, {})
  const isFocused = (key: string): boolean => focusedMap[key] === true

  function isFocusWithinDom(): boolean {
    return !!root && root.contains(root.ownerDocument.activeElement)
  }

  function focus(key: string, focusOptions?: TreeFocusOptions): void {
    const node = untrack(deps.registry).nodes.get(key)
    if (!node || node.disabled) {
      return
    }
    deps.setFocusedKey(key)
    if (deps.onItemFocused) {
      const index = untrack(deps.flattenedKeys).indexOf(key)
      const reason = focusOptions?.reason ?? REASONS.imperativeAction
      deps.onItemFocused(
        deps.getItem(key),
        createGenericEventDetails(reason, focusOptions?.event as never, {
          index,
        }) as TreeRootFocusEventDetails,
      )
    }
    if (focusOptions?.dom === false) {
      return
    }
    const element = elements.get(key)
    if (element?.isConnected) {
      pendingFocus = undefined
      element.focus()
      setHasFocusWithin(isFocusWithinDom())
      return
    }
    pendingFocus = { key, expires: Date.now() + PENDING_FOCUS_TIMEOUT }
    setHasFocusWithin(true)
  }

  function registerElement(key: string, element: HTMLElement): () => void {
    elements.set(key, element)
    setMountedVersion((version) => version + 1)
    if (
      pendingFocus?.key === key &&
      pendingFocus.expires > Date.now() &&
      elements.get(key) === element &&
      element.isConnected
    ) {
      const active = element.ownerDocument.activeElement
      const canFocus =
        !active ||
        active === element.ownerDocument.body ||
        active === element.ownerDocument.documentElement ||
        !!root?.contains(active)
      pendingFocus = undefined
      if (canFocus) {
        element.focus()
        setHasFocusWithin(isFocusWithinDom())
      }
    }
    return () => {
      if (elements.get(key) === element) {
        elements.delete(key)
        setMountedVersion((version) => version + 1)
      }
    }
  }

  function moveTo(key: string, extend: boolean, from: string, event: KeyboardEvent): void {
    if (extend) {
      deps.selectRange(key, from, event)
    }
    focus(key, { reason: REASONS.keyboard, event })
  }

  function moveRelative(from: string, offset: 1 | -1, extend: boolean, event: KeyboardEvent): void {
    const keys = deps.flattenedKeys()
    if (keys.length === 0) {
      return
    }
    const startIndex = keys.indexOf(from)
    let index = startIndex + offset
    while (index >= 0 && index < keys.length) {
      const candidate = keys[index]
      if (candidate === undefined || !isDisabled(candidate)) {
        break
      }
      index += offset
    }
    let target = keys[index]
    if (target === undefined && deps.loopFocus()) {
      let wrapped = offset === 1 ? 0 : keys.length - 1
      while (wrapped >= 0 && wrapped < keys.length && wrapped !== startIndex) {
        const candidate = keys[wrapped]
        if (candidate !== undefined && !isDisabled(candidate)) {
          target = candidate
          break
        }
        wrapped += offset
      }
    }
    if (target !== undefined) {
      moveTo(target, extend, from, event)
    }
  }

  function moveToBoundary(
    from: string,
    extend: boolean,
    last: boolean,
    event: KeyboardEvent,
  ): void {
    const keys = navigableKeys()
    const target = keys[last ? keys.length - 1 : 0]
    if (target !== undefined) {
      moveTo(target, extend, from, event)
    }
  }

  /** Moves by `PAGE_STEP` navigable items, clamped at the first and last item. */
  function moveByPage(from: string, offset: 1 | -1, extend: boolean, event: KeyboardEvent): void {
    const keys = navigableKeys()
    if (keys.length === 0) {
      return
    }
    const startIndex = keys.indexOf(from)
    const index = Math.min(
      Math.max((startIndex === -1 ? 0 : startIndex) + offset * PAGE_STEP, 0),
      keys.length - 1,
    )
    const target = keys[index]
    if (target !== undefined) {
      moveTo(target, extend, from, event)
    }
  }

  function expandSiblings(key: string, event: KeyboardEvent): void {
    if (isDisabled(key)) {
      return
    }
    deps.expandMany(
      getSiblingKeys(deps.registry(), key).filter((siblingKey) => !isDisabled(siblingKey)),
      event,
    )
  }

  function activate(key: string, event: KeyboardEvent): void {
    const node = untrack(deps.registry).nodes.get(key)
    if (!node || node.disabled) {
      return
    }
    if (deps.getSelectionMode() !== 'none') {
      deps.selectOnly(key, event)
    } else if (node.hasChildren) {
      deps.toggle(key, event)
    }

    const item = deps.getItem(key)
    if (item) {
      deps.onAction(item)
    }
  }

  function toggleCurrent(key: string, event: KeyboardEvent): void {
    if (isDisabled(key)) {
      return
    }
    if (deps.isCheckable()) {
      deps.toggleCheck(key, event)
    } else if (deps.getSelectionMode() === 'multiple') {
      deps.toggleSelect(key, event)
    } else {
      deps.select(key, event)
    }
  }

  const typeahead = createTypeahead<string>({
    items: navigableKeys,
    getActiveIndex: () => navigableKeys().indexOf(tabStopKey() ?? ''),
    getText: (key) => deps.registry().nodes.get(key)?.label ?? key,
    onMatch: (key) => focus(key, { reason: REASONS.keyboard }),
  })

  function onKeyDown(event: KeyboardEvent, key: string): void {
    if (event.target !== event.currentTarget || event.altKey) {
      return
    }
    if (!deps.registry().nodes.has(key)) {
      return
    }

    const isRtl =
      direction() === 'rtl' ||
      (event.currentTarget instanceof Element &&
        event.currentTarget.closest('[dir]')?.getAttribute('dir')?.toLowerCase() === 'rtl')

    const forwardKey = isRtl ? 'ArrowLeft' : 'ArrowRight'
    const backwardKey = isRtl ? 'ArrowRight' : 'ArrowLeft'

    if (event.ctrlKey || event.metaKey) {
      // Modifier combos are only handled in multiple selection mode:
      // Ctrl/Cmd+A selects all, Ctrl/Cmd+Arrow(Up/Down) moves focus without changing
      // selection, and Ctrl/Cmd+Space toggles the focused item.
      if (deps.getSelectionMode() !== 'multiple') {
        return
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        moveRelative(key, event.key === 'ArrowDown' ? 1 : -1, false, event)
        return
      }
      if (event.key === ' ') {
        event.preventDefault()
        toggleCurrent(key, event)
        return
      }
      if (event.key !== 'a' && event.key !== 'A') {
        return
      }
    }

    if (event.key === 'PageDown' || event.key === 'PageUp') {
      event.preventDefault()
      moveByPage(key, event.key === 'PageDown' ? 1 : -1, event.shiftKey, event)
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveRelative(key, 1, event.shiftKey, event)
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveRelative(key, -1, event.shiftKey, event)
      return
    }

    if (event.key === 'Home') {
      event.preventDefault()
      moveToBoundary(key, event.shiftKey, false, event)
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      moveToBoundary(key, event.shiftKey, true, event)
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      activate(key, event)
      return
    }

    if (event.key === ' ') {
      event.preventDefault()
      toggleCurrent(key, event)
      return
    }

    if (event.key === '*') {
      event.preventDefault()
      expandSiblings(key, event)
      return
    }

    if (
      (event.key === 'a' || event.key === 'A') &&
      (event.ctrlKey || event.metaKey) &&
      deps.getSelectionMode() === 'multiple'
    ) {
      event.preventDefault()
      deps.selectAll(event)
      return
    }

    if (event.key === forwardKey) {
      const node = untrack(deps.registry).nodes.get(key)
      if (!node?.hasChildren) {
        return
      }
      event.preventDefault()
      if (!deps.isExpanded(key)) {
        deps.expand(key, event)
        return
      }
      const child = node.childrenKeys.find((childKey) => !isDisabled(childKey))
      if (child !== undefined) {
        focus(child, { reason: REASONS.keyboard, event })
      }
      return
    }

    if (event.key === backwardKey) {
      const node = untrack(deps.registry).nodes.get(key)
      if (!node) {
        return
      }
      if (node.hasChildren && deps.isExpanded(key) && !node.disabled) {
        event.preventDefault()
        deps.collapse(key, event)
        return
      }
      let ancestorKey = node.parentKey
      while (ancestorKey !== undefined && isDisabled(ancestorKey)) {
        ancestorKey = deps.registry().nodes.get(ancestorKey)?.parentKey
      }
      if (ancestorKey !== undefined) {
        event.preventDefault()
        focus(ancestorKey, { reason: REASONS.keyboard, event })
      }
      return
    }

    if (deps.isTypeaheadEnabled()) {
      typeahead.handleKeyDown(event)
    }
  }

  onSettled(() => () => {
    removeRootListeners?.()
    removeRootListeners = undefined
    elements.clear()
    pendingFocus = undefined
  })

  return {
    tabStopKey,
    focusedKey,
    isTabStop,
    isFocused,
    focus,
    onKeyDown,
    registerElement,
    registerRoot: (element) => {
      removeRootListeners?.()
      root = element
      let active = true
      queueMicrotask(() => {
        if (active && root === element) {
          setHasFocusWithin(element.contains(element.ownerDocument.activeElement))
        }
      })
      const offIn = attachEventListener(element, 'focusin', () => setHasFocusWithin(true))
      const offOut = attachEventListener(element, 'focusout', (event) => {
        const relatedTarget = event.relatedTarget as Node | null
        if (!element.contains(relatedTarget)) {
          setHasFocusWithin(false)
          if (relatedTarget !== null) {
            pendingFocus = undefined
          }
        }
      })
      const removeListeners = () => {
        active = false
        offIn()
        offOut()
      }
      removeRootListeners = removeListeners
      return () => {
        removeListeners()
        if (removeRootListeners === removeListeners) {
          removeRootListeners = undefined
          root = undefined
          setHasFocusWithin(false)
        }
      }
    },
    isFocusWithin: () => hasFocusWithin() || isFocusWithinDom(),
  }
}
