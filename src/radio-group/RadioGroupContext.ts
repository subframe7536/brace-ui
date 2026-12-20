import type { Accessor, Setter } from 'solid-js'

import type { CompositeItem } from '../internals/composite'
import { createContextProvider } from '../internals/create-context-provider'
import type { BaseUIChangeEventDetails } from '../internals/event-details'
import type { FieldValidation } from '../internals/field-root-context'
import type { LabelableContextValue } from '../internals/labelable-provider'
import type { REASONS } from '../internals/reasons'

export interface RadioCompositeItem extends CompositeItem {
  checked: Accessor<boolean>
  value: Accessor<unknown>
  input: () => HTMLInputElement | null
}

export interface RadioGroupContextValue<Value = any> {
  disabled: Accessor<boolean>
  readOnly: Accessor<boolean>
  required: Accessor<boolean>
  form: Accessor<string | undefined>
  name: Accessor<string | undefined>
  checkedValue: Accessor<Value | undefined>
  isChecked: (value: Value) => boolean
  setCheckedValue: (
    value: Value,
    eventDetails: BaseUIChangeEventDetails<typeof REASONS.none>,
  ) => void
  touched: Accessor<boolean>
  setTouched: Setter<boolean>
  validation: FieldValidation
  registerInputRef: (
    element: HTMLInputElement | null,
    isChecked?: Accessor<boolean>,
    isDisabled?: Accessor<boolean>,
  ) => void | (() => void)
  registerItem: (item: RadioCompositeItem) => () => void
  getItemTabIndex: (item: RadioCompositeItem) => 0 | -1
  setActiveItem: (item: RadioCompositeItem) => void
  registerControlId: LabelableContextValue['registerControlId']
  syncNativeInputs: () => void
}

export const [RadioGroupContextProvider, useRadioGroupContext] =
  createContextProvider<RadioGroupContextValue>('RadioGroup', { optional: true })
