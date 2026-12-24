import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, flush, onCleanup, untrack } from 'solid-js'

import { useOptionalContextMenuRootContext } from '../../context-menu/root/ContextMenuRootContext'
import {
  createDomCollection,
  findBoundaryEnabledIndex,
  findNextEnabledIndex,
} from '../../internals/composite'
import { createControllableValue } from '../../internals/controllable-value'
import { useDirection } from '../../internals/direction-context'
import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import { attachEventListener } from '../../internals/event-listener'
import { getFilter } from '../../internals/filter'
import { createHighlightProjection } from '../../internals/highlight-projection'
import { createImeEscapeGuard } from '../../internals/overlay/dismissal'
import { containsComposed, isNode } from '../../internals/overlay/dom'
import {
  acquireInteractionTypeTracker,
  getLastInteractionType,
} from '../../internals/overlay/focus'
import type { InteractionType } from '../../internals/overlay/focus'
import { getTabbableNearElement } from '../../internals/overlay/focus-guards'
import { useOverlayHandle } from '../../internals/overlay/handle'
import { createHoverController } from '../../internals/overlay/hover'
import { getPressPopupInstantType } from '../../internals/overlay/instant'
import { isTopOverlay, pushOverlayLayer } from '../../internals/overlay/overlay-stack'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import {
  calculateRelativePosition,
  getActivationDirection,
} from '../../internals/overlay/popup-viewport'
import {
  hasDirectFunctionChildren,
  renderOverlayChildren,
} from '../../internals/overlay/root-state'
import type { Point } from '../../internals/overlay/safe-polygon'
import { acquireBodyScrollLock } from '../../internals/overlay/scroll-lock'
import { createPopupTypeahead } from '../../internals/popup-typeahead'
import { REASONS } from '../../internals/reasons'
import { createTransitionStatus, getFiniteAnimations } from '../../internals/transition-status'
import type { Align, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useOptionalMenubarContext } from '../../menubar/MenubarContext'
import {
  MenuFilterProviderContextProvider,
  useOptionalMenuFilterProviderContext,
} from '../filter-provider/MenuFilterProviderContext'
import type { MenuFilterProviderChangeEventDetails } from '../filter-provider/MenuFilterProviderOptions'
import type {
  MenuFilterContextValue,
  MenuFilterItemRegistration,
} from '../filter-root/MenuFilterContext'
import type { MenuHandle } from '../store/MenuHandle'
import { findRootOwnerId } from '../utils/findRootOwnerId'

import { MenuRootProvider, useOptionalMenuRootContext } from './MenuRootContext'
import type {
  MenuHoverConfig,
  MenuInstantType,
  MenuItemEntry,
  MenuParent,
  MenuRootActions,
  MenuRootChangeEventDetails,
  MenuRootChangeEventReason,
  MenuRootContextValue,
  MenuRootHighlightEventDetails,
  MenuRootHighlightEventReason,
  MenuRootOrientation,
  MenuTriggerRegistration,
} from './MenuRootContext'

export type {
  MenuParent,
  MenuRootActions,
  MenuRootChangeEventDetails,
  MenuRootChangeEventReason,
  MenuRootHighlightEventDetails,
  MenuRootHighlightEventReason,
  MenuRootOrientation,
}

export interface MenuRootState {}

export interface MenuRootProps<Payload = unknown> {
  /**
   * Whether the menu is initially open.
   *
   * To render a controlled menu, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * Disabling this prop allows CSS `:hover` to be differentiated from the `:focus` (`data-highlighted`) state.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * Determines if the menu enters a modal state when open.
   * - `true`: user interaction is limited to the menu: document page scroll is locked and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   *
   * Nested menus ignore this prop, and menus opened by hover are never modal.
   * @default true
   */
  modal?: boolean | undefined
  /**
   * Whether document scroll is prevented while the menu is open.
   * Defaults to `true` when `modal` is `true`, and `false` otherwise.
   * Nested menus and menus opened by hover never lock scroll.
   */
  preventScroll?: boolean | undefined
  /**
   * Event handler called when the menu is opened or closed.
   */
  onOpenChange?: ((open: boolean, eventDetails: MenuRootChangeEventDetails) => void) | undefined
  /**
   * Event handler called after any animations complete when the menu is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   */
  onItemHighlighted?:
    | ((
        highlightedItem: HTMLElement | undefined,
        eventDetails: MenuRootHighlightEventDetails,
      ) => void)
    | undefined
  /**
   * Whether the menu is currently open.
   */
  open?: boolean | undefined
  /**
   * The visual orientation of the menu.
   * Controls whether roving focus uses up/down or left/right arrow keys.
   * @default 'vertical'
   */
  orientation?: MenuRootOrientation | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * When in a submenu, determines whether pressing the Escape key
   * closes the entire menu, or only the current child menu.
   * @default false
   */
  closeParentOnEsc?: boolean | undefined
  /**
   * A callback ref to imperative actions.
   * - `unmount`: Ends the closing phase of the menu after an externally controlled closing animation finishes.
   * - `close`: Closes the menu imperatively when called.
   */
  actionsRef?: ((actions: MenuRootActions) => void) | undefined
  /**
   * ID of the trigger that the menu is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled menu.
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that the menu is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open menu.
   */
  defaultTriggerId?: string | null | undefined
  /**
   * A handle to associate the menu with a trigger.
   * If specified, allows external triggers to control the menu's open state.
   */
  handle?: MenuHandle<Payload> | undefined
  /**
   * The content of the menu.
   * This can be a regular JSX node or a render function that receives `{ payload }` of the active trigger.
   * The function runs once and `payload` is reactive, so read it where it's used instead of
   * destructuring it.
   */
  children?: JSX.Element | ((props: { payload: Payload | undefined }) => JSX.Element)
}

export interface MenuRootInternalProps<Payload = unknown> extends MenuRootProps<Payload> {
  /**
   * Marks this root as a submenu of the enclosing menu.
   */
  isSubmenu?: boolean | undefined
}

/**
 * @internal
 */
export function MenuRootInternal<Payload = unknown>(
  props: MenuRootInternalProps<Payload>,
): JSX.Element {
  const direction = useDirection()
  const contextMenuCtx = useOptionalContextMenuRootContext()
  const parentMenuCtx = useOptionalMenuRootContext()
  const menubarCtx = useOptionalMenubarContext()
  const rawFilterProviderCtx = useOptionalMenuFilterProviderContext()
  const filterProviderCtx = rawFilterProviderCtx?.options
    ? { options: rawFilterProviderCtx.options }
    : undefined

  const parent = createMemo<MenuParent>(() => {
    if (props.isSubmenu && parentMenuCtx) {
      return { type: 'menu', context: parentMenuCtx }
    }
    if (menubarCtx && !props.isSubmenu) {
      return { type: 'menubar', context: menubarCtx }
    }
    if (contextMenuCtx && !parentMenuCtx) {
      return { type: 'context-menu', context: contextMenuCtx }
    }
    return { type: undefined }
  })

  const nested = createMemo(() => parent().type === 'menu')
  const disabled = createMemo(() => {
    const p = parent()
    if ((p.type === 'menubar' || p.type === 'menu') && p.context.disabled()) {
      return true
    }
    return Boolean(props.disabled)
  })
  const modal = createMemo(() => {
    const p = parent()
    if (p.type === 'menu') {
      return false
    }
    if (p.type === 'menubar') {
      return p.context.modal()
    }
    if (p.type === 'context-menu') {
      return true
    }
    return props.modal ?? true
  })
  const loopFocus = createMemo(() => props.loopFocus ?? true)
  const highlightItemOnHover = createMemo(() => props.highlightItemOnHover ?? true)
  const orientation = createMemo<MenuRootOrientation>(() => props.orientation ?? 'vertical')
  const closeParentOnEsc = createMemo(() => Boolean(props.closeParentOnEsc))
  const shouldLockScroll = createMemo(() => {
    if (props.preventScroll !== undefined) {
      return props.preventScroll
    }
    const p = parent()
    if (p.type === 'context-menu') {
      return p.context.preventScroll() && modal()
    }
    return modal()
  })

  const ownRootId = createId(undefined, 'menu-root')
  const rootId = createMemo(() => {
    const p = parent()
    if (p.type === 'menu') {
      return p.context.rootId()
    }
    if (p.type === 'menubar') {
      return p.context.rootId()
    }
    if (p.type === 'context-menu') {
      return p.context.rootId()
    }
    return ownRootId()
  })

  const [open, setOpenState] = createControllableValue<boolean, MenuRootChangeEventDetails>({
    value: () => props.open,
    defaultValue: () => props.defaultOpen ?? false,
    onChange(nextOpen, eventDetails) {
      props.onOpenChange?.(nextOpen, eventDetails)
    },
  })

  const [unmountPrevented, setUnmountPreventedSignal] = createSignal(false)
  let unmountPreventedSync = false
  let exitCompletedWhilePrevented = false
  function setUnmountPrevented(next: boolean): void {
    unmountPreventedSync = next
    setUnmountPreventedSignal(next)
  }

  // A controlled `open` change bypasses `setOpen`'s close branch, so drop the stale open event
  // here too. Otherwise a later external open would see the old (e.g. hover) event.
  createEffect(open, (isOpen) => {
    if (!isOpen) {
      openEvent = undefined
    }
  })

  // Keep Menubar's hasSubmenuOpen in sync when menu open is controlled externally.
  // Registered early so hasSubmenuOpen clears before focus-restoration effects run on close.
  createEffect(
    () => ({ isOpen: open(), p: parent() }),
    ({ isOpen, p }) => {
      if (p.type === 'menubar') {
        p.context.onSubmenuOpenChange(contextValue, isOpen, REASONS.none)
      }
    },
  )

  // Filter state (only active when wrapped in Menu.FilterProvider)
  const hasFilter = Boolean(filterProviderCtx)
  const filterOptions = createMemo(() => filterProviderCtx?.options() ?? {})
  const autoHighlight = createMemo<boolean | 'always'>(() => filterOptions().autoHighlight ?? false)
  const isFilteringDisabled = createMemo(() => filterOptions().filter === null)

  const [query, setQueryState] = createControllableValue<
    string,
    MenuFilterProviderChangeEventDetails
  >({
    value: () => filterOptions().value,
    defaultValue: () => filterOptions().defaultValue ?? '',
    onChange(nextVal, details) {
      filterOptions().onValueChange?.(nextVal, details)
    },
  })

  const [inputFocusVisible, setInputFocusVisible] = createSignal(false)
  const [keyboardModality, setKeyboardModality] = createSignal(false)
  const [focusOwnerElement, setFocusOwnerElement] = createSignal<HTMLInputElement | undefined>(
    undefined,
  )
  const [filterItems, setFilterItems] = createSignal<Array<MenuFilterItemRegistration>>([])

  const defaultFilter = createMemo(() => getFilter({ locale: filterOptions().locale }))

  function matchesItem(text: string): boolean {
    if (!hasFilter) {
      return true
    }
    const opts = filterOptions()
    if (opts.filter === null) {
      return true
    }
    const q = query().trim()
    if (!q) {
      return true
    }
    if (typeof opts.filter === 'function') {
      return opts.filter(text, q)
    }
    return defaultFilter().contains(text, q)
  }

  function registerFilterItem(entry: MenuFilterItemRegistration): () => void {
    setFilterItems((prev) => (prev.includes(entry) ? prev : [...prev, entry]))
    return () => {
      setFilterItems((prev) => prev.filter((item) => item !== entry))
    }
  }

  const visibleGroupState = createMemo(() => {
    const registered = filterItems()
    let anyVisible = false
    const groupsWithItems = new Set<string>()
    const groupsWithVisible = new Set<string>()
    for (const item of registered) {
      if (item.groupId !== undefined) {
        groupsWithItems.add(item.groupId)
      }
      if (matchesItem(item.getText())) {
        anyVisible = true
        if (item.groupId !== undefined) {
          groupsWithVisible.add(item.groupId)
        }
      }
    }
    return { anyVisible, groupsWithItems, groupsWithVisible }
  })

  const hasVisibleItems = () => visibleGroupState().anyVisible

  function hasVisibleItemsInGroup(groupId: string): boolean {
    const { groupsWithItems, groupsWithVisible } = visibleGroupState()
    if (!groupsWithItems.has(groupId)) {
      return true
    }
    return groupsWithVisible.has(groupId)
  }

  const transition = createTransitionStatus({
    open,
    onOpenChangeComplete(nextOpen) {
      if (nextOpen) {
        exitCompletedWhilePrevented = false
      } else if (unmountPreventedSync || untrack(unmountPrevented)) {
        exitCompletedWhilePrevented = true
        return
      }
      if (!nextOpen && hasFilter && untrack(query) !== '') {
        setQueryState('', createChangeEventDetails('popup-close', undefined) as any)
      }
      props.onOpenChangeComplete?.(nextOpen)
    },
  })

  const mounted = createMemo(() => transition.mounted() || unmountPrevented())

  const defaultPopupId = createId(undefined, 'menu-popup')
  const [popupId, setPopupId] = createSignal<string | undefined>(untrack(defaultPopupId))
  const [listId, setListId] = createSignal<string | undefined>(undefined)
  const [listElement, setListElement] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const [triggerElement, setTriggerElementState] = createSignal<HTMLElement | undefined>(
    undefined,
    { ownedWrite: true },
  )
  // Kept through the exit transition and cleared once unmounted, like upstream's viewport state.
  const [activationDirection, setActivationDirection] = createSignal<string | undefined>((prev) =>
    mounted() ? prev : undefined,
  )

  function setTriggerElement(nextEl: HTMLElement | undefined) {
    const prevEl = untrack(triggerElement)
    if (untrack(open) && prevEl && nextEl && prevEl !== nextEl) {
      // Calculate the relative position between the previous and new trigger,
      // so the viewport can use it for direction-aware animations.
      setActivationDirection(
        getActivationDirection(
          calculateRelativePosition(prevEl.getBoundingClientRect(), nextEl.getBoundingClientRect()),
        ),
      )
    }
    setTriggerElementState(nextEl)
  }

  const [activeTriggerId, setActiveTriggerIdState] = createSignal<string | null>(
    untrack(() => props.triggerId ?? props.defaultTriggerId ?? null),
  )
  const [payload, setPayload] = createSignal<Payload | undefined>(undefined)
  const [popupElement, setPopupElement] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const [positionerElement, setPositionerElement] = createSignal<HTMLElement | undefined>(
    undefined,
    { ownedWrite: true },
  )
  const [side, setSide] = createSignal<Side>(untrack(nested) ? 'right' : 'bottom')
  const [align, setAlign] = createSignal<Align>('start')
  const [openReason, setOpenReason] = createSignal<MenuRootChangeEventReason | undefined>(undefined)
  const [instantType, setInstantType] = createSignal<MenuInstantType>(undefined)
  createEffect(
    () =>
      (popupElement() ?? positionerElement() ?? undefined)?.ownerDocument ??
      (typeof document !== 'undefined' ? document : undefined),
    (doc) => acquireInteractionTypeTracker(doc),
  )
  let openedByKeyboard = false
  let closeInteractionType: InteractionType = ''
  // Each open starts without a closing interaction, including opens driven by the `open` prop.
  createEffect(open, (isOpen) => {
    if (isOpen) {
      closeInteractionType = ''
    }
  })
  const [activeHoverConfig, setActiveHoverConfig] = createSignal<MenuHoverConfig>({
    openOnHover: false,
    closeDelay: 0,
  })
  const [stickIfOpen, setStickIfOpen] = createSignal(false)

  const localTriggers = new Map<string, MenuTriggerRegistration<Payload>>()
  const childSubmenus = new Map<
    string,
    {
      id: string
      close: (reason: MenuRootChangeEventReason, event?: Event) => void
      popupElement: () => HTMLElement | undefined
    }
  >()

  const itemCollection = createDomCollection<MenuItemEntry>()
  const isChildSubmenu = Boolean(untrack(() => props.isSubmenu) && parentMenuCtx)
  const typeaheadSpaceState = isChildSubmenu
    ? parentMenuCtx!.typeaheadSpaceState
    : { consumed: false }
  const allowMouseUpTriggerState = isChildSubmenu
    ? parentMenuCtx!.allowMouseUpTriggerState
    : { allow: false }
  const [highlightedIndex, setHighlightedIndexRaw] = createSignal<number | null>(null)
  const typeahead = createPopupTypeahead({
    open,
    anchorElement: triggerElement,
    popupElement,
    items: () => getNavigableItems(),
    getText: (item) => untrack(item.entry.label),
    isDisabled: (item) => untrack(item.entry.disabled),
    getActiveIndex: () => {
      const currentIdx = untrack(highlightedIndex)
      if (currentIdx === null) {
        return -1
      }
      return getNavigableItems().findIndex((n) => n.index === currentIdx)
    },
    onMatch(matched) {
      setHighlightedIndex(matched.index, REASONS.keyboard, undefined, true)
    },
  })

  const resolvedActiveTriggerId = createMemo<string | null>(() =>
    props.triggerId !== undefined ? props.triggerId : activeTriggerId(),
  )

  const highlightProjection = createHighlightProjection<string>()
  const highlightedItemId = highlightProjection.activeKey

  createEffect(
    () => {
      const idx = highlightedIndex()
      return idx !== null ? itemCollection.items()[idx]?.id : undefined
    },
    (id) => {
      highlightProjection.setActive(id)
    },
    { defer: true },
  )

  let lastReportedItem: HTMLElement | undefined

  function setHighlightedIndex(
    index: number | null,
    reason: MenuRootHighlightEventReason = REASONS.none,
    event?: Event,
    focusItem = false,
  ) {
    const items = untrack(itemCollection.items)
    const nextIdx = index !== null && index >= 0 && index < items.length ? index : null
    setHighlightedIndexRaw(nextIdx)

    const entry = nextIdx !== null ? items[nextIdx] : undefined
    highlightProjection.setActive(entry?.id)
    const el = entry ? untrack(entry.element) : undefined

    if (el !== lastReportedItem) {
      lastReportedItem = el
      if (props.onItemHighlighted) {
        const label = entry ? untrack(entry.label) : undefined
        props.onItemHighlighted(el, createGenericEventDetails(reason, event, { label }))
      }
    }

    if (focusItem && el && !hasFilter) {
      el.focus({ preventScroll: true })
    }
  }

  function highlightItemById(
    id: string,
    reason: MenuRootHighlightEventReason = REASONS.none,
    event?: Event,
    focusItem = false,
  ) {
    const items = untrack(itemCollection.items)
    const idx = items.findIndex((item) => item.id === id)
    setHighlightedIndex(idx >= 0 ? idx : null, reason, event, focusItem)
  }

  function getNavigableItems(): Array<{ index: number; entry: MenuItemEntry }> {
    itemCollection.sortItems()
    const items = untrack(itemCollection.items)
    const result: Array<{ index: number; entry: MenuItemEntry }> = []
    for (let i = 0; i < items.length; i += 1) {
      const entry = items[i]
      if (!entry) {
        continue
      }
      const isVisible = entry.visible ? untrack(entry.visible) : true
      if (isVisible) {
        result.push({ index: i, entry })
      }
    }
    return result
  }

  function setActiveTriggerId(id: string | null) {
    setActiveTriggerIdState(id)
  }

  function findTrigger(triggerId: string): MenuTriggerRegistration<Payload> | undefined {
    const local = localTriggers.get(triggerId)
    if (local) {
      return local
    }
    return untrack(() => props.handle)?.getTrigger(triggerId)
  }

  function isInsideAnyTrigger(target: Node): boolean {
    const contains = (element: HTMLElement): boolean => containsComposed(element, target)
    for (const entry of localTriggers.values()) {
      const element = untrack(entry.element)
      if (element && contains(element)) {
        return true
      }
    }
    return Boolean(untrack(() => props.handle)?.hasMatchingTrigger(contains))
  }

  function registerTrigger(entry: MenuTriggerRegistration<Payload>): () => void {
    localTriggers.set(entry.id, entry)
    return () => {
      if (localTriggers.get(entry.id) === entry) {
        localTriggers.delete(entry.id)
      }
    }
  }

  function registerSubmenu(entry: {
    id: string
    close: (reason: MenuRootChangeEventReason, event?: Event) => void
    popupElement: () => HTMLElement | undefined
  }): () => void {
    childSubmenus.set(entry.id, entry)
    return () => {
      if (childSubmenus.get(entry.id) === entry) {
        childSubmenus.delete(entry.id)
      }
    }
  }

  function closeOtherSubmenus(exceptId: string, reason: MenuRootChangeEventReason, event?: Event) {
    for (const [id, sub] of childSubmenus) {
      if (id !== exceptId) {
        sub.close(reason, event)
      }
    }
  }

  function closeAllSubmenus(reason: MenuRootChangeEventReason, event?: Event) {
    for (const sub of childSubmenus.values()) {
      sub.close(reason, event)
    }
  }

  /**
   * Whether `target` is inside this menu's own popup or one of its open submenus. Ancestor menus
   * don't count, so a submenu's safe polygon keeps tracking while the pointer crosses its parent.
   */
  function containsInSubtree(target: EventTarget | null): boolean {
    if (!isNode(target)) {
      return false
    }
    const elements = [
      untrack(popupElement),
      untrack(positionerElement),
      ...Array.from(childSubmenus.values(), (sub) => sub.popupElement()),
    ]
    return elements.some((el) => el !== undefined && containsComposed(el, target))
  }

  /**
   * Like `containsInSubtree`, but also matches anything owned by the same root, including
   * ancestor menus.
   */
  function containsInTree(target: EventTarget | null): boolean {
    if (containsInSubtree(target)) {
      return true
    }
    const ownerId = isNode(target) ? findRootOwnerId(target) : undefined
    return ownerId !== undefined && ownerId === untrack(rootId)
  }

  const [portalContainer, setPortalContainer] = createSignal<Element | ShadowRoot | undefined>(
    undefined,
  )

  const resolvedOwnerDocument = createMemo(
    () =>
      portalContainer()?.ownerDocument ??
      popupElement()?.ownerDocument ??
      triggerElement()?.ownerDocument ??
      (typeof document !== 'undefined' ? document : undefined),
  )

  const layerEntry: OverlayStackEntry = {
    contentElement: popupElement,
    triggerElement,
    ownerDocument: resolvedOwnerDocument,
  }

  const hover = createHoverController()
  const cancelHoverClose = hover.cancelClose
  const cancelHoverTimers = hover.clearAll
  // Clears only a pending hover open (upstream `intent.cancelPendingOpen()`); a pending close stays.
  const cancelPendingOpen = hover.cancelOpen
  // The event of the open change that the next trigger press compares against (upstream
  // `store.context.openEvent`). A press replaces a hover open's event; a hover never replaces a
  // press's.
  let openEvent: Event | undefined

  // Like upstream's `useTriggerSwitchTransition`: the positioner is normally instant, so a hand-off
  // between detached triggers would teleport. Clear `instantType` for the move so it can transition,
  // then mark it `trigger-change` once the move's animations finish. Any later open or close bumps
  // the generation, cancelling a pending mark.
  let triggerSwitchGen = 0
  function markTriggerChangeAfterMove(): void {
    triggerSwitchGen += 1
    const gen = triggerSwitchGen
    setInstantType(undefined)

    const mark = (): void => {
      if (gen === triggerSwitchGen && untrack(open)) {
        setInstantType('trigger-change')
      }
    }
    // Wait a frame so the new position is applied and its transitions have started.
    const waitForAnimations = (): void => {
      const positioner = untrack(positionerElement)
      const animations = positioner ? getFiniteAnimations(positioner) : []
      if (animations.length === 0) {
        mark()
        return
      }
      void Promise.allSettled(animations.map((animation) => animation.finished)).then(mark)
    }
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(waitForAnimations)
    } else {
      queueMicrotask(waitForAnimations)
    }
  }

  let lastPropagationAllowed = false

  function setOpen(
    nextOpen: boolean,
    reason: MenuRootChangeEventReason,
    event?: Event,
    triggerEl?: HTMLElement,
    options?: { triggerId?: string | null; payload?: Payload; instant?: MenuInstantType },
  ): boolean {
    if (nextOpen && untrack(disabled)) {
      return false
    }

    let preventUnmount = false
    const details = createChangeEventDetails(reason, event, triggerEl, {
      preventUnmountOnClose() {
        preventUnmount = true
      },
    }) as unknown as MenuRootChangeEventDetails

    const prevOpen = untrack(open)
    const nextTriggerId = options?.triggerId
    const isTriggerSwitch =
      nextOpen &&
      prevOpen &&
      nextTriggerId !== undefined &&
      nextTriggerId !== untrack(resolvedActiveTriggerId)

    if (prevOpen === nextOpen && !isTriggerSwitch) {
      if (!nextOpen) {
        hover.cancelOpen()
      } else if (reason !== REASONS.triggerHover) {
        openEvent = event
      }
      return false
    }

    lastPropagationAllowed = false
    setOpenState(nextOpen, details)
    lastPropagationAllowed = details.isPropagationAllowed

    if (details.isCanceled) {
      return false
    }

    const p = untrack(parent)
    const instant =
      options?.instant ??
      (p.type === 'menubar' &&
      (reason === REASONS.triggerFocus ||
        reason === REASONS.focusOut ||
        reason === REASONS.triggerHover ||
        reason === REASONS.listNavigation ||
        reason === REASONS.siblingOpen)
        ? 'group'
        : getPressPopupInstantType(nextOpen, reason, event))
    if (nextOpen) {
      if (!prevOpen || reason !== REASONS.triggerHover) {
        openEvent = event
      }
      setUnmountPrevented(false)
      // A contextmenu event can also have detail 0, but its pointer is already active.
      openedByKeyboard =
        event?.type === 'keydown' || (event?.type === 'click' && (event as MouseEvent).detail === 0)
      setOpenReason(reason)
      if (isTriggerSwitch && options?.instant === undefined) {
        markTriggerChangeAfterMove()
      } else {
        triggerSwitchGen += 1
        setInstantType(instant)
      }
      if (triggerEl) {
        setTriggerElement(triggerEl)
      }
      if (nextTriggerId !== undefined) {
        setActiveTriggerId(nextTriggerId)
      }
      if (options && 'payload' in options) {
        setPayload(() => options.payload)
      }
      if (reason === REASONS.triggerHover) {
        setStickIfOpen(true)
      }
    } else {
      triggerSwitchGen += 1
      openEvent = undefined
      cancelHoverTimers()
      closeAllSubmenus(reason, event)
      setOpenReason(reason)
      closeInteractionType = getLastInteractionType(
        untrack(popupElement)?.ownerDocument ?? (typeof document !== 'undefined' ? document : null),
        reason,
        event,
      )
      setInstantType(instant)
      setStickIfOpen(false)
      setHighlightedIndex(null, REASONS.none, event, false)
      if (preventUnmount) {
        setUnmountPrevented(true)
      }
    }

    if (p.type === 'menubar') {
      p.context.onSubmenuOpenChange(contextValue, nextOpen, reason, event)
    }
    if (p.type === 'menu' && nextOpen) {
      p.context.closeOtherSubmenus(untrack(ownRootId), REASONS.siblingOpen, event)
    }
    return true
  }

  function getRootMenuElements(): {
    trigger: HTMLElement | undefined
    positioner: HTMLElement | undefined
    parentType: MenuParent['type']
  } {
    let trigger = untrack(triggerElement)
    let positioner = untrack(positionerElement)
    let p = untrack(parent)
    while (p.type === 'menu') {
      trigger = untrack(p.context.triggerElement)
      positioner = untrack(p.context.positionerElement)
      p = untrack(p.context.parent)
    }
    return { trigger, positioner, parentType: p.type }
  }

  function closeTree(reason: MenuRootChangeEventReason, event?: Event): boolean {
    const p = untrack(parent)
    if (p.type === 'menu') {
      return p.context.closeTree(reason, event)
    }
    return setOpen(false, reason, event, untrack(triggerElement))
  }

  function scheduleHoverOpen(
    delay: number,
    event: Event,
    triggerEl: HTMLElement | undefined,
    triggerId: string,
    nextPayload: Payload | undefined,
    closeDelay: number,
  ) {
    setActiveHoverConfig({ openOnHover: true, closeDelay })
    const doOpen = () => {
      setOpen(true, REASONS.triggerHover, event, triggerEl, {
        triggerId,
        payload: nextPayload,
      })
    }
    hover.scheduleOpen(delay, doOpen)
  }

  function scheduleHoverClose(closeDelay: number, event: Event) {
    // Keep the parent menu's pointer-events block: the pointer is about to cross it on its way to
    // the submenu, and the safe polygon below decides when to give up.
    hover.cancelOpen()
    hover.cancelClose()

    const startCloseTimer = (closeEvent: Event) => {
      const doClose = () => {
        setOpen(false, REASONS.triggerHover, closeEvent)
      }
      hover.scheduleClose(closeDelay, doClose)
    }

    const triggerEl = untrack(triggerElement)
    const popEl = untrack(popupElement)
    if (
      event instanceof PointerEvent &&
      triggerEl &&
      popEl &&
      untrack(open) &&
      typeof document !== 'undefined'
    ) {
      const origin: Point = [event.clientX, event.clientY]
      const popupRect = popEl.getBoundingClientRect()

      if (popupRect.width > 0 && popupRect.height > 0) {
        hover.startSafePolygon({
          eventType: 'pointermove',
          origin,
          isActive: () => untrack(open),
          getAnchor: () => untrack(triggerElement),
          getFloating: () => untrack(popupElement),
          getSide: () => untrack(side),
          // A submenu's parent menus share its root id, so only its own subtree counts as arrived.
          isInsideTarget: (target, anchor) =>
            Boolean(
              (isNode(target) && containsComposed(anchor, target)) ||
              (untrack(parent).type === 'menu'
                ? containsInSubtree(target)
                : containsInTree(target)),
            ),
          onEnterInside: cancelHoverClose,
          onExitSafeArea: startCloseTimer,
        })
        return
      }
    }

    startCloseTimer(event)
  }

  // Like upstream's `safePolygon({ blockPointerEvents: true })` on submenu triggers: while a
  // hover-opened submenu is open, the parent menu ignores the pointer so crossing a sibling item on
  // the way to the submenu neither highlights it nor closes the submenu. The submenu trigger and
  // the submenu stay interactive. The block lifts once the pointer enters the submenu, leaves the
  // safe area, or the submenu closes.
  createEffect(
    () => ({
      isOpen: open(),
      reason: openReason(),
      trigger: triggerElement(),
      positioner: positionerElement(),
      p: parent(),
    }),
    ({ isOpen, reason, trigger, positioner, p }) => {
      if (!isOpen || reason !== REASONS.triggerHover || p.type !== 'menu') {
        return
      }
      const scope = untrack(p.context.popupElement)
      if (!trigger || !positioner || !scope || containsComposed(scope, positioner)) {
        return
      }
      hover.blockOutsidePointerEvents({
        scopeElement: scope,
        triggerElement: trigger,
        floatingElement: positioner,
        safeSide: untrack(side),
      })
      return () => {
        hover.restoreOutsidePointerEvents()
      }
    },
  )

  function unmount() {
    const wasPrevented = unmountPreventedSync
    if (wasPrevented) {
      setUnmountPrevented(false)
    }
    if (!untrack(open) && wasPrevented && exitCompletedWhilePrevented) {
      exitCompletedWhilePrevented = false
      props.onOpenChangeComplete?.(false)
    }
  }

  // Register as submenu with parent MenuRoot
  createEffect(parent, (p) => {
    if (p.type !== 'menu') {
      return
    }
    return p.context.registerSubmenu({
      id: untrack(ownRootId),
      close: (reason, event) => setOpen(false, reason, event),
      popupElement,
    })
  })

  // A parent that closes without going through its own `setOpen` (a controlled `open` change) still
  // closes its open submenus.
  let parentWasOpen = false
  createEffect(
    () => {
      const p = parent()
      return p.type === 'menu' ? p.context.open() : undefined
    },
    (parentOpen) => {
      const wasOpen = parentWasOpen
      parentWasOpen = parentOpen === true
      if (wasOpen && parentOpen === false && untrack(open)) {
        setOpen(false, REASONS.siblingOpen)
      }
    },
  )

  // Expose imperative actionsRef
  createEffect(
    () => props.actionsRef,
    (actionsRef) => {
      actionsRef?.({
        close() {
          setOpen(false, REASONS.imperativeAction)
        },
        unmount,
      })
    },
  )

  // Sync controlled/initial triggerId with registered triggers. This stays an effect rather than
  // a writable derivation: `setTriggerElement` derives `activationDirection` from the previous
  // trigger, and a derived reset would clobber the payload `setOpen` writes in the same batch.
  createEffect(
    () => {
      const handle = props.handle
      return {
        tid: resolvedActiveTriggerId(),
        handle,
        triggersVersion: handle?.triggersVersion(),
      }
    },
    ({ tid }) => {
      if (!tid) {
        return
      }
      const found = findTrigger(tid)
      if (found) {
        const el = untrack(found.element)
        if (el) {
          setTriggerElement(el)
        }
        setPayload(() => untrack(found.payload))
      }
    },
  )

  // Register with detached MenuHandle
  const handleAdapter = {
    get context() {
      return contextValue
    },
    openByTrigger(triggerId: string | null) {
      const trigger = triggerId ? findTrigger(triggerId) : undefined
      setOpen(
        true,
        REASONS.imperativeAction,
        undefined,
        trigger ? untrack(trigger.element) : undefined,
        {
          triggerId: triggerId ?? null,
          payload: trigger ? untrack(trigger.payload) : undefined,
        },
      )
    },
    openWithPayload(nextPayload: Payload) {
      setOpen(true, REASONS.imperativeAction, undefined, undefined, {
        triggerId: null,
        payload: nextPayload,
      })
    },
    close() {
      setOpen(false, REASONS.imperativeAction)
    },
  }

  useOverlayHandle(() => props.handle, handleAdapter)

  // Auto-highlight effect for filterable menus
  if (hasFilter) {
    createEffect(
      () => ({
        isOpen: open(),
        q: query(),
        auto: autoHighlight(),
        items: itemCollection.items(),
      }),
      ({ isOpen, q, auto }) => {
        if (!isOpen) {
          return
        }
        const shouldAuto = auto === 'always' || (auto === true && q.trim() !== '')
        if (shouldAuto) {
          const nav = getNavigableItems()
          const firstEnabled = nav.find((item) => !untrack(item.entry.disabled))
          setHighlightedIndex(
            firstEnabled ? firstEnabled.index : null,
            REASONS.none,
            undefined,
            false,
          )
        } else if (q.trim() !== '') {
          // When query changes and current highlighted item is no longer visible, clear highlight
          const current = untrack(highlightedIndex)
          if (current !== null) {
            const items = untrack(itemCollection.items)
            const currentEntry = items[current]
            const isStillVisible = currentEntry?.visible ? untrack(currentEntry.visible) : true
            if (!isStillVisible) {
              setHighlightedIndex(null, REASONS.none, undefined, false)
            }
          }
        }
      },
    )
  }

  onCleanup(() => {
    const p = untrack(parent)
    if (p.type === 'menubar' && untrack(open)) {
      p.context.onSubmenuOpenChange(contextValue, false, REASONS.none)
    }
  })

  // Body scroll lock kept separate from the overlay-stack effect so toggling
  // preventScroll does not re-push the layer or re-attach listeners.
  createEffect(
    () => {
      if (!open() || !shouldLockScroll() || nested() || openReason() === REASONS.triggerHover) {
        return null
      }
      return resolvedOwnerDocument() ?? null
    },
    (doc) => {
      if (!doc) {
        return
      }
      const releaseScrollLock = acquireBodyScrollLock(
        untrack(popupElement) ?? untrack(triggerElement) ?? doc.body,
      )
      return () => {
        releaseScrollLock()
      }
    },
  )

  // Overlay stack, aria-hide, Escape, outside press
  createEffect(
    () => {
      if (!open()) {
        return null
      }
      return {
        doc: resolvedOwnerDocument(),
      }
    },
    (active) => {
      if (!active || !active.doc) {
        return
      }

      const { doc } = active
      const popLayer = pushOverlayLayer(layerEntry)

      const releaseOutsidePointer = attachEventListener(
        doc,
        'pointerdown',
        (event: PointerEvent) => {
          if (!isTopOverlay(layerEntry)) {
            return
          }
          const target = event.target
          if (containsInTree(target)) {
            return
          }
          const trigEl = untrack(triggerElement)
          if (trigEl && isNode(target) && containsComposed(trigEl, target)) {
            return
          }
          // Pressing another of this menu's triggers moves the menu there instead of closing it.
          if (isNode(target) && isInsideAnyTrigger(target)) {
            return
          }
          const p = untrack(parent)
          const menubarEl = p.type === 'menubar' ? untrack(p.context.contentElement) : undefined
          if (menubarEl && isNode(target) && containsComposed(menubarEl, target)) {
            return
          }
          if (p.type === 'menu' && p.context.containsInTree(target)) {
            return
          }
          closeTree(REASONS.outsidePress, event)
        },
        true,
      )

      const imeGuard = createImeEscapeGuard(doc)
      const releaseKeyDown = attachEventListener(doc, 'keydown', (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented || imeGuard.isImeEscape(event)) {
          return
        }
        if (!isTopOverlay(layerEntry)) {
          return
        }
        const p = untrack(parent)
        if (p.type === 'menu' && untrack(closeParentOnEsc)) {
          event.preventDefault()
          event.stopPropagation()
          closeTree(REASONS.escapeKey, event)
        } else {
          const closed = setOpen(false, REASONS.escapeKey, event, untrack(triggerElement))
          if (closed) {
            event.preventDefault()
            if (!lastPropagationAllowed) {
              event.stopPropagation()
            }
          }
        }
      })

      const releaseKeyUp = attachEventListener(doc, 'keyup', (event: KeyboardEvent) => {
        if (event.key === ' ') {
          typeaheadSpaceState.consumed = false
        }
      })
      const win = doc.defaultView
      const releaseWindowBlur = win
        ? attachEventListener(win, 'blur', () => {
            typeaheadSpaceState.consumed = false
          })
        : undefined

      return () => {
        if (!isChildSubmenu) {
          typeaheadSpaceState.consumed = false
          allowMouseUpTriggerState.allow = false
        }
        popLayer()
        releaseOutsidePointer()
        imeGuard.dispose()
        releaseKeyDown()
        releaseKeyUp()
        releaseWindowBlur?.()
      }
    },
  )

  function consumeTypeaheadSpaceKeyDown(event: KeyboardEvent): boolean {
    if (event.key !== ' ') {
      return false
    }
    if (typeahead.isTyping || (event.repeat && typeaheadSpaceState.consumed)) {
      typeaheadSpaceState.consumed = true
      if (event.repeat) {
        event.preventDefault()
      }
      return true
    }
    typeaheadSpaceState.consumed = false
    return false
  }

  function consumeTypeaheadSpaceKeyUp(event: KeyboardEvent): boolean {
    if (event.key !== ' ') {
      return false
    }
    if (typeaheadSpaceState.consumed || typeahead.isTyping) {
      typeaheadSpaceState.consumed = false
      return true
    }
    typeaheadSpaceState.consumed = false
    return false
  }

  function handleTypeaheadKeyDown(event: KeyboardEvent): boolean {
    if (hasFilter || untrack(disabled)) {
      return false
    }
    const wasTyping = typeahead.isTyping
    const matched = typeahead.handleKeyDown(event)
    if (matched) {
      if (event.key === ' ' && (wasTyping || typeahead.isTyping)) {
        typeaheadSpaceState.consumed = true
      }
      event.preventDefault()
    }
    return matched
  }

  function handlePopupKeyDown(event: KeyboardEvent) {
    if (untrack(disabled)) {
      return
    }
    const orient = untrack(orientation)
    const isRtl = untrack(direction) === 'rtl'
    const nextKey = orient === 'vertical' ? 'ArrowDown' : isRtl ? 'ArrowLeft' : 'ArrowRight'
    const prevKey = orient === 'vertical' ? 'ArrowUp' : isRtl ? 'ArrowRight' : 'ArrowLeft'
    const openSubKey = isRtl ? 'ArrowLeft' : 'ArrowRight'
    const closeSubKey = isRtl ? 'ArrowRight' : 'ArrowLeft'

    if (event.key === 'Tab') {
      const root = getRootMenuElements()
      if (!closeTree(REASONS.focusOut, event)) {
        // The close was canceled, so focus stays inside the menu.
        event.preventDefault()
        return
      }
      // A standalone menu is portaled away from its trigger, so native tab order would leave
      // from the end of the document. Continue from the root trigger instead: Shift+Tab returns
      // to it and Tab moves past it, skipping the menu.
      if (root.parentType === undefined && root.trigger?.isConnected) {
        event.preventDefault()
        flush()
        const target = event.shiftKey
          ? root.trigger
          : getTabbableNearElement(root.trigger, 1, root.positioner)
        target?.focus()
      }
      return
    }

    if (
      event.key === nextKey ||
      event.key === prevKey ||
      event.key === 'Home' ||
      event.key === 'End'
    ) {
      const nav = getNavigableItems()
      if (nav.length === 0) {
        return
      }
      const navEntries = nav.map((n) => n.entry)
      const currentIdx = untrack(highlightedIndex)
      const currentNavIdx = currentIdx !== null ? nav.findIndex((n) => n.index === currentIdx) : -1
      const loop = untrack(loopFocus)

      let nextNavIdx: number
      if (event.key === 'Home') {
        nextNavIdx = findBoundaryEnabledIndex(navEntries, false, false)
      } else if (event.key === 'End') {
        nextNavIdx = findBoundaryEnabledIndex(navEntries, true, false)
      } else {
        const delta = event.key === nextKey ? 1 : -1
        if (hasFilter && !untrack(autoHighlight)) {
          // Allow stepping off the list back to the input
          if (delta === -1 && currentNavIdx === 0) {
            event.preventDefault()
            setHighlightedIndex(null, REASONS.keyboard, event, false)
            return
          }
          if (delta === 1 && currentNavIdx === navEntries.length - 1 && loop) {
            event.preventDefault()
            setHighlightedIndex(null, REASONS.keyboard, event, false)
            return
          }
        }
        nextNavIdx = findNextEnabledIndex(navEntries, currentNavIdx, delta, loop, false)
      }

      if (nextNavIdx >= 0) {
        const target = nav[nextNavIdx]
        if (target) {
          event.preventDefault()
          setHighlightedIndex(target.index, REASONS.keyboard, event, true)
        }
      }
      return
    }

    // Submenu open on ArrowRight (or ArrowLeft in RTL)
    if (orient === 'vertical' && event.key === openSubKey) {
      const currentIdx = untrack(highlightedIndex)
      if (currentIdx !== null) {
        const entry = untrack(itemCollection.items)[currentIdx]
        if (entry?.isSubmenuTrigger && !untrack(entry.disabled) && entry.openSubmenu) {
          event.preventDefault()
          entry.openSubmenu(REASONS.listNavigation, event)
          return
        }
      }
      const p = untrack(parent)
      if (p.type === 'menubar' && p.context.orientation() === 'horizontal') {
        event.preventDefault()
        p.context.navigateTriggers(untrack(triggerElement), 'next', true, event)
        return
      }
    }

    // Submenu close on ArrowLeft (or ArrowRight in RTL)
    if (orient === 'vertical' && event.key === closeSubKey) {
      const p = untrack(parent)
      if (p.type === 'menu') {
        event.preventDefault()
        setOpen(false, REASONS.listNavigation, event)
        const trig = untrack(triggerElement)
        if (trig?.isConnected) {
          trig.focus({ preventScroll: true })
        }
        return
      }
      if (p.type === 'menubar' && p.context.orientation() === 'horizontal') {
        event.preventDefault()
        p.context.navigateTriggers(untrack(triggerElement), 'prev', true, event)
        return
      }
    }

    handleTypeaheadKeyDown(event)
  }

  const contextValue: MenuRootContextValue<Payload> = {
    open,
    mounted,
    transitionStatus: transition.transitionStatus,
    transition,
    disabled,
    modal,
    loopFocus,
    highlightItemOnHover,
    orientation,
    closeParentOnEsc,
    parent,
    nested,
    isSubmenu: Boolean(untrack(() => props.isSubmenu)),
    rootId,
    popupId,
    setPopupId,
    listId,
    setListId,
    listElement,
    setListElement,
    triggerElement,
    setTriggerElement,
    activeTriggerId: resolvedActiveTriggerId,
    setActiveTriggerId,
    payload,
    setPayload,
    popupElement,
    setPopupElement,
    setPortalContainer,
    positionerElement,
    setPositionerElement,
    side,
    setSide,
    align,
    setAlign,
    openReason,
    openedByKeyboard: () => openedByKeyboard,
    closeInteractionType: () => closeInteractionType,
    instantType,
    activationDirection,
    activeHoverConfig,
    stickIfOpen,
    setStickIfOpen,
    virtualFocus: () => hasFilter,
    get filterContext() {
      return filterContextValue
    },
    highlightedIndex,
    highlightedItemId,
    useItemHighlighted: highlightProjection.useHighlighted,
    setHighlightedIndex,
    highlightItemById,
    items: itemCollection.items,
    registerItem: (entry) => itemCollection.registerItem(entry),
    sortItems: () => itemCollection.sortItems(),
    registerTrigger,
    setOpen,
    closeTree,
    scheduleHoverOpen,
    scheduleHoverClose,
    cancelHoverClose,
    cancelHoverTimers,
    cancelPendingOpen,
    openEventType: () => openEvent?.type,
    handlePopupKeyDown,
    handleTypeaheadKeyDown,
    typeaheadSpaceState,
    allowMouseUpTriggerState,
    consumeTypeaheadSpaceKeyDown,
    consumeTypeaheadSpaceKeyUp,
    registerSubmenu,
    closeOtherSubmenus,
    closeAllSubmenus,
    containsInTree,
    unmount,
  }

  const filterContextValue: MenuFilterContextValue | null = hasFilter
    ? {
        query,
        setQuery(nextVal, details) {
          setQueryState(nextVal, details)
        },
        autoHighlight,
        inputFocusVisible,
        setInputFocusVisible,
        keyboardModality,
        setKeyboardModality,
        focusOwnerElement,
        setFocusOwnerElement,
        matchesItem,
        registerFilterItem,
        hasVisibleItems,
        hasVisibleItemsInGroup,
        isFilteringDisabled,
      }
    : null

  return (
    <MenuFilterProviderContextProvider value={{ options: null }}>
      <MenuRootProvider value={contextValue as MenuRootContextValue}>
        {renderOverlayChildren(props.children, payload, true, hasDirectFunctionChildren(props))}
      </MenuRootProvider>
    </MenuFilterProviderContextProvider>
  )
}

/**
 * Groups all parts of the menu.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuRoot<Payload = unknown>(props: MenuRootProps<Payload>): JSX.Element {
  return MenuRootInternal(props)
}

export namespace MenuRoot {
  export type State = MenuRootState
  export type Props<Payload = unknown> = MenuRootProps<Payload>
  export type Actions = MenuRootActions
  export type ChangeEventReason = MenuRootChangeEventReason
  export type ChangeEventDetails = MenuRootChangeEventDetails
  export type HighlightEventReason = MenuRootHighlightEventReason
  export type HighlightEventDetails = MenuRootHighlightEventDetails
  export type Orientation = MenuRootOrientation
}
