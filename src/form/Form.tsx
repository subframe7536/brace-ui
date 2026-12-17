import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { isElementOwnedByForm } from '../field/root/useFieldValidation'
import { createGenericEventDetails } from '../internals/event-details'
import type { BaseUIGenericEventDetails } from '../internals/event-details'
import { invokeHandlers } from '../internals/events'
import { bindActionsRef, getFormError } from '../internals/field-root-context'
import { FormContextProvider } from '../internals/form-context'
import type {
  FormContextValue,
  FormErrors,
  FormFieldRegistration,
  FormValidationMode,
} from '../internals/form-context'
import { REASONS } from '../internals/reasons'
import { Render } from '../internals/render'
import type { BaseUIComponentProps } from '../internals/types'

const EMPTY_ERRORS: FormErrors = Object.freeze({})

export type { FormErrors, FormValidationMode }

export type FormSubmitEventReason = typeof REASONS.none
export type FormSubmitEventDetails = BaseUIGenericEventDetails<FormSubmitEventReason>

export interface FormActions {
  validate: (fieldName?: string | undefined) => void
}

export interface FormState extends Record<string, unknown> {}

export interface FormProps<
  FormValues extends Record<string, any> = Record<string, any>,
> extends BaseUIComponentProps<'form', FormState> {
  /**
   * Determines when the form should be validated.
   * The `validationMode` prop on `<Field.Root>` takes precedence over this.
   *
   * - `onSubmit` (default): validates the field when the form is submitted, afterwards fields will re-validate on change.
   * - `onBlur`: validates a field when it loses focus.
   * - `onChange`: validates the field on every change to its value.
   *
   * @default 'onSubmit'
   */
  validationMode?: FormValidationMode | undefined
  /**
   * Validation errors returned externally, typically after submission by a server or a form action.
   * This should be an object where keys correspond to the `name` attribute on `<Field.Root>`,
   * and values correspond to error(s) related to that field.
   */
  errors?: FormErrors | undefined
  /**
   * Event handler called when errors are cleared.
   */
  onClearErrors?: ((errors: FormErrors) => void) | undefined
  /**
   * Event handler called when the form is submitted.
   * `preventDefault()` is called on the native submit event when used.
   */
  onFormSubmit?:
    | ((formValues: FormValues, eventDetails: FormSubmitEventDetails) => void)
    | undefined
  /**
   * Disables native browser constraint validation when `true`.
   * Alias for Solid's native `novalidate` attribute.
   * @default true
   */
  noValidate?: boolean | undefined
  /**
   * A ref to imperative actions.
   * - `validate`: Validates all fields when called. Optionally pass a field name to validate a single field.
   */
  actionsRef?: ((actions: FormActions) => void) | undefined
}

/**
 * A native form element with consolidated error handling.
 * Renders a `<form>` element.
 *
 * Documentation: [Base UI Form](https://base-ui.com/react/components/form)
 */
export function Form<FormValues extends Record<string, any> = Record<string, any>>(
  props: FormProps<FormValues>,
): JSX.Element {
  const fields = new Map<string, FormFieldRegistration>()
  const [formElement, setFormElement] = createSignal<HTMLFormElement | null>(null)
  let element: HTMLFormElement | null = null
  let submitted = false
  let submitCount = 0

  const [errors, setErrors] = createSignal<FormErrors>(() => props.errors ?? EMPTY_ERRORS)

  const validationMode = (): FormValidationMode => props.validationMode ?? 'onSubmit'

  function focusFirstInvalid(): boolean {
    let hasInvalid = false
    let firstControl: HTMLElement | null = null
    const currentErrors = untrack(errors)
    for (const field of fields.values()) {
      if (field.isEligible && !field.isEligible(element)) {
        continue
      }
      const externalError = getFormError(currentErrors, field.name)
      const hasExternalError = Boolean(
        Array.isArray(externalError) ? externalError.length : externalError,
      )
      if (field.validityData.state.valid !== false && !hasExternalError) {
        continue
      }
      hasInvalid = true
      const control = field.getControlElement()
      if (control && (!firstControl || comesBeforeInSameTree(control, firstControl))) {
        firstControl = control
      }
    }
    if (firstControl) {
      firstControl.focus()
      if (firstControl.tagName === 'INPUT') {
        ;(firstControl as HTMLInputElement).select()
      }
      return true
    }
    return hasInvalid
  }

  createEffect(
    () => errors(),
    () => {
      if (!submitted) {
        return
      }
      submitted = false
      focusFirstInvalid()
    },
  )

  const actions: FormActions = {
    validate(fieldName?: string) {
      if (fieldName) {
        for (const field of fields.values()) {
          if (field.name === fieldName && (!field.isEligible || field.isEligible(element))) {
            field.validate()
            break
          }
        }
      } else {
        fields.forEach((field) => {
          if (!field.isEligible || field.isEligible(element)) {
            field.validate()
          }
        })
      }
    },
  }

  bindActionsRef(props, actions)

  const clearErrors = (name: string | undefined, control?: Element | null) => {
    if (!name) {
      return
    }
    if (control && !isElementOwnedByForm(control, element)) {
      return
    }
    let updatedErrors: FormErrors | undefined
    setErrors((previousErrors) => {
      if (!Object.hasOwn(previousErrors, name)) {
        return previousErrors
      }
      const nextErrors = { ...previousErrors }
      delete nextErrors[name]
      updatedErrors = nextErrors
      return nextErrors
    })
    if (updatedErrors !== undefined) {
      props.onClearErrors?.(updatedErrors)
    }
  }

  const contextValue: FormContextValue = {
    getElement: () => element,
    element: formElement,
    fields,
    validationMode,
    hasProvider: true,
    errors,
    clearErrors,
    getSubmitCount: () => submitCount,
  }

  const rest = omit(
    props,
    'ref',
    'validationMode',
    'errors',
    'onClearErrors',
    'onSubmit',
    'onFormSubmit',
    'noValidate',
    'novalidate',
    'actionsRef',
  )

  return (
    <FormContextProvider value={contextValue}>
      <Render
        defaultTag="form"
        novalidate={props.noValidate ?? props.novalidate ?? true}
        {...rest}
        ref={[
          props.ref,
          (el: HTMLFormElement) => {
            element = el
            setFormElement(el)
          },
        ]}
        onSubmit={(event) => {
          submitCount += 1

          // Async validation isn't supported to stop the submit event.
          fields.forEach((field) => {
            if (!field.isEligible || field.isEligible(element)) {
              field.validate()
            }
          })

          if (focusFirstInvalid()) {
            event.preventDefault()
            return
          }

          submitted = true

          // oxlint-disable-next-line subf/solid-reactivity -- callback runs inside an event handler, not during render
          invokeHandlers(event, props.onSubmit, (baseEvent) => {
            if (props.onFormSubmit) {
              baseEvent.preventDefault()

              const formValues = {} as FormValues
              fields.forEach((field) => {
                if (field.name && (!field.isEligible || field.isEligible(element))) {
                  ;(formValues as Record<string, unknown>)[field.name] = field.getValue()
                }
              })

              props.onFormSubmit(formValues, createGenericEventDetails(REASONS.none, baseEvent))
            }
          })
        }}
      />
    </FormContextProvider>
  )
}

export namespace Form {
  export type Props<FormValues extends Record<string, any> = Record<string, any>> =
    FormProps<FormValues>
  export type State = FormState
  export type Actions = FormActions
  export type ValidationMode = FormValidationMode
  export type SubmitEventReason = FormSubmitEventReason
  export type SubmitEventDetails = FormSubmitEventDetails
  export type Values<FormValues extends Record<string, any> = Record<string, any>> = FormValues
}

function comesBeforeInSameTree(element: Node, reference: Node): boolean {
  const position = element.compareDocumentPosition(reference)
  return (
    (position & Node.DOCUMENT_POSITION_DISCONNECTED) === 0 &&
    (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  )
}
