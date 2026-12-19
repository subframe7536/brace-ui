import type { JSX } from '@solidjs/web'
import { createMemo, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers, invokeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMenuRadioGroupContext } from '../radio-group/MenuRadioGroupContext'
import { useMenuRootContext } from '../root/MenuRootContext'
import type { MenuRootChangeEventDetails } from '../root/MenuRootContext'
import { createMenuItem } from '../utils/createMenuItem'
import { MenuCheckableItemProvider } from '../utils/MenuCheckableItemContext'

export interface MenuRadioItemState extends Record<string, unknown> {
  /**
   * Whether the radio item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the radio item is currently highlighted.
   */
  highlighted: boolean
  /**
   * Whether the radio item is currently selected.
   */
  checked: boolean
}

export interface MenuRadioItemProps extends BaseUIComponentProps<'div', MenuRadioItemState> {
  /**
   * Value of the radio item.
   * This is the value that will be set in the MenuRadioGroup when the item is selected.
   */
  value: unknown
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
   * @default false
   */
  closeOnClick?: boolean | undefined
}

/**
 * A menu item that works like a radio button in a given group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuRadioItem(props: MenuRadioItemProps): JSX.Element {
  const ctx = useMenuRootContext()
  const radioGroup = useMenuRadioGroupContext()

  const disabled = createMemo(
    () => Boolean(props.disabled) || radioGroup.disabled() || ctx.disabled(),
  )
  const nativeButton = createMemo(() => props.nativeButton ?? false)
  const checked = createMemo(() => Object.is(radioGroup.value(), props.value))

  const { id, setEl, highlighted, isVisible, handlePointerMove, handlePointerLeave, handleFocus } =
    createMenuItem({
      menuContext: ctx,
      idPrefix: 'menu-radio-item',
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
    const details = createChangeEventDetails(REASONS.itemPress, event, undefined, {
      preventUnmountOnClose() {},
    }) as unknown as MenuRootChangeEventDetails
    radioGroup.setValue(props.value, details)
    if (!details.isCanceled && props.closeOnClick) {
      ctx.closeTree(REASONS.itemPress, event)
    }
  }

  const state: MenuRadioItemState = {
    get disabled() {
      return disabled()
    },
    get highlighted() {
      return highlighted()
    },
    get checked() {
      return checked()
    },
  }

  const rest = omit(
    props,
    'value',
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
    <MenuCheckableItemProvider value={{ kind: 'radio', checked, disabled, highlighted }}>
      <Render
        defaultTag="div"
        state={state}
        id={id()}
        role="menuitemradio"
        tabindex={highlighted() && !ctx.virtualFocus() ? 0 : -1}
        hidden={!isVisible() ? true : undefined}
        aria-checked={checked() ? 'true' : 'false'}
        aria-disabled={disabled() ? 'true' : undefined}
        data-checked={checked()}
        data-unchecked={!checked()}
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
    </MenuCheckableItemProvider>
  )
}

export namespace MenuRadioItem {
  export type State = MenuRadioItemState
  export type Props = MenuRadioItemProps
}
