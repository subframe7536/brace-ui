import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { useFieldRootContext, useSetFieldFocused } from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { useLabelableContext, useLabelableId } from '../../internals/labelable-provider'
import { containsComposed, isNode } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps, Side } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import { useListEmpty, usePopupSide } from '../utils/parts'

export interface ComboboxTriggerState extends FieldRootState, Record<string, unknown> {
  /**
   * Whether the popup is open.
   */
  open: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Indicates which side the corresponding popup is positioned relative to its anchor.
   */
  popupSide: Side | null
  /**
   * Present when the corresponding items list is empty.
   */
  listEmpty: boolean
  /**
   * Whether the component should ignore user edits.
   */
  readOnly: boolean
  /**
   * Whether the combobox doesn't have a value.
   */
  placeholder: boolean
}

export interface ComboboxTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ComboboxTriggerState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * A button that opens the popup.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxTrigger(props: ComboboxTriggerProps): JSX.Element {
  const ctx = useComboboxRootContext()
  const labelable = useLabelableContext()
  // With the input inside the popup, the trigger takes the root id and the label association.
  const triggerId = (): string | JSX.RemoveAttribute =>
    ctx.inputInsidePopup() ? (props.id ?? ctx.id()) : props.id
  useLabelableId({ id: triggerId, enabled: ctx.inputInsidePopup })
  const fieldCtx = useFieldRootContext()

  const [el, setEl] = createSignal<HTMLElement>()
  const [pressed, setPressed] = createSignal(false)

  const disabled = createMemo(() => ctx.disabled() || Boolean(props.disabled))
  const popupSide = createMemo(() => usePopupSide(ctx))
  const listEmpty = createMemo(() => useListEmpty())
  const placeholder = createMemo(() => !ctx.hasSelectedValue())

  const setFieldFocused = useSetFieldFocused(disabled, el)

  const triggerRef = createElementSetterRef(ctx.setTriggerElement, ctx.triggerElement)

  const buttonBehavior = createButtonBehavior({
    nativeButton: () => props.nativeButton ?? props.render === undefined,
    disabled: () => disabled(),
    focusableWhenDisabled: () => false,
    tabIndex: () =>
      (typeof props.tabindex === 'boolean' ? undefined : props.tabindex) ??
      (ctx.inputElement() && !ctx.inputInsidePopup() ? -1 : 0),
    type: () =>
      props.type === 'submit' || props.type === 'reset' || props.type === 'button'
        ? props.type
        : undefined,
  })

  const state: ComboboxTriggerState = mergeGetterState(fieldCtx.state, {
    get open() {
      return ctx.open()
    },
    get disabled() {
      return disabled()
    },
    get popupSide() {
      return popupSide()
    },
    get listEmpty() {
      return listEmpty()
    },
    get readOnly() {
      return ctx.readOnly()
    },
    get placeholder() {
      return placeholder()
    },
  })

  const rest = omit(
    props,
    'id',
    'nativeButton',
    'disabled',
    'ref',
    'onClick',
    'onMouseDown',
    'onMouseUp',
    'onKeyDown',
    'onKeyUp',
    'onFocus',
    'onBlur',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      id={triggerId()}
      type={buttonBehavior.type()}
      disabled={buttonBehavior.disabled()}
      aria-disabled={buttonBehavior.ariaDisabled()}
      role={buttonBehavior.role()}
      tabindex={buttonBehavior.tabIndex()}
      aria-haspopup={ctx.inputInsidePopup() ? 'dialog' : ctx.grid() ? 'grid' : 'listbox'}
      aria-expanded={ctx.open() ? 'true' : 'false'}
      aria-controls={
        ctx.open() ? (ctx.inputInsidePopup() ? ctx.popupId() : ctx.listId()) : undefined
      }
      aria-labelledby={labelable.labelId() ?? ctx.labelId()}
      aria-readonly={ctx.readOnly() ? 'true' : undefined}
      data-popup-open={ctx.open()}
      data-pressed={pressed()}
      data-disabled={disabled()}
      data-readonly={ctx.readOnly()}
      data-popup-side={popupSide() ?? undefined}
      data-required={ctx.required()}
      data-valid={fieldCtx.state.valid === true}
      data-invalid={fieldCtx.state.valid === false}
      data-touched={fieldCtx.state.touched}
      data-dirty={fieldCtx.state.dirty}
      data-filled={fieldCtx.state.filled}
      data-focused={fieldCtx.state.focused}
      data-list-empty={listEmpty()}
      data-placeholder={ctx.selectionMode() !== 'none' && placeholder()}
      {...rest}
      ref={[props.ref, triggerRef, (node) => setEl(node)]}
      onMouseDown={composeHandlers(props.onMouseDown, (event) => {
        setPressed(true)
        if (!untrack(ctx.inputInsidePopup)) {
          event.preventDefault()
        }
      })}
      onMouseUp={composeHandlers(props.onMouseUp, () => {
        setPressed(false)
      })}
      onClick={composeHandlers(props.onClick, (event) => {
        buttonBehavior.handleClick(event, (ev) => {
          if (untrack(disabled) || untrack(ctx.readOnly)) {
            return
          }
          const nextOpen = !untrack(ctx.open)
          ctx.setOpen(
            nextOpen,
            createChangeEventDetails('trigger-press', ev, ev.currentTarget as Element),
          )
          const inputEl = untrack(ctx.inputElement)
          const popupEl = untrack(ctx.popupElement)
          if (
            nextOpen &&
            inputEl &&
            !untrack(ctx.inputInsidePopup) &&
            !popupEl?.contains(inputEl)
          ) {
            inputEl.focus()
          }
        })
      })}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        buttonBehavior.handleKeyDown(event)
        if (untrack(disabled) || untrack(ctx.readOnly)) {
          return
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          ctx.setOpen(true, createChangeEventDetails('list-navigation', event, event.currentTarget))
        }
      })}
      onKeyUp={composeHandlers(props.onKeyUp, (event) => {
        buttonBehavior.handleKeyUp(event)
      })}
      onFocus={composeHandlers(
        props.onFocus as JSX.EventHandlerUnion<HTMLButtonElement, FocusEvent> | undefined,
        () => {
          setFieldFocused(true)
        },
      )}
      onBlur={composeHandlers(
        props.onBlur as JSX.EventHandlerUnion<HTMLButtonElement, FocusEvent> | undefined,
        (event) => {
          setPressed(false)
          // Focus moving into the popup is not a blur of the field.
          const related = event.relatedTarget
          const positioner = untrack(ctx.positionerElement)
          if (positioner && isNode(related) && containsComposed(positioner, related)) {
            return
          }
          fieldCtx.setTouched(true)
          setFieldFocused(false)
          if (untrack(fieldCtx.validationMode) === 'onBlur') {
            void fieldCtx.validation.commit(
              untrack(ctx.selectionMode) === 'none'
                ? untrack(ctx.inputValue)
                : untrack(ctx.selectedValue),
            )
          }
        },
      )}
    />
  )
}

export namespace ComboboxTrigger {
  export type State = ComboboxTriggerState
  export type Props = ComboboxTriggerProps
}
