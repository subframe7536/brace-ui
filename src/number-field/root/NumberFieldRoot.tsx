import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, flush, omit, onCleanup, onSettled, untrack } from 'solid-js'

import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/event-details'
import { attachEventListener } from '../../internals/event-listener'
import { useFieldRootContext } from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { useFormContext } from '../../internals/form-context'
import {
  createFormResetListener,
  getResetFormFromEvent,
  preserveNativeControlOnReset,
} from '../../internals/form-reset'
import { HiddenInput } from '../../internals/hidden-input'
import { useLabelableId } from '../../internals/labelable-provider'
import { formatNumber } from '../../internals/number-format'
import { getActiveElement, isIOSPlatform } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import {
  CHANGE_VALUE_TICK_DELAY,
  NUMBER_FIELD_REASONS,
  START_AUTO_CHANGE_DELAY,
} from '../utils/constants'
import { getNumberLocaleDetails } from '../utils/parse'
import type {
  ChangeEventCustomProperties,
  EventWithOptionalKeyState,
  IncrementValueParameters,
} from '../utils/types'
import { toValidatedNumber } from '../utils/validate'

import { NumberFieldRootContextProvider } from './NumberFieldRootContext'
import type { InputMode, NumberFieldRootContextValue } from './NumberFieldRootContext'

const NUMBER_FIELD_HIDDEN_INPUT_STYLE: JSX.CSSProperties = {
  position: 'fixed',
  top: '-1px',
  left: 0,
  'pointer-events': 'none',
}

export interface NumberFieldRootState extends FieldRootState, Record<string, unknown> {
  /**
   * The raw numeric value of the field.
   */
  value: number | null
  /**
   * The formatted string value presented in the input element.
   */
  inputValue: string
  /**
   * Whether the user must enter a value before submitting a form.
   */
  required: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to change the field value.
   */
  readOnly: boolean
  /**
   * Whether the user is currently scrubbing the field.
   */
  scrubbing: boolean
}

export type NumberFieldRootChangeEventReason =
  | typeof NUMBER_FIELD_REASONS.inputChange
  | typeof NUMBER_FIELD_REASONS.inputClear
  | typeof NUMBER_FIELD_REASONS.inputBlur
  | typeof NUMBER_FIELD_REASONS.inputPaste
  | typeof NUMBER_FIELD_REASONS.keyboard
  | typeof NUMBER_FIELD_REASONS.incrementPress
  | typeof NUMBER_FIELD_REASONS.decrementPress
  | typeof NUMBER_FIELD_REASONS.wheel
  | typeof NUMBER_FIELD_REASONS.scrub
  | typeof NUMBER_FIELD_REASONS.none

export type NumberFieldRootChangeEventDetails = BaseUIChangeEventDetails<
  NumberFieldRootChangeEventReason,
  ChangeEventCustomProperties
>

// `none` is kept for consistency with other components even though the number field never
// commits with it.
export type NumberFieldRootCommitEventReason =
  | typeof NUMBER_FIELD_REASONS.inputBlur
  | typeof NUMBER_FIELD_REASONS.inputClear
  | typeof NUMBER_FIELD_REASONS.keyboard
  | typeof NUMBER_FIELD_REASONS.incrementPress
  | typeof NUMBER_FIELD_REASONS.decrementPress
  | typeof NUMBER_FIELD_REASONS.wheel
  | typeof NUMBER_FIELD_REASONS.scrub
  | typeof NUMBER_FIELD_REASONS.none

export type NumberFieldRootCommitEventDetails =
  BaseUIGenericEventDetails<NumberFieldRootCommitEventReason>

export type NumberFieldRepeatPointerType = 'mouse' | 'touch' | 'pen'

export interface NumberFieldRepeatOptions {
  /**
   * Delay in milliseconds before press-and-hold auto-repeat begins.
   * @default 400
   */
  delay?: number | undefined
  /**
   * Interval in milliseconds between repeated steps while held.
   * @default 60
   */
  interval?: number | undefined
  /**
   * Minimum time in milliseconds between repeated steps; steps triggered sooner are skipped.
   * `0` disables throttling.
   * @default 0
   */
  throttle?: number | undefined
  /**
   * Pointer types allowed to trigger press-and-hold auto-repeat.
   * By default, only non-touch pointers (such as `'mouse'`) trigger auto-repeat while `'touch'` and `'pen'` step once on click.
   * Pass `'all'` or include `'touch'` / `'pen'` to opt in to touch/pen auto-repeat.
   */
  pointerTypes?:
    | 'all'
    | NumberFieldRepeatPointerType
    | ReadonlyArray<NumberFieldRepeatPointerType>
    | undefined
}

export interface NumberFieldRootProps extends Omit<
  BaseUIComponentProps<'div', NumberFieldRootState>,
  'onChange'
> {
  /**
   * The id of the input element.
   */
  id?: string | undefined
  /**
   * The minimum value of the input element.
   */
  min?: number | undefined
  /**
   * The maximum value of the input element.
   */
  max?: number | undefined
  /**
   * When true, direct text entry may be outside the `min`/`max` range without clamping,
   * so native range underflow/overflow validation can occur.
   * Step-based interactions (keyboard arrows, buttons, wheel, scrub) still clamp.
   * @default false
   */
  allowOutOfRange?: boolean | undefined
  /**
   * The small step value of the input element when incrementing while the alt key is held.
   * Snaps to multiples of this value when `snapOnStep` is enabled.
   * @default 0.1
   */
  smallStep?: number | undefined
  /**
   * Amount to increment and decrement with the buttons and arrow keys, or to scrub with pointer movement in the scrub area.
   * To always enable step validation on form submission, specify the `min` prop explicitly in conjunction with this prop.
   * Specify `step="any"` to always disable step validation; interactive stepping then uses a base amount of `1`, while the alt and shift keys still step by `smallStep` and `largeStep`.
   * @default 1
   */
  step?: number | 'any' | undefined
  /**
   * The large step value of the input element when incrementing while the shift key is held.
   * Snaps to multiples of this value when `snapOnStep` is enabled.
   * @default 10
   */
  largeStep?: number | undefined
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
   * Identifies the form that owns the hidden input.
   * Useful when the number field is rendered outside the form.
   */
  form?: string | undefined
  /**
   * The raw numeric value of the field.
   */
  value?: number | null | undefined
  /**
   * The uncontrolled value of the field when it's initially rendered.
   *
   * To render a controlled number field, use the `value` prop instead.
   */
  defaultValue?: number | undefined
  /**
   * Whether to allow the user to scrub the input value with the mouse wheel while focused and
   * hovering over the input.
   * @default false
   */
  allowWheelScrub?: boolean | undefined
  /**
   * Whether the value should snap to the nearest step when incrementing or decrementing.
   * @default false
   */
  snapOnStep?: boolean | undefined
  /**
   * Options to format the input value.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * Callback fired when the number value changes.
   *
   * The `eventDetails.reason` indicates what triggered the change:
   * - `'input-change'` for parseable typing or programmatic text updates
   * - `'input-clear'` when the field becomes empty
   * - `'input-blur'` when formatting (and clamping, if enabled) occurs on blur
   * - `'input-paste'` for paste interactions
   * - `'keyboard'` for arrow-key/Home/End stepping (typing digits uses `'input-change'`/`'input-clear'`)
   * - `'increment-press'` / `'decrement-press'` for button presses on the increment and decrement controls
   * - `'wheel'` for wheel-based scrubbing
   * - `'scrub'` for scrub area drags
   */
  onValueChange?:
    | ((value: number | null, eventDetails: NumberFieldRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Callback function that is fired when the value is committed.
   * It runs later than `onValueChange`, when:
   * - The input is blurred after typing a value.
   * - The pointer is released after scrubbing or pressing the increment/decrement buttons.
   *
   * It runs simultaneously with `onValueChange` when interacting with the keyboard or the
   * mouse wheel.
   *
   * **Warning**: This is a generic event not a change event.
   */
  onValueCommitted?:
    | ((value: number | null, eventDetails: NumberFieldRoot.CommitEventDetails) => void)
    | undefined
  /**
   * The locale of the input element.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Controls press-and-hold auto-repeat behavior on stepper buttons.
   * Pass `false` to disable auto-repeat, or an object to customize
   * `{ delay, interval, throttle, pointerTypes }`.
   * @default true
   */
  repeat?: boolean | NumberFieldRepeatOptions | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: JSX.Ref<HTMLInputElement> | undefined
}

/**
 * Groups all parts of the number field and manages its state.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
function flushOutsideAction(): void {
  try {
    flush()
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('FLUSH_IN_ACTION')) {
      throw error
    }
  }
}

export function NumberFieldRoot(props: NumberFieldRootProps): JSX.Element {
  const field = useFieldRootContext(true)
  const formContext = useFormContext()

  const disabled = (): boolean => Boolean(field.disabled() || props.disabled)
  const readOnly = (): boolean => Boolean(props.readOnly)
  const required = (): boolean => Boolean(props.required)
  const nameProp = (): string | undefined => props.name
  const name = (): string | undefined => field.name() ?? props.name
  const form = (): string | undefined => props.form
  const min = (): number | undefined => props.min
  const max = (): number | undefined => props.max
  const smallStep = (): number => props.smallStep ?? 0.1
  const stepProp = (): number | 'any' => props.step ?? 1
  const step = (): number => (stepProp() === 'any' ? 1 : (stepProp() as number))
  const largeStep = (): number => props.largeStep ?? 10
  const allowWheelScrub = (): boolean => Boolean(props.allowWheelScrub)
  const snapOnStep = (): boolean => Boolean(props.snapOnStep)
  const allowOutOfRange = (): boolean => Boolean(props.allowOutOfRange)
  const locale = (): Intl.LocalesArgument | undefined => props.locale
  const format = (): Intl.NumberFormatOptions | undefined => props.format
  const repeatEnabled = (): boolean => props.repeat !== false
  const repeatDelay = (): number => {
    const delay =
      typeof props.repeat === 'object' && props.repeat !== null ? props.repeat.delay : undefined
    return typeof delay === 'number' && Number.isFinite(delay) && delay >= 0
      ? delay
      : START_AUTO_CHANGE_DELAY
  }
  const repeatInterval = (): number => {
    const interval =
      typeof props.repeat === 'object' && props.repeat !== null ? props.repeat.interval : undefined
    return typeof interval === 'number' && Number.isFinite(interval) && interval >= 0
      ? interval
      : CHANGE_VALUE_TICK_DELAY
  }
  const repeatThrottle = (): number => {
    const throttle =
      typeof props.repeat === 'object' && props.repeat !== null ? props.repeat.throttle : undefined
    return typeof throttle === 'number' && Number.isFinite(throttle) && throttle >= 0 ? throttle : 0
  }
  const repeatPointerTypes = (): NumberFieldRepeatOptions['pointerTypes'] =>
    typeof props.repeat === 'object' && props.repeat !== null
      ? props.repeat.pointerTypes
      : undefined

  const minWithDefault = (): number => min() ?? Number.MIN_SAFE_INTEGER
  const maxWithDefault = (): number => max() ?? Number.MAX_SAFE_INTEGER
  const minWithZeroDefault = (): number => min() ?? 0

  const id = useLabelableId({ id: () => props.id })

  const [isScrubbing, setIsScrubbing] = createSignal(false, { ownedWrite: true })
  const [uncontrolledValue, setUncontrolledValue] = createSignal<number | null>(
    untrack(() => props.defaultValue ?? null),
  )

  const isControlled = (): boolean => props.value !== undefined
  const value = (): number | null => (isControlled() ? (props.value ?? null) : uncontrolledValue())

  const [inputElement, setInputElement] = createSignal<HTMLInputElement | null>(null, {
    ownedWrite: true,
  })
  const [hiddenInputElement, setHiddenInputElement] = createSignal<HTMLInputElement | null>(null)
  let hiddenInputEl: HTMLInputElement | null = null

  // Synchronous mirror of the latest uncontrolled value across press-and-hold ticks before Solid 2 flushes signals.
  let latestUncontrolledValue: number | null = untrack(() => props.defaultValue ?? null)
  let hasPendingCommit = false
  let allowInputSync = true
  let lastChangedValue: number | null = null

  const getLatestValue = (): number | null =>
    untrack(isControlled) ? untrack(value) : latestUncontrolledValue

  createEffect(
    () => value(),
    (currentValue) => {
      if (hiddenInputEl) {
        const expected = currentValue === null ? '' : String(currentValue)
        if (hiddenInputEl.value !== expected) {
          hiddenInputEl.value = expected
        }
      }
    },
  )

  if (field.hasProvider) {
    createEffect(
      () => value(),
      (currentValue) => {
        field.setFilled(currentValue !== null)
      },
    )
  }

  const [inputValue, setInputValue] = createSignal<string>((prev) => {
    const currentValue = value()
    const currentLocale = locale()
    const currentFormat = format()
    if (!allowInputSync && prev !== undefined) {
      return prev
    }
    return formatNumber(currentValue, currentLocale, currentFormat)
  })

  const [isIOS, setIsIOS] = createSignal(false)
  onSettled(() => {
    if (isIOSPlatform()) {
      setIsIOS(true)
    }
  })

  const inputMode = (): InputMode => {
    if (!isIOS()) {
      return 'numeric'
    }
    // iOS numeric software keyboard doesn't have a minus key, so use 'text' when negatives are allowed,
    // and 'decimal' when only non-negative numbers are allowed.
    return minWithDefault() >= 0 ? 'decimal' : 'text'
  }

  const onValueCommitted = (
    nextValue: number | null,
    eventDetails: NumberFieldRoot.CommitEventDetails,
  ): void => {
    hasPendingCommit = false
    props.onValueCommitted?.(nextValue, eventDetails)
  }

  const getAllowedNonNumericKeys = () => {
    const details = getNumberLocaleDetails(untrack(locale), untrack(format))
    return untrack(minWithDefault) < 0 || untrack(allowOutOfRange)
      ? details.signedKeys
      : details.keys
  }
  const getStepAmount = (event?: EventWithOptionalKeyState): number => {
    if (event?.altKey) {
      return untrack(smallStep)
    }
    if (event?.shiftKey) {
      return untrack(largeStep)
    }
    return untrack(step)
  }

  const setValue = (
    unvalidatedValue: number | null,
    details: NumberFieldRoot.ChangeEventDetails,
    signedStep?: number,
    steps?: number,
  ): boolean => {
    const eventWithOptionalKeyState = details.event as EventWithOptionalKeyState

    const isInputReason =
      details.reason.startsWith('input-') || details.reason === NUMBER_FIELD_REASONS.none

    const shouldClampValue = !untrack(allowOutOfRange) || !isInputReason

    const validatedValue = toValidatedNumber(
      unvalidatedValue,
      signedStep,
      untrack(minWithDefault),
      untrack(maxWithDefault),
      untrack(snapOnStep) ? untrack(minWithZeroDefault) : undefined,
      untrack(format),
      eventWithOptionalKeyState?.altKey ?? false,
      shouldClampValue,
      steps,
    )

    const currentValue = untrack(value)
    const shouldFireChange =
      validatedValue !== currentValue ||
      (isInputReason && (unvalidatedValue !== currentValue || allowInputSync === false))

    const controlled = untrack(isControlled)
    if (shouldFireChange) {
      props.onValueChange?.(validatedValue, details)

      if (details.isCanceled) {
        return false
      }

      if (controlled) {
        if (props.onValueChange) {
          flushOutsideAction()
        }
      } else {
        setUncontrolledValue(validatedValue)
        latestUncontrolledValue = validatedValue
      }
    }

    const nextValue = controlled ? untrack(value) : validatedValue
    if (shouldFireChange) {
      if (!controlled || nextValue !== currentValue) {
        field.setDirty(nextValue !== untrack(field.validityData).initialValue)
      }
      hasPendingCommit = true
    }

    lastChangedValue = validatedValue

    if (hiddenInputEl) {
      const expectedHidden = nextValue === null ? '' : String(nextValue)
      if (hiddenInputEl.value !== expectedHidden) {
        hiddenInputEl.value = expectedHidden
      }
    }

    if (allowInputSync) {
      setInputValue(formatNumber(nextValue, untrack(locale), untrack(format)))
    }

    return shouldFireChange
  }

  const incrementValue = (
    amount: number,
    { direction, currentValue, event, reason, steps = 1 }: IncrementValueParameters,
  ): boolean => {
    const prevValue =
      currentValue === undefined || currentValue === null ? getLatestValue() : currentValue

    if (typeof prevValue !== 'number') {
      return setValue(0, createChangeEventDetails(reason, event as never))
    }

    const offset = amount * direction * steps
    return setValue(
      prevValue,
      createChangeEventDetails(reason, event as never, undefined, {
        direction,
        offset,
      }),
      amount * direction,
      steps,
    )
  }

  createEffect(
    () => [isControlled(), value(), inputValue(), inputElement(), hiddenInputElement()] as const,
    ([controlled, currentVal, currentText, inputEl, hiddenEl]) => {
      if (!controlled) {
        return
      }
      if (inputEl && inputEl.defaultValue !== currentText) {
        inputEl.defaultValue = currentText
      }
      const hiddenText = currentVal === null ? '' : String(currentVal)
      if (hiddenEl && hiddenEl.defaultValue !== hiddenText) {
        hiddenEl.defaultValue = hiddenText
      }
    },
  )

  // Native <form> reset handling for uncontrolled number fields.
  createFormResetListener(
    hiddenInputElement,
    (event) => {
      if (untrack(isControlled)) {
        const expectedText = untrack(inputValue)
        const expectedHidden = untrack(value) === null ? '' : String(untrack(value))
        const inputEl = untrack(inputElement)
        if (inputEl) {
          inputEl.defaultValue = expectedText
          inputEl.value = expectedText
        }
        if (hiddenInputEl) {
          hiddenInputEl.defaultValue = expectedHidden
          hiddenInputEl.value = expectedHidden
        }
        queueMicrotask(() => {
          const currentInputEl = untrack(inputElement)
          if (currentInputEl) {
            currentInputEl.value = untrack(inputValue)
          }
          if (hiddenInputEl) {
            const v = untrack(value)
            hiddenInputEl.value = v === null ? '' : String(v)
          }
        })
        return
      }
      const resetValue = untrack(() => props.defaultValue ?? null)
      const details = createChangeEventDetails(NUMBER_FIELD_REASONS.none, event)
      props.onValueChange?.(resetValue, details)

      if (details.isCanceled) {
        preserveNativeControlOnReset(
          untrack(inputElement),
          untrack(inputValue),
          getResetFormFromEvent(event),
        )
        const currentVal = untrack(value)
        preserveNativeControlOnReset(
          hiddenInputEl,
          currentVal === null ? '' : String(currentVal),
          getResetFormFromEvent(event),
        )
        return
      }

      const formattedReset = formatNumber(resetValue, untrack(locale), untrack(format))
      const resetForm = getResetFormFromEvent(event)
      allowInputSync = true
      setUncontrolledValue(resetValue)
      latestUncontrolledValue = resetValue
      lastChangedValue = resetValue
      setInputValue(formattedReset)
      preserveNativeControlOnReset(untrack(inputElement), formattedReset, resetForm)
      preserveNativeControlOnReset(
        hiddenInputEl,
        resetValue === null ? '' : String(resetValue),
        resetForm,
      )
      field.setDirty(resetValue !== untrack(field.validityData).initialValue)
      field.setFilled(resetValue !== null)
      formContext.clearErrors(untrack(name), hiddenInputEl ?? untrack(inputElement))
    },
    form,
  )

  const focusInput = (): void => {
    const input = untrack(inputElement)
    if (!input) {
      return
    }
    const length = input.value.length
    try {
      input.setSelectionRange(length, length)
    } catch {
      // Ignore if input type does not support selection range.
    }
    input.focus()
  }

  // Non-passive wheel listener to scrub the value when focused and `allowWheelScrub` is true.
  createEffect(
    () => [inputElement(), disabled(), readOnly(), allowWheelScrub()] as const,
    ([el, isDisabled, isReadOnly, wheelEnabled]) => {
      if (!el || isDisabled || isReadOnly || !wheelEnabled) {
        return
      }

      const handleWheel = (event: WheelEvent) => {
        const doc = el.ownerDocument ?? document
        if (event.ctrlKey || getActiveElement(doc) !== el) {
          return
        }

        const isHorizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)
        const delta = event.shiftKey && isHorizontal ? event.deltaX : event.deltaY

        if (delta === 0 || (!event.shiftKey && isHorizontal)) {
          return
        }

        event.preventDefault()
        allowInputSync = true

        const amount = getStepAmount(event)
        const changed = incrementValue(amount, {
          direction: delta > 0 ? -1 : 1,
          event,
          reason: NUMBER_FIELD_REASONS.wheel,
        })
        if (changed) {
          onValueCommitted(
            lastChangedValue,
            createGenericEventDetails(NUMBER_FIELD_REASONS.wheel, event as never),
          )
        }
      }

      return attachEventListener(el, 'wheel', handleWheel, { passive: false })
    },
  )

  const assignHiddenInputRef = (el: HTMLInputElement): void => {
    hiddenInputEl = el
    field.validation.setInputElement(el)
    setHiddenInputElement(el)
  }

  onCleanup(() => {
    if (hiddenInputEl && field.validation.getInputElement() === hiddenInputEl) {
      field.validation.setInputElement(null)
    }
    hiddenInputEl = null
  })

  const state: NumberFieldRootState = mergeGetterState(field.state, {
    get disabled() {
      return disabled()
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
    get inputValue() {
      return inputValue()
    },
    get scrubbing() {
      return isScrubbing()
    },
  })

  const contextValue: NumberFieldRootContextValue = {
    inputElement,
    setInputElement,
    getHiddenInputElement: () => hiddenInputEl,
    focusInput,
    minWithDefault,
    maxWithDefault,
    id,
    form,
    setValue,
    incrementValue,
    getStepAmount,
    getAllowInputSync: () => allowInputSync,
    setAllowInputSync: (allow) => {
      allowInputSync = allow
    },
    getLastChangedValue: () => lastChangedValue,
    setLastChangedValue: (val) => {
      lastChangedValue = val
    },
    getHasPendingCommit: () => hasPendingCommit,
    name,
    nameProp,
    inputMode,
    getAllowedNonNumericKeys,
    min,
    max,
    setInputValue,
    locale,
    format,
    setIsScrubbing,
    state,
    onValueCommitted,
    repeatEnabled,
    repeatDelay,
    repeatInterval,
    repeatThrottle,
    repeatPointerTypes,
  }

  const handleHiddenInputChange = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (event.defaultPrevented || untrack(disabled) || untrack(readOnly)) {
      const currentValue = untrack(value)
      const expected = currentValue === null ? '' : String(currentValue)
      if (event.currentTarget.value !== expected) {
        event.currentTarget.value = expected
      }
      return
    }

    // Handle browser autofill.
    const nextValue = event.currentTarget.valueAsNumber
    const parsedValue = Number.isNaN(nextValue) ? null : nextValue
    const details = createChangeEventDetails(NUMBER_FIELD_REASONS.none, event)
    const previousValue = untrack(value)

    allowInputSync = true
    const applied = setValue(parsedValue, details)
    const controlled = untrack(isControlled)
    const confirmedValue = controlled ? untrack(value) : latestUncontrolledValue
    const expected = confirmedValue === null ? '' : String(confirmedValue)
    if (event.currentTarget.value !== expected) {
      event.currentTarget.value = expected
    }
    if (!applied || details.isCanceled || confirmedValue === previousValue) {
      return
    }
    if (!controlled || !props.onValueChange || !untrack(inputElement)) {
      formContext.clearErrors(untrack(name), event.currentTarget)
      field.validation.change(confirmedValue)
    }
  }

  const rest = omit(
    props,
    'id',
    'min',
    'max',
    'smallStep',
    'step',
    'largeStep',
    'required',
    'disabled',
    'readOnly',
    'form',
    'name',
    'defaultValue',
    'value',
    'onValueChange',
    'onValueCommitted',
    'allowWheelScrub',
    'snapOnStep',
    'allowOutOfRange',
    'format',
    'locale',
    'repeat',
    'inputRef',
    'children',
  )

  return (
    <NumberFieldRootContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        data-scrubbing={isScrubbing()}
        data-disabled={disabled()}
        data-readonly={readOnly()}
        data-required={required()}
        data-valid={state.valid === true}
        data-invalid={state.valid === false}
        data-touched={state.touched}
        data-dirty={state.dirty}
        data-filled={state.filled}
        data-focused={state.focused}
        {...rest}
      >
        {props.children}
      </Render>
      <HiddenInput
        ref={[props.inputRef, assignHiddenInputRef]}
        type="number"
        form={form()}
        name={name()}
        value={value() ?? ''}
        min={min()}
        max={max()}
        step={stepProp()}
        disabled={disabled()}
        readonly={readOnly()}
        required={required()}
        aria-hidden="true"
        tabindex={-1}
        style={NUMBER_FIELD_HIDDEN_INPUT_STYLE}
        onFocus={() => focusInput()}
        onChange={handleHiddenInputChange}
      />
    </NumberFieldRootContextProvider>
  )
}

export namespace NumberFieldRoot {
  export type State = NumberFieldRootState
  export type Props = NumberFieldRootProps
  export type ChangeEventReason = NumberFieldRootChangeEventReason
  export type ChangeEventDetails = NumberFieldRootChangeEventDetails
  export type CommitEventReason = NumberFieldRootCommitEventReason
  export type CommitEventDetails = NumberFieldRootCommitEventDetails
}
