import type { JSX } from '@solidjs/web'
import { createMemo, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { composeHandlers, invokeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMenuRootContext } from '../root/MenuRootContext'
import { createMenuItem } from '../utils/createMenuItem'

export interface MenuItemState extends Record<string, unknown> {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
}

export interface MenuItemProps extends BaseUIComponentProps<'div', MenuItemState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * @default false
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Overrides the text used for keyboard text navigation and filtering.
   * Falls back to the rendered text when not provided.
   */
  label?: string | undefined
  /**
   * Whether to close the menu when the item is clicked.
   * @default true
   */
  closeOnClick?: boolean | undefined
}

/**
 * An individual interactive item in the menu.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuItem(props: MenuItemProps): JSX.Element {
  const ctx = useMenuRootContext()

  const disabled = createMemo(() => Boolean(props.disabled) || ctx.disabled())
  const nativeButton = createMemo(() => props.nativeButton ?? false)

  const { id, setEl, highlighted, isVisible, handlePointerMove, handlePointerLeave, handleFocus } =
    createMenuItem({
      menuContext: ctx,
      idPrefix: 'menu-item',
      id: () => props.id,
      label: () => props.label,
      disabled,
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
    if (props.closeOnClick ?? true) {
      ctx.closeTree(REASONS.itemPress, event)
    }
  }

  const state: MenuItemState = {
    get disabled() {
      return disabled()
    },
    get highlighted() {
      return highlighted()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'label',
    'id',
    'closeOnClick',
    'ref',
    'onClick',
    'onKeyDown',
    'onKeyUp',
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
      tabindex={highlighted() && !ctx.virtualFocus() ? 0 : -1}
      hidden={!isVisible() ? true : undefined}
      aria-disabled={disabled() ? 'true' : undefined}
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
          // oxlint-disable-next-line subf/solid-reactivity -- callback runs inside an event handler, not during render
          (e: MouseEvent) => {
            button.handleClick(e, handleActivate)
          },
        )
      }}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        if (event.key === ' ' && ctx.isTypeaheadTyping()) {
          spaceConsumedByTypeahead = true
          return
        }
        spaceConsumedByTypeahead = false
        button.handleKeyDown(event)
      })}
      onKeyUp={composeHandlers(props.onKeyUp, (event) => {
        if (event.key === ' ' && (spaceConsumedByTypeahead || ctx.isTypeaheadTyping())) {
          spaceConsumedByTypeahead = false
          return
        }
        spaceConsumedByTypeahead = false
        button.handleKeyUp(event)
      })}
      onPointerMove={composeHandlers(props.onPointerMove, handlePointerMove)}
      onPointerLeave={composeHandlers(props.onPointerLeave, handlePointerLeave)}
      onFocus={composeHandlers(props.onFocus, handleFocus)}
    />
  )
}

export namespace MenuItem {
  export type State = MenuItemState
  export type Props = MenuItemProps
}
