import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { isEligibleInput } from '../field/root/useFieldValidation'
import { useFieldsetRootContext } from '../fieldset/root/FieldsetRootContext'
import { createControllableValue } from '../internals/controllable-value'
import { createChangeEventDetails } from '../internals/event-details'
import type { BaseUIChangeEventDetails } from '../internals/event-details'
import {
  createFieldValueSync,
  useFieldRootContext,
  useRegisterFieldControl,
} from '../internals/field-root-context'
import type { FieldRootState } from '../internals/field-root-context'
import { useFormContext } from '../internals/form-context'
import {
  createFormResetListener,
  getResetFormFromEvent,
  preserveNativeControlsInContainerOnReset,
} from '../internals/form-reset'
import { areArraysEqual } from '../internals/item-equality'
import { useLabelableContext, useLabelableId } from '../internals/labelable-provider'
import { REASONS } from '../internals/reasons'
import { Render } from '../internals/render'
import type { BaseUIComponentProps } from '../internals/types'
import { createId, mergeGetterState } from '../internals/utils'

import { CheckboxGroupContextProvider } from './CheckboxGroupContext'
import type { CheckboxGroupContextValue } from './CheckboxGroupContext'
import { useCheckboxGroupParent } from './useCheckboxGroupParent'

const EMPTY_ARRAY: Array<string> = []

export interface CheckboxGroupState extends FieldRootState, Record<string, unknown> {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export type CheckboxGroupChangeEventReason = typeof REASONS.none

export type CheckboxGroupChangeEventDetails =
  BaseUIChangeEventDetails<CheckboxGroupChangeEventReason>

export interface CheckboxGroupProps extends BaseUIComponentProps<'div', CheckboxGroupState> {
  /**
   * Names of the checkboxes in the group that should be ticked.
   * To render an uncontrolled checkbox group, use the `defaultValue` prop instead.
   */
  value?: Array<string> | undefined
  /**
   * Names of the checkboxes in the group that should be initially ticked.
   * To render a controlled checkbox group, use the `value` prop instead.
   */
  defaultValue?: Array<string> | undefined
  /**
   * Event handler called when a checkbox in the group is ticked or unticked.
   */
  onValueChange?:
    | ((value: Array<string>, eventDetails: CheckboxGroupChangeEventDetails) => void)
    | undefined
  /**
   * Names of all checkboxes in the group. Use this when creating a parent checkbox.
   */
  allValues?: Array<string> | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * Provides a shared state to a series of checkboxes.
 *
 * Documentation: [Base UI Checkbox Group](https://base-ui.com/react/components/checkbox-group)
 */
export function CheckboxGroup(props: CheckboxGroupProps): JSX.Element {
  const field = useFieldRootContext(true)
  const labelable = useLabelableContext()
  const form = useFormContext()

  const fieldset = useFieldsetRootContext(true)
  const disabled = (): boolean =>
    Boolean(fieldset?.disabled() || field.disabled() || props.disabled)
  const allValues = (): Array<string> | undefined => props.allValues

  const [value, setValue] = createControllableValue<Array<string>, CheckboxGroupChangeEventDetails>(
    {
      value: () => props.value,
      defaultValue: () => props.defaultValue ?? EMPTY_ARRAY,
      onChange: (next, details) => props.onValueChange?.(next, details),
      equals: areArraysEqual,
    },
  )

  const parent = useCheckboxGroupParent({
    allValues,
    value,
    onValueChange: setValue,
  })

  // The group is the field's control and takes its name from `aria-labelledby`.
  useLabelableId({ id: null })

  const id = createId(() => props.id, 'checkbox-group')
  const [groupElement, setGroupElement] = createSignal<HTMLElement | null>(null)

  createEffect(
    () => [groupElement(), disabled()] as const,
    ([el, isDisabled]) => {
      if (el && el.tagName === 'FIELDSET') {
        ;(el as HTMLFieldSetElement).disabled = isDisabled
      }
    },
  )

  const getFormValue = (): Array<string> => {
    const currentValue = untrack(value)
    const formElement = form.getElement()
    if (!formElement) {
      return currentValue
    }

    const successfulValues = new Set<string>()
    for (const [input, registration] of field.validation.registeredInputs) {
      if (
        registration.value !== undefined &&
        input.checked &&
        isEligibleInput(input, formElement)
      ) {
        successfulValues.add(registration.value)
      }
    }

    return currentValue.filter((inputValue) => successfulValues.has(inputValue))
  }

  useRegisterFieldControl({
    field,
    enabled: () => Boolean(field.name()) && !disabled(),
    id,
    name: field.name,
    value,
    getControlElement: () => field.validation.getInputControl(),
    getValue: getFormValue,
  })

  createFieldValueSync({
    field,
    value,
    name: field.name,
    equals: areArraysEqual,
    isFilled: (v) => v.length > 0,
    isDirty: (nextValue, rawInitial) => {
      const initialValue = Array.isArray(rawInitial)
        ? (rawInitial as ReadonlyArray<string>)
        : EMPTY_ARRAY
      return !areArraysEqual(nextValue, initialValue)
    },
  })

  createFormResetListener(groupElement, (event) => {
    const groupEl = untrack(groupElement)
    const resetForm = getResetFormFromEvent(event)
    const preserveOwned = () =>
      preserveNativeControlsInContainerOnReset(groupEl, 'input[type="checkbox"]', {
        resetForm,
        isOwned: (el) => el.closest('[role="group"]') === groupEl,
      })
    if (untrack(() => props.value !== undefined)) {
      preserveOwned()
      return
    }
    const resetValue = untrack(() => props.defaultValue ?? EMPTY_ARRAY)
    if (areArraysEqual(untrack(value), resetValue)) {
      return
    }
    const details = createChangeEventDetails(REASONS.none, event)
    setValue(resetValue, details)
    if (details.isCanceled) {
      preserveOwned()
    }
  })

  const state: CheckboxGroupState = mergeGetterState(field.state, {
    get disabled() {
      return disabled()
    },
  })

  const contextValue: CheckboxGroupContextValue = {
    allValues,
    value,
    setValue,
    parent,
    disabled,
    validation: field.validation,
    registerControlId: labelable.registerControlId,
  }

  const rest = omit(
    props,
    'allValues',
    'defaultValue',
    'disabled',
    'id',
    'onValueChange',
    'value',
    'ref',
    'aria-labelledby',
    'aria-describedby',
  )

  return (
    <CheckboxGroupContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        id={props.id}
        role="group"
        aria-labelledby={props['aria-labelledby'] ?? labelable.labelId()}
        aria-describedby={labelable.getAriaDescribedBy(props['aria-describedby'])}
        data-disabled={disabled()}
        data-valid={state.valid === true}
        data-invalid={state.valid === false}
        data-touched={state.touched}
        data-dirty={state.dirty}
        data-filled={state.filled}
        data-focused={state.focused}
        {...rest}
        ref={[props.ref, (el) => setGroupElement(el as HTMLElement)]}
      />
    </CheckboxGroupContextProvider>
  )
}

export namespace CheckboxGroup {
  export type State = CheckboxGroupState
  export type Props = CheckboxGroupProps
  export type ChangeEventReason = CheckboxGroupChangeEventReason
  export type ChangeEventDetails = CheckboxGroupChangeEventDetails
}
