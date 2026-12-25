import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, flush, omit, onCleanup, untrack } from 'solid-js'

import { findNextEnabledIndex, highlightListItemByIndex } from '../../internals/composite'
import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { useFieldRootContext, useSetFieldFocused } from '../../internals/field-root-context'
import { useLabelableContext, useLabelableId } from '../../internals/labelable-provider'
import { containsComposed, getEventTarget, isNode } from '../../internals/overlay/dom'
import { isMouseWithinBounds } from '../../internals/pointer-events'
import { createPopupTypeahead } from '../../internals/popup-typeahead'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import type { BaseUIComponentProps, NativeButtonProps, Side } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import { useSelectContext } from '../root/SelectRootContext'

// How long after opening a mouseup may commit a selection without a deliberate drag.
const SELECTED_DELAY = 400

export interface SelectTriggerState extends Record<string, unknown> {
  open: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
  placeholder: boolean
  value: unknown
  popupSide: Side
  valid: boolean | null
  touched: boolean
  dirty: boolean
  filled: boolean
  focused: boolean
}

export interface SelectTriggerProps
  extends BaseUIComponentProps<'button', SelectTriggerState>, NativeButtonProps {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * A button that opens the select popup.
 * Renders a `<button>` element.
 */
export function SelectTrigger(props: SelectTriggerProps): JSX.Element {
  const ctx = useSelectContext()
  const labelable = useLabelableContext()
  // The trigger is the labelable control, so `Field.Label`'s `for` must resolve to its id.
  const controlId = useLabelableId({ id: () => props.id ?? ctx.rootId() })
  const disabled = createMemo(() => ctx.disabled() || Boolean(props.disabled))
  const isNativeButton = () => props.nativeButton ?? true

  const state: SelectTriggerState = mergeGetterState(ctx.fieldState, {
    get open() {
      return ctx.open()
    },
    get disabled() {
      return disabled()
    },
    get readOnly() {
      return ctx.readOnly()
    },
    get required() {
      return ctx.required()
    },
    get placeholder() {
      return !ctx.hasValue()
    },
    get value() {
      return ctx.value()
    },
    get popupSide() {
      return ctx.side()
    },
  })

  const getClosedTypeaheadItems = () => {
    const registered = untrack(ctx.items)
    if (registered.length > 0) {
      return registered.map((item) => ({
        value: item.value,
        label: item.label(),
        disabled: item.disabled(),
      }))
    }
    return untrack(ctx.getFallbackTypeaheadItems)
  }

  const closedTypeahead = createPopupTypeahead({
    open: ctx.open,
    anchorElement: ctx.triggerElement,
    popupElement: ctx.positionerElement,
    selectedIndex: () => {
      const idx = getClosedTypeaheadItems().findIndex((item) => ctx.isValueSelected(item.value))
      return idx >= 0 ? idx : null
    },
    items: getClosedTypeaheadItems,
    getText: (item) => item.label,
    isDisabled: (item) => item.disabled,
    getActiveIndex: () =>
      getClosedTypeaheadItems().findIndex((item) => ctx.isValueSelected(item.value)),
    onMatch(item) {
      ctx.selectValue(item.value, createChangeEventDetails(REASONS.none))
    },
  })

  const field = useFieldRootContext()
  const setFieldFocused = useSetFieldFocused(disabled, ctx.triggerElement)
  const triggerRef = createElementSetterRef(ctx.setTriggerElement, ctx.triggerElement)

  // A mousedown on the trigger opens the popup, so pressing and dragging onto an item can select
  // it on release. The click that follows such a press must not toggle the popup again.
  let openedOnMouseDown = false
  const selectedDelayTimeout = createTimeout()
  let removeMouseUpListener: (() => void) | undefined

  function clearMouseUpListener(): void {
    removeMouseUpListener?.()
    removeMouseUpListener = undefined
  }

  onCleanup(clearMouseUpListener)

  createEffect(ctx.open, (isOpen) => {
    const selection = ctx.selection
    if (isOpen) {
      // The popup can open under the cursor. Keep mouseup selection disabled briefly so releasing
      // over the selected item or a neighbor doesn't commit an accidental selection. An item can
      // still allow an unselected mouseup sooner after a real drag over it.
      selectedDelayTimeout.start(SELECTED_DELAY, () => {
        selection.allowUnselectedMouseUp = true
        selection.allowSelectedMouseUp = true
      })
      return () => {
        selectedDelayTimeout.clear()
        clearMouseUpListener()
      }
    }
    selection.allowSelectedMouseUp = false
    selection.allowUnselectedMouseUp = false
    selection.dragY = 0
    selection.openDirection = undefined
    return undefined
  })

  function toggleOpen(event: MouseEvent): boolean {
    const details = createChangeEventDetails(
      REASONS.triggerPress,
      event,
      event.currentTarget as Element,
    )
    ctx.setOpen(!untrack(ctx.open), details)
    return !details.isCanceled
  }

  function handleMouseDown(event: MouseEvent): void {
    if (event.button !== 0 || disabled()) {
      return
    }
    const wasOpen = untrack(ctx.open)
    openedOnMouseDown = true
    const accepted = toggleOpen(event)

    if (wasOpen) {
      return
    }

    if (accepted) {
      flush()
      if (untrack(ctx.open)) {
        // Prevent the browser's native mousedown default from pulling focus back onto
        // the trigger button after SelectPopup focuses the active option, but only when
        // the popup actually opened (not when controlled open stays false).
        event.preventDefault()
      }
    }

    // Releasing outside the trigger and the popup after a press-and-drag cancels the open.
    const trigger = event.currentTarget as HTMLElement
    const doc = trigger.ownerDocument
    const handleMouseUp = (mouseEvent: MouseEvent) => {
      removeMouseUpListener = undefined
      const target = getEventTarget(mouseEvent)
      const positioner = untrack(ctx.positionerElement)
      if (
        !trigger.isConnected ||
        (isNode(target) &&
          (containsComposed(trigger, target) ||
            (positioner && containsComposed(positioner, target)))) ||
        isMouseWithinBounds(mouseEvent, trigger)
      ) {
        return
      }
      ctx.setOpen(false, createChangeEventDetails(REASONS.cancelOpen, mouseEvent))
    }
    clearMouseUpListener()
    doc.addEventListener('mouseup', handleMouseUp, { once: true })
    removeMouseUpListener = () => {
      doc.removeEventListener('mouseup', handleMouseUp)
    }
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'ref',
    'id',
    'onClick',
    'onKeyDown',
    'onFocus',
    'onBlur',
    'onPointerDown',
    'onMouseDown',
    'role',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      id={controlId()}
      type={isNativeButton() ? (props.type ?? 'button') : undefined}
      role={props.role ?? 'combobox'}
      tabindex={disabled() ? undefined : 0}
      disabled={isNativeButton() ? disabled() : undefined}
      aria-disabled={!isNativeButton() && disabled() ? 'true' : undefined}
      aria-haspopup="listbox"
      aria-expanded={ctx.open() ? 'true' : 'false'}
      aria-controls={ctx.mounted() ? ctx.listId() : undefined}
      aria-labelledby={props['aria-labelledby'] ?? labelable.labelId() ?? ctx.labelId()}
      aria-readonly={ctx.readOnly() ? 'true' : undefined}
      aria-required={ctx.required() ? 'true' : undefined}
      data-popup-open={ctx.open()}
      data-pressed={ctx.open()}
      data-disabled={disabled()}
      data-readonly={ctx.readOnly()}
      data-required={ctx.required()}
      data-placeholder={!ctx.hasValue()}
      {...rest}
      ref={[props.ref, triggerRef]}
      onMouseDown={composeHandlers(props.onMouseDown, handleMouseDown)}
      onClick={composeHandlers(props.onClick, (event) => {
        // The press that produced this click already toggled the popup on mousedown.
        if (openedOnMouseDown) {
          openedOnMouseDown = false
          return
        }
        if (disabled()) {
          return
        }
        toggleOpen(event)
      })}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        if (disabled()) {
          return
        }
        const filterCtx = ctx.filter
        if (untrack(ctx.open) && filterCtx) {
          const input = untrack(filterCtx.inputElement)
          if (input) {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              if (event.isComposing || event.keyCode === 229) {
                return
              }
              event.preventDefault()
              event.stopPropagation()
              input.focus({ preventScroll: true })
              if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) {
                return
              }
              filterCtx.setKeyboardModality(true)
              const list = untrack(ctx.items)
              const currentId = untrack(ctx.highlightedId)
              const currentIndex = list.findIndex((item) => item.id === currentId)
              const shouldWrap = Boolean(untrack(filterCtx.autoHighlight))
              const shouldSkipDisabled = untrack(ctx.skipDisabled)
              const next = findNextEnabledIndex(
                list,
                currentIndex,
                event.key === 'ArrowDown' ? 1 : -1,
                shouldWrap,
                shouldSkipDisabled,
              )
              if (next >= 0) {
                highlightListItemByIndex(list, next, {
                  onHighlight(item) {
                    ctx.setHighlightedId(item.id, REASONS.keyboard, event)
                  },
                  scrollContainer: untrack(ctx.listElement) ?? untrack(ctx.popupElement),
                  allowDisabled: !shouldSkipDisabled,
                })
              } else if (!shouldWrap) {
                ctx.setHighlightedId(undefined, REASONS.keyboard, event)
              }
              return
            }
            if (
              !event.isComposing &&
              event.keyCode !== 229 &&
              event.key.length === 1 &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.altKey &&
              event.key !== ' '
            ) {
              input.focus({ preventScroll: true })
              return
            }
          }
        }
        if (
          event.key === 'ArrowDown' ||
          event.key === 'ArrowUp' ||
          event.key === 'Enter' ||
          event.key === ' '
        ) {
          event.preventDefault()
          if (!ctx.open()) {
            const isArrow = event.key === 'ArrowDown' || event.key === 'ArrowUp'
            ctx.selection.openDirection =
              event.key === 'ArrowUp' ? 'last' : event.key === 'ArrowDown' ? 'first' : undefined
            ctx.setOpenMethod('')
            ctx.setOpen(
              true,
              createChangeEventDetails(
                isArrow ? REASONS.listNavigation : REASONS.triggerPress,
                event,
                event.currentTarget as Element,
              ),
            )
          }
          return
        }
        // Multiple mode intentionally disables closed typeahead because typing cannot
        // unambiguously toggle an item without opening the popup.
        if (!ctx.open() && !ctx.multiple() && !ctx.readOnly()) {
          closedTypeahead.handleKeyDown(event)
        }
      })}
      onPointerDown={composeHandlers(props.onPointerDown, (event) => {
        if (!untrack(ctx.open)) {
          ctx.setOpenMethod(event.pointerType)
        }
      })}
      onFocus={composeHandlers(props.onFocus, () => {
        setFieldFocused(true)
        if (!untrack(ctx.forceMounted)) {
          ctx.setForceMounted(true)
        }
      })}
      onBlur={composeHandlers(props.onBlur, (event) => {
        closedTypeahead.onBlur(event)
        // Focus moving into the popup is not a blur of the field.
        const related = event.relatedTarget
        const positioner = untrack(ctx.positionerElement)
        if (positioner && isNode(related) && containsComposed(positioner, related)) {
          return
        }
        field.setTouched(true)
        setFieldFocused(false)
        if (untrack(field.validationMode) === 'onBlur') {
          void field.validation.commit(untrack(ctx.value))
        }
      })}
    />
  )
}

export namespace SelectTrigger {
  export type Props = SelectTriggerProps
  export type State = SelectTriggerState
}
