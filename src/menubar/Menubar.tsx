import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, omit, untrack } from 'solid-js'

import {
  findBoundaryEnabledIndex,
  findNextEnabledIndex,
  sortItemsByDOMPosition,
} from '../internals/composite'
import { useDirection } from '../internals/direction-context'
import { composeHandlers } from '../internals/events'
import { getActiveElement, isHTMLElement } from '../internals/overlay/dom'
import { REASONS } from '../internals/reasons'
import { Render } from '../internals/render'
import type { BaseUIComponentProps } from '../internals/types'
import { createId } from '../internals/utils'
import type { MenuRootChangeEventReason, MenuRootOrientation } from '../menu/root/MenuRootContext'

import { MenubarProvider } from './MenubarContext'
import type { MenubarContextValue, MenubarTriggerEntry } from './MenubarContext'

export interface MenubarState extends Record<string, unknown> {
  /**
   * The orientation of the menubar.
   */
  orientation: MenuRootOrientation
  /**
   * Whether the menubar is modal.
   */
  modal: boolean
  /**
   * Whether any submenu within the menubar is open.
   */
  hasSubmenuOpen: boolean
}

export interface MenubarProps extends BaseUIComponentProps<'div', MenubarState> {
  /**
   * Whether the menubar is modal.
   * @default true
   */
  modal?: boolean | undefined
  /**
   * Whether the whole menubar is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The orientation of the menubar.
   * @default 'horizontal'
   */
  orientation?: MenuRootOrientation | undefined
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
}

/**
 * The container for menus.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menubar](https://base-ui.com/react/components/menubar)
 */
export function Menubar(props: MenubarProps): JSX.Element {
  const direction = useDirection()
  const orientation = createMemo<MenuRootOrientation>(() => props.orientation ?? 'horizontal')
  const loopFocus = createMemo(() => props.loopFocus ?? true)
  const modal = createMemo(() => props.modal ?? true)
  const disabled = createMemo(() => Boolean(props.disabled))
  const id = createId(() => props.id, 'menubar')

  const [contentElement, setContentElement] = createSignal<HTMLElement | undefined>(undefined)
  const [hasSubmenuOpen, setHasSubmenuOpen] = createSignal(false, { ownedWrite: true })
  const [activeTriggerId, setActiveTriggerId] = createSignal<string | null>(null)
  const [triggerVersion, setTriggerVersion] = createSignal(0)
  const openMenus = new Set<object>()
  const triggerMap = new Map<HTMLElement, MenubarTriggerEntry>()

  function getSortedTriggers(): Array<MenubarTriggerEntry> {
    return sortItemsByDOMPosition(
      Array.from(triggerMap.values()).filter((entry) => {
        const el = untrack(entry.element)
        return Boolean(el && el.isConnected)
      }),
    )
  }

  function registerTrigger(entry: MenubarTriggerEntry): () => void {
    const el = untrack(entry.element)
    if (!el) {
      return () => {}
    }
    triggerMap.set(el, entry)
    setTriggerVersion((v) => v + 1)
    return () => {
      if (triggerMap.get(el) === entry) {
        triggerMap.delete(el)
        setTriggerVersion((v) => v + 1)
      }
    }
  }

  const activeTabStopTriggerId = createMemo<string | null>(() => {
    triggerVersion()
    const items = getSortedTriggers()
    const currentId = activeTriggerId()
    if (currentId !== null) {
      const match = items.find((item) => item.id === currentId && !item.disabled())
      if (match) {
        return match.id
      }
    }
    const firstEnabled = items.find((item) => !item.disabled())
    return firstEnabled ? firstEnabled.id : null
  })

  function getTriggerTabIndex(triggerId: string): 0 | -1 {
    return activeTabStopTriggerId() === triggerId ? 0 : -1
  }

  function closeOtherMenus(
    exceptMenuKey: object,
    reason: MenuRootChangeEventReason,
    event?: Event,
  ) {
    for (const entry of triggerMap.values()) {
      if (entry.menuKey !== exceptMenuKey) {
        entry.closeMenu(reason, event)
      }
    }
  }

  function onSubmenuOpenChange(
    menuKey: object,
    open: boolean,
    reason: MenuRootChangeEventReason,
    event?: Event,
  ) {
    if (open) {
      openMenus.add(menuKey)
      closeOtherMenus(menuKey, REASONS.siblingOpen, event)
      if (!untrack(hasSubmenuOpen)) {
        setHasSubmenuOpen(true)
      }
    } else {
      openMenus.delete(menuKey)
      if (
        openMenus.size === 0 &&
        reason !== REASONS.siblingOpen &&
        reason !== REASONS.listNavigation
      ) {
        setHasSubmenuOpen(false)
      }
    }
  }

  function navigateTriggers(
    fromElement: HTMLElement | undefined,
    dir: 'next' | 'prev' | 'first' | 'last',
    openNext: boolean,
    event?: Event,
  ) {
    const items = getSortedTriggers()
    if (items.length === 0) {
      return
    }
    const currentIndex = fromElement
      ? items.findIndex((item) => untrack(item.element) === fromElement)
      : -1

    let nextIndex: number
    if (dir === 'first') {
      nextIndex = findBoundaryEnabledIndex(items, false)
    } else if (dir === 'last') {
      nextIndex = findBoundaryEnabledIndex(items, true)
    } else {
      const delta = dir === 'next' ? 1 : -1
      nextIndex = findNextEnabledIndex(items, currentIndex, delta, untrack(loopFocus))
    }

    if (nextIndex < 0) {
      return
    }
    const target = items[nextIndex]
    const targetEl = target ? untrack(target.element) : undefined
    if (!target || !targetEl) {
      return
    }

    setActiveTriggerId(target.id)
    targetEl.focus()
    if (openNext) {
      closeOtherMenus(target.menuKey, REASONS.siblingOpen, event)
      target.openMenu(REASONS.listNavigation, event)
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (untrack(disabled)) {
      return
    }
    const orient = untrack(orientation)
    const isRtl = untrack(direction) === 'rtl'
    const forwardKey = orient === 'horizontal' ? (isRtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown'
    const backwardKey = orient === 'horizontal' ? (isRtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp'

    let dir: 'next' | 'prev' | 'first' | 'last' | undefined
    if (event.key === forwardKey) {
      dir = 'next'
    } else if (event.key === backwardKey) {
      dir = 'prev'
    } else if (event.key === 'Home') {
      dir = 'first'
    } else if (event.key === 'End') {
      dir = 'last'
    }

    if (!dir) {
      return
    }

    const container = untrack(contentElement)
    const rootNode = container?.getRootNode()
    let active: Element | null =
      rootNode && rootNode.nodeType === 11 && 'activeElement' in rootNode
        ? (rootNode as ShadowRoot).activeElement
        : getActiveElement(container?.ownerDocument ?? document)
    while (active?.shadowRoot?.activeElement) {
      active = active.shadowRoot.activeElement
    }
    const activeEl = isHTMLElement(active) ? active : undefined
    const isTriggerFocused = Boolean(activeEl && triggerMap.has(activeEl))
    if (!isTriggerFocused) {
      return
    }

    event.preventDefault()
    navigateTriggers(activeEl, dir, untrack(hasSubmenuOpen), event)
  }

  const contextValue: MenubarContextValue = {
    modal,
    disabled,
    orientation,
    loopFocus,
    contentElement,
    hasSubmenuOpen,
    rootId: id,
    registerTrigger,
    getTriggerTabIndex,
    setActiveTriggerId,
    navigateTriggers,
    onSubmenuOpenChange,
  }

  const state: MenubarState = {
    get orientation() {
      return orientation()
    },
    get modal() {
      return modal()
    },
    get hasSubmenuOpen() {
      return hasSubmenuOpen()
    },
  }

  const rest = omit(
    props,
    'orientation',
    'loopFocus',
    'modal',
    'disabled',
    'id',
    'ref',
    'onKeyDown',
  )

  return (
    <MenubarProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        role="menubar"
        data-base-ui-composite-root=""
        id={id()}
        aria-orientation={orientation()}
        data-modal={modal()}
        data-orientation={orientation()}
        data-has-submenu-open={hasSubmenuOpen()}
        {...rest}
        ref={[props.ref, (node) => setContentElement(node)]}
        onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
      />
    </MenubarProvider>
  )
}

export namespace Menubar {
  export type State = MenubarState
  export type Props = MenubarProps
}
