import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, onCleanup, onSettled, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createContextProvider } from './create-context-provider'
import { useFormContext } from './form-context'
import type { FormErrors, FormValidationMode } from './form-context'
import { useLabelableContext } from './labelable-provider'
import { observeElementId } from './rendered-id'
import type { MaybeAccessor } from './types'

/**
 * Normalized snapshot of the browser `ValidityState` flags for a field,
 * with `valid` initialized to `null` prior to validation.
 */
export interface FieldValidityState {
  badInput: boolean
  customError: boolean
  patternMismatch: boolean
  rangeOverflow: boolean
  rangeUnderflow: boolean
  stepMismatch: boolean
  tooLong: boolean
  tooShort: boolean
  typeMismatch: boolean
  valueMissing: boolean
  valid: boolean | null
}

/**
 * Combined validity data tracked by `<Field.Root>`, including native constraint flags,
 * formatted error messages, current value, and captured initial value.
 */
export interface FieldValidityData {
  /**
   * Individual constraint validation flags and overall `valid` verdict (`null` before validation).
   */
  state: FieldValidityState
  /**
   * Primary error message for the field, or an empty string when valid.
   */
  error: string
  /**
   * All active error messages for the field.
   */
  errors: Array<string>
  /**
   * Latest committed control value.
   */
  value: unknown
  /**
   * Initial control value captured when the field first mounted, used for dirty detection.
   */
  initialValue: unknown
}

/**
 * Reactive state exposed by `<Field.Root>` and its subparts for `data-*` attributes
 * and functional `class`/`style` callbacks.
 */
export interface FieldRootState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the field has been touched.
   */
  touched: boolean
  /**
   * Whether the field value has changed from its initial value.
   */
  dirty: boolean
  /**
   * Whether the field is valid.
   */
  valid: boolean | null
  /**
   * Whether the field has a value.
   */
  filled: boolean
  /**
   * Whether the field is focused.
   */
  focused: boolean
}

/**
 * State setter compatible with both SolidJS `createSignal` setters and no-op fallbacks.
 */
export type FieldStateSetter<T> = (value: T | ((prev: T) => T)) => void

/**
 * Registration metadata reported by a control inside `<Field.Root>` for form coordination
 * and initial-value baseline capture.
 */
export interface FieldControlRegistration {
  /**
   * Returns the control's focusable DOM element.
   */
  getControlElement: () => HTMLElement | null
  /**
   * Unique identifier of the control within the surrounding form.
   */
  id: string | undefined
  /**
   * Control-level `name` attribute used as a fallback when `<Field.Root>` does not specify `name`.
   */
  name?: string | undefined
  /**
   * Optional control-level `form` attribute value tracked for reactive form ownership.
   */
  form?: string | undefined
  /**
   * Optional lazy getter returning the current logical value for validation.
   */
  getValue?: (() => unknown) | undefined
  /**
   * Optional lazy getter returning the projected form value for form submission and `formValues`.
   */
  getFormValue?: (() => unknown) | undefined
  /**
   * Current control value.
   */
  value: unknown
}

/**
 * Metadata recorded for each native `<input>` element registered with a field's validation controller.
 */
export interface FieldRegisteredInput {
  /**
   * Returns the visible focusable control associated with this native input.
   */
  getControlElement: () => HTMLElement | null
  /**
   * String value represented by the input, if applicable.
   */
  value: string | undefined
  /**
   * Optional reactive checked-state accessor for radio inputs whose DOM `checked` syncs in effects.
   */
  isChecked?: (() => boolean) | undefined
}

/**
 * Map of native `<input>` elements currently registered with a field's validation controller.
 */
export type FieldValidationElement = HTMLInputElement | HTMLTextAreaElement

export type FieldRegisteredInputs = Map<HTMLInputElement, FieldRegisteredInput>

/**
 * Narrowed ARIA attributes derived from field validation and labelable description relationships.
 */
export interface FieldAriaProps {
  'aria-invalid'?: 'true' | undefined
  'aria-describedby'?: string | undefined
}

/**
 * Validation controller exposed on `FieldRootContextValue` for committing values,
 * registering native `<input>` elements, and computing validation attributes.
 */
export interface FieldValidation {
  /**
   * Returns merged validation-related DOM attributes (such as `aria-invalid` and `aria-describedby`)
   * for a control within the field.
   */
  getValidationProps: <TProps extends Record<string, unknown> = Record<string, never>>(
    disabled: boolean,
    props?: TProps,
  ) => TProps & FieldAriaProps
  /**
   * Returns the primary native `<input>` or `<textarea>` element used for constraint validation.
   */
  getInputElement: () => FieldValidationElement | null
  /**
   * Updates the primary native `<input>` or `<textarea>` element used for constraint validation.
   */
  setInputElement: (element: FieldValidationElement | null) => void
  /**
   * Map of all native `<input>` elements registered in this field (for multi-input controls
   * such as checkbox or radio groups).
   */
  registeredInputs: FieldRegisteredInputs
  /**
   * Registers a native `<input>` element with the field validation controller and optionally
   * returns a cleanup function.
   */
  registerInput: (
    element: HTMLInputElement,
    registration: FieldRegisteredInput,
  ) => void | (() => void)
  /**
   * Returns the focusable control element corresponding to the representative native input, if any.
   */
  getInputControl: (scopeForm?: HTMLFormElement | null) => HTMLElement | null
  /**
   * Runs validation immediately for the provided value and updates `validityData`.
   */
  commit: (
    value: unknown,
    revalidate?: boolean,
    scopeForm?: HTMLFormElement | null,
  ) => Promise<void>
  /**
   * Schedules or cancels debounced on-change validation for the provided value.
   */
  change: (value: unknown, cancelPending?: boolean) => void
  /**
   * Returns the current validation commit generation counter.
   */
  getCommitSeq?: () => number
  /**
   * Cancels pending debounced/async validation and returns a sequence token for post-reset resync.
   */
  cancelPending?: () => number
  /**
   * Recomputes and publishes native constraint validity from the current DOM control
   * if no newer validation has occurred since `expectedSeq`.
   */
  syncValidity?: (value: unknown, expectedSeq?: number) => void
  /**
   * Returns whether this field's registered inputs are eligible for the given `<form>` element.
   */
  isEligibleForForm?: (form: HTMLFormElement | null) => boolean
  /**
   * Returns whether this field's registered inputs are owned by the given `<form>` element.
   */
  isOwnedByForm?: (form: HTMLFormElement | null) => boolean
}

/**
 * Default `FieldValidityState` before any validation has occurred.
 */
export const DEFAULT_VALIDITY_STATE: FieldValidityState = {
  badInput: false,
  customError: false,
  patternMismatch: false,
  rangeOverflow: false,
  rangeUnderflow: false,
  stepMismatch: false,
  tooLong: false,
  tooShort: false,
  typeMismatch: false,
  valid: null,
  valueMissing: false,
}

/**
 * Default non-disabled field state flags shared across field parts.
 */
export const DEFAULT_FIELD_STATE_ATTRIBUTES: Pick<
  FieldRootState,
  'valid' | 'touched' | 'dirty' | 'filled' | 'focused'
> = {
  valid: null,
  touched: false,
  dirty: false,
  filled: false,
  focused: false,
}

/**
 * Default `FieldRootState` when rendered outside `<Field.Root>` or prior to interaction.
 */
export const DEFAULT_FIELD_ROOT_STATE: FieldRootState = {
  disabled: false,
  ...DEFAULT_FIELD_STATE_ATTRIBUTES,
}

/**
 * Default `FieldValidityData` prior to validation or outside `<Field.Root>`.
 */
export const DEFAULT_FIELD_VALIDITY_DATA: FieldValidityData = {
  state: DEFAULT_VALIDITY_STATE,
  errors: [],
  error: '',
  value: '',
  initialValue: null,
}

export interface FieldValueSyncRegistration {
  dirty: Accessor<boolean>
  filled?: Accessor<boolean> | undefined
}

/**
 * Reactive context value provided by `<Field.Root>` to all descendant field parts and form controls.
 */
export interface FieldRootContextValue {
  /**
   * Whether the field is explicitly marked invalid (via the `invalid` prop or external `<Form>` errors).
   */
  invalid: Accessor<boolean | undefined>
  /**
   * External `<Form>` error(s) scoped to this field's actual owning form, if any.
   */
  formError?: Accessor<string | Array<string> | null> | undefined
  /**
   * Whether this field is owned by the surrounding `<Form>` context.
   */
  isOwnedByForm?: Accessor<boolean> | undefined
  /**
   * Effective field name used for form submission and `<Form>` error lookup.
   */
  name: Accessor<string | undefined>
  /**
   * Reactive accessor for the field's current `FieldValidityData`.
   */
  validityData: Accessor<FieldValidityData>
  /**
   * Updates the field's `validityData`.
   */
  setValidityData: FieldStateSetter<FieldValidityData>
  /**
   * Whether the field is disabled (including inherited `<Fieldset.Root disabled>` state).
   */
  disabled: Accessor<boolean | undefined>
  /**
   * Updates whether the field has been touched.
   */
  setTouched: FieldStateSetter<boolean>
  /**
   * Updates whether the field value is dirty.
   */
  setDirty: FieldStateSetter<boolean>
  /**
   * Marks the field as having been dirtied at least once for validation gating.
   */
  markDirty?: (() => void) | undefined
  /**
   * Registers derived `dirty` and `filled` accessors from the active form control so state updates
   * propagate synchronously without effect relay tearing.
   */
  registerValueSync?: ((sync: FieldValueSyncRegistration) => () => void) | undefined
  /**
   * Updates whether the field has a value.
   */
  setFilled: FieldStateSetter<boolean>
  /**
   * Updates whether the field is focused.
   */
  setFocused: FieldStateSetter<boolean>
  /**
   * Returns the identity of the control the focused state belongs to.
   */
  getFocusOwner: () => unknown
  /**
   * Updates the identity of the control the focused state belongs to. Written through `useSetFieldFocused`.
   */
  setFocusOwner: (owner: unknown) => void
  /**
   * Determines when the field should be validated (`'onSubmit'`, `'onBlur'`, or `'onChange'`).
   */
  validationMode: Accessor<FormValidationMode>
  /**
   * Returns whether the field should validate on value change based on `validationMode`
   * and whether the parent form has already been submitted.
   */
  shouldValidateOnChange: () => boolean
  /**
   * Lazy accessor returning the combined `FieldRootState` object (`disabled`, `touched`,
   * `dirty`, `valid`, `filled`, `focused`).
   */
  state: FieldRootState
  /**
   * Registers or unregisters the active control inside this field.
   */
  registerFieldControl: (source: symbol, registration: FieldControlRegistration | undefined) => void
  /**
   * Validation controller for committing values, tracking native `<input>` elements,
   * and deriving validation attributes.
   */
  validation: FieldValidation
  /**
   * Whether a real `<Field.Root>` provider is present in the ancestor tree.
   */
  readonly hasProvider?: boolean
}

const NOOP = () => {}
const EMPTY_OBJECT: Record<string, unknown> = Object.freeze({})

/**
 * Default fallback context value used when `useFieldRootContext()` is called outside `<Field.Root>`.
 */
function createNoopInputsMap(): FieldRegisteredInputs {
  const empty = new Map<HTMLInputElement, FieldRegisteredInput>()
  empty.set = () => empty
  empty.delete = () => false
  return empty
}

export const DEFAULT_FIELD_ROOT_CONTEXT: FieldRootContextValue = {
  hasProvider: false,
  invalid: () => undefined,
  name: () => undefined,
  validityData: () => DEFAULT_FIELD_VALIDITY_DATA,
  setValidityData: NOOP,
  disabled: () => undefined,
  setTouched: NOOP,
  setDirty: NOOP,
  setFilled: NOOP,
  setFocused: NOOP,
  getFocusOwner: () => undefined,
  setFocusOwner: NOOP,
  validationMode: () => 'onSubmit',
  shouldValidateOnChange: () => false,
  state: DEFAULT_FIELD_ROOT_STATE,
  registerFieldControl: NOOP,
  validation: {
    getValidationProps: (<TProps extends Record<string, unknown> = Record<string, never>>(
      _disabled: boolean,
      props: TProps = EMPTY_OBJECT as TProps,
    ) => props as TProps & FieldAriaProps) as FieldValidation['getValidationProps'],
    getInputElement: () => null,
    setInputElement: NOOP,
    registeredInputs: createNoopInputsMap(),
    registerInput: NOOP,
    getInputControl: () => null,
    commit: async () => {},
    change: NOOP,
  },
}

const [FieldRootContextProvider, useRawFieldRootContext] =
  createContextProvider<FieldRootContextValue>('FieldRoot')

export { FieldRootContextProvider }

/**
 * Alias for `FieldRootContextProvider` matching upstream Base UI context naming.
 */

export function useOptionalFieldRootContext(): FieldRootContextValue | undefined {
  return useRawFieldRootContext(true)
}

/**
 * Returns the nearest `<Field.Root>` context.
 *
 * When `optional` is `true` (the default), returns `DEFAULT_FIELD_ROOT_CONTEXT` outside a
 * `<Field.Root>`. When `optional` is `false`, throws an error if no `<Field.Root>` ancestor exists.
 */
export function useFieldRootContext(optional = true): FieldRootContextValue {
  return optional
    ? (useRawFieldRootContext(true) ?? DEFAULT_FIELD_ROOT_CONTEXT)
    : useRawFieldRootContext()
}

/**
 * Returns the field's `setFocused` wrapper, recording which control the focused state belongs to.
 *
 * Disabling or unmounting a focused control moves focus away without firing `blur`, so the focused
 * state would otherwise stay latched. A field can have several focus targets, so a control only
 * clears the shared state when focus last landed on itself. The returned callback doubles as that
 * identity.
 */
export function useSetFieldFocused(
  disabled: MaybeAccessor<boolean | undefined>,
  focusTarget: Accessor<Element | null | undefined>,
  onFocusedChange?: ((focused: boolean) => void) | undefined,
): (focused: boolean) => void {
  const fieldCtx = useFieldRootContext()
  if (fieldCtx.hasProvider === false && !onFocusedChange) {
    return NOOP
  }
  const { setFocused } = fieldCtx
  let localFocusOwner: unknown
  const getFocusOwner = () =>
    fieldCtx.hasProvider !== false ? fieldCtx.getFocusOwner() : localFocusOwner
  const setFocusOwner = (owner: unknown) => {
    if (fieldCtx.hasProvider !== false) {
      fieldCtx.setFocusOwner(owner)
    } else {
      localFocusOwner = owner
    }
  }

  const readDisabled = (): boolean =>
    Boolean(typeof disabled === 'function' ? disabled() : disabled)

  const readFocusTarget = (): Element | null => focusTarget() ?? null

  const setFieldFocused = (focused: boolean) => {
    // A disabled target can still be focused (`aria-disabled` elements stay programmatically
    // focusable), but must not publish the field's focused styling.
    const isDisabled = untrack(readDisabled)
    if (focused ? !isDisabled : getFocusOwner() === setFieldFocused) {
      setFocusOwner(focused ? setFieldFocused : undefined)
      untrack(() => {
        onFocusedChange?.(focused)
        setFocused(focused)
      })
    }
  }

  // Re-run when `disabled` or the focus target changes so a focused control releases the field
  // even when the browser does not fire `blur`. The setup reclaims focus that no focus event
  // reported: effects re-running after a mount-time focus, a control focused before hydration,
  // or an `aria-disabled` control re-enabled while it kept focus.
  createEffect(
    () => [readDisabled(), readFocusTarget()] as const,
    ([, el]) => {
      const root = el?.getRootNode() as Document | ShadowRoot | undefined
      if (el && root?.activeElement === el) {
        setFieldFocused(true)
      }
      return () => {
        setFieldFocused(false)
      }
    },
  )

  return setFieldFocused
}

/**
 * Looks up external `<Form>` errors for a field `name` safely using `Object.hasOwn`.
 */
export function getFormError(
  errors: FormErrors,
  fieldName: string | undefined,
): string | Array<string> | null {
  return fieldName && Object.hasOwn(errors, fieldName) ? (errors[fieldName] ?? null) : null
}

/**
 * Registers or removes a field message element's resolved DOM `id` on `<LabelableProvider>`.
 */
export function useFieldMessageId(
  element: Accessor<HTMLElement | undefined>,
  id: Accessor<string>,
  active: Accessor<boolean> = () => true,
  render?: Accessor<unknown>,
): void {
  const { setMessageIds } = useLabelableContext()

  createEffect(
    () => ({
      isActive: active(),
      node: element(),
      id: id(),
      render: render?.(),
    }),
    ({ isActive, node }) => {
      if (!isActive || !node) {
        return
      }
      let currentId: string | undefined
      const sync = () => {
        const domId = node.getAttribute('id') || undefined
        if (domId === currentId) {
          return
        }
        const prevId = currentId
        currentId = domId
        setMessageIds((prev) => {
          const next = prevId ? prev.filter((item) => item !== prevId) : prev
          if (domId && !next.includes(domId)) {
            return [...next, domId]
          }
          return next
        })
      }
      sync()
      const stopObserving = observeElementId(node, sync)

      return () => {
        stopObserving?.()
        if (currentId) {
          const prevId = currentId
          currentId = undefined
          setMessageIds((prev) => prev.filter((item) => item !== prevId))
        }
      }
    },
  )
}

/**
 * Attaches an imperative `actionsRef` callback to a component's actions API.
 */
export function bindActionsRef<T extends object>(
  source: { actionsRef?: ((actions: T) => void) | undefined },
  actions: T,
): void {
  createEffect(
    () => source.actionsRef,
    (ref) => {
      ref?.(actions)
    },
  )
}

export interface UseRegisterFieldControlOptions {
  enabled: Accessor<boolean>
  id: Accessor<string | undefined>
  name?: Accessor<string | undefined> | undefined
  form?: Accessor<string | undefined> | undefined
  value: Accessor<unknown>
  getControlElement: () => HTMLElement | null
  getValue?: (() => unknown) | undefined
  getFormValue?: (() => unknown) | undefined
  field?: FieldRootContextValue | undefined
  onCleanup?: (() => void) | undefined
}

/**
 * Registers the active control with `<Field.Root>` when enabled and cleans up on unmount or disable.
 */
export function useRegisterFieldControl(options: UseRegisterFieldControlOptions): void {
  const field = options.field ?? useFieldRootContext(true)
  if (field.hasProvider === false) {
    if (options.onCleanup) {
      onCleanup(options.onCleanup)
    }
    return
  }
  const controlSource = Symbol('field-control')

  createEffect(
    () => ({
      enabled: options.enabled(),
      id: options.id(),
      name: options.name?.(),
      form: options.form?.(),
      value: options.value(),
    }),
    ({ enabled, id, name, form, value }) => {
      if (!enabled) {
        field.registerFieldControl(controlSource, undefined)
        return
      }
      field.registerFieldControl(controlSource, {
        getControlElement: options.getControlElement,
        id,
        name,
        form,
        getValue: options.getValue,
        getFormValue: options.getFormValue,
        value,
      })
    },
  )

  // Mount-scoped: the returned cleanup runs once when the owner is disposed, in the imperative
  // teardown scope where signal writes are allowed. It must not live in the reactive effect
  // above, whose cleanup would also fire on every value change.
  onSettled(() => () => {
    field.registerFieldControl(controlSource, undefined)
    options.onCleanup?.()
  })
}

export interface CreateFieldValueSyncOptions<T> {
  value: Accessor<T>
  name: Accessor<string | undefined>
  isDirty: (value: T, initialValue: unknown) => boolean
  isFilled?: ((value: T) => boolean) | undefined
  equals?: ((prev: T, next: T) => boolean) | undefined
  enabled?: Accessor<boolean> | undefined
  validation?: FieldValidation | undefined
  field?: FieldRootContextValue | undefined
  getControlElement?: (() => Element | null | undefined) | undefined
  shouldClearErrors?: ((nextValue: T, prevValue: T) => boolean) | undefined
  getValidationValue?: (() => unknown) | undefined
  onValueUpdated?: ((nextValue: T) => void) | undefined
}

/**
 * Synchronizes a control's `filled` and `dirty` state, clears matching form errors,
 * and triggers field validation whenever its value changes.
 */
export function createFieldValueSync<T>(options: CreateFieldValueSyncOptions<T>): void {
  const field = options.field ?? useFieldRootContext(true)
  const form = useFormContext()
  const hasCustomValidation =
    options.validation !== undefined && options.validation !== DEFAULT_FIELD_ROOT_CONTEXT.validation
  if (
    field.hasProvider === false &&
    form.hasProvider === false &&
    !options.onValueUpdated &&
    !hasCustomValidation
  ) {
    return
  }

  const initialSnapshot = untrack(options.value)
  const equals = options.equals ?? Object.is

  let lastEnabledFilled = false
  let derivedFilled: (() => boolean) | undefined
  if (options.isFilled) {
    const filledMemo = createMemo(() => {
      const isEnabled = options.enabled ? options.enabled() : true
      if (!isEnabled) {
        return lastEnabledFilled
      }
      lastEnabledFilled = options.isFilled!(options.value())
      return lastEnabledFilled
    })
    derivedFilled = filledMemo
  }

  let hasChangedFromInitial = false
  let lastEnabledDirty = false
  const derivedDirty = createMemo(() => {
    const isEnabled = options.enabled ? options.enabled() : true
    const nextValue = options.value()
    if (!isEnabled) {
      return lastEnabledDirty
    }
    if (!hasChangedFromInitial && equals(initialSnapshot, nextValue)) {
      return false
    }
    hasChangedFromInitial = true
    const vdInit = field.validityData().initialValue
    const init = vdInit !== null && vdInit !== undefined ? vdInit : initialSnapshot
    lastEnabledDirty = options.isDirty(nextValue, init)
    return lastEnabledDirty
  })

  if (field.registerValueSync) {
    createEffect(
      () => (options.enabled ? options.enabled() : true),
      (isEnabled) => {
        if (!isEnabled) {
          return
        }
        return field.registerValueSync!({
          dirty: derivedDirty,
          filled: derivedFilled,
        })
      },
    )
  } else if (options.isFilled) {
    createEffect(
      () => [options.value(), options.enabled ? options.enabled() : true] as const,
      ([val, isEnabled]) => {
        if (isEnabled) {
          field.setFilled(options.isFilled!(val))
        }
      },
    )
  }

  let previousValue = initialSnapshot
  createEffect(options.value, (nextValue) => {
    if (equals(previousValue, nextValue)) {
      return
    }
    const prevValue = previousValue
    previousValue = nextValue
    options.onValueUpdated?.(nextValue)
    if (options.enabled && !untrack(options.enabled)) {
      return
    }
    if (!options.shouldClearErrors || options.shouldClearErrors(nextValue, prevValue)) {
      const controlEl = options.getControlElement?.() ?? field.validation.getInputElement()
      if (controlEl) {
        form.clearErrors(untrack(options.name), controlEl)
      } else if (!field.isOwnedByForm || untrack(field.isOwnedByForm)) {
        form.clearErrors(untrack(options.name))
      }
    }
    if (field.registerValueSync) {
      if (untrack(derivedDirty)) {
        field.markDirty?.()
      }
    } else {
      field.setDirty(options.isDirty(nextValue, untrack(field.validityData).initialValue))
    }
    const validationValue = options.getValidationValue ? options.getValidationValue() : nextValue
    ;(options.validation ?? field.validation).change(validationValue)
  })
}

export interface ResolveFieldAriaPropsOptions<TInvalid = JSX.AriaAttributes['aria-invalid']> {
  validation: FieldValidation
  disabled: Accessor<boolean>
  stateInvalid: () => boolean
  externalAriaInvalid: Accessor<TInvalid>
  externalAriaDescribedBy: Accessor<string | JSX.RemoveAttribute>
  getAriaDescribedBy: (ext?: string | JSX.RemoveAttribute) => string | undefined
}

/**
 * Computes normalized `aria-invalid` and `aria-describedby` accessors for form controls.
 */
export function resolveFieldAriaProps<TInvalid = JSX.AriaAttributes['aria-invalid']>(
  options: ResolveFieldAriaPropsOptions<TInvalid>,
): {
  ariaInvalid: () => TInvalid | 'true' | undefined
  ariaDescribedBy: () => string | undefined
} {
  if (options.validation === DEFAULT_FIELD_ROOT_CONTEXT.validation) {
    const ariaInvalid = (): TInvalid | 'true' | undefined => {
      const ext = options.externalAriaInvalid()
      if (ext !== undefined) {
        return ((ext as unknown) === true ? 'true' : ext) as TInvalid | 'true' | undefined
      }
      return options.stateInvalid() && !options.disabled() ? 'true' : undefined
    }
    const ariaDescribedBy = (): string | undefined =>
      options.getAriaDescribedBy(options.externalAriaDescribedBy())
    return { ariaInvalid, ariaDescribedBy }
  }

  const validationProps = () =>
    options.validation.getValidationProps(options.disabled(), {
      'aria-invalid': options.externalAriaInvalid(),
      'aria-describedby': options.getAriaDescribedBy(options.externalAriaDescribedBy()),
    })

  const ariaInvalid = (): TInvalid | 'true' | undefined => {
    const fromValidation = validationProps()['aria-invalid']
    if (fromValidation !== undefined) {
      return ((fromValidation as unknown) === true ? 'true' : fromValidation) as
        | TInvalid
        | 'true'
        | undefined
    }
    const ext = options.externalAriaInvalid()
    if (ext !== undefined) {
      return ext
    }
    return options.stateInvalid() && !options.disabled() ? 'true' : undefined
  }

  const ariaDescribedBy = (): string | undefined => {
    const fromValidation = validationProps()['aria-describedby']
    if (typeof fromValidation === 'string' && fromValidation) {
      return fromValidation
    }
    return options.getAriaDescribedBy(options.externalAriaDescribedBy())
  }

  return { ariaInvalid, ariaDescribedBy }
}

export interface FieldControlOwnerContextValue {
  state: (FieldRootState & Record<string, unknown>) | undefined
}

const DEFAULT_FIELD_CONTROL_OWNER: FieldControlOwnerContextValue = { state: undefined }

const [FieldControlOwnerProvider, useFieldControlOwnerContextRaw] =
  createContextProvider<FieldControlOwnerContextValue>('FieldControlOwnerContext', {
    defaultValue: DEFAULT_FIELD_CONTROL_OWNER,
  })

export { FieldControlOwnerProvider }

export function useFieldControlOwnerContext():
  | (FieldRootState & Record<string, unknown>)
  | undefined {
  return useFieldControlOwnerContextRaw().state
}
