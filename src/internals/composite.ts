import { createEffect, createMemo, createProjection, createSignal, latest, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import type { TextDirection } from './direction-context'
import { containsComposed, getEventTarget, isElement, isHTMLElement, isNode } from './overlay/dom'
import { focusWithoutScrolling } from './overlay/focus'
import { scrollIntoViewWithin } from './overlay/scroll-into-view'
import type { Orientation } from './types'

export interface CompositeItem {
  element: Accessor<HTMLElement | undefined>
  disabled?: Accessor<boolean>
}

export type CompositeOrientation = Orientation | 'both'

export type CompositeNavigationAction =
  | { type: 'delta'; delta: number }
  | { type: 'first' }
  | { type: 'last' }

function isElementPreceding(a: Element, b: Element): boolean {
  return Boolean(b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_PRECEDING)
}

/**
 * Finds the insertion index for `item` in `items` based on document DOM order.
 * Scans in reverse order because items are most commonly registered sequentially.
 */
export function findDOMIndex<T extends CompositeItem>(items: ReadonlyArray<T>, item: T): number {
  const itemEl = untrack(item.element)
  if (!itemEl || items.length === 0) {
    return -1
  }

  for (let i = items.length - 1; i >= 0; i -= 1) {
    const currentItem = items[i]
    const currentEl = currentItem ? untrack(currentItem.element) : undefined
    if (!currentEl) {
      continue
    }
    if (isElementPreceding(currentEl, itemEl)) {
      return i + 1
    }
  }

  return 0
}

/**
 * Sorts a list of composite items by their live DOM document position.
 * Returns the original array reference when the order is already sorted.
 */
export function sortItemsByDOMPosition<T extends CompositeItem>(items: Array<T>): Array<T> {
  if (items.length < 2) {
    return items
  }

  const elements = new Array<HTMLElement | null | undefined>(items.length)
  let sorted = true
  let prevEl: HTMLElement | null | undefined

  for (let i = 0; i < items.length; i += 1) {
    const el = untrack(items[i]!.element)
    elements[i] = el
    if (sorted && prevEl && el && prevEl !== el && !isElementPreceding(prevEl, el)) {
      sorted = false
    }
    if (el) {
      prevEl = el
    }
  }

  if (sorted) {
    return items
  }

  const indices = items.map((_, index) => index)
  indices.sort((indexA, indexB) => {
    const elA = elements[indexA]
    const elB = elements[indexB]
    if (elA === elB || !elA || !elB) {
      return indexA - indexB
    }
    return isElementPreceding(elA, elB) ? -1 : 1
  })

  return indices.map((index) => items[index]!)
}

export interface CreateDomCollectionOptions<T extends CompositeItem> {
  onItemsChange?: (items: Array<T>) => void
}

export interface DomCollection<T extends CompositeItem> {
  items: Accessor<Array<T>>
  registerItem: (item: T) => () => void
  sortItems: () => void
}

/**
 * SolidJS 2.0 DOM-ordered item collection.
 * Backed by a `Set` and a dirty-flagged lazy snapshot so batched `registerItem` / cleanup calls
 * run in amortized O(1) each and only sort on read (`items()` / `sortItems()`).
 * Rebuilding an invalidated snapshot is O(N) when items are already in DOM order and O(N log N)
 * otherwise, so callers that read on every registration (e.g. via `onItemsChange`) still pay
 * per-read sorting cost.
 */
export function createDomCollection<T extends CompositeItem>(
  options: CreateDomCollectionOptions<T> = {},
): DomCollection<T> {
  const registered = new Set<T>()
  const [version, setVersion] = createSignal(0)
  let currentItems: Array<T> = []
  let itemsDirty = false

  const readSortedItems = (): Array<T> => {
    if (itemsDirty) {
      currentItems = sortItemsByDOMPosition(Array.from(registered))
      itemsDirty = false
    }
    return currentItems
  }

  const items: Accessor<Array<T>> = () => {
    version()
    return readSortedItems()
  }

  const notify = (): void => {
    if (options.onItemsChange) {
      untrack(() => options.onItemsChange?.(readSortedItems()))
    }
  }

  function registerItem(item: T): () => void {
    if (!registered.has(item)) {
      registered.add(item)
      itemsDirty = true
      setVersion((v) => v + 1)
      notify()
    }

    return () => {
      if (registered.delete(item)) {
        itemsDirty = true
        setVersion((v) => v + 1)
        notify()
      }
    }
  }

  function sortItems(): void {
    const prev = readSortedItems()
    const next = sortItemsByDOMPosition(prev)
    if (next !== prev) {
      currentItems = next
      setVersion((v) => v + 1)
      notify()
    }
  }

  return {
    items,
    registerItem,
    sortItems,
  }
}

function isItemDisabled(item: CompositeItem | undefined): boolean {
  return Boolean(item && untrack(() => item.disabled?.()))
}

function isNativeDisabledElement(el: HTMLElement): boolean {
  if ((el as HTMLButtonElement).disabled === true) {
    return true
  }
  try {
    return el.matches(':disabled')
  } catch {
    return false
  }
}

export function isElementFocusEligible(el: HTMLElement | undefined): boolean {
  if (!el || !el.isConnected) {
    return false
  }
  if (el.hidden || el.hasAttribute('hidden') || el.closest('[hidden], [inert]') !== null) {
    return false
  }
  if (isNativeDisabledElement(el)) {
    return false
  }
  if (
    typeof el.checkVisibility === 'function' &&
    !el.checkVisibility({ checkVisibilityCSS: true })
  ) {
    return false
  }
  const view = el.ownerDocument?.defaultView
  let current: Element | null = el
  while (current) {
    const inlineStyle = (current as HTMLElement).style
    if (inlineStyle?.display === 'none') {
      return false
    }
    if (current === el && inlineStyle?.visibility === 'hidden') {
      return false
    }
    if (view && typeof view.getComputedStyle === 'function') {
      const style = view.getComputedStyle(current)
      if (style.display === 'none') {
        return false
      }
      if (current === el && style.visibility === 'hidden') {
        return false
      }
    }
    const parent: Element | null = current.parentElement
    if (parent) {
      current = parent
    } else {
      const rootNode: Node | undefined = current.getRootNode?.()
      const host: unknown =
        rootNode && typeof rootNode === 'object' && 'host' in rootNode
          ? (rootNode as { host?: unknown }).host
          : null
      current =
        host && typeof host === 'object' && 'nodeType' in host && (host as Node).nodeType === 1
          ? (host as Element)
          : null
    }
  }
  return true
}

export function findBoundaryEnabledIndex<T extends CompositeItem>(
  items: ReadonlyArray<T>,
  fromEnd = false,
  skipDisabled = true,
  isEligible?: (item: T) => boolean,
): number {
  const isSkipped = (item: T | undefined): boolean =>
    !item ||
    (skipDisabled && isItemDisabled(item)) ||
    (isEligible !== undefined && !isEligible(item))
  if (fromEnd) {
    for (let i = items.length - 1; i >= 0; i -= 1) {
      if (!isSkipped(items[i])) {
        return i
      }
    }
    return -1
  }

  for (let i = 0; i < items.length; i += 1) {
    if (!isSkipped(items[i])) {
      return i
    }
  }
  return -1
}

export function findNextEnabledIndex<T extends CompositeItem>(
  items: ReadonlyArray<T>,
  currentIndex: number,
  step: number,
  loop = true,
  skipDisabled = true,
  isEligible?: (item: T) => boolean,
): number {
  const isSkipped = (item: T | undefined): boolean =>
    !item ||
    (skipDisabled && isItemDisabled(item)) ||
    (isEligible !== undefined && !isEligible(item))
  const count = items.length
  if (count === 0 || step === 0) {
    return -1
  }

  const direction = step > 0 ? 1 : -1
  const magnitude = Math.abs(step)

  let index = currentIndex
  if (index < 0 || index >= count) {
    return findBoundaryEnabledIndex(items, direction < 0, skipDisabled, isEligible)
  }

  for (let attempt = 0; attempt < count; attempt += 1) {
    const offset = attempt === 0 ? step : direction
    let next = index + offset

    if (next < 0 || next >= count) {
      if (!loop) {
        if (magnitude > 1 && attempt === 0) {
          return findBoundaryEnabledIndex(items, direction > 0, skipDisabled, isEligible)
        }
        return -1
      }
      next = ((next % count) + count) % count
    }

    index = next
    if (!isSkipped(items[index])) {
      return index
    }
  }

  return -1
}

export interface HighlightListItemOptions<T extends CompositeItem> {
  onHighlight: (item: T, index: number) => void
  scrollContainer?: HTMLElement | undefined
  focusItem?: boolean
  /**
   * Whether a disabled item can be highlighted, as in Select where keyboard navigation reaches
   * disabled options that still cannot be selected.
   * @default false
   */
  allowDisabled?: boolean
}

/**
 * Highlights the list item at `index` (an enabled one unless `allowDisabled` is set), optionally
 * focusing and scrolling it into view within `scrollContainer`.
 */
export function highlightListItemByIndex<T extends CompositeItem>(
  items: ReadonlyArray<T>,
  index: number,
  options: HighlightListItemOptions<T>,
): boolean {
  const item = items[index]
  if (!item || (!options.allowDisabled && isItemDisabled(item))) {
    return false
  }
  options.onHighlight(item, index)
  const itemEl = untrack(item.element)
  if (itemEl) {
    if (options.focusItem) {
      focusWithoutScrolling(itemEl)
    }
    if (options.scrollContainer) {
      scrollIntoViewWithin(itemEl, options.scrollContainer)
    }
  }
  return true
}

export interface CompositeKeyOptions {
  orientation: CompositeOrientation
  direction?: TextDirection
  cols?: number
}

/**
 * Resolves standard composite navigation keys (`Arrow*`, `Home`, `End`) into a relative delta or
 * boundary move, applying RTL horizontal mirroring when `direction === 'rtl'`.
 */
export function resolveCompositeNavigationKey(
  key: string,
  options: CompositeKeyOptions,
): CompositeNavigationAction | null {
  const { orientation, direction = 'ltr', cols = 1 } = options
  const horizontalAllowed = orientation === 'horizontal' || orientation === 'both'
  const verticalAllowed = orientation === 'vertical' || orientation === 'both'
  const isRtl = direction === 'rtl'

  switch (key) {
    case 'Home':
      return { type: 'first' }
    case 'End':
      return { type: 'last' }
    case 'ArrowRight':
      return horizontalAllowed ? { type: 'delta', delta: isRtl ? -1 : 1 } : null
    case 'ArrowLeft':
      return horizontalAllowed ? { type: 'delta', delta: isRtl ? 1 : -1 } : null
    case 'ArrowDown':
      return verticalAllowed
        ? { type: 'delta', delta: orientation === 'both' ? Math.max(1, cols) : 1 }
        : null
    case 'ArrowUp':
      return verticalAllowed
        ? { type: 'delta', delta: -(orientation === 'both' ? Math.max(1, cols) : 1) }
        : null
    default:
      return null
  }
}

export interface CreateCompositeNavigationOptions<T extends CompositeItem> {
  collection?: DomCollection<T> | undefined
  orientation?: Accessor<CompositeOrientation>
  direction?: Accessor<TextDirection>
  loop?: Accessor<boolean>
  cols?: Accessor<number>
  /**
   * When `true` (default), navigating moves DOM focus to the newly active item (roving tabindex).
   * Set to `false` for `aria-activedescendant` widgets.
   */
  manageFocus?: Accessor<boolean>
  /**
   * Optional reactive default active index (e.g., checked radio or selected tab).
   * Used when no explicit keyboard/pointer override is active for the current default value.
   */
  defaultActiveIndex?: (items: ReadonlyArray<T>) => number
  preserveActiveIndex?: Accessor<boolean>
  /**
   * When `false`, keyboard navigation can visit disabled items instead of skipping them.
   * @default true
   */
  skipDisabled?: Accessor<boolean>
  onActiveIndexChange?: (index: number, item: T | undefined) => void
}

export interface CompositeNavigation<T extends CompositeItem> {
  items: Accessor<Array<T>>
  activeIndex: Accessor<number>
  setActiveIndex: (index: number) => void
  registerItem: (item: T) => () => void
  sortItems: () => void
  getItemTabIndex: (item: T) => 0 | -1
  handleKeyDown: (event: KeyboardEvent) => boolean
}

/**
 * Coordinates 1D/2D roving-tabindex or `aria-activedescendant` keyboard navigation over a
 * DOM-ordered collection of composite items.
 */
export function createCompositeNavigation<T extends CompositeItem>(
  options: CreateCompositeNavigationOptions<T> = {},
): CompositeNavigation<T> {
  const collection = options.collection ?? createDomCollection<T>()
  const defaultIndex = createMemo(() => options.defaultActiveIndex?.(collection.items()) ?? -1)
  const [overrideState, setOverrideState] = createSignal<{
    item: T | undefined
    index: number
    forDefault: number
  } | null>(null)
  const [visibilityVersion, setVisibilityVersion] = createSignal(0)

  createEffect(
    () => {
      const manageFocus = options.manageFocus?.() ?? true
      if (!manageFocus) {
        return [] as Array<HTMLElement>
      }
      const elements: Array<HTMLElement> = []
      for (const item of collection.items()) {
        const el = item.element()
        if (el) {
          elements.push(el)
        }
      }
      return elements
    },
    (elements) => {
      if (elements.length === 0) {
        return
      }
      const cleanups: Array<() => void> = []
      if (typeof MutationObserver !== 'undefined') {
        const observed = new Set<Element>()
        for (const el of elements) {
          let current: Element | null = el
          while (current && !observed.has(current)) {
            observed.add(current)
            const parent: Element | null = current.parentElement
            if (parent) {
              current = parent
            } else {
              const rootNode: Node | undefined = current.getRootNode?.()
              const host: unknown =
                rootNode && typeof rootNode === 'object' && 'host' in rootNode
                  ? (rootNode as { host?: unknown }).host
                  : null
              current =
                host &&
                typeof host === 'object' &&
                'nodeType' in host &&
                (host as Node).nodeType === 1
                  ? (host as Element)
                  : null
            }
          }
        }
        if (observed.size > 0) {
          const observer = new MutationObserver(() => {
            setVisibilityVersion((v) => v + 1)
          })
          for (const target of observed) {
            observer.observe(target, {
              attributes: true,
              attributeFilter: ['style', 'class', 'hidden', 'inert', 'disabled', 'aria-disabled'],
            })
          }
          cleanups.push(() => observer.disconnect())
        }
      }
      return () => {
        for (const cleanup of cleanups) {
          cleanup()
        }
      }
    },
  )

  const isTabStopEligible = (item: T | undefined, manageFocus: boolean): boolean => {
    if (!item || item.disabled?.()) {
      return false
    }
    if (!manageFocus) {
      return true
    }
    return isElementFocusEligible(item.element())
  }

  const activeIndex = createMemo(() => {
    const list = collection.items()
    const def = defaultIndex()
    const override = overrideState()
    if (override !== null && (override.forDefault === def || options.preserveActiveIndex?.())) {
      if (override.item !== undefined) {
        const currentPos = list.indexOf(override.item)
        if (currentPos !== -1) {
          return currentPos
        }
        return def
      }
      return override.index
    }
    return def
  })

  const firstEnabledIndex = createMemo(() => {
    const list = collection.items()
    const manageFocus = options.manageFocus?.() ?? true
    if (manageFocus) {
      visibilityVersion()
    }
    for (let i = 0; i < list.length; i += 1) {
      if (isTabStopEligible(list[i], manageFocus)) {
        return i
      }
    }
    return -1
  })

  const itemIds = new WeakMap<T, number>()
  let nextItemId = 1
  const getItemId = (item: T): number => {
    let id = itemIds.get(item)
    if (id === undefined) {
      id = nextItemId
      nextItemId += 1
      itemIds.set(item, id)
    }
    return id
  }

  const activeTabStopId = createMemo<number | undefined>(() => {
    const list = collection.items()
    const manageFocus = options.manageFocus?.() ?? true
    if (manageFocus) {
      visibilityVersion()
    }
    const current = activeIndex()
    if (current >= 0 && current < list.length && isTabStopEligible(list[current], manageFocus)) {
      const activeItem = list[current]
      return activeItem ? getItemId(activeItem) : undefined
    }
    const def = defaultIndex()
    if (def >= 0 && def < list.length && isTabStopEligible(list[def], manageFocus)) {
      const defItem = list[def]
      return defItem ? getItemId(defItem) : undefined
    }
    const first = firstEnabledIndex()
    const fallbackItem = first >= 0 ? list[first] : undefined
    return fallbackItem ? getItemId(fallbackItem) : undefined
  })

  let previousActiveTabStopId: number | undefined
  const activeTabStopMap = createProjection<Record<number, boolean>>((draft) => {
    const next = activeTabStopId()
    if (previousActiveTabStopId !== undefined && previousActiveTabStopId !== next) {
      delete draft[previousActiveTabStopId]
    }
    if (next !== undefined) {
      draft[next] = true
    }
    previousActiveTabStopId = next
  }, {})

  const setActiveIndex = (index: number): void => {
    const currentItems = untrack(() => latest(collection.items))
    setOverrideState({ item: currentItems[index], index, forDefault: untrack(defaultIndex) })
    untrack(() => options.onActiveIndexChange?.(index, currentItems[index]))
  }

  function getItemTabIndex(item: T): 0 | -1 {
    if (item.disabled?.()) {
      return -1
    }
    return activeTabStopMap[getItemId(item)] === true ? 0 : -1
  }

  function handleKeyDown(event: KeyboardEvent): boolean {
    if (isElement(event.currentTarget) && !event.composedPath().includes(event.currentTarget)) {
      return false
    }
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return false
    }

    const action = resolveCompositeNavigationKey(event.key, {
      orientation: untrack(() => options.orientation?.() ?? 'horizontal'),
      direction: untrack(() => options.direction?.() ?? 'ltr'),
      cols: untrack(() => options.cols?.() ?? 1),
    })

    if (!action) {
      return false
    }

    const list = untrack(collection.items)
    if (list.length === 0) {
      return false
    }

    const loop = untrack(() => options.loop?.() ?? true)
    const manageFocus = untrack(() => options.manageFocus?.() ?? true)
    const skipDisabled = untrack(() => options.skipDisabled?.() ?? true)
    let current = untrack(activeIndex)

    const target = getEventTarget(event)
    const targetNode = isNode(target) ? target : null
    const findTargetIndex = (): number => {
      if (!targetNode) {
        return -1
      }
      return list.findIndex((item) => {
        const el = untrack(item.element)
        return el !== undefined && containsComposed(el, targetNode)
      })
    }

    if (manageFocus) {
      // Prefer the actual focused item in roving-focus mode so immediate `.focus()` + `keydown`
      // does not jump from a stale-but-valid `activeIndex`.
      const targetIndex = findTargetIndex()
      if (targetIndex !== -1) {
        current = targetIndex
      }
    } else if (current < 0 || current >= list.length) {
      current = findTargetIndex()
    }

    const isEligible = manageFocus
      ? (item: T) => isElementFocusEligible(untrack(item.element))
      : undefined

    let nextIndex: number
    if (action.type === 'first') {
      nextIndex = findBoundaryEnabledIndex(list, false, skipDisabled, isEligible)
    } else if (action.type === 'last') {
      nextIndex = findBoundaryEnabledIndex(list, true, skipDisabled, isEligible)
    } else {
      nextIndex = findNextEnabledIndex(list, current, action.delta, loop, skipDisabled, isEligible)
    }

    if (nextIndex === -1 || nextIndex === current) {
      return false
    }

    event.preventDefault()
    setActiveIndex(nextIndex)

    if (manageFocus) {
      const nextItem = list[nextIndex]
      if (nextItem) {
        untrack(nextItem.element)?.focus()
      }
    }

    return true
  }

  return {
    items: collection.items,
    activeIndex,
    setActiveIndex,
    registerItem: collection.registerItem,
    sortItems: collection.sortItems,
    getItemTabIndex,
    handleKeyDown,
  }
}

export const COMPOSITE_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
])

// A custom portal container inside a toolbar puts the popup in its DOM, where
// the toolbar can't distinguish the popup's navigation keys from its own.
export function stopToolbarNavigation(event: KeyboardEvent) {
  if (
    COMPOSITE_KEYS.has(event.key) &&
    isElement(event.currentTarget) &&
    event.currentTarget.closest('[data-base-ui-composite-root][role="toolbar"]')
  ) {
    event.stopPropagation()
  }
}

export function scrollIntoViewIfNeeded(
  scrollContainer: HTMLElement | null,
  element: HTMLElement | null,
  direction: 'ltr' | 'rtl',
  orientation: 'horizontal' | 'vertical' | 'both',
) {
  if (!scrollContainer || !element || !scrollContainer.scrollTo) {
    return
  }

  scrollContainer.scrollTo({
    // LTR aligns the right edges first, RTL the left ones.
    left: getScrollTarget(
      scrollContainer,
      element,
      true,
      orientation !== 'vertical',
      direction === 'ltr',
    ),
    top: getScrollTarget(scrollContainer, element, false, orientation !== 'horizontal', false),
    behavior: 'auto',
  })
}

/**
 * The scroll position on one axis that brings `element` into view, or the current one when it is
 * already visible. `preferEnd` picks the edge to align when the element overflows both.
 */
function getScrollTarget(
  scrollContainer: HTMLElement,
  element: HTMLElement,
  isHorizontal: boolean,
  enabled: boolean,
  preferEnd: boolean,
) {
  const start = isHorizontal ? 'Left' : 'Top'
  const end = isHorizontal ? 'Right' : 'Bottom'
  const size = isHorizontal ? 'Width' : 'Height'
  const scroll = scrollContainer[`scroll${start}` as const]
  const clientSize = scrollContainer[`client${size}` as const]

  if (enabled && clientSize < scrollContainer[`scroll${size}` as const]) {
    const offset = getLayoutOffset(element, scrollContainer)[isHorizontal ? 'left' : 'top']
    const view = scrollContainer.ownerDocument?.defaultView ?? window
    const containerStyles = view.getComputedStyle(scrollContainer)
    const elementStyles = view.getComputedStyle(element)
    const paddingStart = Number.parseFloat(containerStyles[`scrollPadding${start}` as const]) || 0
    const paddingEnd = Number.parseFloat(containerStyles[`scrollPadding${end}` as const]) || 0
    const startEdge =
      offset - (Number.parseFloat(elementStyles[`scrollMargin${start}` as const]) || 0)
    const endEdge =
      offset +
      element[`offset${size}` as const] +
      (Number.parseFloat(elementStyles[`scrollMargin${end}` as const]) || 0)
    const overflowsStart = startEdge < scroll + paddingStart

    if (endEdge > scroll + clientSize - paddingEnd && (preferEnd || !overflowsStart)) {
      return endEdge - clientSize + paddingEnd
    }
    if (overflowsStart) {
      return startEdge - paddingStart
    }
  }

  return scroll
}

function getCumulativeOffset(element: HTMLElement): { left: number; top: number } {
  let left = 0
  let top = 0
  let currentElement: HTMLElement | null = element

  while (currentElement !== undefined && currentElement !== null) {
    left += currentElement.offsetLeft
    top += currentElement.offsetTop

    const offsetParent = currentElement.offsetParent as HTMLElement | null
    if (offsetParent !== undefined && offsetParent !== null) {
      left += offsetParent.clientLeft
      top += offsetParent.clientTop
    }

    currentElement = offsetParent
  }

  return { left, top }
}

function getParentNode(node: Node): Node | null {
  if (node.nodeName === 'HTML') {
    return node
  }
  const assignedSlot = (node as HTMLElement).assignedSlot
  if (assignedSlot) {
    return assignedSlot
  }
  if (node.parentNode) {
    return node.parentNode
  }
  if ('host' in node) {
    return (node as ShadowRoot).host
  }
  return null
}

export function getLayoutOffset(
  element: HTMLElement,
  ancestor: HTMLElement,
): { left: number; top: number } {
  const elementOffset = getCumulativeOffset(element)
  const ancestorOffset = getCumulativeOffset(ancestor)

  let left = elementOffset.left - ancestorOffset.left - ancestor.clientLeft
  let top = elementOffset.top - ancestorOffset.top - ancestor.clientTop

  let node: Node | null = getParentNode(element)
  while (
    isHTMLElement(node) &&
    node !== ancestor &&
    node.nodeName !== 'HTML' &&
    node.nodeName !== 'BODY'
  ) {
    left -= node.scrollLeft
    top -= node.scrollTop
    node = getParentNode(node)
  }

  return { left, top }
}
