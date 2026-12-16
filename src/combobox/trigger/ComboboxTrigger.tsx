import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { useFieldRootContext, useSetFieldFocused } from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { compareItemEquality } from '../../internals/item-equality'
import { useLabelableContext, useLabelableId } from '../../internals/labelable-provider'
import { containsComposed, isNode } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import { createTypeahead } from '../../internals/typeahead'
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
  let currentPointerType = ''
  let ignoreNextClick = false
  let cleanupPressListeners: (() => void) | undefined
  let cleanupDragReleaseListener: (() => void) | undefined

  const clearPressListeners = () => {
    cleanupPressListeners?.()
    cleanupPressListeners = undefined
  }

  const clearDragReleaseListener = () => {
    cleanupDragReleaseListener?.()
    cleanupDragReleaseListener = undefined
  }

  onCleanup(() => {
    clearPressListeners()
    clearDragReleaseListener()
  })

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
      (ctx.inputInsidePopup() ? 0 : -1),
    type: () =>
      props.type === 'submit' || props.type === 'reset' || props.type === 'button'
        ? props.type
        : undefined,
  })

  interface TypeaheadEntry {
    value: any
    label: string
    disabled: boolean
  }

  const typeaheadEntries = (): Array<TypeaheadEntry> => {
    const sourceItems = untrack(ctx.flatItems)
    if (sourceItems.length > 0) {
      return sourceItems.map((item) => ({
        value: ctx.resolveSourceItemValue(item),
        label: ctx.stringifyValueLabel(item),
        disabled: ctx.isSourceItemDisabled(item),
      }))
    }
    return untrack(ctx.items).map((item) => {
      const val = ctx.resolveItemValue(item.value)
      return {
        value: val,
        label: item.element()?.textContent?.trim() || ctx.stringifyValueLabel(val),
        disabled: untrack(item.disabled),
      }
    })
  }

  const typeahead = createTypeahead<TypeaheadEntry>({
    items: typeaheadEntries,
    getText: (item) => item.label,
    isDisabled: (item) => item.disabled,
    getActiveIndex: () => {
      const entries = typeaheadEntries()
      const current = untrack(ctx.selectedValue)
      const eq = untrack(ctx.isItemEqualToValue)
      return entries.findIndex((entry) => compareItemEquality(entry.value, current, eq))
    },
    onMatch(item) {
      ctx.setSelectedValue(item.value, createChangeEventDetails('none'))
    },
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
    'onPointerDown',
    'onPointerEnter',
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
      role={ctx.inputInsidePopup() ? 'combobox' : buttonBehavior.role()}
      tabindex={buttonBehavior.tabIndex()}
      aria-haspopup={ctx.inputInsidePopup() ? 'dialog' : ctx.grid() ? 'grid' : 'listbox'}
      aria-expanded={ctx.open() ? 'true' : 'false'}
      aria-controls={
        ctx.open() ? (ctx.inputInsidePopup() ? ctx.popupId() : ctx.listId()) : undefined
      }
      aria-labelledby={labelable.labelId() ?? ctx.labelId()}
      aria-required={ctx.inputInsidePopup() && ctx.required() ? 'true' : undefined}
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
      onPointerDown={composeHandlers(props.onPointerDown, (event) => {
        currentPointerType = event.pointerType
      })}
      onPointerEnter={composeHandlers(props.onPointerEnter, (event) => {
        currentPointerType = event.pointerType
      })}
      onMouseDown={composeHandlers(props.onMouseDown, (event) => {
        if (untrack(disabled)) {
          return
        }
        if (event.button !== 0) {
          return
        }
        setPressed(true)
        const doc = event.currentTarget.ownerDocument
        clearPressListeners()
        const handleRelease = () => {
          setPressed(false)
          clearPressListeners()
        }
        doc.addEventListener('mouseup', handleRelease, { once: true })
        doc.addEventListener('pointerup', handleRelease, { once: true })
        doc.addEventListener('pointercancel', handleRelease, { once: true })
        cleanupPressListeners = () => {
          doc.removeEventListener('mouseup', handleRelease)
          doc.removeEventListener('pointerup', handleRelease)
          doc.removeEventListener('pointercancel', handleRelease)
        }

        if (currentPointerType !== 'touch') {
          if (!untrack(ctx.inputInsidePopup)) {
            untrack(ctx.inputElement)?.focus()
            event.preventDefault()
          }
        }

        if (untrack(ctx.readOnly)) {
          return
        }

        const wasOpen = untrack(ctx.open)
        ignoreNextClick = true
        ctx.setOpen(!wasOpen, createChangeEventDetails('trigger-press', event, event.currentTarget))

        if (!wasOpen) {
          clearDragReleaseListener()
          const handleMouseUp = (mouseEvent: MouseEvent) => {
            clearDragReleaseListener()
            const currentTrigger = untrack(ctx.triggerElement)
            if (!currentTrigger || !untrack(ctx.open)) {
              return
            }
            const target = mouseEvent.target
            const positioner = untrack(ctx.positionerElement)
            const list = untrack(ctx.listElement)
            if (
              isNode(target) &&
              (containsComposed(currentTrigger, target) ||
                (positioner && containsComposed(positioner, target)) ||
                (list && containsComposed(list, target)))
            ) {
              return
            }
            const rect = currentTrigger.getBoundingClientRect()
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
            ctx.setOpen(false, createChangeEventDetails('cancel-open', mouseEvent))
          }
          doc.addEventListener('mouseup', handleMouseUp, { once: true })
          cleanupDragReleaseListener = () => {
            doc.removeEventListener('mouseup', handleMouseUp)
          }
        }
      })}
      onMouseUp={composeHandlers(props.onMouseUp, () => {
        setPressed(false)
        clearPressListeners()
      })}
      onClick={composeHandlers(props.onClick, (event) => {
        if (ignoreNextClick) {
          ignoreNextClick = false
          return
        }
        buttonBehavior.handleClick(event, (ev) => {
          if (untrack(disabled) || untrack(ctx.readOnly)) {
            return
          }
          const nextOpen = !untrack(ctx.open)
          ctx.setOpen(
            nextOpen,
            createChangeEventDetails('trigger-press', ev, ev.currentTarget as Element),
          )
          if (nextOpen && !untrack(ctx.inputInsidePopup)) {
            untrack(ctx.inputElement)?.focus()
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
          return
        }
        if (!untrack(ctx.open) && untrack(ctx.selectionMode) === 'single') {
          if (typeahead.handleKeyDown(event)) {
            event.preventDefault()
          }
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
