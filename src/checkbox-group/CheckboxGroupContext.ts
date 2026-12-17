import type { Accessor } from 'solid-js'

import { createContextProvider } from '../internals/create-context-provider'
import type { BaseUIChangeEventDetails } from '../internals/event-details'
import type { FieldValidation } from '../internals/field-root-context'
import type { LabelableContextValue } from '../internals/labelable-provider'
import type { REASONS } from '../internals/reasons'

import type { UseCheckboxGroupParentReturnValue } from './useCheckboxGroupParent'

export interface CheckboxGroupContextValue {
  value: Accessor<Array<string>>
  setValue: (
    value: Array<string>,
    eventDetails: BaseUIChangeEventDetails<typeof REASONS.none>,
  ) => void
  allValues: Accessor<Array<string> | undefined>
  parent: UseCheckboxGroupParentReturnValue
  disabled: Accessor<boolean>
  validation: FieldValidation
  getFormValue: () => Array<string>
  /**
   * `registerControlId` of the labelable scope the group renders in. A checkbox seeing the same
   * function shares that scope, so the group, not the checkbox, is the field's control.
   */
  registerControlId: LabelableContextValue['registerControlId']
}

export const [CheckboxGroupContextProvider, useCheckboxGroupContext] =
  createContextProvider<CheckboxGroupContextValue>('CheckboxGroup', { optional: true })
