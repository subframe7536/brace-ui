import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createSignal, omit, onCleanup, onSettled, untrack } from 'solid-js'

import { createChangeEventDetails } from '../internals/event-details'
import type { BaseUIChangeEventDetails } from '../internals/event-details'
import { composeHandlers } from '../internals/events'
import {
  resolveFieldAriaProps,
  useFieldControlOwnerContext,
  useFieldRootContext,
  useRegisterFieldControl,
  useSetFieldFocused,
} from '../internals/field-root-context'
import type { FieldRootState } from '../internals/field-root-context'
import { useFormContext } from '../internals/form-context'
import {
  createFormResetListener,
  getResetFormFromEvent,
  preserveNativeControlOnReset,
} from '../internals/form-reset'
import { useLabelableContext, useLabelableId } from '../internals/labelable-provider'
import { REASONS } from '../internals/reasons'
import { Render } from '../internals/render'
import { createTimeout } from '../internals/timeout-manager'
import type { BaseUIComponentProps, ElementPropsOf } from '../internals/types'
import { mergeGetterState } from '../internals/utils'

function serializeValue(value: unknown): string | undefined {
  return value === undefined || value === null ? undefined : String(value)
}

function toOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

export interface InputState extends FieldRootState, Record<string, unknown> {}

export type InputChangeEventReason = typeof REASONS.none

export type InputChangeEventDetails = BaseUIChangeEventDetails<InputChangeEventReason>

export interface InputProps extends BaseUIComponentProps<'input', InputState> {
  /**
   * Callback fired when the `value` changes. Use when controlled.
   */
  onValueChange?: ((value: string, eventDetails: Input.ChangeEventDetails) => void) | undefined
  /**
   * The default value of the input. Use when uncontrolled.
   */
  defaultValue?: ElementPropsOf<'input'>['value'] | undefined
  /**
   * The value of the input. Use when controlled.
   */
  value?: ElementPropsOf<'input'>['value'] | undefined
}

/**
 * A native input element that automatically works with [Field](https://base-ui.com/react/components/field).
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Input](https://base-ui.com/react/components/input)
 */
function OwnedInput(props: InputProps & { ownerState: InputState }): JSX.Element {
  const ownedRest = omit(props, 'ownerState', 'onValueChange', 'defaultValue')
  return (
    <Render
      defaultTag="input"
      state={props.ownerState}
      {...ownedRest}
      onInput={
        props.onValueChange
          ? (composeHandlers(
              props.onInput as JSX.EventHandlerUnion<HTMLInputElement, InputEvent> | undefined,
              (event: Event & { currentTarget: HTMLInputElement; target: Element }) => {
                props.onValueChange?.(
                  event.currentTarget.value,
                  createChangeEventDetails(REASONS.none, event),
                )
              },
            ) as ElementPropsOf<'input'>['onInput'])
          : props.onInput
      }
    />
  )
}

function StandaloneInput(props: InputProps): JSX.Element {
  const field = useFieldRootContext(true)
  const form = useFormContext()
  const labelable = useLabelableContext()

  const disabled = (): boolean => Boolean(field.disabled() || props.disabled)
  const propName = (): string | undefined => toOptionalString(props.name)
  const name = (): string | undefined => field.name() ?? propName()
  const id = useLabelableId({ id: () => props.id })

  const isControlled = (): boolean => props.value !== undefined
  const serializedValue = (): string | undefined => serializeValue(props.value)

  const [inputElement, setInputElement] = createSignal<HTMLInputElement | null>(null)
  let inputEl: HTMLInputElement | null = null
  let disposed = false
  onCleanup(() => {
    disposed = true
    if (pendingResetTimer !== undefined) {
      clearTimeout(pendingResetTimer)
      pendingResetTimer = undefined
    }
  })
  const enterValidationTimeout = createTimeout()

  let hasAppliedDefaultValue = serializeValue(untrack(() => props.defaultValue)) !== undefined
  let uncontrolledValue = serializeValue(untrack(() => props.defaultValue)) ?? ''
  let lastEmittedValue = untrack(serializedValue) ?? uncontrolledValue
  let inputMutationSeq = 0
  let pendingResetTimer: ReturnType<typeof setTimeout> | undefined

  const setFocused = useSetFieldFocused(disabled, inputElement)

  const state: InputState = mergeGetterState(field.state, {
    get disabled() {
      return disabled()
    },
  })

  useRegisterFieldControl({
    field,
    enabled: () => !disabled(),
    id,
    name: propName,
    form: () => (typeof props.form === 'string' ? props.form : undefined),
    value: serializedValue,
    getControlElement: () => inputEl,
    getValue: () => inputEl?.value,
    onCleanup() {
      if (inputEl && field.validation.getInputElement() === inputEl) {
        field.validation.setInputElement(null)
      }
      inputEl = null
    },
  })

  createEffect(
    () => [serializedValue(), inputElement()] as const,
    ([controlledVal, el]) => {
      if (controlledVal !== undefined && el) {
        if (el.defaultValue !== controlledVal) {
          el.defaultValue = controlledVal
        }
        if (el.value !== controlledVal) {
          el.value = controlledVal
        }
      }
    },
  )

  createEffect(
    () => [isControlled(), serializeValue(props.defaultValue), inputElement()] as const,
    ([controlled, defaultVal, el]) => {
      if (controlled || !el) {
        return
      }
      if (defaultVal === undefined && !hasAppliedDefaultValue) {
        return
      }
      hasAppliedDefaultValue = true
      const nextDefault = defaultVal ?? ''
      if (el.defaultValue !== nextDefault) {
        el.defaultValue = nextDefault
      }
    },
  )

  onSettled(() => {
    if (!field.hasProvider) {
      return
    }
    const currentValue = untrack(serializedValue) ?? inputEl?.value
    if (currentValue !== undefined) {
      field.setFilled(currentValue !== '')
    }
  })

  let previousSerializedValue = untrack(serializedValue)
  createEffect(
    () => serializedValue(),
    (nextValue) => {
      if (nextValue === undefined) {
        previousSerializedValue = undefined
        return
      }

      lastEmittedValue = nextValue

      if (nextValue === previousSerializedValue) {
        return
      }

      previousSerializedValue = nextValue
      inputMutationSeq += 1
      if (field.hasProvider) {
        field.setFilled(nextValue !== '')
        field.setDirty(nextValue !== (untrack(field.validityData).initialValue ?? ''))
      }
      form.clearErrors(untrack(name), inputEl)
      field.validation.change(nextValue)
    },
    { defer: true },
  )

  createFormResetListener(
    inputElement,
    (event) => {
      const el = untrack(inputElement)
      const resetForm = getResetFormFromEvent(event)
      const expectedMutationSeq = inputMutationSeq
      const preResetCommitSeq = field.validation.getCommitSeq?.()

      const isResetStale = () =>
        disposed ||
        inputMutationSeq !== expectedMutationSeq ||
        (resetForm !== null && el !== null && el.form !== resetForm)

      const syncAcceptedResetValidation = (actualValue: string) => {
        const currentCommitSeq = field.validation.getCommitSeq?.()
        if (preResetCommitSeq !== undefined && currentCommitSeq !== preResetCommitSeq) {
          return
        }
        const resetSeq = field.validation.cancelPending?.()
        if (resetSeq !== undefined) {
          field.validation.syncValidity?.(actualValue, resetSeq)
        } else {
          field.validation.change(actualValue, true)
        }
      }

      if (untrack(isControlled)) {
        const currentVal = untrack(serializedValue) ?? ''
        preserveNativeControlOnReset(el, currentVal, resetForm)
        const finalizeControlledReset = () => {
          if (isResetStale() || event.defaultPrevented) {
            return
          }
          syncAcceptedResetValidation(untrack(serializedValue) ?? currentVal)
        }
        queueMicrotask(() => {
          if (isResetStale() || event.defaultPrevented) {
            return
          }
          if (pendingResetTimer !== undefined) {
            clearTimeout(pendingResetTimer)
          }
          pendingResetTimer = setTimeout(() => {
            pendingResetTimer = undefined
            finalizeControlledReset()
          }, 0)
        })
        return
      }

      const preResetValue = el?.value ?? uncontrolledValue
      const resetValue = el?.defaultValue ?? ''
      uncontrolledValue = resetValue
      lastEmittedValue = resetValue
      if (field.hasProvider) {
        field.setFilled(resetValue !== '')
      }

      const restoreCanceledReset = () => {
        if (el) {
          const actualValue = el.value
          uncontrolledValue = actualValue
          lastEmittedValue = actualValue
          if (field.hasProvider) {
            field.setFilled(actualValue !== '')
          }
        }
      }

      const finalizeReset = () => {
        if (isResetStale()) {
          return
        }
        if (event.defaultPrevented) {
          restoreCanceledReset()
          return
        }
        const actualValue = el?.value ?? resetValue
        uncontrolledValue = actualValue
        lastEmittedValue = actualValue
        if (field.hasProvider) {
          field.setFilled(actualValue !== '')
        }
        form.clearErrors(untrack(name), el)
        syncAcceptedResetValidation(actualValue)
      }

      queueMicrotask(() => {
        if (isResetStale()) {
          return
        }
        if (event.defaultPrevented) {
          restoreCanceledReset()
          return
        }
        // If native reset already mutated DOM value (e.g. scripted form.reset()), all reset
        // listeners have completed and the default action has run, so finalize immediately.
        // Otherwise (e.g. Chromium trusted reset button where microtasks run before the default
        // action or before late listeners), wait for the next task to confirm acceptance vs cancel.
        if (el && preResetValue !== resetValue && el.value !== preResetValue) {
          finalizeReset()
          return
        }
        if (pendingResetTimer !== undefined) {
          clearTimeout(pendingResetTimer)
        }
        pendingResetTimer = setTimeout(() => {
          pendingResetTimer = undefined
          finalizeReset()
        }, 0)
      })
    },
    () => (typeof props.form === 'string' ? props.form : undefined),
  )

  const assignRef = (el: HTMLInputElement): void => {
    inputEl = el
    field.validation.setInputElement(el)
    setInputElement(el)

    if (untrack(isControlled)) {
      const controlledVal = untrack(serializedValue) ?? ''
      el.value = controlledVal
      lastEmittedValue = controlledVal
    } else {
      const defaultVal = serializeValue(untrack(() => props.defaultValue))
      if (defaultVal !== undefined) {
        if (el.defaultValue !== defaultVal) {
          el.defaultValue = defaultVal
          el.value = defaultVal
        }
        uncontrolledValue = el.value
        lastEmittedValue = el.value
      } else {
        uncontrolledValue = el.value
        lastEmittedValue = el.value
      }
    }
  }

  const handleValueEvent = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    const inputValue = event.currentTarget.value
    const details = createChangeEventDetails(REASONS.none, event)
    props.onValueChange?.(inputValue, details)

    if (untrack(isControlled)) {
      const controlledVal = untrack(serializedValue) ?? ''
      if (details.isCanceled || event.currentTarget.value !== controlledVal) {
        event.currentTarget.value = controlledVal
      }
      lastEmittedValue = controlledVal
      return
    }

    inputMutationSeq += 1
    uncontrolledValue = inputValue
    lastEmittedValue = inputValue

    field.setDirty(inputValue !== (untrack(field.validityData).initialValue ?? ''))
    field.setFilled(inputValue !== '')

    if (!event.defaultPrevented && !details.isCanceled) {
      form.clearErrors(untrack(name), event.currentTarget)
      field.validation.change(inputValue)
    }
  }

  const handleChange = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (event.currentTarget.value !== lastEmittedValue) {
      handleValueEvent(event)
    }
  }

  const handleFocus = (): void => {
    setFocused(true)
  }

  const handleBlur = (
    event: FocusEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    field.setTouched(true)
    setFocused(false)

    if (untrack(field.validationMode) === 'onBlur') {
      const inputValue = event.currentTarget.value
      void field.validation.commit(inputValue)

      if (untrack(isControlled)) {
        queueMicrotask(() => {
          if (disposed) {
            return
          }
          const nextValue = inputEl?.value
          if (
            nextValue !== undefined &&
            nextValue !== inputValue &&
            nextValue !== (untrack(field.validityData).initialValue ?? '')
          ) {
            void field.validation.commit(nextValue)
          }
        })
      }
    }
  }

  const handleKeyDown = (
    event: KeyboardEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (event.currentTarget.tagName === 'INPUT' && event.key === 'Enter') {
      field.setTouched(true)
      const inputValue = event.currentTarget.value
      const formEl = event.currentTarget.form
      if (formEl && formEl === form.getElement() && !event.defaultPrevented) {
        const input = event.currentTarget
        const submitCount = form.getSubmitCount()

        enterValidationTimeout.start(0, () => {
          if (form.getSubmitCount() === submitCount) {
            void field.validation.commit(input.value)
          }
        })
      } else {
        void field.validation.commit(inputValue)
      }
    }
  }

  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation: field.validation,
    disabled,
    stateInvalid: () => state.valid === false,
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const rest = omit(
    props,
    'ref',
    'id',
    'name',
    'disabled',
    'value',
    'defaultValue',
    'onValueChange',
    'aria-invalid',
    'aria-describedby',
    'aria-labelledby',
    'onInput',
    'onChange',
    'onFocus',
    'onBlur',
    'onKeyDown',
  )

  const initialServerValue = isServer
    ? (untrack(serializedValue) ?? serializeValue(untrack(() => props.defaultValue)))
    : undefined

  return (
    <Render
      defaultTag="input"
      state={state}
      id={id()}
      name={name()}
      {...(isServer && initialServerValue !== undefined
        ? { value: initialServerValue }
        : undefined)}
      disabled={disabled()}
      aria-labelledby={props['aria-labelledby'] ?? labelable.labelId()}
      aria-invalid={ariaInvalid()}
      aria-describedby={ariaDescribedBy()}
      data-disabled={disabled()}
      data-valid={state.valid === true}
      data-invalid={state.valid === false}
      data-dirty={state.dirty}
      data-touched={state.touched}
      data-filled={state.filled}
      data-focused={state.focused}
      {...rest}
      ref={[props.ref, assignRef]}
      onInput={
        composeHandlers(
          props.onInput as JSX.EventHandlerUnion<HTMLInputElement, InputEvent> | undefined,
          handleValueEvent,
        ) as ElementPropsOf<'input'>['onInput']
      }
      onChange={
        composeHandlers(
          props.onChange as JSX.EventHandlerUnion<HTMLInputElement, Event> | undefined,
          handleChange,
        ) as ElementPropsOf<'input'>['onChange']
      }
      onFocus={
        composeHandlers(
          props.onFocus as JSX.EventHandlerUnion<HTMLInputElement, FocusEvent> | undefined,
          handleFocus,
        ) as ElementPropsOf<'input'>['onFocus']
      }
      onBlur={
        composeHandlers(
          props.onBlur as JSX.EventHandlerUnion<HTMLInputElement, FocusEvent> | undefined,
          handleBlur,
        ) as ElementPropsOf<'input'>['onBlur']
      }
      onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
    />
  )
}

export function Input(props: InputProps): JSX.Element {
  const ownerState = useFieldControlOwnerContext()
  return (
    <Show when={ownerState} fallback={<StandaloneInput {...props} />}>
      {(state) => <OwnedInput {...props} ownerState={state() as InputState} />}
    </Show>
  )
}

export namespace Input {
  export type Props = InputProps
  export type State = InputState
  export type ChangeEventReason = InputChangeEventReason
  export type ChangeEventDetails = InputChangeEventDetails
}
