import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { createElementRegistrationRef, invokeRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { useFieldRootContext, useSetFieldFocused } from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { stringifyAsLabel } from '../../internals/item-equality'
import { useLabelableContext, useLabelableId } from '../../internals/labelable-provider'
import { createImeEscapeGuard } from '../../internals/overlay/dismissal'
import { isAndroidPlatform } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Side } from '../../internals/types'
import { createId, mergeGetterState } from '../../internals/utils'
import { useComboboxChipsContext } from '../chips/ComboboxChipsContext'
import { useComboboxPopupPresence } from '../popup/ComboboxPopup'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import { attachComboboxDismissElement } from '../utils/ComboboxInternalDismissButton'
import {
  clickHighlightedItem,
  getChipNavigationKeys,
  useListEmpty,
  usePopupSide,
} from '../utils/parts'

export interface ComboboxInputState extends FieldRootState, Record<string, unknown> {
  /**
   * Whether the corresponding popup is open.
   */
  open: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the component should ignore user edits.
   */
  readOnly: boolean
  /**
   * Indicates which side the corresponding popup is positioned relative to its anchor.
   */
  popupSide: Side | null
  /**
   * Present when the corresponding items list is empty.
   */
  listEmpty: boolean
  /**
   * Whether the component is required.
   */
  required: boolean
}

export interface ComboboxInputProps extends BaseUIComponentProps<'input', ComboboxInputState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * A text input to search for items in the list.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxInput(props: ComboboxInputProps): JSX.Element {
  const ctx = useComboboxRootContext()
  const labelable = useLabelableContext()
  const isInsidePopupContext = useComboboxPopupPresence()
  const insidePopup = createMemo(() => isInsidePopupContext || ctx.inputInsidePopup())
  const ownsFormValue = createMemo(() => ctx.selectionMode() === 'none' && !insidePopup())
  // An input inside the popup leaves the root id (and the label association) to the trigger.
  const fallbackInputId = createId(undefined, 'combobox-input')
  const inputId = (): string | JSX.RemoveAttribute =>
    props.id ?? (insidePopup() ? fallbackInputId() : ctx.id())
  useLabelableId({ id: inputId, enabled: () => !insidePopup() })
  const fieldCtx = useFieldRootContext()
  const chipsCtx = useComboboxChipsContext()
  const direction = useDirection()

  const [inputRef, el] = createElementRegistrationRef<HTMLInputElement>((node) => {
    const guard = createImeEscapeGuard(node.ownerDocument ?? document)
    imeGuard = guard
    return () => {
      guard.dispose()
      if (imeGuard === guard) {
        imeGuard = null
      }
    }
  })
  const [domSyncTick, setDomSyncTick] = createSignal(0)

  createEffect(domSyncTick, (tick) => {
    if (tick === 0) {
      return
    }
    const target = untrack(el)
    if (!target) {
      return
    }
    const synced = untrack(() => props.value ?? ctx.inputValue())
    if (synced !== undefined && target.value !== String(synced)) {
      target.value = String(synced)
    }
  })
  const [pressed, setPressed] = createSignal(false)
  const [composingValue, setComposingValue] = createSignal<string | null>(null)
  let isComposing = false
  let isAndroidComposing = false
  let androidCompositionLastNotified: string | null = null
  let androidPendingPostCommit: {
    committedValue: string
    lastNotifiedValue: string | null
    sameTickActive: boolean
    token: number
  } | null = null
  let androidPendingCommitToken = 0
  let imeGuard: ReturnType<typeof createImeEscapeGuard> | null = null

  function isAndroidComboboxComposition(): boolean {
    return isAndroidPlatform() && untrack(ctx.selectionMode) !== 'none'
  }

  function armAndroidPostCommitGuard(value: string, lastNotifiedValue: string | null = null) {
    const token = ++androidPendingCommitToken
    androidPendingPostCommit = {
      committedValue: value,
      lastNotifiedValue,
      sameTickActive: true,
      token,
    }
    queueMicrotask(() => {
      if (androidPendingPostCommit?.token === token) {
        androidPendingPostCommit.sameTickActive = false
      }
    })
  }

  function clearAndroidPostCommitGuard() {
    androidPendingPostCommit = null
    androidPendingCommitToken += 1
  }

  const disabled = createMemo(() => ctx.disabled() || Boolean(props.disabled))
  const readOnly = createMemo(() => ctx.readOnly() || Boolean(props.readonly))
  const required = createMemo(() => ctx.required() || Boolean(props.required))
  const popupSide = createMemo(() => usePopupSide(ctx))
  const listEmpty = createMemo(() => useListEmpty())

  const setFieldFocused = useSetFieldFocused(disabled, el, (focused) => {
    ctx.setInputFocused(focused)
  })

  createEffect(
    () => [el(), ctx.popupElement()] as const,
    ([node, popup]) => {
      if (node) {
        const inPopup = isInsidePopupContext || Boolean(popup && popup.contains(node))
        ctx.setInputInsidePopup(inPopup)
      }
      ctx.setInputElement(node)
      return () => {
        if (untrack(ctx.inputElement) === node) {
          ctx.setInputElement(undefined)
        }
      }
    },
  )

  // IME escape guard lifecycle is managed by `inputRef` above.

  function commitInput(nextValue: string, nativeEvent: Event) {
    if (untrack(disabled) || untrack(readOnly)) {
      return
    }
    // Autofill may omit `inputType` (Chrome, a plain `Event`) or report `insertReplacementText`
    // (Firefox). It updates the value but must not open the popup as if the user had typed.
    const inputType = 'inputType' in nativeEvent ? (nativeEvent as InputEvent).inputType : undefined
    const autofillLike =
      nativeEvent.type === 'input' &&
      (inputType === undefined || inputType === 'insertReplacementText')
    const shouldOpenOnInput = !autofillLike || isComposing || isAndroidComposing
    const reason = nextValue === '' ? 'input-clear' : 'input-change'
    const details = createChangeEventDetails(reason, nativeEvent)
    ctx.setInputValue(nextValue, details)

    if (!details.isCanceled) {
      if (nextValue === '' && untrack(ctx.selectionMode) === 'single') {
        ctx.setSelectedValue(null, createChangeEventDetails('input-clear', nativeEvent))
      }
      if (shouldOpenOnInput && !untrack(ctx.open) && !untrack(ctx.inline)) {
        ctx.setOpen(true, createChangeEventDetails(reason, nativeEvent, untrack(el)))
      }
    }
  }

  const state: ComboboxInputState = mergeGetterState(fieldCtx.state, {
    get open() {
      return ctx.open()
    },
    get disabled() {
      return disabled()
    },
    get readOnly() {
      return readOnly()
    },
    get popupSide() {
      return popupSide()
    },
    get listEmpty() {
      return listEmpty()
    },
    get required() {
      return required()
    },
  })

  const rest = omit(
    props,
    'ref',
    'disabled',
    'readonly',
    'required',
    'id',
    'value',
    'name',
    'form',
    'autocomplete',
    'aria-invalid',
    'aria-describedby',
    'onInput',
    'onChange',
    'onCompositionStart',
    'onCompositionEnd',
    'onKeyDown',
    'onPointerDown',
    'onPointerUp',
    'onClick',
    'onFocus',
    'onBlur',
  )

  const ariaInvalid = () => {
    const vp = fieldCtx.validation.getValidationProps(disabled(), {
      'aria-invalid': props['aria-invalid'],
    })
    return vp['aria-invalid'] as JSX.InputHTMLAttributes<HTMLInputElement>['aria-invalid']
  }

  const ariaDescribedBy = () => {
    const vp = fieldCtx.validation.getValidationProps(disabled(), {
      'aria-describedby': props['aria-describedby'],
    })
    return vp['aria-describedby']
  }

  // Mirrors upstream's focus-trapping condition: an input outside the popup, or a modal combobox.
  const showDismissButton = (): boolean => ctx.open() && (!ctx.inputInsidePopup() || ctx.modal())

  // Insert the preceding dismiss button via parentNode.insertBefore rather than a [Show, Render]
  // fragment array; toggling a preceding Show in a Solid fragment causes WebKit to lose input focus
  // when the sibling <input> is reconciled/re-inserted.
  createEffect(
    () => ({ show: showDismissButton(), node: el() }),
    ({ show, node }) => {
      if (!show || !node) {
        return
      }
      return attachComboboxDismissElement(node, ctx)
    },
  )

  let defaultValueInitialized = false
  createEffect(
    () => el(),
    (node) => {
      if (!node || defaultValueInitialized) {
        return
      }
      defaultValueInitialized = true
      const initial = String(untrack(() => props.value ?? ctx.inputValue()) ?? '')
      if (initial !== '') {
        node.defaultValue = initial
      }
    },
  )

  return (
    <Render
      defaultTag="input"
      state={state}
      id={inputId()}
      type={props.type ?? 'text'}
      role="combobox"
      autocomplete={
        props.autocomplete ?? (ownsFormValue() ? (ctx.formAutoComplete() ?? 'off') : 'off')
      }
      spellcheck={false}
      autocorrect="off"
      autocapitalize="none"
      aria-autocomplete={ctx.autoComplete()}
      aria-expanded={ctx.open() ? 'true' : 'false'}
      aria-controls={ctx.open() ? ctx.listId() : undefined}
      aria-activedescendant={ctx.open() ? ctx.highlightedId() : undefined}
      aria-haspopup={ctx.grid() ? 'grid' : 'listbox'}
      aria-labelledby={labelable.labelId() ?? ctx.labelId()}
      aria-readonly={readOnly() ? 'true' : undefined}
      aria-required={required() ? 'true' : undefined}
      aria-invalid={ariaInvalid()}
      aria-describedby={ariaDescribedBy()}
      disabled={disabled()}
      readonly={readOnly()}
      required={ownsFormValue() ? required() : Boolean(props.required)}
      name={ownsFormValue() ? (props.name ?? ctx.name()) : props.name}
      form={ownsFormValue() ? (props.form ?? ctx.form()) : props.form}
      value={composingValue() ?? props.value ?? ctx.inputValue()}
      data-popup-open={ctx.open()}
      data-pressed={pressed()}
      data-disabled={disabled()}
      data-readonly={readOnly()}
      data-popup-side={popupSide() ?? undefined}
      data-required={required()}
      data-valid={fieldCtx.state.valid === true}
      data-invalid={fieldCtx.state.valid === false}
      data-touched={fieldCtx.state.touched}
      data-dirty={fieldCtx.state.dirty}
      data-filled={fieldCtx.state.filled}
      data-focused={ctx.inputFocused() || fieldCtx.state.focused}
      data-list-empty={listEmpty()}
      {...rest}
      ref={[(node: HTMLInputElement) => invokeRef(props.ref, node), inputRef]}
      onCompositionStart={composeHandlers(props.onCompositionStart, (event) => {
        clearAndroidPostCommitGuard()
        if (isAndroidComboboxComposition()) {
          isAndroidComposing = true
          androidCompositionLastNotified = event.currentTarget.value
          return
        }
        isComposing = true
        setComposingValue(event.currentTarget.value)
      })}
      onCompositionEnd={composeHandlers(props.onCompositionEnd, (event) => {
        if (isAndroidComposing) {
          isAndroidComposing = false
          const lastNotified = androidCompositionLastNotified
          androidCompositionLastNotified = null
          const nextValue = event.currentTarget.value
          const syncedValue = String(untrack(() => props.value ?? ctx.inputValue()) ?? '')
          const shouldCommit = nextValue !== lastNotified && nextValue !== syncedValue
          armAndroidPostCommitGuard(nextValue, shouldCommit ? nextValue : lastNotified)
          if (shouldCommit) {
            commitInput(nextValue, event)
          }
          setDomSyncTick((t) => t + 1)
          return
        }
        if (!isComposing) {
          return
        }
        isComposing = false
        setComposingValue(null)
        commitInput(event.currentTarget.value, event)
      })}
      onInput={composeHandlers(
        props.onInput as JSX.EventHandlerUnion<HTMLInputElement, InputEvent> | undefined,
        (event) => {
          if (isComposing) {
            setComposingValue(event.currentTarget.value)
            return
          }
          const nextValue = event.currentTarget.value
          if (androidPendingPostCommit !== null) {
            const pending = androidPendingPostCommit
            clearAndroidPostCommitGuard()
            const inputType = 'inputType' in event ? event.inputType : undefined
            const isCompositionInput =
              inputType === 'insertCompositionText' || inputType === 'insertFromComposition'
            const isExplicitNormalInput =
              typeof inputType === 'string' && inputType !== '' && !isCompositionInput
            if (!isExplicitNormalInput && (isCompositionInput || pending.sameTickActive)) {
              const syncedValue = String(untrack(() => props.value ?? ctx.inputValue()) ?? '')
              if (
                nextValue === pending.committedValue ||
                nextValue === pending.lastNotifiedValue ||
                nextValue === syncedValue
              ) {
                setDomSyncTick((t) => t + 1)
                return
              }
            }
          }
          if (isAndroidComposing) {
            const currentValue = String(untrack(() => props.value ?? ctx.inputValue()) ?? '')
            if (
              nextValue === androidCompositionLastNotified ||
              (nextValue === '' && currentValue === '')
            ) {
              setDomSyncTick((t) => t + 1)
              return
            }
            androidCompositionLastNotified = nextValue
          }
          commitInput(nextValue, event)
          setDomSyncTick((t) => t + 1)
        },
      )}
      onChange={composeHandlers(
        props.onChange as JSX.EventHandlerUnion<HTMLInputElement, Event> | undefined,
        (event) => {
          const input = event.currentTarget
          if (
            !input.isConnected ||
            untrack(ctx.inputElement) !== input ||
            (untrack(ctx.inputInsidePopup) && !untrack(ctx.open) && !untrack(ctx.inline))
          ) {
            return
          }
          if (isComposing) {
            setComposingValue(input.value)
            return
          }
          if (
            androidPendingPostCommit !== null &&
            androidPendingPostCommit.sameTickActive &&
            (input.value === androidPendingPostCommit.committedValue ||
              input.value === androidPendingPostCommit.lastNotifiedValue)
          ) {
            return
          }
          if (input.value !== untrack(ctx.inputValue)) {
            commitInput(input.value, event)
          }
        },
      )}
      onPointerDown={composeHandlers(props.onPointerDown, () => {
        setPressed(true)
      })}
      onPointerUp={composeHandlers(props.onPointerUp, () => {
        setPressed(false)
      })}
      onClick={composeHandlers(props.onClick, (event) => {
        if (untrack(disabled) || untrack(readOnly)) {
          return
        }
        if (untrack(ctx.openOnInputClick) && !untrack(ctx.open)) {
          ctx.setOpen(true, createChangeEventDetails('input-press', event, event.currentTarget))
        }
      })}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        if (untrack(disabled)) {
          return
        }
        if (event.isComposing || isComposing) {
          if (event.key === 'Escape') {
            event.stopPropagation()
          }
          return
        }
        // Ignore Enter or Escape firing immediately after compositionend (IME),
        // sharing the same ownerDocument guard window as nested overlays.
        if ((event.key === 'Enter' || event.key === 'Escape') && imeGuard?.isImeEscape(event)) {
          if (event.key === 'Enter') {
            event.preventDefault()
          } else {
            event.stopPropagation()
          }
          return
        }
        if (event.keyCode === 229) {
          return
        }
        clearAndroidPostCommitGuard()

        if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) {
          return
        }

        const isOpen = untrack(ctx.open)

        if (event.key === 'ArrowDown') {
          event.preventDefault()
          if (!isOpen) {
            ctx.setOpen(
              true,
              createChangeEventDetails('list-navigation', event, event.currentTarget),
            )
          } else {
            ctx.navigateList(untrack(ctx.grid) ? 'down' : 'next', event)
          }
          return
        }

        if (event.key === 'ArrowUp') {
          event.preventDefault()
          if (!isOpen) {
            ctx.setOpen(
              true,
              createChangeEventDetails('list-navigation', event, event.currentTarget),
            )
          } else {
            ctx.navigateList(untrack(ctx.grid) ? 'up' : 'prev', event)
          }
          return
        }

        if (
          untrack(ctx.grid) &&
          isOpen &&
          (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
        ) {
          const inputEl = event.currentTarget
          const isRtl = direction() === 'rtl'
          const selStart = inputEl.selectionStart ?? 0
          const selEnd = inputEl.selectionEnd ?? 0
          const valLen = inputEl.value.length

          // Keep chip navigation ahead of grid cell navigation at the start of the input.
          if (chipsCtx && untrack(ctx.multiple) && !untrack(readOnly)) {
            const [previousChipKey] = getChipNavigationKeys(direction())
            const atStart = selStart === 0 && selEnd === 0
            const chips = chipsCtx.getChips()
            if (event.key === previousChipKey && atStart && chips.length > 0) {
              event.preventDefault()
              chips.at(-1)?.focus()
              return
            }
          }

          // Preserve native Left/Right caret movement before any grid cell is highlighted.
          if (untrack(ctx.activeIndex) === null) {
            return
          }

          // Keep text caret movement ahead of grid cell navigation while the caret can move.
          if (selStart !== selEnd) {
            return
          }
          const isForwardKey = isRtl ? event.key === 'ArrowLeft' : event.key === 'ArrowRight'
          if (isForwardKey) {
            if (selEnd < valLen) {
              return
            }
            event.preventDefault()
            ctx.navigateList('next', event)
            return
          }
          if (selStart > 0) {
            return
          }
          event.preventDefault()
          ctx.navigateList('prev', event)
          return
        }

        // Space types into a non-empty input, and otherwise selects the highlighted item.
        if (event.key === ' ' && isOpen && event.currentTarget.value === '') {
          event.preventDefault()
          event.stopPropagation()
          const activeIdx = untrack(ctx.activeIndex)
          if (activeIdx !== undefined && activeIdx !== null) {
            clickHighlightedItem(ctx, activeIdx, event)
          }
          return
        }

        if (event.key === 'Enter') {
          if (isOpen) {
            const activeIdx = untrack(ctx.activeIndex)
            if (activeIdx !== undefined && activeIdx !== null) {
              event.preventDefault()
              event.stopPropagation()
              clickHighlightedItem(ctx, activeIdx, event)
            } else if (!untrack(ctx.inline)) {
              // Allow form submission when no item is highlighted.
              ctx.setOpen(false, createChangeEventDetails('none', event, event.currentTarget))
            }
          }
          return
        }

        if (event.key === 'Escape') {
          if (isOpen && !untrack(ctx.inline)) {
            const details = createChangeEventDetails('escape-key', event, event.currentTarget)
            ctx.setOpen(false, details)
            if (!details.isCanceled && !details.isPropagationAllowed) {
              event.stopPropagation()
            }
          } else if (!isOpen && !untrack(ctx.inline) && !untrack(readOnly)) {
            const mode = untrack(ctx.selectionMode)
            const currentSelected = untrack(ctx.selectedValue)
            const isClear =
              mode === 'none'
                ? untrack(ctx.inputValue) === ''
                : mode === 'multiple' && Array.isArray(currentSelected)
                  ? currentSelected.length === 0
                  : currentSelected === null && untrack(ctx.inputValue) === ''
            const details = createChangeEventDetails('escape-key', event)
            ctx.setInputValue('', details)
            if (mode !== 'none') {
              ctx.setSelectedValue(mode === 'multiple' ? [] : null, details)
            }
            if (!isClear && !details.isPropagationAllowed) {
              event.stopPropagation()
            }
          }
          return
        }

        if (event.key === 'Home' || event.key === 'End') {
          const inputEl = event.currentTarget
          if (
            inputEl.type !== 'text' &&
            inputEl.type !== 'search' &&
            inputEl.type !== 'url' &&
            inputEl.type !== 'tel' &&
            inputEl.type !== 'password'
          ) {
            return
          }
          event.preventDefault()
          event.stopPropagation()
          const scrollAmount = inputEl.scrollWidth - inputEl.clientWidth
          const isRtl = direction() === 'rtl'
          const isGecko =
            typeof navigator !== 'undefined' &&
            /Gecko\//i.test(navigator.userAgent) &&
            !/like Gecko/i.test(navigator.userAgent)
          if (event.key === 'Home') {
            const cursor = isGecko && isRtl ? inputEl.value.length : 0
            inputEl.setSelectionRange(cursor, cursor)
            inputEl.scrollLeft = 0
          } else {
            const cursor = isGecko && isRtl ? 0 : inputEl.value.length
            inputEl.setSelectionRange(cursor, cursor)
            inputEl.scrollLeft = isRtl ? -scrollAmount : scrollAmount
          }
          return
        }

        // Chip navigation from input when multiple & chips are rendered
        if (chipsCtx && untrack(ctx.multiple) && !untrack(readOnly)) {
          const [previousChipKey] = getChipNavigationKeys(direction())
          const inputEl = event.currentTarget
          const atStart = inputEl.selectionStart === 0 && inputEl.selectionEnd === 0
          const chips = chipsCtx.getChips()

          if (event.key === previousChipKey && atStart && chips.length > 0) {
            event.preventDefault()
            chips.at(-1)?.focus()
            return
          }

          if (event.key === 'Backspace' && inputEl.value === '' && chips.length > 0) {
            const currentSelected = untrack(ctx.selectedValue)
            if (Array.isArray(currentSelected) && currentSelected.length > 0) {
              event.preventDefault()
              ctx.setSelectedValue(
                currentSelected.slice(0, -1),
                createChangeEventDetails('none', event),
              )
            }
          }
        }
      })}
      onFocus={composeHandlers(
        props.onFocus as JSX.EventHandlerUnion<HTMLInputElement, FocusEvent> | undefined,
        () => {
          setFieldFocused(true)
        },
      )}
      onBlur={composeHandlers(
        props.onBlur as JSX.EventHandlerUnion<HTMLInputElement, FocusEvent> | undefined,
        (event) => {
          clearAndroidPostCommitGuard()
          setPressed(false)
          setFieldFocused(false)
          fieldCtx.setTouched(true)

          const relatedTarget = event.relatedTarget as Node | null
          // Switching to another window or app blurs the input without moving focus anywhere on
          // the page. Like upstream, which only closes when focus lands on another element, keep
          // the popup and query as they are so they are still there when the user returns.
          const input = event.currentTarget
          const commitBlurValidation = () => {
            if (fieldCtx.validationMode() === 'onBlur') {
              void fieldCtx.validation.commit(
                untrack(ctx.selectionMode) === 'none'
                  ? untrack(ctx.inputValue)
                  : untrack(ctx.selectedValue),
              )
            }
          }
          if (relatedTarget === null && !input.ownerDocument.hasFocus()) {
            commitBlurValidation()
            return
          }

          const popup = untrack(ctx.popupElement)
          const clearEl = untrack(ctx.clearElement)
          const triggerEl = untrack(ctx.triggerElement)
          const insidePopup = Boolean(
            relatedTarget &&
            (popup?.contains(relatedTarget) ||
              clearEl?.contains(relatedTarget) ||
              triggerEl?.contains(relatedTarget)),
          )

          if (!input.isConnected || untrack(ctx.inputElement) !== input) {
            return
          }

          if (!insidePopup) {
            const closedNested =
              untrack(ctx.inputInsidePopup) && !untrack(ctx.open) && !untrack(ctx.inline)
            if (closedNested) {
              commitBlurValidation()
              return
            }
            if (relatedTarget === null && untrack(ctx.inputInsidePopup)) {
              const blurEvent = event
              queueMicrotask(() => {
                if (!untrack(ctx.open) || untrack(ctx.inline)) {
                  return
                }
                const currentInput = untrack(ctx.inputElement)
                const currentPopup = untrack(ctx.popupElement)
                const activeEl = input.ownerDocument.activeElement
                if (
                  !input.isConnected ||
                  (currentInput && currentInput !== input) ||
                  (currentPopup && activeEl && currentPopup.contains(activeEl))
                ) {
                  return
                }
                ctx.setOpen(false, createChangeEventDetails('focus-out', blurEvent, input))
              })
              commitBlurValidation()
              return
            }
            if (untrack(ctx.open) && !untrack(ctx.inline)) {
              ctx.setOpen(false, createChangeEventDetails('focus-out', event, event.currentTarget))
            }
            if (untrack(ctx.selectionMode) === 'single' && untrack(ctx.resetInputOnBlur)) {
              const sel = untrack(ctx.selectedValue)
              const expectedLabel =
                sel !== undefined && sel !== null
                  ? stringifyAsLabel(sel, untrack(ctx.itemToStringLabel))
                  : ''
              if (untrack(ctx.inputValue) !== expectedLabel) {
                ctx.setInputValue(expectedLabel, createChangeEventDetails('none', event))
              }
            }
            commitBlurValidation()
          }
        },
      )}
    />
  )
}

export namespace ComboboxInput {
  export type State = ComboboxInputState
  export type Props = ComboboxInputProps
}
