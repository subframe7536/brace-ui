import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { composeHandlers, invokeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useOptionalMenuRootContext } from '../root/MenuRootContext'
import { createMenuItem } from '../utils/createMenuItem'

export interface MenuSubmenuTriggerState extends Record<string, unknown> {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
  /**
   * Whether the menu is currently open.
   */
  open: boolean
}

export interface MenuSubmenuTriggerProps extends BaseUIComponentProps<
  'div',
  MenuSubmenuTriggerState
> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * @default false
   */
  nativeButton?: boolean | undefined
  /**
   * Overrides the text used for keyboard text navigation and filtering.
   * Falls back to the rendered text when not provided.
   */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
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
   * Whether the menu should also open when the trigger is hovered.
   * @default true
   */
  openOnHover?: boolean | undefined
}

/**
 * A menu item that opens a submenu.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuSubmenuTrigger(props: MenuSubmenuTriggerProps): JSX.Element {
  const maybeCtx = useOptionalMenuRootContext()
  if (!maybeCtx?.isSubmenu) {
    throw new Error(
      'Base UI: MenuSubmenuRootContext is missing. Submenu parts must be placed within <Menu.SubmenuRoot>.',
    )
  }
  const ctx = maybeCtx

  const parentMenu = createMemo(() => {
    const p = ctx.parent()
    return p.type === 'menu' ? p.context : undefined
  })

  const disabled = createMemo(
    () => Boolean(props.disabled) || ctx.disabled() || Boolean(parentMenu()?.disabled()),
  )
  const nativeButton = createMemo(() => props.nativeButton ?? false)
  const openOnHover = createMemo(() => props.openOnHover ?? true)

  const { id, el, setEl, highlighted, isVisible, handleFocus } = createMenuItem({
    menuContext: parentMenu,
    idPrefix: 'menu-submenu-trigger',
    id: () => props.id,
    label: () => props.label,
    disabled,
    extraEntry: {
      isSubmenuTrigger: true,
      openSubmenu(reason, event) {
        ctx.setOpen(true, reason, event, untrack(el), { triggerId: untrack(id) })
        queueMicrotask(() => {
          const subItems = untrack(ctx.items)
          const firstEnabled = subItems.findIndex((item) => !untrack(item.disabled))
          if (firstEnabled >= 0) {
            ctx.setHighlightedIndex(firstEnabled, REASONS.keyboard, event, true)
          }
        })
      },
    },
  })

  // Set this element as the submenu's trigger element
  createEffect(el, (node) => {
    ctx.setTriggerElement(node)
  })

  let spaceConsumedByTypeahead = false
  const button = createButtonBehavior({
    disabled,
    nativeButton,
  })

  function handleActivate(event: MouseEvent) {
    if (untrack(disabled)) {
      return
    }
    ctx.setOpen(true, REASONS.triggerPress, event, untrack(el), { triggerId: untrack(id) })
  }

  let waitingForPointerMove = false
  function handlePointerEnter(event: PointerEvent) {
    if (event.pointerType === 'touch' || untrack(disabled)) {
      return
    }
    // A keyboard-opened popup can appear under a stationary pointer.
    if (untrack(parentMenu)?.openedByKeyboard()) {
      waitingForPointerMove = true
      return
    }
    openFromHover(event)
  }

  function openFromHover(event: PointerEvent) {
    const p = untrack(parentMenu)
    if (p && untrack(p.highlightItemOnHover)) {
      p.highlightItemById(untrack(id), REASONS.pointer, event, !p.virtualFocus())
    }
    ctx.cancelHoverClose()
    if (!untrack(openOnHover)) {
      return
    }
    ctx.scheduleHoverOpen(
      props.delay ?? 100,
      event,
      untrack(el),
      untrack(id),
      undefined,
      props.closeDelay ?? 0,
    )
  }

  function handlePointerLeave(event: PointerEvent) {
    waitingForPointerMove = false
    if (event.pointerType === 'touch' || untrack(disabled)) {
      return
    }
    if (!untrack(openOnHover)) {
      return
    }
    if (untrack(ctx.open)) {
      ctx.scheduleHoverClose(props.closeDelay ?? 0, event)
    } else {
      ctx.cancelHoverTimers()
    }
  }

  const state: MenuSubmenuTriggerState = {
    get disabled() {
      return disabled()
    },
    get highlighted() {
      return highlighted()
    },
    get open() {
      return ctx.open()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'label',
    'id',
    'disabled',
    'delay',
    'closeDelay',
    'openOnHover',
    'ref',
    'onClick',
    'onKeyDown',
    'onKeyUp',
    'onPointerEnter',
    'onPointerMove',
    'onPointerLeave',
    'onFocus',
  )

  return (
    <Render
      defaultTag="div"
      state={state}
      id={id()}
      role="menuitem"
      tabindex={highlighted() && !parentMenu()?.virtualFocus() ? 0 : -1}
      hidden={!isVisible() ? true : undefined}
      aria-haspopup="menu"
      aria-expanded={ctx.open() ? 'true' : 'false'}
      aria-controls={ctx.open() ? (ctx.listId() ?? ctx.popupId()) : undefined}
      aria-disabled={disabled() ? 'true' : undefined}
      data-popup-open={ctx.open()}
      data-highlighted={highlighted()}
      data-disabled={disabled()}
      {...rest}
      ref={[props.ref, (node) => setEl(node)]}
      onClick={(event: MouseEvent) => {
        if (untrack(disabled)) {
          event.preventDefault()
          event.stopPropagation()
          return
        }
        invokeHandlers(
          event as MouseEvent & { currentTarget: HTMLDivElement; target: Element },
          props.onClick,
          (e: MouseEvent) => {
            button.handleClick(e, handleActivate)
          },
        )
      }}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        if (event.key === ' ' && Boolean(parentMenu()?.isTypeaheadTyping())) {
          spaceConsumedByTypeahead = true
          return
        }
        spaceConsumedByTypeahead = false
        button.handleKeyDown(event)
      })}
      onKeyUp={composeHandlers(props.onKeyUp, (event) => {
        if (
          event.key === ' ' &&
          (spaceConsumedByTypeahead || Boolean(parentMenu()?.isTypeaheadTyping()))
        ) {
          spaceConsumedByTypeahead = false
          return
        }
        spaceConsumedByTypeahead = false
        button.handleKeyUp(event)
      })}
      onPointerEnter={composeHandlers(props.onPointerEnter, handlePointerEnter)}
      onPointerMove={composeHandlers(props.onPointerMove, (event) => {
        if (waitingForPointerMove && !untrack(disabled) && event.pointerType !== 'touch') {
          waitingForPointerMove = false
          openFromHover(event)
        }
      })}
      onPointerLeave={composeHandlers(props.onPointerLeave, handlePointerLeave)}
      onFocus={composeHandlers(props.onFocus, handleFocus)}
    />
  )
}

export namespace MenuSubmenuTrigger {
  export type Props = MenuSubmenuTriggerProps
  export type State = MenuSubmenuTriggerState
}
