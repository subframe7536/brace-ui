import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, omit, untrack } from 'solid-js'

import { stopToolbarNavigation } from '../../internals/composite'
import { createElementRegistrationRef } from '../../internals/element-ref'
import { composeHandlers } from '../../internals/events'
import { getActiveElement, isNode } from '../../internals/overlay/dom'
import { resolveOverlayFocusTarget } from '../../internals/overlay/focus'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { TransitionStatus } from '../../internals/transition-status'
import type { Align, BaseUIComponentProps, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useMenuPositionerContext } from '../positioner/MenuPositionerContext'
import { useMenuRootContext } from '../root/MenuRootContext'
import type { MenuInstantType } from '../root/MenuRootContext'

export type MenuFinalFocusInteractionType = 'mouse' | 'touch' | 'pen' | 'keyboard' | ''

export interface MenuPopupState extends Record<string, unknown> {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * Whether the menu is currently open.
   */
  open: boolean
  /**
   * Whether the component is nested.
   */
  nested: boolean
  /**
   * Whether transitions should be skipped.
   */
  instant: MenuInstantType
}

export interface MenuPopupProps extends BaseUIComponentProps<'div', MenuPopupState> {
  /**
   * Determines the element to focus when the menu is closed.
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `HTMLElement` or `() => HTMLElement | null | undefined`: Move focus to the specified element.
   * - `function`: Called with the interaction type; return an element to focus, `true` for default, or `false`/`undefined` for none.
   */
  finalFocus?:
    | boolean
    | HTMLElement
    | (() => HTMLElement | null | undefined)
    | ((closeType: MenuFinalFocusInteractionType) => boolean | HTMLElement | null | void)
    | undefined
}

/**
 * A container for the menu items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuPopup(props: MenuPopupProps): JSX.Element {
  const ctx = useMenuRootContext()
  useMenuPositionerContext()
  const filterCtx = ctx.filterContext
  const [popupRef, el] = createElementRegistrationRef<HTMLElement>((node) => {
    ctx.setPopupElement(node)
    return () => {
      ctx.setPopupElement(undefined)
    }
  })

  const generatedId = createId(undefined, 'menu-popup')
  const defaultPopupId = untrack(ctx.popupId) ?? untrack(generatedId)
  const resolvedId = () => props.id ?? defaultPopupId

  registerRenderedId({
    element: el,
    fallbackId: resolvedId,
    render: () => props.render,
    getCurrentId: ctx.popupId,
    setCurrentId: ctx.setPopupId,
  })

  const transitionRef = ctx.transition.createElementRef()

  // Focus popup (or filter input) on open, and restore focus on close
  let wasOpen = false
  // Context menus open from a surface that may hold focus, so focus returns there on close.
  let previouslyFocused: HTMLElement | null = null
  const restoreFinalFocus = (): void => {
    wasOpen = false
    const finalFocus = props.finalFocus
    if (finalFocus === false) {
      return
    }
    const reason = untrack(ctx.openReason)
    const closeType: MenuFinalFocusInteractionType =
      reason === REASONS.escapeKey || reason === REASONS.listNavigation
        ? 'keyboard'
        : reason === REASONS.outsidePress || reason === REASONS.itemPress
          ? 'mouse'
          : ''

    const action = resolveOverlayFocusTarget(finalFocus, closeType)
    if (action.type === 'none') {
      return
    }
    let target: HTMLElement | null | undefined
    if (action.type === 'element') {
      target = action.element
    } else if (typeof finalFocus === 'function' || finalFocus === true) {
      target = untrack(ctx.triggerElement)
    } else if (untrack(ctx.parent).type === 'context-menu') {
      // Return focus to the previously focused surface unless focus already moved elsewhere.
      const prev = previouslyFocused
      const node = untrack(el)
      const active = prev ? getActiveElement(prev.ownerDocument) : null
      if (
        prev &&
        prev.isConnected &&
        (!active ||
          active === prev.ownerDocument.body ||
          (node !== undefined && node !== null && node.contains(active)))
      ) {
        target = prev
      }
    } else {
      // Default: return focus to trigger when closed via Escape or item press
      if (
        reason !== REASONS.outsidePress &&
        reason !== REASONS.focusOut &&
        reason !== REASONS.siblingOpen &&
        reason !== REASONS.triggerHover &&
        (untrack(ctx.parent).type !== 'menubar' ||
          (reason !== undefined && reason !== REASONS.none))
      ) {
        target = untrack(ctx.triggerElement)
      }
    }
    if (target && target.isConnected) {
      target.focus({ preventScroll: true })
    }
  }

  createEffect(
    () => ({ isOpen: ctx.open(), mounted: ctx.mounted(), node: el(), list: ctx.listElement() }),
    ({ isOpen, mounted, node, list }) => {
      if (isOpen && mounted && !wasOpen && node) {
        wasOpen = true
        if (untrack(ctx.parent).type === 'context-menu') {
          const active = getActiveElement(node.ownerDocument)
          previouslyFocused = active && !node.contains(active) ? (active as HTMLElement) : null
        }
        const focusTarget =
          (filterCtx ? untrack(filterCtx.focusOwnerElement) : undefined) ?? list ?? node
        if (focusTarget && focusTarget.isConnected) {
          focusTarget.focus({ preventScroll: true })
        }
      } else if (isOpen && wasOpen && node && list && !filterCtx) {
        // The list holds the `menu` role, so a pointer open lands focus on it rather than on
        // the presentational popup, even when the list registers after the popup.
        const ownerDoc = node.ownerDocument
        if (getActiveElement(ownerDoc) === node && list.isConnected) {
          list.focus({ preventScroll: true })
        }
      }
      // Paired teardown: restore focus once the popup closes or is disposed while closing.
      return () => {
        if (wasOpen && !untrack(ctx.open)) {
          restoreFinalFocus()
        }
      }
    },
  )

  const hasList = createMemo(() => Boolean(ctx.listElement()))

  const role = createMemo(() => {
    if (filterCtx) {
      return 'dialog'
    }
    return hasList() ? 'presentation' : 'menu'
  })

  const ariaLabelledBy = createMemo(() => {
    if (props['aria-labelledby'] !== undefined) {
      return props['aria-labelledby']
    }
    if (props['aria-label'] !== undefined) {
      return undefined
    }
    return ctx.activeTriggerId() ?? ctx.triggerElement()?.id ?? undefined
  })

  function handlePointerEnter() {
    ctx.cancelHoverClose()
  }

  function handlePointerLeave(event: PointerEvent) {
    if (event.pointerType === 'touch') {
      return
    }
    const hoverConfig = untrack(ctx.activeHoverConfig)
    if (hoverConfig.openOnHover && untrack(ctx.open)) {
      ctx.scheduleHoverClose(hoverConfig.closeDelay, event)
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    const node = untrack(el)
    if (node && isNode(event.target) && !node.contains(event.target)) {
      return
    }
    stopToolbarNavigation(event)
    if (filterCtx && event.target === untrack(filterCtx.focusOwnerElement)) {
      return
    }
    ctx.handlePopupKeyDown(event)
  }

  const state: MenuPopupState = {
    get transitionStatus() {
      return ctx.transitionStatus()
    },
    get side() {
      return ctx.side()
    },
    get align() {
      return ctx.align()
    },
    get open() {
      return ctx.open()
    },
    get nested() {
      return ctx.nested()
    },
    get instant() {
      return ctx.instantType()
    },
  }

  const rest = omit(
    props,
    'id',
    'finalFocus',
    'ref',
    'onKeyDown',
    'onPointerEnter',
    'onPointerLeave',
  )

  return (
    <Render
      defaultTag="div"
      state={state}
      id={resolvedId()}
      role={role()}
      tabindex={-1}
      aria-orientation={
        role() === 'menu' && ctx.orientation() === 'horizontal' ? 'horizontal' : undefined
      }
      aria-labelledby={role() === 'menu' ? ariaLabelledBy() : props['aria-labelledby']}
      data-side={ctx.side()}
      data-align={ctx.align()}
      data-nested={ctx.nested()}
      data-instant={ctx.instantType()}
      {...ctx.transition.dataAttrs}
      {...rest}
      ref={[props.ref, transitionRef, popupRef]}
      onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
      onPointerEnter={composeHandlers(props.onPointerEnter, handlePointerEnter)}
      onPointerLeave={composeHandlers(props.onPointerLeave, handlePointerLeave)}
    />
  )
}

export namespace MenuPopup {
  export type Props = MenuPopupProps
  export type State = MenuPopupState
}
