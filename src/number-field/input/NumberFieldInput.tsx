import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import {
  resolveFieldAriaProps,
  useFieldRootContext,
  useRegisterFieldControl,
  useSetFieldFocused,
} from '../../internals/field-root-context'
import { useFormContext } from '../../internals/form-context'
import { useLabelableContext } from '../../internals/labelable-provider'
import { formatNumber } from '../../internals/number-format'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import type { NumberFieldRootState } from '../root/NumberFieldRoot'
import { useNumberFieldRootContext } from '../root/NumberFieldRootContext'
import { NUMBER_FIELD_REASONS } from '../utils/constants'
import {
  ANY_MINUS_DETECT_RE,
  ANY_MINUS_RE,
  ANY_PLUS_DETECT_RE,
  ANY_PLUS_RE,
  FORMAT_CONTROL_DETECT_RE,
  getNumberLocaleDetails,
  isNumeralChar,
  parseNumber,
} from '../utils/parse'
import { hasNumberFormatRoundingOptions, removeFloatingPointErrors } from '../utils/validate'

const NAVIGATE_KEYS = new Set([
  'Backspace',
  'Delete',
  'ArrowLeft',
  'ArrowRight',
  'Tab',
  'Enter',
  'Escape',
])

export interface NumberFieldInputState extends NumberFieldRootState {}

export interface NumberFieldInputProps extends BaseUIComponentProps<
  'input',
  NumberFieldInputState
> {
  /**
   * A user-friendly description of the input's role for assistive tech. This is a role
   * description, not an accessible name — use `Field.Label` or `aria-label` to name the control.
   * @default 'Number field'
   */
  'aria-roledescription'?: JSX.AriaAttributes['aria-roledescription'] | undefined
}

/**
 * The native input control in the number field.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldInput(props: NumberFieldInputProps): JSX.Element {
  const root = useNumberFieldRootContext()
  const field = useFieldRootContext(true)
  const formContext = useFormContext()
  const labelable = useLabelableContext()

  const [inputElement, setInputElement] = createSignal<HTMLInputElement | null>(null)
  const setFocused = useSetFieldFocused(() => root.state.disabled, inputElement)

  let blockRevalidation = false
  let pendingCaret: number | null = null

  useRegisterFieldControl({
    field,
    enabled: () => !root.state.disabled,
    id: root.id,
    name: root.nameProp,
    value: () => root.state.value,
    getControlElement: () => untrack(inputElement),
    onCleanup() {
      if (isServer) {
        return
      }
      if (untrack(root.inputElement) === untrack(inputElement)) {
        root.setInputElement(null)
      }
    },
  })

  // Keep DOM input value synchronized with reactive `inputValue`, and restore caret after paste.
  createEffect(
    () => [root.state.inputValue, inputElement()] as const,
    ([currentInputValue, el]) => {
      if (!el) {
        return
      }
      if (el.value !== currentInputValue) {
        el.value = currentInputValue
      }
      if (pendingCaret !== null) {
        const caret = pendingCaret
        pendingCaret = null
        try {
          el.setSelectionRange(caret, caret)
        } catch {
          // Ignore selection errors on unsupported input types.
        }
      }
    },
  )

  // Revalidate and clear form errors when the numeric value changes.
  if (field.hasProvider || formContext.hasProvider) {
    createEffect(
      () => root.state.value,
      (nextValue) => {
        formContext.clearErrors(untrack(root.name))

        if (blockRevalidation && !field.shouldValidateOnChange()) {
          blockRevalidation = false
          return
        }

        field.validation.change(nextValue)
      },
      { defer: true },
    )
  }

  const assignRef = (el: HTMLInputElement): void => {
    root.setInputElement(el)
    setInputElement(el)
    el.value = untrack(() => root.state.inputValue)
  }

  const handleFocus = (
    event: FocusEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (event.defaultPrevented || untrack(() => root.state.disabled)) {
      return
    }
    setFocused(true)
  }

  const handleBlur = (
    event: FocusEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    const currentState = root.state
    if (event.defaultPrevented || currentState.disabled) {
      return
    }

    field.setTouched(true)
    setFocused(false)

    if (currentState.readOnly) {
      return
    }

    const hadManualInput = !root.getAllowInputSync()
    const hadPendingProgrammaticChange = root.getHasPendingCommit()

    root.setAllowInputSync(true)

    const currentInputValue = currentState.inputValue
    const currentValue = currentState.value
    const currentLocale = untrack(root.locale)

    if (currentInputValue.trim() === '') {
      const clearDetails = createChangeEventDetails(NUMBER_FIELD_REASONS.inputClear, event)
      root.setValue(null, clearDetails)
      if (clearDetails.isCanceled) {
        return
      }
      if (untrack(field.validationMode) === 'onBlur') {
        void field.validation.commit(null)
      }
      if (hadManualInput || hadPendingProgrammaticChange || currentValue !== null) {
        root.onValueCommitted(
          null,
          createGenericEventDetails(NUMBER_FIELD_REASONS.inputClear, event),
        )
      }
      return
    }

    const formatOptions = untrack(root.format)

    let committed = hadManualInput
      ? parseNumber(currentInputValue, currentLocale, formatOptions)
      : currentValue
    if (hadManualInput && committed === null) {
      return
    }

    if (committed !== null && hasNumberFormatRoundingOptions(formatOptions)) {
      committed = removeFloatingPointErrors(committed, formatOptions)
    }

    const nextEventDetails = createGenericEventDetails(NUMBER_FIELD_REASONS.inputBlur, event)
    const shouldUpdateValue = currentValue !== committed && !Number.isNaN(committed)
    const shouldCommit = hadManualInput || shouldUpdateValue || hadPendingProgrammaticChange

    let committedValue = committed
    if (shouldUpdateValue) {
      const changeDetails = createChangeEventDetails(NUMBER_FIELD_REASONS.inputBlur, event)
      blockRevalidation = true
      root.setValue(committed, changeDetails)
      if (changeDetails.isCanceled) {
        blockRevalidation = false
        return
      }
      committedValue = root.getLastChangedValue()
      if (committedValue === currentValue) {
        blockRevalidation = false
      }
    }
    if (untrack(field.validationMode) === 'onBlur') {
      void field.validation.commit(committedValue)
    }
    if (shouldCommit) {
      root.onValueCommitted(committedValue, nextEventDetails)
    }

    const canonicalText = formatNumber(committedValue, currentLocale, formatOptions)
    if (currentInputValue !== canonicalText) {
      root.setInputValue(canonicalText)
    }
  }

  const handleTextUpdate = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (event.defaultPrevented) {
      return
    }

    const targetValue = event.currentTarget.value
    const currentInputValue = untrack(() => root.state.inputValue)

    if (targetValue.trim() === '') {
      root.setAllowInputSync(false)
      root.setInputValue(targetValue)
      root.setValue(null, createChangeEventDetails(NUMBER_FIELD_REASONS.inputClear, event))
      return
    }

    const allowedNonNumericKeys = root.getAllowedNonNumericKeys()
    const isValidCharacterString = Array.from(targetValue).every(
      (ch) =>
        isNumeralChar(ch) ||
        ANY_MINUS_DETECT_RE.test(ch) ||
        allowedNonNumericKeys.has(ch) ||
        FORMAT_CONTROL_DETECT_RE.test(ch),
    )

    if (!isValidCharacterString) {
      // Revert invalid characters in the DOM element immediately.
      event.currentTarget.value = currentInputValue
      return
    }

    root.setAllowInputSync(false)
    const parsedValue = parseNumber(targetValue, untrack(root.locale), untrack(root.format))

    root.setInputValue(targetValue)

    if (parsedValue !== null) {
      root.setValue(parsedValue, createChangeEventDetails(NUMBER_FIELD_REASONS.inputChange, event))
    }
  }

  const handleInput = (
    event: InputEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    handleTextUpdate(event)
  }

  const handleChange = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (event.currentTarget.value !== untrack(() => root.state.inputValue)) {
      handleTextUpdate(event)
    }
  }

  const handleKeyDown = (
    event: KeyboardEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    const currentState = root.state
    if (event.defaultPrevented || currentState.readOnly || currentState.disabled) {
      return
    }

    const hadManualInput = !root.getAllowInputSync()
    const allowedNonNumericKeys = root.getAllowedNonNumericKeys()
    let isAllowedNonNumericKey = allowedNonNumericKeys.has(event.key)

    const currentLocale = untrack(root.locale)
    const { decimal, currency, percentSign } = getNumberLocaleDetails(
      currentLocale,
      untrack(root.format),
    )

    const currentInputValue = currentState.inputValue
    const selectionStart = event.currentTarget.selectionStart
    const selectionEnd = event.currentTarget.selectionEnd
    const isAllSelected = selectionStart === 0 && selectionEnd === currentInputValue.length

    const selectionContainsIndex = (index: number) =>
      selectionStart !== undefined &&
      selectionStart !== null &&
      selectionEnd !== undefined &&
      selectionEnd !== null &&
      index >= selectionStart &&
      index < selectionEnd

    const signGroups = [
      [ANY_MINUS_DETECT_RE, ANY_MINUS_RE],
      [ANY_PLUS_DETECT_RE, ANY_PLUS_RE],
    ] as const
    for (const [detectRe, globalRe] of signGroups) {
      if (
        detectRe.test(event.key) &&
        Array.from(allowedNonNumericKeys).some((k) => detectRe.test(k))
      ) {
        const existingIndex = currentInputValue.search(globalRe)
        const isReplacingExisting = existingIndex !== -1 && selectionContainsIndex(existingIndex)
        isAllowedNonNumericKey =
          (!ANY_MINUS_DETECT_RE.test(currentInputValue) &&
            !ANY_PLUS_DETECT_RE.test(currentInputValue)) ||
          isAllSelected ||
          isReplacingExisting
      }
    }

    for (const symbol of [decimal, currency, percentSign]) {
      if (symbol && event.key === symbol) {
        const symbolIndex = currentInputValue.indexOf(symbol)
        const isSymbolHighlighted = selectionContainsIndex(symbolIndex)
        isAllowedNonNumericKey = symbolIndex === -1 || isAllSelected || isSymbolHighlighted
      }
    }

    const isNavigateKey = NAVIGATE_KEYS.has(event.key)
    const isStepKey = event.key === 'ArrowUp' || event.key === 'ArrowDown'

    if (
      event.which === 229 ||
      (event.altKey && !isStepKey) ||
      event.ctrlKey ||
      event.metaKey ||
      isAllowedNonNumericKey ||
      isNumeralChar(event.key) ||
      isNavigateKey
    ) {
      return
    }

    const currentMin = untrack(root.min)
    const currentMax = untrack(root.max)
    let boundaryValue: number | null = null
    if (event.key === 'Home' && currentMin !== undefined && currentMin !== null) {
      boundaryValue = currentMin
    } else if (event.key === 'End' && currentMax !== undefined && currentMax !== null) {
      boundaryValue = currentMax
    }

    if (event.key.length > 1 && !isStepKey && boundaryValue === null) {
      return
    }

    const currentValue = hadManualInput
      ? parseNumber(currentInputValue, currentLocale, untrack(root.format))
      : null

    const amount = root.getStepAmount(event)

    event.preventDefault()
    event.stopPropagation()

    const commitDetails = createGenericEventDetails(NUMBER_FIELD_REASONS.keyboard, event)

    let changed = false
    if (isStepKey || boundaryValue !== null) {
      root.setAllowInputSync(true)
    }
    if (isStepKey) {
      if (!hadManualInput) {
        root.setLastChangedValue(untrack(() => root.state.value))
      }
      changed = root.incrementValue(amount, {
        direction: event.key === 'ArrowUp' ? 1 : -1,
        currentValue,
        event,
        reason: NUMBER_FIELD_REASONS.keyboard,
      })
    } else if (boundaryValue !== null) {
      changed = root.setValue(
        boundaryValue,
        createChangeEventDetails(NUMBER_FIELD_REASONS.keyboard, event),
      )
    }

    if (changed) {
      root.onValueCommitted(root.getLastChangedValue(), commitDetails)
    }
  }

  const handlePaste = (
    event: ClipboardEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    const currentState = root.state
    if (event.defaultPrevented || currentState.readOnly || currentState.disabled) {
      return
    }

    let pastedData: string
    try {
      pastedData = event.clipboardData?.getData('text/plain') ?? ''
    } catch {
      return
    }

    event.preventDefault()

    const input = event.currentTarget
    const selectionStart = input.selectionStart ?? currentState.inputValue.length
    const selectionEnd = input.selectionEnd ?? currentState.inputValue.length
    const nextText =
      currentState.inputValue.slice(0, selectionStart) +
      pastedData +
      currentState.inputValue.slice(selectionEnd)

    const parsedValue = parseNumber(nextText, untrack(root.locale), untrack(root.format))

    if (parsedValue !== null) {
      root.setAllowInputSync(false)
      pendingCaret = selectionStart + pastedData.length
      root.setValue(
        parsedValue,
        createChangeEventDetails(NUMBER_FIELD_REASONS.inputPaste, event as never),
      )
      root.setInputValue(nextText)
    }
  }

  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation: field.validation,
    disabled: () => root.state.disabled,
    stateInvalid: () => Boolean(field.invalid()),
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const rest = omit(
    props,
    'ref',
    'id',
    'form',
    'required',
    'disabled',
    'readonly',
    'inputmode',
    'value',
    'type',
    'autocomplete',
    'autocorrect',
    'spellcheck',
    'aria-roledescription',
    'aria-invalid',
    'aria-labelledby',
    'aria-describedby',
    'onFocus',
    'onBlur',
    'onInput',
    'onChange',
    'onKeyDown',
    'onPaste',
  )

  return (
    <Render
      defaultTag="input"
      state={root.state}
      id={props.id ?? root.id()}
      form={props.form ?? root.form()}
      required={props.required ?? root.state.required}
      disabled={props.disabled ?? root.state.disabled}
      readonly={props.readonly ?? root.state.readOnly}
      inputmode={props.inputmode ?? root.inputMode()}
      value={root.state.inputValue}
      type={props.type ?? 'text'}
      autocomplete={props.autocomplete ?? 'off'}
      autocorrect={props.autocorrect ?? 'off'}
      spellcheck={props.spellcheck ?? ('false' as unknown as boolean)}
      aria-roledescription={props['aria-roledescription'] ?? 'Number field'}
      aria-valuemin={
        props.role === 'spinbutton'
          ? (props['aria-valuemin'] ?? root.min())
          : props['aria-valuemin']
      }
      aria-valuemax={
        props.role === 'spinbutton'
          ? (props['aria-valuemax'] ?? root.max())
          : props['aria-valuemax']
      }
      aria-valuenow={
        props.role === 'spinbutton'
          ? (props['aria-valuenow'] ?? root.state.value ?? undefined)
          : props['aria-valuenow']
      }
      aria-valuetext={
        props.role === 'spinbutton'
          ? (props['aria-valuetext'] ?? (root.state.inputValue || undefined))
          : props['aria-valuetext']
      }
      aria-invalid={ariaInvalid()}
      aria-labelledby={props['aria-labelledby'] ?? labelable.labelId()}
      aria-describedby={ariaDescribedBy()}
      data-scrubbing={root.state.scrubbing}
      data-disabled={root.state.disabled}
      data-readonly={root.state.readOnly}
      data-required={root.state.required}
      data-valid={root.state.valid === true}
      data-invalid={root.state.valid === false}
      data-touched={root.state.touched}
      data-dirty={root.state.dirty}
      data-filled={root.state.filled}
      data-focused={root.state.focused}
      {...rest}
      ref={[props.ref, root.visibleInputRef(), assignRef]}
      onFocus={composeHandlers(props.onFocus as any, handleFocus)}
      onBlur={composeHandlers(props.onBlur as any, handleBlur)}
      onInput={composeHandlers(props.onInput as any, handleInput)}
      onChange={composeHandlers(props.onChange as any, handleChange)}
      onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
      onPaste={composeHandlers(props.onPaste, handlePaste)}
    />
  )
}

export namespace NumberFieldInput {
  export type State = NumberFieldInputState
  export type Props = NumberFieldInputProps
}
