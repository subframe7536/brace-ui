import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, flush, omit, onCleanup, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { useFieldRootContext, useSetFieldFocused } from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { compareItemEquality } from '../../internals/item-equality'
import { useLabelableContext, useLabelableId } from '../../internals/labelable-provider'
import { containsComposed, getActiveElement, isNode } from '../../internals/overlay/dom'
import { createPopupTypeahead } from '../../internals/popup-typeahead'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps, Side } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import { useListEmpty, usePopupSide } from '../utils/parts'

function isPointOnTrigger(mouseEvent: MouseEvent, triggerEl: HTMLElement): boolean {
  const target = mouseEvent.target
  if (isNode(target) && containsComposed(triggerEl, target)) {
    return true
  }
  const rect = triggerEl.getBoundingClientRect()
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    mouseEvent.clientX >= rect.left &&
    mouseEvent.clientX <= rect.right &&
    mouseEvent.clientY >= rect.top &&
    mouseEvent.clientY <= rect.bottom
  )
}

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
  // With the input inside the popup (or no external input), the trigger takes the root id and label association.
  const triggerOwnsControl = createMemo(() => ctx.inputInsidePopup() || !ctx.inputElement())
  const triggerId = (): string | JSX.RemoveAttribute =>
    triggerOwnsControl() ? (props.id ?? ctx.id()) : props.id
  useLabelableId({ id: triggerId, enabled: triggerOwnsControl })
  const fieldCtx = useFieldRootContext()

  const [el, setEl] = createSignal<HTMLElement>()
  const [pressed, setPressed] = createSignal(false)
  let currentPointerType = ''
  let activePointerId: number | null = null
  let dedupeClickForGesture = false
  let gestureToken = 0
  let cleanupGestureListeners: (() => void) | undefined
  let clearDedupeTimer: ReturnType<typeof setTimeout> | undefined

  const clearDedupeResetTimer = () => {
    if (clearDedupeTimer !== undefined) {
      clearTimeout(clearDedupeTimer)
      clearDedupeTimer = undefined
    }
  }

  const clearGestureListeners = () => {
    cleanupGestureListeners?.()
    cleanupGestureListeners = undefined
  }

  const endPointerGesture = (clearClickDedupe: boolean) => {
    clearGestureListeners()
    clearDedupeResetTimer()
    activePointerId = null
    setPressed(false)
    ctx.setTriggerDragActive(false)
    if (clearClickDedupe) {
      dedupeClickForGesture = false
    }
  }

  onCleanup(() => {
    clearGestureListeners()
    clearDedupeResetTimer()
    activePointerId = null
    dedupeClickForGesture = false
    ctx.setTriggerDragActive(false)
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
      (ctx.inputElement() && !ctx.inputInsidePopup() ? -1 : 0),
    type: () =>
      props.type === 'submit' || props.type === 'reset' || props.type === 'button'
        ? props.type
        : undefined,
  })

  interface TypeaheadEntry {
    value: any
    label: string
    isDisabled: () => boolean
  }

  const typeaheadEntries = createMemo<Array<TypeaheadEntry>>(() => {
    const sourceItems = ctx.flatItems()
    if (sourceItems.length > 0) {
      return sourceItems.map((item) => ({
        value: untrack(() => ctx.resolveSourceItemValue(item)),
        label: ctx.stringifyValueLabel(item),
        isDisabled: () => untrack(() => ctx.isSourceItemDisabled(item)),
      }))
    }
    return ctx.items().map((item) => {
      const val = untrack(() => ctx.resolveItemValue(item.value))
      return {
        value: val,
        label: untrack(item.element)?.textContent?.trim() || ctx.stringifyValueLabel(val),
        isDisabled: () => untrack(item.disabled),
      }
    })
  })

  const getSelectedEntryIndex = () => {
    const entries = typeaheadEntries()
    const current = untrack(ctx.selectedValue)
    const eq = untrack(ctx.isItemEqualToValue)
    return entries.findIndex((entry) => compareItemEquality(entry.value, current, eq))
  }

  const typeahead = createPopupTypeahead<TypeaheadEntry>({
    open: ctx.open,
    anchorElement: ctx.triggerElement,
    popupElement: ctx.positionerElement,
    selectedIndex: () => {
      const idx = getSelectedEntryIndex()
      return idx >= 0 ? idx : null
    },
    items: typeaheadEntries,
    getText: (item) => item.label,
    isDisabled: (item) => item.isDisabled(),
    getActiveIndex: getSelectedEntryIndex,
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
        if (!event.isPrimary) {
          return
        }
        currentPointerType = event.pointerType
        activePointerId = event.pointerId
      })}
      onPointerEnter={composeHandlers(props.onPointerEnter, (event) => {
        if (!event.isPrimary) {
          return
        }
        currentPointerType = event.pointerType
      })}
      onMouseDown={composeHandlers(props.onMouseDown, (event) => {
        if (untrack(disabled)) {
          return
        }
        if (event.button !== 0) {
          return
        }
        const owningPointerId = activePointerId
        endPointerGesture(true)
        setPressed(true)
        const doc = event.currentTarget.ownerDocument
        const token = ++gestureToken

        if (currentPointerType !== 'touch') {
          const externalInput = !untrack(ctx.inputInsidePopup)
            ? untrack(ctx.inputElement)
            : undefined
          if (externalInput) {
            externalInput.focus()
            event.preventDefault()
          }
        }

        // Defer open/close to onClick when a user onClick handler is attached so
        // event.preventBaseUIHandler() on onClick cannot be bypassed by mousedown opening.
        const deferToClick = props.onClick !== undefined
        let openedForDrag = false

        if (!untrack(ctx.readOnly) && !deferToClick) {
          const wasOpen = untrack(ctx.open)
          dedupeClickForGesture = true
          const details = createChangeEventDetails('trigger-press', event, event.currentTarget)
          ctx.setOpen(!wasOpen, details)

          if (!wasOpen && !details.isCanceled) {
            flush()
            if (untrack(ctx.open)) {
              openedForDrag = true
              ctx.setTriggerDragActive(true)
              const popupEl = untrack(ctx.popupElement)
              const popupRoot = popupEl?.getRootNode()
              const popupRootActive =
                popupRoot && 'activeElement' in popupRoot
                  ? ((popupRoot as { activeElement?: Element | null }).activeElement ?? null)
                  : null
              const docActive = getActiveElement(popupEl?.ownerDocument ?? doc)
              const popupHasFocus = Boolean(
                popupEl &&
                ((popupRootActive && containsComposed(popupEl, popupRootActive)) ||
                  (docActive && containsComposed(popupEl, docActive))),
              )
              if (
                popupHasFocus ||
                (currentPointerType !== 'touch' && untrack(ctx.inputInsidePopup))
              ) {
                // Prevent native mousedown focus from pulling focus back from the popup or nested input to trigger.
                event.preventDefault()
              }
            }
          }
        }

        const handleMouseUp = (mouseEvent: MouseEvent) => {
          if (mouseEvent.button !== 0 || gestureToken !== token) {
            return
          }
          const currentTrigger = untrack(ctx.triggerElement)
          const releasedOnTrigger = currentTrigger
            ? isPointOnTrigger(mouseEvent, currentTrigger)
            : false
          endPointerGesture(!releasedOnTrigger)

          if (releasedOnTrigger && dedupeClickForGesture) {
            clearDedupeResetTimer()
            clearDedupeTimer = setTimeout(() => {
              clearDedupeTimer = undefined
              if (gestureToken === token) {
                dedupeClickForGesture = false
              }
            }, 0)
          }

          if (!openedForDrag || !currentTrigger || !untrack(ctx.open)) {
            return
          }
          const target = mouseEvent.target
          const positioner = untrack(ctx.positionerElement)
          const list = untrack(ctx.listElement)
          if (
            releasedOnTrigger ||
            (isNode(target) &&
              ((positioner && containsComposed(positioner, target)) ||
                (list && containsComposed(list, target))))
          ) {
            return
          }
          ctx.setOpen(false, createChangeEventDetails('cancel-open', mouseEvent))
        }

        const handlePointerCancel = (pointerEvent: PointerEvent) => {
          if (gestureToken !== token) {
            return
          }
          if (owningPointerId !== null && pointerEvent.pointerId !== owningPointerId) {
            return
          }
          endPointerGesture(true)
        }

        const handleWindowBlur = () => {
          if (gestureToken !== token) {
            return
          }
          endPointerGesture(true)
        }

        const win = doc.defaultView
        doc.addEventListener('mouseup', handleMouseUp)
        doc.addEventListener('pointercancel', handlePointerCancel)
        win?.addEventListener('blur', handleWindowBlur)
        cleanupGestureListeners = () => {
          doc.removeEventListener('mouseup', handleMouseUp)
          doc.removeEventListener('pointercancel', handlePointerCancel)
          win?.removeEventListener('blur', handleWindowBlur)
        }
      })}
      onMouseUp={composeHandlers(props.onMouseUp, () => {
        setPressed(false)
      })}
      onClick={composeHandlers(props.onClick, (event) => {
        if (dedupeClickForGesture && event.detail > 0) {
          dedupeClickForGesture = false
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
        dedupeClickForGesture = false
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
          typeahead.onBlur(event)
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
