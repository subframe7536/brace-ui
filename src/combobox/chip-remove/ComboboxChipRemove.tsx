import type { JSX } from '@solidjs/web'
import { createMemo, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { findItemIndex } from '../../internals/item-equality'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useComboboxChipContext } from '../chip/ComboboxChipContext'
import { useComboboxRootContext } from '../root/ComboboxRootContext'

export interface ComboboxChipRemoveState extends Record<string, unknown> {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface ComboboxChipRemoveProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ComboboxChipRemoveState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * A button to remove a chip.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxChipRemove(props: ComboboxChipRemoveProps): JSX.Element {
  const ctx = useComboboxRootContext()
  const chipCtx = useComboboxChipContext()

  const disabled = createMemo(() => ctx.disabled() || Boolean(props.disabled))

  const buttonBehavior = createButtonBehavior({
    nativeButton: () => props.nativeButton ?? props.render === undefined,
    disabled: () => disabled() || ctx.readOnly(),
    focusableWhenDisabled: () => true,
    tabIndex: () => (typeof props.tabindex === 'boolean' ? -1 : (props.tabindex ?? -1)),
    type: () =>
      props.type === 'submit' || props.type === 'reset' || props.type === 'button'
        ? props.type
        : undefined,
  })

  function removeChip(event: MouseEvent | KeyboardEvent) {
    const eventDetails = createChangeEventDetails('chip-remove-press', event)
    const idx = chipCtx.index()
    const selected = Array.isArray(untrack(ctx.selectedValue)) ? untrack(ctx.selectedValue) : []
    const removedItem = selected[idx]

    const activeIdx = untrack(ctx.activeIndex)
    if (activeIdx !== undefined && activeIdx !== null) {
      const listValues = untrack(ctx.items).map((item) => item.value)
      const removedIndex = findItemIndex(listValues, removedItem, untrack(ctx.isItemEqualToValue))
      if (removedIndex !== -1 && activeIdx === removedIndex) {
        ctx.setActiveIndex(null, event instanceof KeyboardEvent ? 'keyboard' : 'pointer', event)
      }
    }

    ctx.setSelectedValue(
      selected.filter((_: any, i: number) => i !== idx),
      eventDetails,
    )

    untrack(ctx.inputElement)?.focus()
    return eventDetails
  }

  const state: ComboboxChipRemoveState = {
    get disabled() {
      return disabled()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'tabindex',
    'onMouseDown',
    'onClick',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      type={buttonBehavior.type()}
      disabled={buttonBehavior.disabled()}
      data-disabled={disabled()}
      aria-disabled={buttonBehavior.ariaDisabled()}
      role={buttonBehavior.role()}
      tabindex={buttonBehavior.tabIndex()}
      {...rest}
      onMouseDown={composeHandlers(props.onMouseDown, (event) => {
        event.preventDefault()
      })}
      onClick={composeHandlers(props.onClick, (event) => {
        buttonBehavior.handleClick(event, (ev) => {
          const eventDetails = removeChip(ev)
          if (!eventDetails.isPropagationAllowed) {
            ev.stopPropagation()
          }
        })
      })}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        buttonBehavior.handleKeyDown(event)
        if (untrack(disabled) || untrack(ctx.readOnly)) {
          return
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          const eventDetails = removeChip(event)
          if (!eventDetails.isPropagationAllowed) {
            event.stopPropagation()
          }
        }
      })}
      onKeyUp={composeHandlers(props.onKeyUp, (event) => {
        buttonBehavior.handleKeyUp(event)
      })}
    />
  )
}

export namespace ComboboxChipRemove {
  export type State = ComboboxChipRemoveState
  export type Props = ComboboxChipRemoveProps
}
