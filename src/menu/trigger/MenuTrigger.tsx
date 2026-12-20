import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, omit, onCleanup, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { useOptionalDirectionContext } from '../../internals/direction-context'
import { createElementRegistrationRef } from '../../internals/element-ref'
import { composeHandlers, invokeHandlers } from '../../internals/events'
import { containsComposed } from '../../internals/overlay/dom'
import { FocusGuard, createTriggerFocusGuards } from '../../internals/overlay/focus-guards'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useOptionalMenubarContext } from '../../menubar/MenubarContext'
import { useOptionalMenuRootContext } from '../root/MenuRootContext'
import type { MenuRootContextValue } from '../root/MenuRootContext'
import type { MenuHandle } from '../store/MenuHandle'

export interface MenuTriggerState extends Record<string, unknown> {
  /**
   * Whether the menu is currently open.
   */
  open: boolean
  /**
   * Whether the trigger is disabled.
   */
  disabled: boolean
}

export interface MenuTriggerProps<Payload = unknown> extends BaseUIComponentProps<
  'button',
  MenuTriggerState
> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (e.g. `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the menu should also open when the trigger is hovered.
   * @default false
   */
  openOnHover?: boolean | undefined
  /**
   * How long to wait before the menu may be opened on hover. Specified in milliseconds.
   * Requires the `openOnHover` prop.
   * @default 100
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the menu that was opened on hover.
   * Specified in milliseconds.
   * Requires the `openOnHover` prop.
   * @default 0
   */
  closeDelay?: number | undefined
  /**
   * A handle to associate the trigger with a menu.
   */
  handle?: MenuHandle<Payload> | undefined
  /**
   * A payload to pass to the menu when it is opened.
   */
  payload?: Payload | undefined
}

/**
 * A button that opens the menu.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuTrigger<Payload = unknown>(props: MenuTriggerProps<Payload>): JSX.Element {
  const localCtx = useOptionalMenuRootContext() as MenuRootContextValue<Payload> | undefined
  const menubarCtx = useOptionalMenubarContext()
  const directionCtx = useOptionalDirectionContext()

  const getCtx = (): MenuRootContextValue<Payload> | undefined => {
    if (props.handle) {
      return props.handle.activeRoot()?.context
    }
    return localCtx
  }

  // oxlint-disable-next-line subf/solid-reactivity -- one-time read during setup; the prop is not expected to change
  if (!props.handle && !localCtx) {
    throw new Error(
      'Base UI: <Menu.Trigger> must be either used within a <Menu.Root> component or provided with a handle.',
    )
  }

  const triggerId = createId(() => props.id, 'menu-trigger')
  const [triggerRef, el] = createElementRegistrationRef<HTMLElement>((node) => {
    const ctx = untrack(getCtx)
    if (!ctx) {
      return
    }
    const activeId = untrack(ctx.activeTriggerId)
    if (activeId === null || activeId === untrack(triggerId)) {
      ctx.setTriggerElement(node)
    }
  })

  const isInMenubar = Boolean(menubarCtx)
  const disabled = createMemo(
    () =>
      Boolean(props.disabled) || Boolean(getCtx()?.disabled()) || Boolean(menubarCtx?.disabled()),
  )
  const nativeButton = createMemo(() => props.nativeButton ?? true)

  const openOnHover = (): boolean => {
    if (props.openOnHover !== undefined) {
      return props.openOnHover
    }
    return Boolean(menubarCtx?.hasSubmenuOpen())
  }

  const isOpenedByThisTrigger = createMemo(() => {
    const ctx = getCtx()
    if (!ctx || !ctx.open()) {
      return false
    }
    const activeId = ctx.activeTriggerId()
    if (activeId === null) {
      return true
    }
    return activeId === triggerId()
  })

  // Register trigger with Root or Handle
  createEffect(
    () => ({ handle: props.handle, id: triggerId() }),
    ({ handle, id }) => {
      const entry = {
        id,
        element: el,
        payload: () => props.payload,
        openOnHover,
        delay: () => props.delay ?? 100,
        closeDelay: () => props.closeDelay ?? 0,
      }
      if (handle) {
        return handle.registerTrigger(entry)
      }
      if (localCtx) {
        return localCtx.registerTrigger(entry)
      }
    },
  )

  // Register trigger with Menubar if inside one
  createEffect(
    () => ({ id: triggerId(), node: el() }),
    ({ id, node }) => {
      if (!menubarCtx || !node) {
        return
      }
      const menuCtx = untrack(getCtx)
      if (!menuCtx) {
        return
      }
      return menubarCtx.registerTrigger({
        id,
        menuKey: menuCtx,
        element: () => node,
        disabled,
        openMenu(reason, event) {
          const ctx = untrack(getCtx)
          ctx?.setOpen(true, reason, event, node, {
            triggerId: id,
            payload: props.payload,
          })
        },
        closeMenu(reason, event) {
          const ctx = untrack(getCtx)
          ctx?.setOpen(false, reason, event, node)
        },
      })
    },
  )

  // Root triggerElement syncing is handled by `triggerRef` above.

  const button = createButtonBehavior({
    disabled,
    nativeButton,
    tabIndex: () => {
      if (props.tabindex !== undefined) {
        return props.tabindex
      }
      if (isInMenubar && menubarCtx) {
        return menubarCtx.getTriggerTabIndex(triggerId())
      }
      return undefined
    },
  })

  let ignoreNextMouseClick = false
  let lastFocusOpenTime = 0
  let lastPointerDownType = ''
  const allowMouseUpTriggerTimeout = createTimeout()
  let mouseUpAbortController: AbortController | null = null

  onCleanup(() => {
    allowMouseUpTriggerTimeout.clear()
    mouseUpAbortController?.abort()
  })

  function handleDocumentMouseUp(mouseEvent: MouseEvent) {
    const trigEl = untrack(el)
    const ctx = untrack(getCtx)
    if (!trigEl || !ctx) {
      return
    }
    allowMouseUpTriggerTimeout.clear()
    ctx.allowMouseUpTriggerState.allow = false

    const target = mouseEvent.target as Node | null
    const posEl = untrack(ctx.positionerElement)
    if (
      target &&
      (containsComposed(trigEl, target) ||
        (posEl && containsComposed(posEl, target)) ||
        ctx.containsInTree(target))
    ) {
      return
    }

    const rect = trigEl.getBoundingClientRect()
    if (
      rect.width > 0 &&
      rect.height > 0 &&
      mouseEvent.clientX >= rect.left &&
      mouseEvent.clientX <= rect.right &&
      mouseEvent.clientY >= rect.top &&
      mouseEvent.clientY <= rect.bottom
    ) {
      return
    }

    ctx.closeTree(REASONS.cancelOpen, mouseEvent)
  }

  function attachDocumentMouseUp(targetNode: EventTarget | null) {
    mouseUpAbortController?.abort()
    const controller = new AbortController()
    mouseUpAbortController = controller
    const doc =
      targetNode instanceof Node
        ? (targetNode.ownerDocument ?? document)
        : (untrack(el)?.ownerDocument ?? document)
    doc.addEventListener('mouseup', handleDocumentMouseUp, {
      once: true,
      signal: controller.signal,
    })
  }

  function handleActivate(event: MouseEvent): boolean {
    const ctx = getCtx()
    if (!ctx || untrack(disabled)) {
      return false
    }
    const isOpen = untrack(isOpenedByThisTrigger)
    if (isOpen && untrack(ctx.stickIfOpen)) {
      ctx.setStickIfOpen(false)
      return false
    }
    return ctx.setOpen(!isOpen, REASONS.triggerPress, event, untrack(el), {
      triggerId: untrack(triggerId),
      payload: props.payload,
    })
  }

  function handleMouseDown(event: MouseEvent) {
    if (event.button !== 0 || event.ctrlKey || untrack(disabled)) {
      return
    }
    if (lastPointerDownType === 'touch') {
      return
    }
    const ctx = getCtx()
    if (!ctx) {
      return
    }
    const wasOpen = untrack(isOpenedByThisTrigger)
    if (isInMenubar && wasOpen) {
      return
    }
    ignoreNextMouseClick = true
    const accepted = handleActivate(event)
    if (!wasOpen && accepted) {
      ctx.allowMouseUpTriggerState.allow = false
      allowMouseUpTriggerTimeout.start(200, () => {
        ctx.allowMouseUpTriggerState.allow = true
      })
      attachDocumentMouseUp(event.currentTarget)
    }
  }

  function handlePointerEnter(event: PointerEvent) {
    const ctx = getCtx()
    if (!ctx || untrack(disabled)) {
      return
    }
    if (event.pointerType === 'touch') {
      return
    }
    ctx.cancelHoverClose()
    if (!untrack(openOnHover)) {
      return
    }
    if (isInMenubar && untrack(isOpenedByThisTrigger)) {
      return
    }
    const delay = isInMenubar ? 0 : (props.delay ?? 100)
    ctx.scheduleHoverOpen(
      delay,
      event,
      untrack(el),
      untrack(triggerId),
      props.payload,
      props.closeDelay ?? 0,
    )
  }

  function handlePointerLeave(event: PointerEvent) {
    const ctx = getCtx()
    if (!ctx || untrack(disabled)) {
      return
    }
    if (event.pointerType === 'touch') {
      return
    }
    if (!untrack(openOnHover) || isInMenubar) {
      return
    }
    if (untrack(isOpenedByThisTrigger)) {
      ctx.scheduleHoverClose(props.closeDelay ?? 0, event)
    } else {
      ctx.cancelHoverTimers()
    }
  }

  function handleFocus(event: FocusEvent) {
    const ctx = getCtx()
    if (!ctx || untrack(disabled)) {
      return
    }
    if (isInMenubar && menubarCtx) {
      menubarCtx.setActiveTriggerId(untrack(triggerId))
    }
    if (isInMenubar && menubarCtx?.hasSubmenuOpen() && !untrack(isOpenedByThisTrigger)) {
      const popupEl = untrack(ctx.popupElement)
      const related = event.relatedTarget as Node | null
      if (popupEl && related && popupEl.contains(related)) {
        return
      }
      if (!untrack(ctx.open) && !untrack(menubarCtx.hasSubmenuOpen)) {
        return
      }
      const accepted = ctx.setOpen(true, REASONS.triggerFocus, event, untrack(el), {
        triggerId: untrack(triggerId),
        payload: props.payload,
      })
      if (accepted) {
        lastFocusOpenTime = Date.now()
      }
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    const ctx = getCtx()
    if (!ctx || untrack(disabled)) {
      return
    }
    const isVerticalMenubar = Boolean(
      isInMenubar && menubarCtx && untrack(menubarCtx.orientation) === 'vertical',
    )
    const node = untrack(el)
    const ownDir = node?.getAttribute?.('dir')
    const providerDir = directionCtx ? untrack(directionCtx.direction) : undefined
    const effectiveDir =
      ownDir === 'rtl' || ownDir === 'ltr'
        ? ownDir
        : providerDir === 'rtl' || providerDir === 'ltr'
          ? providerDir
          : (node?.ownerDocument?.dir || node?.ownerDocument?.documentElement?.dir) === 'rtl'
            ? 'rtl'
            : 'ltr'
    const orient = untrack(ctx.orientation)
    const openFirstKey = isVerticalMenubar
      ? effectiveDir === 'rtl'
        ? 'ArrowLeft'
        : 'ArrowRight'
      : orient === 'vertical'
        ? 'ArrowDown'
        : 'ArrowRight'
    const openLastKey = isVerticalMenubar
      ? undefined
      : orient === 'vertical'
        ? 'ArrowUp'
        : 'ArrowLeft'

    if (event.key === openFirstKey || (openLastKey !== undefined && event.key === openLastKey)) {
      event.preventDefault()
      if (!untrack(isOpenedByThisTrigger)) {
        ctx.setOpen(true, REASONS.listNavigation, event, untrack(el), {
          triggerId: untrack(triggerId),
          payload: props.payload,
        })
      }
      queueMicrotask(() => {
        const items = untrack(ctx.items)
        if (items.length === 0) {
          return
        }
        const targetIdx =
          openLastKey !== undefined && event.key === openLastKey ? items.length - 1 : 0
        ctx.setHighlightedIndex(targetIdx, REASONS.keyboard, event, true)
      })
    }
  }

  const controlsId = createMemo(() => {
    const ctx = getCtx()
    if (!ctx || !isOpenedByThisTrigger()) {
      return undefined
    }
    return ctx.listId() ?? ctx.popupId()
  })

  const state: MenuTriggerState = {
    get open() {
      return isOpenedByThisTrigger()
    },
    get disabled() {
      return disabled()
    },
  }

  // Menubar triggers rely on the menubar's own roving focus, so only standalone triggers get guards.
  const hasFocusGuards = (): boolean => !isInMenubar && isOpenedByThisTrigger()

  const focusGuards = createTriggerFocusGuards({
    triggerElement: el,
    positionerElement: () => getCtx()?.positionerElement(),
    close(event) {
      untrack(getCtx)?.closeTree(REASONS.focusOut, event)
    },
    focusPopupStart() {
      const ctx = untrack(getCtx)
      ;(untrack(() => ctx?.listElement()) ?? untrack(() => ctx?.popupElement()))?.focus({
        preventScroll: true,
      })
    },
  })

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'openOnHover',
    'delay',
    'closeDelay',
    'handle',
    'payload',
    'id',
    'ref',
    'onClick',
    'onMouseDown',
    'onPointerDown',
    'onKeyDown',
    'onKeyUp',
    'onPointerEnter',
    'onPointerLeave',
    'onFocus',
  )

  return (
    <>
      <Show when={hasFocusGuards()}>
        <FocusGuard onFocus={focusGuards.handleBeforeTriggerFocus} />
      </Show>
      <Render
        defaultTag="button"
        state={state}
        id={triggerId()}
        type={nativeButton() ? (props.type ?? 'button') : undefined}
        role={isInMenubar ? 'menuitem' : button.role()}
        tabindex={button.tabIndex()}
        disabled={button.disabled()}
        aria-disabled={button.ariaDisabled()}
        aria-haspopup="menu"
        aria-expanded={isOpenedByThisTrigger() ? 'true' : 'false'}
        aria-controls={controlsId()}
        data-popup-open={isOpenedByThisTrigger()}
        data-pressed={isOpenedByThisTrigger()}
        data-disabled={disabled()}
        {...rest}
        ref={[props.ref, triggerRef]}
        onPointerDown={composeHandlers(props.onPointerDown, (event: PointerEvent) => {
          lastPointerDownType = event.pointerType
        })}
        onMouseDown={(event: MouseEvent) => {
          if (untrack(disabled)) {
            return
          }
          const isTouchCompatMouseDown = lastPointerDownType === 'touch'
          const isPrimaryMousePress =
            event.button === 0 &&
            !event.ctrlKey &&
            !isTouchCompatMouseDown &&
            (!isInMenubar || !untrack(isOpenedByThisTrigger))
          if (!isPrimaryMousePress) {
            ignoreNextMouseClick = false
          }
          invokeHandlers(
            event as MouseEvent & { currentTarget: HTMLButtonElement; target: Element },
            props.onMouseDown,
            // oxlint-disable-next-line subf/solid-reactivity -- callback runs inside an event handler, not during render
            (e: MouseEvent) => {
              handleMouseDown(e)
            },
          )
          if (isPrimaryMousePress) {
            ignoreNextMouseClick = true
          }
        }}
        onClick={(event: MouseEvent) => {
          if (untrack(disabled)) {
            event.preventDefault()
            event.stopPropagation()
            return
          }
          const isKeyboardClick = event.detail === 0
          if (!isKeyboardClick && ignoreNextMouseClick) {
            ignoreNextMouseClick = false
            invokeHandlers(
              event as MouseEvent & { currentTarget: HTMLButtonElement; target: Element },
              props.onClick,
              () => {},
            )
            return
          }
          ignoreNextMouseClick = false
          if (
            !isKeyboardClick &&
            isInMenubar &&
            lastPointerDownType === 'touch' &&
            lastFocusOpenTime > 0 &&
            Date.now() - lastFocusOpenTime < 300
          ) {
            lastPointerDownType = ''
            invokeHandlers(
              event as MouseEvent & { currentTarget: HTMLButtonElement; target: Element },
              props.onClick,
              () => {},
            )
            return
          }
          if (!isKeyboardClick) {
            lastPointerDownType = ''
          }
          invokeHandlers(
            event as MouseEvent & { currentTarget: HTMLButtonElement; target: Element },
            props.onClick,
            // oxlint-disable-next-line subf/solid-reactivity -- callback runs inside an event handler, not during render
            (e: MouseEvent) => {
              button.handleClick(e, handleActivate)
            },
          )
        }}
        onKeyDown={composeHandlers(
          props.onKeyDown,
          composeHandlers(handleKeyDown, button.handleKeyDown),
        )}
        onKeyUp={composeHandlers(props.onKeyUp, button.handleKeyUp)}
        onPointerEnter={composeHandlers(props.onPointerEnter, handlePointerEnter)}
        onPointerLeave={composeHandlers(props.onPointerLeave, handlePointerLeave)}
        onFocus={composeHandlers(props.onFocus, handleFocus)}
      />
      <Show when={hasFocusGuards()}>
        <FocusGuard onFocus={focusGuards.handleAfterTriggerFocus} />
      </Show>
    </>
  )
}

export namespace MenuTrigger {
  export type Props<Payload = unknown> = MenuTriggerProps<Payload>
  export type State = MenuTriggerState
}
