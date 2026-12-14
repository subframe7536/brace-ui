import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { invokeRef } from '../../internals/element-ref'
import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import { invokeHandlers } from '../../internals/events'
import { useSetFieldFocused } from '../../internals/field-root-context'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import { OTP_INPUT_PASTE_REASON } from '../root/OTPFieldRoot'
import type { OTPFieldRootState } from '../root/OTPFieldRoot'
import { useOTPFieldRootContext } from '../root/OTPFieldRootContext'
import type { OTPFieldSlotItem } from '../root/OTPFieldRootContext'
import { isAndroidPlatform, removeOTPCharacter } from '../utils/otp'

export interface OTPFieldInputState extends Omit<OTPFieldRootState, 'filled' | 'value'> {
  /**
   * Whether this input contains a character.
   */
  filled: boolean
  /**
   * The input index.
   */
  index: number
  /**
   * The character rendered in this slot.
   */
  value: string
}

export interface OTPFieldInputProps extends BaseUIComponentProps<'input', OTPFieldInputState> {}

/**
 * An individual OTP character input.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI OTP Field](https://base-ui.com/react/components/otp-field)
 */
export function OTPFieldInput(props: OTPFieldInputProps): JSX.Element {
  const root = useOTPFieldRootContext()
  const direction = useDirection()

  const [inputElement, setInputElement] = createSignal<HTMLInputElement | null>(null)

  const slotItem: OTPFieldSlotItem = {
    element: () => inputElement() ?? undefined,
  }

  createEffect(
    () => inputElement(),
    (el) => {
      if (!el) {
        return
      }
      return root.registerInput(slotItem)
    },
  )

  let defaultValueInitialized = false
  createEffect(
    () => ({ el: inputElement(), idx: root.getInputIndex(slotItem) }),
    ({ el, idx }) => {
      if (!el || idx < 0 || defaultValueInitialized) {
        return
      }
      defaultValueInitialized = true
      el.defaultValue = untrack(() => root.state.value)[idx] ?? ''
    },
  )

  const initialIndex = root.allocateSlotIndex()
  const index = createMemo<number>(() => {
    const idx = root.getInputIndex(slotItem)
    return idx >= 0 ? idx : initialIndex
  })

  const setFocused = useSetFieldFocused(() => root.state.disabled, inputElement, root.setFocused)

  // While an IME composition is active, Safari exposes the in-progress text through `input`/`change`
  // as an accumulating string (`d`, then `dd`, then `ddd`). Committing those intermediate values
  // would treat them as bulk input and fill too many slots, so the text is only buffered here
  // and committed once on `compositionend`.
  const [composingValue, setComposingValue] = createSignal<string | null>(null)

  const slotValue = createMemo<string>(() => root.state.value[index()] ?? '')
  const displayedValue = (): string => composingValue() ?? slotValue()
  const inputState: OTPFieldInputState = mergeGetterState(root.state, {
    get value() {
      return slotValue()
    },
    get index() {
      return index()
    },
    get filled() {
      return slotValue() !== ''
    },
  })

  const ariaLabel = (): string | JSX.RemoveAttribute =>
    index() === 0 && inheritedLabel() ? undefined : props['aria-label']
  const inheritedLabel = (): string | JSX.RemoveAttribute =>
    (props['aria-labelledby'] || undefined) ?? root.inputAriaLabelledBy()

  // Keep DOM input value synchronized with displayedValue (including when invalid chars are rejected
  // or a change is canceled).
  createEffect(
    () => [displayedValue(), inputElement()] as const,
    ([val, el]) => {
      if (el && el.value !== val) {
        el.value = val
      }
    },
  )

  let lastHandledInputEvent: Event | null = null

  function commitValue(
    rawValue: string,
    reason: typeof REASONS.inputChange | typeof OTP_INPUT_PASTE_REASON,
    event: Event & { currentTarget: HTMLInputElement },
  ): void {
    const currentLength = untrack(root.length)
    const currentValue = untrack(() => root.state.value)
    const currentIndex = untrack(index)
    const currentSlotValue = untrack(slotValue)

    const [nextDigits, nextValue, didRejectCharacters, invalidReasons] = root.normalizeInput(
      rawValue,
      currentIndex,
    )

    if (didRejectCharacters) {
      root.reportValueInvalid(rawValue, createGenericEventDetails(reason, event, invalidReasons))
    }

    if (nextDigits === '') {
      // Typed input edits the slot in place: clear it, or restore its character when every
      // typed character was rejected. An empty or fully rejected paste changes nothing.
      if (reason === REASONS.inputChange) {
        if (rawValue === '') {
          const committed = root.setValue(
            removeOTPCharacter(currentValue, currentIndex),
            createChangeEventDetails(REASONS.inputClear, event),
          )
          if ((committed === undefined || committed === null) && currentSlotValue !== '') {
            event.currentTarget.value = currentSlotValue
          }
        } else if (currentSlotValue !== '') {
          event.currentTarget.value = currentSlotValue
          event.currentTarget.select()
        } else {
          event.currentTarget.value = ''
        }
      }
      return
    }

    root.setValue(
      nextValue,
      createChangeEventDetails(reason, event),
      Math.min(currentIndex + nextDigits.length, currentLength - 1),
    )

    const resolved = untrack(slotValue)
    if (event.currentTarget.value !== resolved) {
      event.currentTarget.value = resolved
    }
  }

  const handleMouseDown = (event: MouseEvent & { currentTarget: HTMLInputElement }): void => {
    if (event.defaultPrevented || untrack(() => root.state.disabled)) {
      return
    }

    event.preventDefault()
    root.focusInput(untrack(index))
  }

  const handleFocus = (event: FocusEvent & { currentTarget: HTMLInputElement }): void => {
    if (event.defaultPrevented || untrack(() => root.state.disabled)) {
      return
    }

    setFocused(true)
    root.handleInputFocus(untrack(index), event)
  }

  const handleBlur = (event: FocusEvent & { currentTarget: HTMLInputElement }): void => {
    if (event.defaultPrevented) {
      return
    }

    // Focus moving to a sibling slot stays inside the root; `handleInputBlur` clears the
    // focused state only when focus leaves the root, so slot-to-slot moves don't churn it.
    root.handleInputBlur(event)
  }

  const handleCompositionStart = (): void => {
    // Some Android keyboards report all text as always-composing, so Android keeps
    // committing through `input`/`change`.
    if (!isAndroidPlatform()) {
      setComposingValue(untrack(slotValue))
    }
  }

  const handleCompositionEnd = (
    event: CompositionEvent & { currentTarget: HTMLInputElement },
  ): void => {
    if (untrack(composingValue) === undefined || untrack(composingValue) === null) {
      return
    }

    setComposingValue(null)

    if (!untrack(() => root.state.disabled) && !untrack(() => root.state.readOnly)) {
      commitValue(event.currentTarget.value, REASONS.inputChange, event)
    }
  }

  const handleInputOrChange = (event: Event & { currentTarget: HTMLInputElement }): void => {
    if (
      event.defaultPrevented ||
      untrack(() => root.state.disabled) ||
      untrack(() => root.state.readOnly)
    ) {
      return
    }

    if (
      event.type === 'change' &&
      lastHandledInputEvent !== undefined &&
      lastHandledInputEvent !== null
    ) {
      // Avoid double-committing when a user interaction dispatches both `input` and `change`
      // with the same value; still process standalone `change` events (e.g. fireEvent.change).
      const expected = untrack(displayedValue)
      lastHandledInputEvent = null
      if (event.currentTarget.value === expected) {
        return
      }
    }

    if (event.type === 'input') {
      lastHandledInputEvent = event
    }

    if (untrack(composingValue) !== undefined && untrack(composingValue) !== null) {
      setComposingValue(event.currentTarget.value)
      return
    }

    commitValue(event.currentTarget.value, REASONS.inputChange, event)
  }

  const handleKeyDown = (event: KeyboardEvent & { currentTarget: HTMLInputElement }): void => {
    // Browsers deliver real key names (such as `Backspace`) for keydowns inside a composition.
    // The IME owns editing until `compositionend`, so OTP commands must not run on them.
    if (
      event.defaultPrevented ||
      untrack(() => root.state.disabled) ||
      (untrack(composingValue) !== undefined && untrack(composingValue) !== null)
    ) {
      return
    }

    const currentLength = untrack(root.length)
    const currentValue = untrack(() => root.state.value)
    const currentIndex = untrack(index)
    const currentSlotValue = untrack(slotValue)

    const firstIndex = 0
    const lastIndex = Math.max(currentLength - 1, firstIndex)
    const endTargetIndex = Math.min(currentValue.length, lastIndex)
    const hasBoundaryModifier = (event.ctrlKey || event.metaKey) && !event.altKey
    const isRtl = untrack(direction) === 'rtl'
    const previousKey = isRtl ? 'ArrowRight' : 'ArrowLeft'
    const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight'

    if (event.key === previousKey) {
      event.preventDefault()
      event.stopPropagation()
      root.focusInput(hasBoundaryModifier ? firstIndex : Math.max(firstIndex, currentIndex - 1))
      return
    }

    if (event.key === nextKey) {
      event.preventDefault()
      event.stopPropagation()
      root.focusInput(hasBoundaryModifier ? endTargetIndex : Math.min(lastIndex, currentIndex + 1))
      return
    }

    if (event.key === 'Home' || event.key === 'ArrowUp') {
      event.preventDefault()
      event.stopPropagation()
      root.focusInput(firstIndex)
      return
    }

    if (event.key === 'End' || event.key === 'ArrowDown') {
      event.preventDefault()
      event.stopPropagation()
      root.focusInput(endTargetIndex)
      return
    }

    if (untrack(() => root.state.readOnly)) {
      return
    }

    function setKeyboardValue(nextValue: string, targetIndex: number): void {
      root.setValue(nextValue, createChangeEventDetails(REASONS.keyboard, event), targetIndex)
    }

    if (event.key === 'Backspace' && hasBoundaryModifier) {
      event.preventDefault()
      event.stopPropagation()
      setKeyboardValue('', firstIndex)
      return
    }

    if (event.key === 'Delete') {
      event.preventDefault()
      event.stopPropagation()
      setKeyboardValue(removeOTPCharacter(currentValue, currentIndex), currentIndex)
      return
    }

    const inputValue = event.currentTarget.value
    const fullSelection =
      event.currentTarget.selectionStart === 0 &&
      event.currentTarget.selectionEnd === inputValue.length

    if (
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      event.key.length === 1 &&
      fullSelection &&
      currentSlotValue === event.key
    ) {
      event.preventDefault()
      event.stopPropagation()
      if (currentIndex < currentLength - 1) {
        root.focusInput(currentIndex + 1)
      }
      return
    }

    if (event.key === 'Backspace') {
      event.preventDefault()
      event.stopPropagation()
      const targetIndex = Math.max(firstIndex, currentIndex - 1)
      const deleteIndex = currentSlotValue === '' ? targetIndex : currentIndex
      setKeyboardValue(removeOTPCharacter(currentValue, deleteIndex), targetIndex)
    }
  }

  const handlePaste = (event: ClipboardEvent & { currentTarget: HTMLInputElement }): void => {
    if (
      event.defaultPrevented ||
      untrack(() => root.state.disabled) ||
      untrack(() => root.state.readOnly)
    ) {
      return
    }

    let rawValue: string

    try {
      rawValue = event.clipboardData?.getData('text/plain') ?? ''
    } catch {
      return
    }

    event.preventDefault()
    commitValue(rawValue, OTP_INPUT_PASTE_REASON, event)
  }

  const assignInputRef = (el: HTMLInputElement): void => {
    invokeRef(props.ref, el)
    setInputElement(el)
  }

  const onSlotMouseDown = (
    event: MouseEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onMouseDown as any, handleMouseDown)
  }

  const onSlotFocus = (
    event: FocusEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onFocus as any, handleFocus)
  }

  const onSlotBlur = (
    event: FocusEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onBlur as any, handleBlur)
  }

  const onSlotCompositionStart = (
    event: CompositionEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onCompositionStart as any, handleCompositionStart)
  }

  const onSlotCompositionEnd = (
    event: CompositionEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onCompositionEnd as any, handleCompositionEnd)
  }

  const onSlotInput = (
    event: InputEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onInput as any, handleInputOrChange)
  }

  const onSlotChange = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onChange as any, handleInputOrChange)
  }

  const onSlotKeyDown = (
    event: KeyboardEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onKeyDown as any, handleKeyDown)
  }

  const onSlotPaste = (
    event: ClipboardEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onPaste as any, handlePaste)
  }

  const rest = omit(
    props,
    'ref',
    'aria-label',
    'aria-labelledby',
    'onMouseDown',
    'onFocus',
    'onBlur',
    'onCompositionStart',
    'onCompositionEnd',
    'onInput',
    'onChange',
    'onKeyDown',
    'onPaste',
  )

  return (
    <Render
      defaultTag="input"
      state={inputState}
      id={root.getInputId(index())}
      value={displayedValue()}
      type={root.mask() ? 'password' : 'text'}
      inputmode={root.inputMode()}
      autocomplete={index() === 0 ? root.autoComplete() : 'off'}
      autocorrect="off"
      spellcheck="false"
      enterkeyhint={index() === root.length() - 1 ? 'done' : 'next'}
      maxlength={index() === 0 ? root.length() : undefined}
      tabindex={root.isActiveSlot(index()) ? 0 : -1}
      disabled={root.state.disabled}
      form={root.form()}
      pattern={root.pattern()}
      readonly={root.state.readOnly}
      required={root.state.required}
      aria-labelledby={
        ariaLabel() === undefined || ariaLabel() === null ? inheritedLabel() : undefined
      }
      aria-invalid={!root.state.disabled && root.invalid() ? 'true' : undefined}
      aria-label={ariaLabel()}
      data-length={root.length()}
      data-complete={inputState.complete}
      data-filled={inputState.filled}
      data-disabled={inputState.disabled}
      data-readonly={inputState.readOnly}
      data-required={inputState.required}
      data-valid={inputState.valid === true}
      data-invalid={inputState.valid === false}
      data-touched={inputState.touched}
      data-dirty={inputState.dirty}
      data-focused={inputState.focused}
      {...rest}
      ref={assignInputRef}
      onMouseDown={onSlotMouseDown}
      onFocus={onSlotFocus}
      onBlur={onSlotBlur}
      onCompositionStart={onSlotCompositionStart}
      onCompositionEnd={onSlotCompositionEnd}
      onInput={onSlotInput}
      onChange={onSlotChange}
      onKeyDown={onSlotKeyDown}
      onPaste={onSlotPaste}
    />
  )
}

export namespace OTPFieldInput {
  export type State = OTPFieldInputState
  export type Props = OTPFieldInputProps
}
