import type { JSX } from '@solidjs/web'
import {
  createEffect,
  createMemo,
  createProjection,
  createSignal,
  omit,
  Show,
  untrack,
} from 'solid-js'

import { createDomCollection } from '../../internals/composite'
import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/event-details'
import { useFieldRootContext, useRegisterFieldControl } from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { useFormContext } from '../../internals/form-context'
import {
  createFormResetListener,
  getResetFormFromEvent,
  preserveNativeControlOnReset,
} from '../../internals/form-reset'
import { HiddenInput } from '../../internals/hidden-input'
import {
  useAriaLabelledBy,
  useLabelableContext,
  useLabelableId,
} from '../../internals/labelable-provider'
import { getActiveElement } from '../../internals/overlay/dom'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { clamp, mergeGetterState } from '../../internals/utils'
import {
  getOTPValidationConfig,
  normalizeOTPValue,
  normalizeOTPValueWithDetails,
  replaceOTPValue,
} from '../utils/otp'
import type { OTPInvalidReasons, OTPValidationType } from '../utils/otp'

import { OTPFieldRootContextProvider } from './OTPFieldRootContext'
import type { OTPFieldRootContextValue, OTPFieldSlotItem } from './OTPFieldRootContext'

export const OTP_INPUT_PASTE_REASON = 'input-paste' as const

const PIN_TOP_ZERO_STYLE: JSX.CSSProperties = {
  top: 0,
  left: 0,
  'pointer-events': 'none',
}

function containsNode(parent: Element | null, child: EventTarget | null): boolean {
  if (!parent || !(child instanceof Node)) {
    return false
  }
  return parent.contains(child)
}

export interface OTPFieldRootState extends FieldRootState, Record<string, unknown> {
  /**
   * Whether all slots are filled.
   */
  complete: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * The index of the currently focused slot, or `null` when no slot is focused.
   */
  focusedIndex: number | null
  /**
   * The number of OTP input slots.
   */
  length: number
  /**
   * Whether the user should be unable to change the field value.
   */
  readOnly: boolean
  /**
   * Whether the user must enter a value before submitting a form.
   */
  required: boolean
  /**
   * The OTP value.
   */
  value: string
}

export type OTPFieldRootChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof OTP_INPUT_PASTE_REASON
  | typeof REASONS.keyboard

export type OTPFieldRootChangeEventDetails =
  BaseUIChangeEventDetails<OTPFieldRoot.ChangeEventReason>

export type OTPFieldRootInvalidEventReason =
  | typeof REASONS.inputChange
  | typeof OTP_INPUT_PASTE_REASON

export type OTPFieldRootInvalidEventDetails = BaseUIGenericEventDetails<
  OTPFieldRoot.InvalidEventReason,
  OTPInvalidReasons
>

export type OTPFieldRootCompleteEventReason =
  | typeof REASONS.inputChange
  | typeof OTP_INPUT_PASTE_REASON

export type OTPFieldRootCompleteEventDetails =
  BaseUIGenericEventDetails<OTPFieldRoot.CompleteEventReason>

export interface OTPFieldRootProps extends Omit<
  BaseUIComponentProps<'div', OTPFieldRootState>,
  'onChange'
> {
  /**
   * The id of the first input element.
   * Subsequent inputs derive their ids from it (`{id}-2`, `{id}-3`, and so on).
   */
  id?: string | undefined
  /**
   * The input autocomplete attribute. Applied to the first slot and hidden validation input.
   * @default 'one-time-code'
   */
  autoComplete?: string | undefined
  /**
   * A string specifying the `form` element with which the hidden input is associated.
   * This string's value must match the id of a `form` element in the same document.
   */
  form?: string | undefined
  /**
   * The number of OTP input slots.
   * Required so the root can clamp values, detect completion, and generate
   * consistent validation markup before all slots hydrate.
   */
  length: number
  /**
   * Whether to submit the owning form when the OTP becomes complete.
   * @default false
   */
  autoSubmit?: boolean | undefined
  /**
   * Whether the slot inputs should mask entered characters.
   * Pass `type` directly to individual `<OTPField.Input>` parts to use a custom
   * input type.
   * @default false
   */
  mask?: boolean | undefined
  /**
   * The virtual keyboard hint applied to the slot inputs and hidden validation input.
   *
   * Built-in validation modes provide sensible defaults, but you can override them when needed.
   */
  inputMode?: JSX.InputHTMLAttributes<HTMLInputElement>['inputmode'] | undefined
  /**
   * The type of input validation to apply to the OTP value.
   * Whitespace stripping is controlled independently by `stripWhitespace`.
   * @default 'numeric'
   */
  validationType?: OTPFieldRoot.ValidationType | undefined
  /**
   * Whether whitespace characters are stripped before validation and clamping.
   * Applies independently of `validationType`.
   * @default true
   */
  stripWhitespace?: boolean | undefined
  /**
   * Function that normalizes the OTP value after whitespace and `validationType` filtering.
   * It runs whenever OTP Field normalizes a value, including initial/default values, controlled
   * values, and user edits.
   *
   * The returned value is filtered by `validationType` again, then clamped to `length`.
   * It should be idempotent because OTP Field may normalize the same value more than once while
   * handling edits, storing state, and rendering controlled or uncontrolled values. Non-idempotent
   * normalizers can compound across those normalization passes. Characters rejected while
   * normalizing typed or pasted text are reported through `onValueInvalid`.
   */
  normalizeValue?: ((value: string) => string) | undefined
  /**
   * Whether the user must enter a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the field value.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * The OTP value.
   */
  value?: string | undefined
  /**
   * The uncontrolled OTP value when the component is initially rendered.
   */
  defaultValue?: string | undefined
  /**
   * Callback fired when the OTP value changes.
   *
   * The `eventDetails.reason` indicates what triggered the change:
   * - `'input-change'` for typing or autofill
   * - `'input-clear'` when a character is removed by text input
   * - `'input-paste'` for paste interactions
   * - `'keyboard'` for keyboard interactions that change the value
   */
  onValueChange?:
    | ((value: string, eventDetails: OTPFieldRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when entered text contains characters that are rejected by validation or
   * normalization before the OTP value updates.
   *
   * The `value` argument is the attempted user-entered string before normalization.
   */
  onValueInvalid?:
    | ((value: string, eventDetails: OTPFieldRoot.InvalidEventDetails) => void)
    | undefined
  /**
   * Callback function that is fired when the OTP value becomes complete, or when a complete value
   * is pasted while the OTP is already complete.
   *
   * When the value changes, it runs later than `onValueChange`, after the internal value update is
   * applied. If a complete pasted value matches the current value, `onValueChange` does not fire.
   *
   * If `autoSubmit` is enabled, it runs immediately before the owning form is submitted.
   */
  onValueComplete?:
    | ((value: string, eventDetails: OTPFieldRoot.CompleteEventDetails) => void)
    | undefined
}

/**
 * Groups all OTP field parts and manages their state.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI OTP Field](https://base-ui.com/react/components/otp-field)
 */
export function OTPFieldRoot(props: OTPFieldRootProps): JSX.Element {
  const field = useFieldRootContext(true)
  const formContext = useFormContext()
  const labelable = useLabelableContext()

  const disabled = (): boolean => Boolean(field.disabled() || props.disabled)
  const readOnly = (): boolean => Boolean(props.readOnly)
  const required = (): boolean => Boolean(props.required)
  const mask = (): boolean => Boolean(props.mask)
  const autoSubmit = (): boolean => Boolean(props.autoSubmit)
  const autoComplete = (): string | undefined => props.autoComplete ?? 'one-time-code'
  const validationType = (): OTPValidationType => props.validationType ?? 'numeric'
  const stripWhitespace = (): boolean => props.stripWhitespace ?? true
  const length = (): number => props.length
  const name = (): string | undefined => field.name() ?? props.name
  const form = (): string | undefined => props.form
  const normalizeValue = (): ((value: string) => string) | undefined => props.normalizeValue

  const isControlled = (): boolean => props.value !== undefined
  const [uncontrolledValue, setUncontrolledValue] = createSignal<string>(
    untrack(() => props.defaultValue ?? ''),
  )

  const rawValue = (): string => (isControlled() ? (props.value ?? '') : uncontrolledValue())

  const value = createMemo<string>(() =>
    normalizeOTPValue(rawValue(), length(), validationType(), normalizeValue(), stripWhitespace()),
  )
  const filled = (): boolean => value() !== ''
  const complete = (): boolean => hasValidLength() && value().length === length()

  const hasValidLength = (): boolean => Number.isInteger(length()) && length() > 0
  const validationConfig = (): ReturnType<typeof getOTPValidationConfig> =>
    getOTPValidationConfig(validationType())
  const pattern = (): string | undefined => validationConfig()?.slotPattern
  const hiddenInputPattern = (): string | undefined => validationConfig()?.getRootPattern(length())
  const inputMode = (): JSX.InputHTMLAttributes<HTMLInputElement>['inputmode'] =>
    props.inputMode ?? validationConfig()?.inputMode

  const [rootElement, setRootElement] = createSignal<HTMLDivElement | null>(null)
  const [hiddenInputElement, setHiddenInputElement] = createSignal<HTMLInputElement | null>(null)

  const collection = createDomCollection<OTPFieldSlotItem>()

  const getInputElements = (): Array<HTMLInputElement> =>
    untrack(collection.items)
      .map((item) => untrack(item.element))
      .filter((el): el is HTMLInputElement => Boolean(el))

  const firstInputElement = (): HTMLInputElement | null => {
    const firstItem = collection.items()[0]
    return firstItem ? (firstItem.element() ?? null) : null
  }

  let pendingFocus: { index: number; value: string } | null = null
  let pendingCompleteValue: {
    value: string
    eventDetails: OTPFieldRoot.CompleteEventDetails
  } | null = null

  const id = useLabelableId({ id: () => props.id })
  const ariaLabelledBy = useAriaLabelledBy(
    () => props['aria-labelledby'],
    labelable.labelId,
    firstInputElement,
    true,
    id,
  )
  const inputAriaLabelledBy = (): string | JSX.RemoveAttribute =>
    props['aria-labelledby'] === undefined || props['aria-labelledby'] === null
      ? ariaLabelledBy()
      : undefined
  const ariaDescribedBy = (): string | undefined =>
    labelable.getAriaDescribedBy(props['aria-describedby'])

  const [focusedIndex, setFocusedIndex] = createSignal<number>((prev) => {
    const maxIndex = Math.max(length() - 1, 0)
    const valLen = value().length
    if (prev === undefined) {
      return Math.min(valLen, maxIndex)
    }
    return Math.min(prev, valLen, maxIndex)
  })
  const [focused, setFocused] = createSignal<boolean>(false)

  const activeIndex = (): number => {
    const maxIndex = Math.max(length() - 1, 0)
    return focused() ? Math.min(focusedIndex(), maxIndex) : Math.min(value().length, maxIndex)
  }

  let previousActiveSlot: number | undefined
  const activeSlotMap = createProjection<Record<number, boolean>>((draft) => {
    const next = activeIndex()
    if (previousActiveSlot !== undefined && previousActiveSlot !== next) {
      delete draft[previousActiveSlot]
    }
    draft[next] = true
    previousActiveSlot = next
  }, {})

  const isActiveSlot = (index: number): boolean => activeSlotMap[index] === true

  useRegisterFieldControl({
    field,
    enabled: () => !disabled(),
    id,
    name: () => props.name,
    value,
    getControlElement: () => untrack(firstInputElement),
    getValue: () => untrack(value),
    onCleanup() {
      const hiddenEl = untrack(hiddenInputElement)
      if (hiddenEl && field.validation.getInputElement() === hiddenEl) {
        field.validation.setInputElement(null)
      }
    },
  })

  if (field.hasProvider) {
    createEffect(
      () => filled(),
      (isFilled) => {
        field.setFilled(isFilled)
      },
    )
  }

  // Sync hidden input DOM value with normalized value.
  createEffect(
    () => [value(), hiddenInputElement()] as const,
    ([currentVal, hiddenEl]) => {
      if (hiddenEl && hiddenEl.value !== currentVal) {
        hiddenEl.value = currentVal
      }
    },
  )

  const focusInput = (index: number): void => {
    const inputs = getInputElements()
    if (inputs.length === 0) {
      return
    }
    const targetIndex = clamp(index, 0, Math.max(inputs.length - 1, 0))
    const target = inputs[targetIndex]
    if (!target) {
      return
    }
    const alreadyFocused = getActiveElement(target.ownerDocument) === target
    if (!alreadyFocused) {
      target.focus()
    } else if (target.value.length > 0) {
      target.select()
    }
  }

  const queueFocusInput = (index: number, nextValue: string): void => {
    pendingFocus = { index, value: nextValue }
  }

  const requestSubmit = (): void => {
    const hiddenEl = untrack(hiddenInputElement)
    const firstEl = untrack(firstInputElement)
    const rootEl = untrack(rootElement)
    const formAttr = untrack(form)

    let formElement: HTMLFormElement | null = hiddenEl?.form ?? firstEl?.form ?? null

    if (formAttr) {
      const ownerDoc = rootEl?.ownerDocument ?? document
      const associatedElement = ownerDoc.getElementById(formAttr)
      if (associatedElement?.tagName === 'FORM') {
        formElement = associatedElement as HTMLFormElement
      }
    }

    if (formElement && typeof formElement.requestSubmit === 'function') {
      formElement.requestSubmit()
    }
  }

  const completeValue = (
    completedValue: string,
    eventDetails: OTPFieldRoot.CompleteEventDetails,
  ): void => {
    props.onValueComplete?.(completedValue, eventDetails)

    if (untrack(autoSubmit)) {
      requestSubmit()
    }
  }

  let prevValueLength = untrack(value).length
  createEffect(
    () => value(),
    (nextValue) => {
      const shrank = nextValue.length < prevValueLength
      prevValueLength = nextValue.length

      formContext.clearErrors(untrack(name))
      if (field.hasProvider) {
        field.setDirty(nextValue !== (untrack(field.validityData).initialValue ?? ''))
      }
      field.validation.change(nextValue)

      const currentPendingFocus = pendingFocus
      if (currentPendingFocus !== undefined && currentPendingFocus !== null) {
        pendingFocus = null
        if (currentPendingFocus.value === nextValue) {
          focusInput(currentPendingFocus.index)
        }
      }

      // When the value shrinks externally, move focus off slots past the first empty one so typing
      // and Backspace keep working.
      if (shrank) {
        const rootEl = untrack(rootElement)
        const ownerDoc = rootEl?.ownerDocument ?? document
        const focusedElement = getActiveElement(ownerDoc)
        if (focusedElement && containsNode(rootEl, focusedElement)) {
          const inputs = getInputElements()
          if (inputs.indexOf(focusedElement as HTMLInputElement) > nextValue.length) {
            focusInput(nextValue.length)
          }
        }
      }

      const currentPendingComplete = pendingCompleteValue
      if (currentPendingComplete !== undefined && currentPendingComplete !== null) {
        pendingCompleteValue = null
        if (currentPendingComplete.value === nextValue) {
          completeValue(nextValue, currentPendingComplete.eventDetails)
        }
      }
    },
    { defer: true },
  )

  createFormResetListener(
    () => hiddenInputElement() ?? firstInputElement() ?? rootElement(),
    (event) => {
      const resetForm = getResetFormFromEvent(event)
      const preserveOwnedInputs = (expectedValue: string) => {
        for (const item of untrack(collection.items)) {
          preserveNativeControlOnReset(untrack(item.element), undefined, resetForm)
        }
        preserveNativeControlOnReset(untrack(hiddenInputElement), expectedValue, resetForm)
      }

      if (untrack(isControlled)) {
        preserveOwnedInputs(untrack(value))
        return
      }

      const resetValue = normalizeOTPValue(
        untrack(() => props.defaultValue ?? ''),
        untrack(length),
        untrack(validationType),
        untrack(normalizeValue),
        untrack(stripWhitespace),
      )
      const currentVal = untrack(value)

      if (resetValue !== currentVal) {
        const details = createChangeEventDetails(REASONS.inputClear, event)
        props.onValueChange?.(resetValue, details)
        if (details.isCanceled) {
          preserveOwnedInputs(currentVal)
          return
        }
      }

      setUncontrolledValue(resetValue)
      field.setDirty(resetValue !== (untrack(field.validityData).initialValue ?? ''))
      field.setFilled(resetValue !== '')
      formContext.clearErrors(untrack(name))
    },
  )

  const normalizeInput = (
    rawValue: string,
    replaceAtIndex?: number,
  ): readonly [
    normalizedDigits: string,
    nextValue: string,
    didRejectCharacters: boolean,
    invalidReasons: OTPInvalidReasons,
  ] => {
    const currentLength = untrack(length)
    const currentValidationType = untrack(validationType)
    const currentNormalizeValue = untrack(normalizeValue)
    const currentStripWhitespace = untrack(stripWhitespace)
    const [nextDigits, didRejectCharacters, invalidReasons] = normalizeOTPValueWithDetails(
      rawValue,
      currentLength,
      currentValidationType,
      currentNormalizeValue,
      currentStripWhitespace,
    )
    const nextValue =
      replaceAtIndex !== undefined && nextDigits !== ''
        ? replaceOTPValue(
            untrack(value),
            replaceAtIndex,
            nextDigits,
            currentLength,
            currentValidationType,
            currentNormalizeValue,
            currentStripWhitespace,
          )
        : nextDigits

    return [nextDigits, nextValue, didRejectCharacters, invalidReasons]
  }

  const setValue = (
    nextValue: string,
    details: OTPFieldRoot.ChangeEventDetails,
    focusIndex?: number,
  ): string | null => {
    const currentLength = untrack(length)
    const currentValue = untrack(value)
    const normalizedValue = normalizeOTPValue(
      nextValue,
      currentLength,
      untrack(validationType),
      untrack(normalizeValue),
      untrack(stripWhitespace),
    )

    const canComplete =
      details.reason === REASONS.inputChange || details.reason === OTP_INPUT_PASTE_REASON
    const completeEventDetails =
      canComplete &&
      normalizedValue.length === currentLength &&
      (currentValue.length !== currentLength || details.reason === OTP_INPUT_PASTE_REASON)
        ? createGenericEventDetails(details.reason, details.event)
        : null

    if (normalizedValue === currentValue) {
      if (completeEventDetails !== undefined && completeEventDetails !== null) {
        completeValue(normalizedValue, completeEventDetails)
      }
      return null
    }

    props.onValueChange?.(normalizedValue, details)

    if (details.isCanceled) {
      return null
    }

    if (completeEventDetails !== undefined && completeEventDetails !== null) {
      pendingCompleteValue = {
        value: normalizedValue,
        eventDetails: completeEventDetails,
      }
    } else if (normalizedValue.length !== currentLength) {
      pendingCompleteValue = null
    }

    if (!untrack(isControlled)) {
      setUncontrolledValue(normalizedValue)
    }

    if (focusIndex !== undefined) {
      queueFocusInput(focusIndex, normalizedValue)
    }

    return normalizedValue
  }

  const reportValueInvalid = (
    invalidValue: string,
    details: OTPFieldRoot.InvalidEventDetails,
  ): void => {
    props.onValueInvalid?.(invalidValue, details)
  }

  const handleInputFocus = (
    index: number,
    event: FocusEvent & { currentTarget: HTMLInputElement },
  ): void => {
    const currentValue = untrack(value)
    const currentLength = untrack(length)
    if (index > currentValue.length) {
      focusInput(Math.min(currentValue.length, Math.max(currentLength - 1, 0)))
      return
    }

    setFocusedIndex(index)
    if (event.currentTarget.value.length > 0) {
      event.currentTarget.select()
    }
  }

  const handleInputBlur = (event: FocusEvent): void => {
    if (containsNode(untrack(rootElement), event.relatedTarget)) {
      return
    }

    field.setTouched(true)
    setFocused(false)
    field.setFocused(false)

    if (untrack(field.validationMode) === 'onBlur') {
      void field.validation.commit(untrack(value))
    }
  }

  const getInputId = (index: number): string | undefined => {
    const currentId = id()
    if (!currentId) {
      return undefined
    }
    return index === 0 ? currentId : `${currentId}-${index + 1}`
  }

  const state: OTPFieldRootState = mergeGetterState(field.state, {
    get complete() {
      return complete()
    },
    get disabled() {
      return disabled()
    },
    get filled() {
      return filled()
    },
    get focused() {
      return focused()
    },
    get focusedIndex() {
      return focused() ? focusedIndex() : null
    },
    get length() {
      return length()
    },
    get readOnly() {
      return readOnly()
    },
    get required() {
      return required()
    },
    get value() {
      return value()
    },
  })

  let nextRenderSlotIndex = 0
  const allocateSlotIndex = (): number => nextRenderSlotIndex++

  const contextValue: OTPFieldRootContextValue = {
    activeIndex,
    isActiveSlot,
    autoComplete,
    form,
    focusInput,
    getInputId,
    handleInputBlur,
    handleInputFocus,
    inputMode,
    inputAriaLabelledBy,
    invalid: field.invalid,
    length,
    mask,
    pattern,
    reportValueInvalid,
    normalizeInput,
    setFocused,
    setValue,
    state,
    allocateSlotIndex,
    registerInput: collection.registerItem,
    getInputIndex: (item) => collection.items().indexOf(item),
  }

  const handleHiddenInputValueChange = (
    event: Event & { currentTarget: HTMLInputElement },
  ): void => {
    if (event.defaultPrevented || untrack(disabled) || untrack(readOnly)) {
      return
    }

    const raw = event.currentTarget.value
    const [normalizedValue, , didRejectCharacters, invalidReasons] = normalizeInput(raw)

    if (didRejectCharacters) {
      reportValueInvalid(raw, createGenericEventDetails(REASONS.inputChange, event, invalidReasons))
    }

    const committedValue = setValue(
      normalizedValue,
      createChangeEventDetails(REASONS.inputChange, event),
      normalizedValue !== '' ? normalizedValue.length - 1 : undefined,
    )

    if (committedValue === undefined || committedValue === null || committedValue === '') {
      const currentVal = untrack(value)
      if (event.currentTarget.value !== currentVal) {
        event.currentTarget.value = currentVal
      }
    }
  }

  const handleHiddenInputInvalid = (event: Event & { currentTarget: HTMLInputElement }): void => {
    if (event.defaultPrevented) {
      return
    }
    const firstInput = untrack(firstInputElement)
    firstInput?.focus()
  }

  const rest = omit(
    props,
    'ref',
    'id',
    'autoComplete',
    'defaultValue',
    'value',
    'onValueChange',
    'onValueComplete',
    'form',
    'length',
    'autoSubmit',
    'mask',
    'inputMode',
    'validationType',
    'stripWhitespace',
    'normalizeValue',
    'disabled',
    'readOnly',
    'required',
    'name',
    'onValueInvalid',
    'aria-describedby',
    'aria-labelledby',
  )

  return (
    <OTPFieldRootContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        role="group"
        aria-describedby={ariaDescribedBy()}
        aria-labelledby={ariaLabelledBy()}
        data-complete={complete()}
        data-disabled={disabled()}
        data-readonly={readOnly()}
        data-required={required()}
        data-valid={state.valid === true}
        data-invalid={state.valid === false}
        data-touched={state.touched}
        data-dirty={state.dirty}
        data-filled={filled()}
        data-focused={focused()}
        {...rest}
        ref={[props.ref, (el) => setRootElement(el as HTMLDivElement)]}
      />
      <Show when={hasValidLength()}>
        <HiddenInput
          ref={(el) => {
            field.validation.setInputElement(el)
            setHiddenInputElement(el)
            el.value = untrack(value)
          }}
          type="text"
          id={
            id() && (name() === undefined || name() === null) ? `${id()}-hidden-input` : undefined
          }
          form={form()}
          name={name()}
          value={value()}
          autocomplete={autoComplete()}
          inputmode={inputMode()}
          minlength={length()}
          maxlength={length()}
          pattern={hiddenInputPattern()}
          disabled={disabled()}
          readonly={readOnly()}
          required={required()}
          aria-hidden="true"
          tabindex={-1}
          style={name() ? undefined : PIN_TOP_ZERO_STYLE}
          onFocus={() => focusInput(0)}
          onInput={handleHiddenInputValueChange}
          onChange={handleHiddenInputValueChange}
          onInvalid={handleHiddenInputInvalid}
        />
      </Show>
    </OTPFieldRootContextProvider>
  )
}

export namespace OTPFieldRoot {
  export type State = OTPFieldRootState
  export type Props = OTPFieldRootProps
  export type ValidationType = OTPValidationType
  export type ChangeEventReason = OTPFieldRootChangeEventReason
  export type ChangeEventDetails = OTPFieldRootChangeEventDetails
  export type InvalidEventReason = OTPFieldRootInvalidEventReason
  export type InvalidEventDetails = OTPFieldRootInvalidEventDetails
  export type CompleteEventReason = OTPFieldRootCompleteEventReason
  export type CompleteEventDetails = OTPFieldRootCompleteEventDetails
}
