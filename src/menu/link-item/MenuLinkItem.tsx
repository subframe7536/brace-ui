import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { composeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMenuRootContext } from '../root/MenuRootContext'
import { createMenuItem } from '../utils/createMenuItem'

export interface MenuLinkItemState extends Record<string, unknown> {
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
}

export interface MenuLinkItemProps extends BaseUIComponentProps<'a', MenuLinkItemState> {
  /**
   * Overrides the text used for keyboard text navigation and filtering.
   * Falls back to the rendered text when not provided.
   */
  label?: string | undefined
  /**
   * Whether to close the menu when the item is clicked.
   * @default false
   */
  closeOnClick?: boolean | undefined
}

/**
 * A link in the menu that can be used to navigate to a different page or section.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuLinkItem(props: MenuLinkItemProps): JSX.Element {
  const ctx = useMenuRootContext()

  const {
    id,
    setEl,
    highlighted,
    ariaSelected,
    isVisible,
    handlePointerMove,
    handlePointerLeave,
    handleFocus,
    handleMouseUp,
  } = createMenuItem({
    menuContext: ctx,
    idPrefix: 'menu-link-item',
    id: () => props.id,
    label: () => props.label,
  })

  const button = createButtonBehavior({
    disabled: () => false,
    nativeButton: () => false,
    composite: () => true,
  })

  function handleClick(event: MouseEvent) {
    if (props.closeOnClick) {
      ctx.closeTree(REASONS.itemPress, event)
    }
  }

  const state: MenuLinkItemState = {
    get highlighted() {
      return highlighted()
    },
  }

  const rest = omit(
    props,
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
    'onMouseUp',
  )

  return (
    <Render
      defaultTag="a"
      state={state}
      id={id()}
      role="menuitem"
      aria-selected={ariaSelected()}
      tabindex={highlighted() && !ctx.virtualFocus() ? 0 : -1}
      hidden={!isVisible() ? true : undefined}
      data-highlighted={highlighted()}
      {...rest}
      ref={[props.ref, (node) => setEl(node)]}
      onClick={composeHandlers(props.onClick, handleClick)}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        if (ctx.consumeTypeaheadSpaceKeyDown(event)) {
          return
        }
        button.handleKeyDown(event)
      })}
      onKeyUp={composeHandlers(props.onKeyUp, (event) => {
        if (ctx.consumeTypeaheadSpaceKeyUp(event)) {
          event.preventDefault()
          return
        }
        button.handleKeyUp(event)
      })}
      onPointerMove={composeHandlers(props.onPointerMove, handlePointerMove)}
      onPointerLeave={composeHandlers(props.onPointerLeave, handlePointerLeave)}
      onFocus={composeHandlers(props.onFocus, handleFocus)}
      onMouseUp={composeHandlers(props.onMouseUp, handleMouseUp)}
    />
  )
}

export namespace MenuLinkItem {
  export type State = MenuLinkItemState
  export type Props = MenuLinkItemProps
}
