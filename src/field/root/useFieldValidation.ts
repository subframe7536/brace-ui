import { untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { DEFAULT_VALIDITY_STATE } from '../../internals/field-root-context'
import type {
  FieldAriaProps,
  FieldRegisteredInput,
  FieldRegisteredInputs,
  FieldRootState,
  FieldStateSetter,
  FieldValidation,
  FieldValidationElement,
  FieldValidityData,
} from '../../internals/field-root-context'
import { useFormContext } from '../../internals/form-context'
import type { FormValidationMode } from '../../internals/form-context'
import { useLabelableContext } from '../../internals/labelable-provider'
import { createTimeout } from '../../internals/timeout-manager'
import { getCombinedFieldValidityData } from '../utils/getCombinedFieldValidityData'

const validityKeys = Object.keys(DEFAULT_VALIDITY_STATE) as Array<keyof ValidityState>

export type RegisteredInput = FieldRegisteredInput
export type RegisteredInputs = FieldRegisteredInputs

export function isElementOwnedByForm(
  el: Element | null | undefined,
  form: HTMLFormElement | null,
): boolean {
  if (!el || !form) {
    return true
  }
  if ('form' in el) {
    const ownerForm = (el as FieldValidationElement).form
    if (ownerForm === form) {
      return true
    }
    return ownerForm === null && !el.hasAttribute('form')
  }
  if (el.hasAttribute('form')) {
    const formId = el.getAttribute('form')
    if (!formId) {
      return false
    }
    const ownerDoc = el.ownerDocument ?? document
    return ownerDoc.getElementById(formId) === form
  }
  return true
}

export function isEligibleInput(
  input: FieldValidationElement,
  form: HTMLFormElement | null,
): boolean {
  if (input.matches(':disabled')) {
    return false
  }
  return isElementOwnedByForm(input, form)
}

function findRepresentativeInput(inputs: RegisteredInputs, form: HTMLFormElement | null) {
  let fallback: HTMLInputElement | null = null
  for (const input of inputs.keys()) {
    if (!isEligibleInput(input, form)) {
      continue
    }
    if (!input.validity.valid) {
      return input
    }
    fallback ??= input
  }
  return fallback
}

function findEnabledInput(inputs: RegisteredInputs) {
  let fallback: HTMLInputElement | null = null
  for (const input of inputs.keys()) {
    if (input.matches(':disabled')) {
      continue
    }
    if (!input.validity.valid) {
      return input
    }
    fallback ??= input
  }
  return fallback
}

const makeState = (customError: boolean): Record<keyof ValidityState, boolean> => ({
  ...DEFAULT_VALIDITY_STATE,
  valid: !customError,
  customError,
})

const nativeErrors = (el: FieldValidationElement | null, state?: FieldValidityData['state']) => {
  if (el?.validationMessage) {
    return [el.validationMessage]
  }
  if (state?.valueMissing) {
    return ['Please select one of these options.']
  }
  return []
}

export interface UseFieldValidationParameters {
  setValidityData: FieldStateSetter<FieldValidityData>
  validate: (
    value: unknown,
    formValues: Record<string, unknown>,
  ) => string | Array<string> | null | void | Promise<string | Array<string> | null | void>
  validityData: Accessor<FieldValidityData>
  validationDebounceTime: Accessor<number>
  invalid: Accessor<boolean>
  isMarkedDirty: () => boolean
  state: FieldRootState
  shouldValidateOnChange: () => boolean
  validationMode: Accessor<FormValidationMode>
  getRegisteredFieldId: () => string | undefined
}

export type UseFieldValidationReturnValue = FieldValidation

export function useFieldValidation(params: UseFieldValidationParameters): FieldValidation {
  const { getElement, fields } = useFormContext()
  const { controlId, getAriaDescribedBy } = useLabelableContext()
  const timeout = createTimeout()
  let inputElement: FieldValidationElement | null = null
  const registeredInputs: RegisteredInputs = new Map()
  let commitSeq = 0
  let customValidity: [FieldValidationElement, string, string] | null = null

  const registerInput = (el: HTMLInputElement, reg: RegisteredInput) => {
    registeredInputs.set(el, reg)
    return () => {
      registeredInputs.delete(el)
    }
  }

  const getInputControl = (scopeForm?: HTMLFormElement | null) => {
    const el =
      scopeForm !== undefined
        ? findRepresentativeInput(registeredInputs, scopeForm)
        : findEnabledInput(registeredInputs)
    return (el && registeredInputs.get(el)?.getControlElement()) || null
  }

  const setCustom = (el: FieldValidationElement, msg: string) => {
    const displaced = el.validity.customError ? el.validationMessage : ''
    const owned = msg.replaceAll(/\r\n?/g, '\n')
    el.setCustomValidity(owned)
    customValidity = [el, owned, displaced]
  }
  const clearCustom = () => {
    const rec = customValidity
    customValidity = null
    if (rec && (!rec[0].willValidate || rec[0].validationMessage === rec[1])) {
      rec[0].setCustomValidity(rec[2])
    }
  }

  const isEligibleForForm = (form: HTMLFormElement | null): boolean => {
    if (registeredInputs.size > 0) {
      return findRepresentativeInput(registeredInputs, form) !== null
    }
    if (inputElement) {
      return isEligibleInput(inputElement, form)
    }
    return true
  }

  const isOwnedByForm = (form: HTMLFormElement | null): boolean => {
    if (!form) {
      return true
    }
    if (registeredInputs.size > 0) {
      for (const input of registeredInputs.keys()) {
        if (isElementOwnedByForm(input, form)) {
          return true
        }
      }
      return false
    }
    if (inputElement) {
      return isElementOwnedByForm(inputElement, form)
    }
    return true
  }

  const resolveEl = (scopeForm?: HTMLFormElement | null) => {
    if (registeredInputs.size > 0) {
      return scopeForm !== undefined
        ? findRepresentativeInput(registeredInputs, scopeForm)
        : findEnabledInput(registeredInputs)
    }
    if (inputElement) {
      if (scopeForm !== undefined) {
        return isEligibleInput(inputElement, scopeForm) ? inputElement : null
      }
      if (!inputElement.matches(':disabled')) {
        return inputElement
      }
    }
    return null
  }

  const publishState = (
    value: unknown,
    vs: FieldValidityData['state'],
    msgs: Array<string>,
    extInv: boolean,
  ) => {
    const curVD = untrack(params.validityData)
    const curId = untrack(controlId)
    const errors = vs.valid === false ? msgs : []
    const next: FieldValidityData = {
      value,
      state: vs,
      error: errors[0] ?? '',
      errors,
      initialValue: curVD.initialValue,
    }
    const fid = params.getRegisteredFieldId() ?? curId
    const existing = fid !== undefined && fid !== null ? fields.get(fid) : undefined
    if (fid !== undefined && fid !== null && existing) {
      fields.set(fid, {
        ...existing,
        validityData: getCombinedFieldValidityData(next, extInv),
      })
    }
    params.setValidityData(next)
  }

  const getState = (el: FieldValidationElement) => {
    const s = {} as Record<keyof ValidityState, boolean>
    for (const k of validityKeys) {
      s[k] = el.validity[k]
    }
    if (
      !s.valueMissing &&
      el.tagName === 'INPUT' &&
      (el as HTMLInputElement).type === 'radio' &&
      el.required &&
      registeredInputs.size > 0
    ) {
      const ownerForm = el.form
      let hasEligibleChecked = false
      for (const [input, reg] of registeredInputs) {
        const isChecked = reg.isChecked ? untrack(reg.isChecked) : input.checked
        if (isChecked && isEligibleInput(input, ownerForm)) {
          hasEligibleChecked = true
          break
        }
      }
      if (!hasEligibleChecked) {
        s.valueMissing = true
        s.valid = false
      }
    }
    let onlyMissing = false
    for (const k of validityKeys) {
      if (k === 'valid') {
        continue
      }
      if (k === 'valueMissing' && s[k]) {
        onlyMissing = true
      } else if (s[k]) {
        return s
      }
    }
    if (onlyMissing && !params.isMarkedDirty()) {
      s.valid = true
      s.valueMissing = false
    }
    return s
  }

  const commit = async (
    value: unknown,
    revalidate = false,
    scopeForm?: HTMLFormElement | null,
  ): Promise<void> => {
    const seq = ++commitSeq
    const curVD = untrack(params.validityData)
    const curInv = untrack(params.invalid)
    const curValid = untrack(() => params.state.valid)
    const curMode = untrack(params.validationMode)

    const publish = (vs: FieldValidityData['state'], msgs: Array<string>, extInv = curInv) => {
      publishState(value, vs, msgs, extInv)
    }

    let el = resolveEl(scopeForm)
    const refresh = () => {
      el = resolveEl(scopeForm)
      return el?.willValidate ? getState(el) : makeState(false)
    }

    if (revalidate) {
      if (curValid !== false || !el) {
        return
      }
      if (!el.validity.valueMissing) {
        clearCustom()
        const cur = resolveEl(scopeForm)
        const foreign = cur?.validity.customError ? nativeErrors(cur) : []
        publish(makeState(foreign.length > 0), foreign, false)
        return
      }
      for (const k of validityKeys) {
        if (k !== 'valid' && k !== 'valueMissing' && k !== 'customError' && el.validity[k]) {
          return
        }
      }
    }

    timeout.clear()
    clearCustom()
    let nextState: FieldValidityData['state'] = refresh()
    let errors = nativeErrors(el, nextState)

    if (errors.length === 0 || params.shouldValidateOnChange()) {
      const formEl = getElement()
      const formValues: Record<string, unknown> = {}
      for (const f of fields.values()) {
        if (f.name && (!f.isEligible || f.isEligible(formEl))) {
          formValues[f.name] = f.getValue()
        }
      }
      const res = params.validate(value, formValues)
      let result: string | Array<string> | null | void
      if (typeof res === 'object' && res !== null && 'then' in res) {
        if (nextState.valid === false) {
          publish(nextState, errors)
        } else if (curMode === 'onSubmit' || !curVD.state.customError) {
          nextState.valid = null
          publish(nextState, errors)
        }
        result = await res
        if (seq !== commitSeq) {
          return
        }
        nextState = refresh()
      } else {
        result = res
      }
      errors = result ? ([] as Array<string>).concat(result).filter(Boolean) : []
      if (errors.length > 0) {
        nextState.valid = false
        nextState.customError = true
        if (el?.willValidate) {
          setCustom(el, errors.join('\n'))
        }
      } else {
        errors = nativeErrors(el, nextState)
      }
    }
    publish(nextState, errors)
  }

  const syncValidity = (value: unknown, expectedSeq?: number) => {
    if (expectedSeq !== undefined && commitSeq !== expectedSeq) {
      return
    }
    clearCustom()
    const el = resolveEl()
    const nextState = el?.willValidate ? getState(el) : makeState(false)
    const errors = nativeErrors(el, nextState)
    publishState(value, nextState, errors, untrack(params.invalid))
  }

  const cancelPending = () => {
    timeout.clear()
    commitSeq += 1
    return commitSeq
  }

  const change = (value: unknown, shouldCancelPending = false) => {
    timeout.clear()
    commitSeq += 1
    if (shouldCancelPending) {
      syncValidity(value)
      return
    }
    const onChange = params.shouldValidateOnChange()
    const delay = untrack(params.validationDebounceTime)
    if (onChange && value !== '' && delay) {
      timeout.start(delay, () => void commit(value))
    } else {
      void commit(value, !onChange)
    }
  }

  const getValidationProps = <TProps extends Record<string, unknown> = Record<string, never>>(
    disabled: boolean,
    ext: TProps = {} as TProps,
  ): TProps & FieldAriaProps => {
    const describedBy = getAriaDescribedBy(
      typeof ext['aria-describedby'] === 'string' ? ext['aria-describedby'] : undefined,
    )
    const s = params.state
    const inv = s.valid === false && !s.disabled && !disabled
    return {
      ...ext,
      ...(describedBy !== undefined ? { 'aria-describedby': describedBy } : undefined),
      ...(inv ? { 'aria-invalid': 'true' as const } : undefined),
    } as TProps & FieldAriaProps
  }

  return {
    getValidationProps,
    getInputElement: () => inputElement,
    setInputElement: (el) => {
      inputElement = el
    },
    registeredInputs,
    registerInput,
    getInputControl,
    commit,
    change,
    getCommitSeq: () => commitSeq,
    cancelPending,
    syncValidity,
    isEligibleForForm,
    isOwnedByForm,
  }
}
