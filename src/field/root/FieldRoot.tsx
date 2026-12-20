import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import {
  bindActionsRef,
  DEFAULT_VALIDITY_STATE,
  FieldControlOwnerProvider,
  FieldRootContextProvider,
  getFormError,
} from '../../internals/field-root-context'
import type {
  FieldControlRegistration,
  FieldValidationElement,
  FieldRootContextValue,
  FieldRootState as BaseFieldRootState,
  FieldValidityData,
  FieldValueSyncRegistration,
} from '../../internals/field-root-context'
import { useFormContext } from '../../internals/form-context'
import type { FormValidationMode } from '../../internals/form-context'
import { LabelableProvider } from '../../internals/labelable-provider'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { getCombinedFieldValidityData } from '../utils/getCombinedFieldValidityData'

import { isElementOwnedByForm, isEligibleInput, useFieldValidation } from './useFieldValidation'

export type { FieldValidityData }
export interface FieldRootState extends BaseFieldRootState, Record<string, unknown> {}

export interface FieldRootActions {
  validate: () => void
}

export interface FieldRootProps extends BaseUIComponentProps<'div', FieldRootState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * A function for custom validation. Return a string or an array of strings with the error message(s) if the value is invalid, or `null` if the value is valid.
   */
  validate?:
    | ((
        value: unknown,
        formValues: Record<string, unknown>,
      ) => string | Array<string> | null | void | Promise<string | Array<string> | null | void>)
    | undefined
  /**
   * Determines when the field should be validated.
   * This takes precedence over the `validationMode` prop on `<Form>`.
   */
  validationMode?: FormValidationMode | undefined
  /**
   * How long to wait between `validate` callbacks if `validationMode="onChange"` is used.
   * Specified in milliseconds.
   * @default 0
   */
  validationDebounceTime?: number | undefined
  /**
   * Whether the field is forcefully marked as invalid.
   */
  invalid?: boolean | undefined
  /**
   * Whether the field's value has been changed from its initial value.
   */
  dirty?: boolean | undefined
  /**
   * Whether the field has been touched.
   */
  touched?: boolean | undefined
  /**
   * A ref to imperative actions.
   */
  actionsRef?: ((actions: FieldRootActions) => void) | undefined
}

function getRegValue(r: FieldControlRegistration): unknown {
  return r.getValue ? r.getValue() : r.value
}

function FieldRootInner(props: FieldRootProps): JSX.Element {
  const {
    errors,
    fields,
    validationMode: formMode,
    getSubmitCount,
    getElement,
    element: formElement,
  } = useFormContext()
  const [touchedState, setTouchedState] = createSignal(false)
  const [dirtyState, setDirtyState] = createSignal(false)
  const [filledState, setFilledState] = createSignal(false)
  const [valueSync, setValueSync] = createSignal<FieldValueSyncRegistration | undefined>(undefined)
  const [focused, setFocused] = createSignal(false)
  const [regName, setRegName] = createSignal<string | undefined>(undefined)
  const [ownershipVersion, setOwnershipVersion] = createSignal(0)
  const [validityData, setValidityData] = createSignal<FieldValidityData>({
    state: DEFAULT_VALIDITY_STATE,
    error: '',
    errors: [],
    value: null,
    initialValue: null,
  })

  let focusOwner: unknown
  let registeredFieldId: string | undefined
  const fieldset = useFieldsetRootContext(true)
  const disabled = () => Boolean(fieldset?.disabled() || props.disabled)
  const dirty = () => props.dirty ?? valueSync()?.dirty() ?? dirtyState()
  const filled = () => valueSync()?.filled?.() ?? filledState()
  const touched = () => props.touched ?? touchedState()
  const effectiveName = () => props.name ?? regName()
  const validationMode = (): FormValidationMode => props.validationMode ?? formMode()
  const validationDebounceTime = () => props.validationDebounceTime ?? 0

  let markedDirty = untrack(dirty)
  const isMarkedDirty = () => Boolean(untrack(() => props.dirty) ?? markedDirty)

  const setDirty: FieldRootContextValue['setDirty'] = (v) => {
    if (props.dirty !== undefined) {
      return
    }
    const next = typeof v === 'function' ? v(untrack(dirtyState)) : v
    if (next) {
      markedDirty = true
    }
    setDirtyState(next)
  }
  const markDirty = (): void => {
    if (props.dirty === undefined) {
      markedDirty = true
    }
  }
  const registerValueSync = (sync: FieldValueSyncRegistration): (() => void) => {
    setValueSync(() => sync)
    return () => {
      setValueSync((prev) => (prev === sync ? undefined : prev))
    }
  }
  const setTouched: FieldRootContextValue['setTouched'] = (v) => {
    if (props.touched === undefined) {
      setTouchedState(v)
    }
  }
  const shouldValidateOnChange = () => {
    const mode = untrack(validationMode)
    return mode === 'onChange' || (mode === 'onSubmit' && getSubmitCount() > 0)
  }
  let reg: FieldControlRegistration | null = null
  const isOwnedByForm = (): boolean => {
    const formEl = formElement ? formElement() : getElement()
    ownershipVersion()
    if (!formEl) {
      return true
    }
    if (validation.registeredInputs.size > 0 || validation.getInputElement()) {
      return validation.isOwnedByForm ? validation.isOwnedByForm(formEl) : true
    }
    const control = reg?.getControlElement()
    if (control) {
      return isElementOwnedByForm(control, formEl)
    }
    return true
  }
  const formError = (): string | Array<string> | null =>
    isOwnedByForm() ? getFormError(errors(), effectiveName()) : null
  const invalid = () => {
    if (props.invalid === true) {
      return true
    }
    const e = formError()
    return Boolean(Array.isArray(e) ? e.length : e)
  }
  const valid = (): boolean | null => !invalid() && (disabled() ? null : validityData().state.valid)
  const state: FieldRootState = {
    get disabled() {
      return disabled()
    },
    get touched() {
      return touched()
    },
    get dirty() {
      return dirty()
    },
    get valid() {
      return valid()
    },
    get filled() {
      return filled()
    },
    get focused() {
      return focused()
    },
  }

  const validation = useFieldValidation({
    setValidityData,
    validate: (v, fv) => (props.validate ? props.validate(v, fv) : null),
    validityData,
    validationDebounceTime,
    invalid,
    isMarkedDirty,
    state,
    shouldValidateOnChange,
    validationMode,
    getRegisteredFieldId: () => registeredFieldId,
  })

  let activeSource: symbol | null = null
  let lastOwned: boolean | undefined
  let capturedInit = false
  const getValueForForm = () =>
    !reg
      ? undefined
      : reg.getFormValue
        ? reg.getFormValue()
        : reg.getValue
          ? reg.getValue()
          : reg.value
  const validateFieldControl = () => {
    markedDirty = true
    void validation.commit(reg ? getRegValue(reg) : untrack(validityData).value)
  }
  const validateForForm = () => {
    markedDirty = true
    void validation.commit(
      reg ? getRegValue(reg) : untrack(validityData).value,
      false,
      getElement(),
    )
  }
  const getControlElementForForm = () => {
    const formEl = getElement()
    if (validation.registeredInputs.size > 0) {
      return validation.getInputControl(formEl)
    }
    const inputEl = validation.getInputElement()
    if (inputEl) {
      if (!isElementOwnedByForm(inputEl, formEl)) {
        return null
      }
      return reg?.getControlElement() ?? inputEl
    }
    const control = reg?.getControlElement() ?? null
    if (control && !isElementOwnedByForm(control, formEl)) {
      return null
    }
    return control
  }
  const isEligibleForForm = (form: HTMLFormElement | null): boolean => {
    if (validation.registeredInputs.size > 0 || validation.getInputElement()) {
      return validation.isEligibleForForm ? validation.isEligibleForForm(form) : true
    }
    const control = reg?.getControlElement()
    if (control && 'form' in control) {
      return isEligibleInput(control as FieldValidationElement, form)
    }
    return true
  }
  const syncFormField = (nameOverride: string | undefined, vd: FieldValidityData, inv: boolean) => {
    if (!reg?.id) {
      return
    }
    fields.set(reg.id, {
      getValue: getValueForForm,
      name: nameOverride ?? reg.name,
      getControlElement: getControlElementForForm,
      validityData: getCombinedFieldValidityData(vd, inv),
      validate: validateForForm,
      isEligible: isEligibleForForm,
    })
  }
  const deleteReg = (id = reg?.id) => {
    if (id) {
      fields.delete(id)
    }
  }

  const registerFieldControl = (source: symbol, next: FieldControlRegistration | undefined) => {
    if (!next) {
      if (activeSource === source) {
        activeSource = null
        validation.cancelPending?.()
        deleteReg()
        reg = null
        setRegName(undefined)
        registeredFieldId = undefined
        lastOwned = undefined
        setOwnershipVersion((v) => v + 1)
      }
      return
    }
    const prevId = reg?.id
    const prevControl = untrack(() => reg?.getControlElement())
    const nextControl = untrack(() => next.getControlElement())
    const sourceChanged = activeSource !== source
    if (activeSource && sourceChanged) {
      validation.cancelPending?.()
    }
    activeSource = source
    reg = next
    const propName = untrack(() => props.name)
    setRegName(next.name)
    registeredFieldId = next.id
    const nextOwned = untrack(isOwnedByForm)
    if (
      sourceChanged ||
      prevId !== next.id ||
      prevControl !== nextControl ||
      lastOwned !== nextOwned
    ) {
      lastOwned = nextOwned
      setOwnershipVersion((v) => v + 1)
    }
    if (prevId && prevId !== next.id) {
      deleteReg(prevId)
    }
    if (!capturedInit) {
      capturedInit = true
      const init = next.value !== undefined ? next.value : getRegValue(next)
      setValidityData((p) => (p.initialValue === init ? p : { ...p, initialValue: init }))
    }
    syncFormField(propName, untrack(validityData), untrack(invalid))
  }

  createEffect(
    () => [props.name, validityData(), invalid()] as const,
    ([name, vd, inv]) => {
      if (!reg?.id) {
        return
      }
      syncFormField(name, vd, inv)
    },
  )
  onCleanup(() => deleteReg())

  bindActionsRef(props, { validate: validateFieldControl })

  const contextValue: FieldRootContextValue = {
    invalid,
    formError,
    isOwnedByForm,
    name: effectiveName,
    validityData,
    setValidityData,
    disabled,
    setTouched,
    setDirty,
    markDirty,
    registerValueSync,
    setFilled: setFilledState,
    setFocused,
    getFocusOwner: () => focusOwner,
    setFocusOwner: (owner) => {
      focusOwner = owner
    },
    validationMode,
    shouldValidateOnChange,
    state,
    hasProvider: true,
    registerFieldControl,
    validation,
  }

  const rest = omit(
    props,
    'validate',
    'validationDebounceTime',
    'validationMode',
    'name',
    'disabled',
    'invalid',
    'dirty',
    'touched',
    'actionsRef',
  )

  return (
    <FieldControlOwnerProvider value={{ state: undefined }}>
      <FieldRootContextProvider value={contextValue}>
        <Render
          defaultTag="div"
          state={state}
          data-disabled={disabled()}
          data-touched={touched()}
          data-dirty={dirty()}
          data-valid={valid() === true}
          data-invalid={valid() === false}
          data-filled={filled()}
          data-focused={focused()}
          {...rest}
        />
      </FieldRootContextProvider>
    </FieldControlOwnerProvider>
  )
}

/**
 * Groups all parts of the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldRoot(props: FieldRootProps): JSX.Element {
  return (
    <LabelableProvider>
      <FieldRootInner {...props} />
    </LabelableProvider>
  )
}

export namespace FieldRoot {
  export type State = FieldRootState
  export type Props = FieldRootProps
  export type Actions = FieldRootActions
}
