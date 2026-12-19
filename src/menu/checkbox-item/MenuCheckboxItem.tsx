import type { JSX } from '@solidjs/web'
import { createMemo, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers, invokeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMenuRootContext } from '../root/MenuRootContext'
import type { MenuRootChangeEventDetails, MenuRootChangeEventReason } from '../root/MenuRootContext'
import { createMenuItem } from '../utils/createMenuItem'
import { MenuCheckableItemProvider } from '../utils/MenuCheckableItemContext'

export type MenuCheckboxItemChangeEventReason = MenuRootChangeEventReason
export type MenuCheckboxItemChangeEventDetails = MenuRootChangeEventDetails

export interface MenuCheckboxItemState extends Record<string, unknown> {
  /**
   * Whether the checkbox item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the checkbox item is currently highlighted.
   */
  highlighted: boolean
  /**
   * Whether the checkbox item is currently ticked.
   */
  checked: boolean
}

export interface MenuCheckboxItemProps extends BaseUIComponentProps<'div', MenuCheckboxItemState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * @default false
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the checkbox item is currently ticked.
   * To render an uncontrolled checkbox item, use the `defaultChecked` prop instead.
   */
  checked?: boolean | undefined
  /**
   * Whether the checkbox item is initially ticked.
   * To render a controlled checkbox item, use the `checked` prop instead.
   * @default false
   */
  defaultChecked?: boolean | undefined
  /**
   * Event handler called when the checkbox item is ticked or unticked.
   */
  onCheckedChange?:
    | ((checked: boolean, eventDetails: MenuCheckboxItemChangeEventDetails) => void)
    | undefined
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
 * A menu item that toggles a setting on or off.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuCheckboxItem(props: MenuCheckboxItemProps): JSX.Element {
  const ctx = useMenuRootContext()

  const disabled = createMemo(() => Boolean(props.disabled) || ctx.disabled())
  const nativeButton = createMemo(() => props.nativeButton ?? false)

  const { id, setEl, highlighted, isVisible, handlePointerMove, handlePointerLeave, handleFocus } =
    createMenuItem({
      menuContext: ctx,
      idPrefix: 'menu-checkbox-item',
      id: () => props.id,
      label: () => props.label,
      disabled,
    })

  const [checked, setChecked] = createControllableValue<
    boolean,
    MenuCheckboxItemChangeEventDetails
  >({
    value: () => props.checked,
    defaultValue: () => props.defaultChecked ?? false,
    onChange(nextChecked, details) {
      props.onCheckedChange?.(nextChecked, details)
    },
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
    }) as unknown as MenuCheckboxItemChangeEventDetails
    setChecked(!untrack(checked), details)
    if (!details.isCanceled && props.closeOnClick) {
      ctx.closeTree(REASONS.itemPress, event)
    }
  }

  const state: MenuCheckboxItemState = {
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
    'nativeButton',
    'checked',
    'defaultChecked',
    'onCheckedChange',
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
    <MenuCheckableItemProvider value={{ kind: 'checkbox', checked, disabled, highlighted }}>
      <Render
        defaultTag="div"
        state={state}
        id={id()}
        role="menuitemcheckbox"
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

export namespace MenuCheckboxItem {
  export type State = MenuCheckboxItemState
  export type Props = MenuCheckboxItemProps
  export type ChangeEventReason = MenuCheckboxItemChangeEventReason
  export type ChangeEventDetails = MenuCheckboxItemChangeEventDetails
}
