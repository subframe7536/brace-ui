import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { Accessor, Setter } from 'solid-js'

import { useOptionalContextMenuRootContext } from '../../context-menu/root/ContextMenuRootContext'
import { isWebKitEngine } from '../../internals/overlay/dom'
import { REASONS } from '../../internals/reasons'
import { createId } from '../../internals/utils'
import { useOptionalMenuGroupContext } from '../group/MenuGroupContext'
import type { MenuItemEntry, MenuRootContextValue } from '../root/MenuRootContext'

export interface CreateMenuItemOptions {
  /** Menu root context (or reactive accessor for submenu triggers whose parent can be resolved lazily). */
  menuContext: MenuRootContextValue | Accessor<MenuRootContextValue | undefined>
  /** Prefix used when generating a fallback element ID. */
  idPrefix: string
  /** Reactive ID override from component props. */
  id: Accessor<string | boolean | null | undefined>
  /** Reactive label override from component props. */
  label: Accessor<string | undefined>
  /** Reactive disabled state; defaults to `false` (used by non-disabled items like links). */
  disabled?: Accessor<boolean>
  /** Optional extra fields merged into the registered `MenuItemEntry` (e.g., `isSubmenuTrigger`, `openSubmenu`). */
  extraEntry?: Partial<MenuItemEntry>
}

export interface MenuItemBehavior {
  id: Accessor<string>
  el: Accessor<HTMLElement | undefined>
  setEl: Setter<HTMLElement | undefined>
  highlighted: Accessor<boolean>
  /**
   * `true` only on WebKit while the menu input has focus and the item is highlighted, else
   * `undefined`. `aria-selected` is invalid on `menuitem`, but Safari VoiceOver needs it for
   * arrow-key navigation (upstream `webkitAriaSelected`).
   */
  ariaSelected: Accessor<'true' | undefined>
  isVisible: Accessor<boolean>
  getLabel: () => string
  handlePointerMove: (event: PointerEvent) => void
  handlePointerLeave: (event: PointerEvent) => void
  handleFocus: (event: FocusEvent) => void
  handleMouseUp: (event: MouseEvent) => void
}

function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false
  }
  const platform = navigator.platform || navigator.userAgent || ''
  return /mac/i.test(platform)
}

/**
 * Shared reactive setup for Menu items (`Item`, `CheckboxItem`, `RadioItem`, `LinkItem`, `SubmenuTrigger`).
 * Unifies DOM collection registration, filter registration, O(1) highlight lookup,
 * hover highlighting, and focus synchronization.
 */
export function createMenuItem(options: CreateMenuItemOptions): MenuItemBehavior {
  const menuContextOption = options.menuContext
  const getMenu: Accessor<MenuRootContextValue | undefined> =
    'open' in menuContextOption ? () => menuContextOption : menuContextOption
  const staticMenu = untrack(getMenu)
  const filterCtx = staticMenu?.filterContext ?? null
  const groupCtx = useOptionalMenuGroupContext()
  const contextMenuCtx = useOptionalContextMenuRootContext()

  const id = createId(options.id, options.idPrefix)
  const [el, setEl] = createSignal<HTMLElement>()
  const disabled: Accessor<boolean> = options.disabled ?? (() => false)

  const highlighted: Accessor<boolean> = staticMenu?.useItemHighlighted
    ? staticMenu.useItemHighlighted(id)
    : () => getMenu()?.highlightedItemId() === id()

  const ariaSelected = (): 'true' | undefined =>
    getMenu()?.filterContext?.inputFocusVisible() && highlighted() && isWebKitEngine()
      ? 'true'
      : undefined

  const getLabel = (): string => options.label() ?? el()?.textContent?.trim() ?? ''

  const isVisible = createMemo(() => {
    if (!filterCtx || filterCtx.isFilteringDisabled()) {
      return true
    }
    return filterCtx.matchesItem(getLabel())
  })

  createEffect(
    () => ({ itemId: id(), menu: getMenu() }),
    ({ itemId, menu }) => {
      if (!menu) {
        return
      }
      return menu.registerItem({
        id: itemId,
        element: el,
        disabled,
        label: getLabel,
        visible: isVisible,
        ...options.extraEntry,
      })
    },
  )

  if (filterCtx) {
    createEffect(
      () => ({ itemId: id() }),
      ({ itemId }) =>
        filterCtx.registerFilterItem({
          id: itemId,
          getText: getLabel,
          groupId: groupCtx ? untrack(groupCtx.groupId) : undefined,
        }),
    )
  }

  function handlePointerMove(event: PointerEvent) {
    const menu = untrack(getMenu)
    if (!menu || event.pointerType === 'touch') {
      return
    }
    if (!untrack(menu.highlightItemOnHover) || untrack(disabled)) {
      return
    }
    if (!untrack(highlighted)) {
      menu.highlightItemById(untrack(id), REASONS.pointer, event, !menu.virtualFocus())
    }
    menu.closeAllSubmenus(REASONS.siblingOpen, event)
  }

  function handlePointerLeave(event: PointerEvent) {
    const menu = untrack(getMenu)
    if (!menu || event.pointerType === 'touch' || !untrack(menu.highlightItemOnHover)) {
      return
    }
    if (filterCtx && untrack(filterCtx.autoHighlight) === 'always') {
      return
    }
    if (untrack(highlighted)) {
      menu.setHighlightedIndex(null, REASONS.pointer, event, false)
    }
  }

  function handleFocus(event: FocusEvent) {
    const menu = untrack(getMenu)
    if (menu && !untrack(highlighted)) {
      menu.highlightItemById(untrack(id), REASONS.none, event, false)
    }
  }

  function handleMouseUp(event: MouseEvent) {
    if (options.extraEntry?.isSubmenuTrigger) {
      return
    }
    const menu = untrack(getMenu)
    const node = untrack(el)
    if (!menu || !node) {
      return
    }

    if (contextMenuCtx) {
      const initialCursorPoint = contextMenuCtx.getInitialCursorPoint()
      contextMenuCtx.setInitialCursorPoint(null)
      if (
        initialCursorPoint &&
        Math.abs(event.clientX - initialCursorPoint.x) <= 1 &&
        Math.abs(event.clientY - initialCursorPoint.y) <= 1
      ) {
        return
      }
      // On non-macOS platforms, this mouseup belongs to the right-click gesture
      // that opened the context menu, so it must not activate an item.
      if (!isMacPlatform() && event.button === 2) {
        return
      }
      if (event.button !== 2) {
        return
      }
    } else if (event.button !== 0) {
      return
    }

    if (!menu.allowMouseUpTriggerState.allow) {
      return
    }

    menu.allowMouseUpTriggerState.allow = false
    if (!menu.virtualFocus()) {
      node.focus({ preventScroll: true })
    }
    if (!untrack(highlighted) && !node.matches(':disabled')) {
      menu.highlightItemById(untrack(id), REASONS.none, event, false)
    }
    if (untrack(disabled)) {
      return
    }
    const win = node.ownerDocument.defaultView
    const EventCtor = win?.PointerEvent ?? MouseEvent
    node.dispatchEvent(
      new EventCtor('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: 1,
        pointerType: 'mouse',
        view: win,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        button: 0,
        clientX: event.clientX,
        clientY: event.clientY,
        screenX: event.screenX,
        screenY: event.screenY,
      } as PointerEventInit),
    )
  }

  return {
    id,
    el,
    setEl,
    highlighted,
    ariaSelected,
    isVisible,
    getLabel,
    handlePointerMove,
    handlePointerLeave,
    handleFocus,
    handleMouseUp,
  }
}
