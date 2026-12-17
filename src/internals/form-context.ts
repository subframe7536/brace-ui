import type { Accessor } from 'solid-js'

import { createContextProvider } from './create-context-provider'
import type { FieldValidityData } from './field-root-context'

/**
 * Determines when a form or field should be validated.
 *
 * - `'onSubmit'` (default): validates the field when the form is submitted, afterwards fields re-validate on change.
 * - `'onBlur'`: validates a field when it loses focus.
 * - `'onChange'`: validates the field on every change to its value.
 */
export type FormValidationMode = 'onSubmit' | 'onBlur' | 'onChange'

/**
 * External validation errors keyed by field `name`, typically returned after submission
 * by a server or form action. Each entry may be a single message or an array of messages.
 */
export type FormErrors = Record<string, string | Array<string>>

/**
 * Registry entry stored for each field participating in a surrounding `<Form>`.
 */
export interface FormFieldRegistration {
  /**
   * Identifies the field when the form is submitted or validated.
   */
  name: string | undefined
  /**
   * After this returns, the field registry entry reflects the latest synchronous
   * validity verdict. Async validators do not block submit.
   */
  validate: () => void
  /**
   * Latest validity snapshot reported by the field.
   */
  validityData: FieldValidityData
  /**
   * Returns the field's focusable control element.
   */
  getControlElement: () => HTMLElement | null
  /**
   * Returns the field's current value for `onFormSubmit` aggregation.
   */
  getValue: () => unknown
  /**
   * Returns whether this field is currently eligible for the given `<form>` element.
   */
  isEligible?: ((form: HTMLFormElement | null) => boolean) | undefined
}

/**
 * Reactive context value provided by `<Form>` to descendant `<Field.Root>` instances
 * and form controls.
 */
export interface FormContextValue {
  /**
   * External validation errors keyed by field `name`.
   */
  errors: Accessor<FormErrors>
  /**
   * Clears external errors for the given field `name` when `control` (if provided) is owned by this form.
   */
  clearErrors: (name: string | undefined, control?: Element | null) => void
  /**
   * Returns the `<form>` DOM element imperatively without reactive tracking.
   */
  getElement: () => HTMLFormElement | null
  /**
   * Reactive accessor for the `<form>` DOM element (used in tracking scopes).
   */
  element?: Accessor<HTMLFormElement | null> | undefined
  /**
   * Map of registered fields in this form.
   */
  fields: Map<string, FormFieldRegistration>
  /**
   * Validation mode inherited by descendant fields.
   */
  validationMode: Accessor<FormValidationMode>
  /**
   * Returns how many times submission has been attempted.
   */
  getSubmitCount: () => number
  /**
   * Whether a real `<Form>` provider is present in the ancestor tree.
   */
  readonly hasProvider?: boolean
}

const NOOP = () => {}
const EMPTY_ERRORS: FormErrors = Object.freeze({})

/**
 * Default fallback context value used when `useFormContext()` is called outside `<Form>`.
 */
function createNoopFieldsMap(): Map<string, FormFieldRegistration> {
  const empty = new Map<string, FormFieldRegistration>()
  empty.set = () => empty
  empty.delete = () => false
  return empty
}

export const DEFAULT_FORM_CONTEXT: FormContextValue = {
  hasProvider: false,
  getElement: () => null,
  fields: createNoopFieldsMap(),
  errors: () => EMPTY_ERRORS,
  clearErrors: NOOP,
  validationMode: () => 'onSubmit',
  getSubmitCount: () => 0,
}

export const [FormContextProvider, useFormContext] = createContextProvider<FormContextValue>(
  'Form',
  {
    defaultValue: DEFAULT_FORM_CONTEXT,
  },
)
