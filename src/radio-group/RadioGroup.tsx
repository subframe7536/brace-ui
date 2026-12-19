import type { JSX } from '@solidjs/web'
import { createEffect, createProjection, createSignal, omit, onCleanup, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { isEligibleInput } from '../field/root/useFieldValidation'
import { useFieldsetRootContext } from '../fieldset/root/FieldsetRootContext'
import { createCompositeNavigation } from '../internals/composite'
import { createControllableValue } from '../internals/controllable-value'
import { useDirection } from '../internals/direction-context'
import type { BaseUIChangeEventDetails } from '../internals/event-details'
import { ensureBaseUIEvent, invokeHandlers } from '../internals/events'
import {
  createFieldValueSync,
  resolveFieldAriaProps,
  useFieldRootContext,
  useRegisterFieldControl,
} from '../internals/field-root-context'
import type { FieldRootState } from '../internals/field-root-context'
import { useFormContext } from '../internals/form-context'
import { useLabelableContext, useLabelableId } from '../internals/labelable-provider'
import type { REASONS } from '../internals/reasons'
import { Render } from '../internals/render'
import type { BaseUIComponentProps, ElementPropsOf } from '../internals/types'
import { callHandler, createId, mergeGetterState } from '../internals/utils'

import { RadioGroupContextProvider } from './RadioGroupContext'
import type { RadioCompositeItem, RadioGroupContextValue } from './RadioGroupContext'

function assignRef<T>(ref: JSX.Ref<T> | undefined, value: T): void {
  if (Array.isArray(ref)) {
    for (const item of ref) {
      assignRef(item, value)
    }
    return
  }
  if (typeof ref === 'function') {
    ;(ref as (el: T) => void)(value)
  }
}

export type RadioGroupOrientation = 'horizontal' | 'vertical' | 'both'

export interface RadioGroupState extends FieldRootState, Record<string, unknown> {
  /**
   * Whether the user should be unable to select a different radio button in the group.
   */
  readOnly: boolean
  /**
   * Whether the user must tick a radio button within the group before submitting a form.
   */
  required: boolean
  /**
   * The keyboard navigation orientation of the radio group.
   */
  orientation: RadioGroupOrientation
}

export type RadioGroupChangeEventReason = typeof REASONS.none

export type RadioGroupChangeEventDetails = BaseUIChangeEventDetails<RadioGroupChangeEventReason>

export interface RadioGroupProps<Value = any> extends Omit<
  BaseUIComponentProps<'div', RadioGroupState>,
  'value'
> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to select a different radio button in the group.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the radio inputs.
   * Useful when the radio group is rendered outside the form.
   */
  form?: string | undefined
  /**
   * The controlled value of the radio item that should be currently selected.
   * To render an uncontrolled radio group, use the `defaultValue` prop instead.
   */
  value?: Value | undefined
  /**
   * The uncontrolled value of the radio button that should be initially selected.
   * To render a controlled radio group, use the `value` prop instead.
   */
  defaultValue?: Value | undefined
  /**
   * Callback fired when the value changes.
   */
  onValueChange?: ((value: Value, eventDetails: RadioGroupChangeEventDetails) => void) | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: JSX.Ref<HTMLInputElement> | undefined
  /**
   * The keyboard navigation orientation of the radio group.
   * @default 'both'
   */
  orientation?: RadioGroupOrientation | undefined
  /**
   * Whether keyboard navigation loops from the last radio item back to the first and vice versa.
   * @default true
   */
  loop?: boolean | undefined
}

/**
 * Provides shared state to a series of radio buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Radio Group](https://base-ui.com/react/components/radio-group)
 */
function invokeInputRef(
  ref: JSX.Ref<HTMLInputElement> | undefined,
  el: HTMLInputElement | null,
): Array<() => void> {
  const cleanups: Array<() => void> = []
  const visit = (target: JSX.Ref<HTMLInputElement> | undefined) => {
    if (Array.isArray(target)) {
      for (const item of target) {
        visit(item)
      }
      return
    }
    if (typeof target === 'function') {
      const res = (target as (node: HTMLInputElement | null) => void | (() => void))(el)
      if (typeof res === 'function') {
        cleanups.push(res)
      }
    }
  }
  visit(ref)
  return cleanups
}

export function RadioGroup<Value = any>(props: RadioGroupProps<Value>): JSX.Element {
  const field = useFieldRootContext(true)
  const labelable = useLabelableContext()
  const form = useFormContext()
  const fieldset = useFieldsetRootContext(true)
  const direction = useDirection()

  const disabled = (): boolean =>
    Boolean(field.disabled() || fieldset?.disabled() || props.disabled)
  const readOnly = (): boolean => Boolean(props.readOnly)
  const required = (): boolean => Boolean(props.required)
  const orientation = (): RadioGroupOrientation => props.orientation ?? 'both'
  const loop = (): boolean => props.loop ?? true
  const name = (): string | undefined => field.name() ?? props.name
  const formAttr = (): string | undefined => props.form

  const [checkedValue, setCheckedValueState] = createControllableValue<
    Value | undefined,
    RadioGroupChangeEventDetails
  >({
    value: () => props.value,
    defaultValue: () => props.defaultValue,
    onChange: (next, details) => props.onValueChange?.(next as Value, details),
  })

  const objectValueKeys = new WeakMap<object, string>()
  let nextObjectValueKey = 1
  const getValueKey = (val: unknown): PropertyKey => {
    if (val === null) {
      return 'null'
    }
    const type = typeof val
    if (type === 'string') {
      return `s:${val as string}`
    }
    if (type === 'number') {
      return Object.is(val, -0) ? 'n:-0' : `n:${val as number}`
    }
    if (type === 'boolean') {
      return (val as boolean) ? 'b:1' : 'b:0'
    }
    if (type === 'bigint') {
      return `bi:${val as bigint}`
    }
    if (type === 'symbol') {
      return val as symbol
    }
    const obj = val as object
    let key = objectValueKeys.get(obj)
    if (key === undefined) {
      key = `o:${nextObjectValueKey}`
      nextObjectValueKey += 1
      objectValueKeys.set(obj, key)
    }
    return key
  }

  let previousCheckedKey: PropertyKey | undefined
  const checkedMap = createProjection<Record<PropertyKey, boolean>>((draft) => {
    const next = checkedValue()
    const nextKey = next === undefined ? undefined : getValueKey(next)
    if (previousCheckedKey !== undefined && previousCheckedKey !== nextKey) {
      delete draft[previousCheckedKey]
    }
    if (nextKey !== undefined) {
      draft[nextKey] = true
    }
    previousCheckedKey = nextKey
  }, {})

  const isChecked = (val: Value): boolean => {
    if (val === undefined) {
      return checkedValue() === undefined
    }
    return checkedMap[getValueKey(val)] === true
  }

  let touchedFlag = false
  const touched = (): boolean => touchedFlag
  const setTouched = (next: boolean | ((prev: boolean) => boolean)): boolean => {
    touchedFlag = typeof next === 'function' ? next(touchedFlag) : next
    return touchedFlag
  }

  useLabelableId({ id: null })

  const id = createId(() => props.id, 'radio-group')

  let groupInputEl: HTMLInputElement | null = null
  let lastAppliedInputRef: JSX.Ref<HTMLInputElement> | undefined
  let activeInputRefCleanups: Array<() => void> = []
  const registeredGroupInputs = new Map<HTMLInputElement, Accessor<boolean> | undefined>()
  const nativeInvalidInputs = new Set<HTMLInputElement>()
  const [groupInputsVersion, setGroupInputsVersion] = createSignal(0)
  const NATIVE_RADIO_MISSING_MSG = 'Please select one of these options.'

  const detachInputRef = (
    ref: JSX.Ref<HTMLInputElement> | undefined,
    hadElement: boolean,
  ): void => {
    if (activeInputRefCleanups.length > 0) {
      const cleanups = activeInputRefCleanups
      activeInputRefCleanups = []
      for (const cleanup of cleanups) {
        cleanup()
      }
      return
    }
    if (hadElement && ref !== undefined) {
      assignRef(ref, null as unknown as HTMLInputElement)
    }
  }

  const setForwardedInput = (
    hiddenInput: HTMLInputElement | null,
    nextRef: JSX.Ref<HTMLInputElement> | undefined = untrack(() => props.inputRef),
  ): void => {
    const refChanged = nextRef !== lastAppliedInputRef
    if (groupInputEl === hiddenInput && !refChanged) {
      return
    }

    const prevEl = groupInputEl
    const prevRef = lastAppliedInputRef

    if (refChanged) {
      detachInputRef(prevRef, prevEl !== null)
      lastAppliedInputRef = nextRef
      groupInputEl = hiddenInput
      if (hiddenInput !== null && nextRef !== undefined) {
        activeInputRefCleanups = invokeInputRef(nextRef, hiddenInput)
      }
      return
    }

    if (prevEl !== null && activeInputRefCleanups.length > 0) {
      detachInputRef(prevRef, true)
    }

    groupInputEl = hiddenInput
    if (hiddenInput === null) {
      if (prevEl !== null && activeInputRefCleanups.length === 0 && nextRef !== undefined) {
        assignRef(nextRef, null as unknown as HTMLInputElement)
      }
      return
    }
    if (nextRef !== undefined) {
      activeInputRefCleanups = invokeInputRef(nextRef, hiddenInput)
    }
  }

  const resolveRepresentativeInput = (): HTMLInputElement | null => {
    let firstEnabled: HTMLInputElement | null = null
    for (const [el, isCheckedAccessor] of registeredGroupInputs) {
      if (el.disabled || el.matches(':disabled')) {
        continue
      }
      firstEnabled ??= el
      if (isCheckedAccessor ? untrack(isCheckedAccessor) : el.checked) {
        return el
      }
    }
    return firstEnabled
  }

  createEffect(
    () => [props.inputRef, checkedValue(), disabled(), groupInputsVersion()] as const,
    ([nextRef]) => {
      setForwardedInput(resolveRepresentativeInput(), nextRef)
    },
  )

  onCleanup(() => {
    detachInputRef(lastAppliedInputRef, groupInputEl !== null)
    groupInputEl = null
    lastAppliedInputRef = undefined
  })

  const registerInputRef = (
    input: HTMLInputElement | null,
    isChecked?: Accessor<boolean>,
  ): void | (() => void) => {
    if (!input) {
      setGroupInputsVersion((v) => v + 1)
      return
    }

    registeredGroupInputs.set(input, isChecked)
    setGroupInputsVersion((v) => v + 1)

    return () => {
      registeredGroupInputs.delete(input)
      if (
        nativeInvalidInputs.delete(input) &&
        input.willValidate &&
        input.validationMessage === NATIVE_RADIO_MISSING_MSG
      ) {
        input.setCustomValidity('')
      }
      setGroupInputsVersion((v) => v + 1)
    }
  }

  if (!form.hasProvider) {
    let eligibilityObserver: MutationObserver | null = null
    let observedNodes = new Set<Element>()

    const disconnectEligibilityObserver = () => {
      eligibilityObserver?.disconnect()
      observedNodes.clear()
    }

    const clearNativeInvalid = (forceClearSet = false) => {
      for (const el of nativeInvalidInputs) {
        if (!el.willValidate) {
          // Barred controls hide validationMessage even if a consumer replaced setCustomValidity;
          // retain tracking so we inspect & clear only if our message remains once unbarred.
          if (forceClearSet) {
            nativeInvalidInputs.delete(el)
          }
          continue
        }
        if (el.validationMessage === NATIVE_RADIO_MISSING_MSG) {
          el.setCustomValidity('')
        }
        nativeInvalidInputs.delete(el)
      }
    }

    const collectObservedNodes = (): Set<Element> => {
      const nextObserved = new Set<Element>()
      const activeGuard = untrack(required) && !untrack(disabled)
      const targets = activeGuard ? registeredGroupInputs.keys() : nativeInvalidInputs.keys()
      for (const el of targets) {
        nextObserved.add(el)
        let parent: Element | null = el.parentElement
        while (parent) {
          if (parent.tagName === 'FIELDSET') {
            nextObserved.add(parent)
          }
          parent = parent.parentElement
        }
      }
      return nextObserved
    }

    const syncEligibilityObserver = () => {
      if (typeof MutationObserver === 'undefined') {
        return
      }
      const needObserver =
        nativeInvalidInputs.size > 0 ||
        (untrack(required) && !untrack(disabled) && registeredGroupInputs.size > 0)
      if (!needObserver) {
        disconnectEligibilityObserver()
        return
      }
      const nextObserved = collectObservedNodes()
      if (nextObserved.size === 0) {
        disconnectEligibilityObserver()
        return
      }
      if (
        nextObserved.size === observedNodes.size &&
        [...nextObserved].every((node) => observedNodes.has(node))
      ) {
        return
      }
      if (!eligibilityObserver) {
        eligibilityObserver = new MutationObserver(() => {
          syncNativeInvalid()
          syncEligibilityObserver()
        })
      } else {
        eligibilityObserver.disconnect()
      }
      observedNodes = nextObserved
      for (const node of nextObserved) {
        eligibilityObserver.observe(node, {
          attributes: true,
          attributeFilter: node.tagName === 'FIELDSET' ? ['disabled'] : ['disabled', 'form'],
        })
      }
    }

    const syncNativeInvalid = () => {
      clearNativeInvalid()
      const currentVal = untrack(checkedValue)
      if (
        !untrack(required) ||
        untrack(disabled) ||
        currentVal === undefined ||
        currentVal === null ||
        registeredGroupInputs.size === 0
      ) {
        return
      }
      const byForm = new Map<
        HTMLFormElement | null,
        { hasEligibleChecked: boolean; enabledInputs: Array<HTMLInputElement> }
      >()
      for (const [el, isChecked] of registeredGroupInputs) {
        const ownerForm = el.form
        let bucket = byForm.get(ownerForm)
        if (!bucket) {
          bucket = { hasEligibleChecked: false, enabledInputs: [] }
          byForm.set(ownerForm, bucket)
        }
        if (isEligibleInput(el, ownerForm)) {
          bucket.enabledInputs.push(el)
          if (isChecked ? untrack(isChecked) : el.checked) {
            bucket.hasEligibleChecked = true
          }
        }
      }
      for (const bucket of byForm.values()) {
        if (!bucket.hasEligibleChecked && bucket.enabledInputs.length > 0) {
          for (const el of bucket.enabledInputs) {
            if (!el.validity.customError) {
              el.setCustomValidity(NATIVE_RADIO_MISSING_MSG)
              nativeInvalidInputs.add(el)
            }
          }
        }
      }
    }

    createEffect(
      () => [checkedValue(), required(), disabled(), groupInputsVersion()] as const,
      () => {
        syncNativeInvalid()
        syncEligibilityObserver()
      },
    )
    onCleanup(() => {
      disconnectEligibilityObserver()
      clearNativeInvalid(true)
    })
  }

  const getFormValue = (): Value | null => {
    const currentValue = untrack(checkedValue) ?? null
    const formElement = form.getElement()
    if (!formElement) {
      return currentValue
    }

    for (const [input, reg] of field.validation.registeredInputs) {
      const matches = reg.isChecked ? untrack(reg.isChecked) : input.checked
      if (matches && isEligibleInput(input, formElement)) {
        return currentValue
      }
    }

    return null
  }

  useRegisterFieldControl({
    field,
    enabled: () => !disabled(),
    id,
    name: () => props.name,
    form: formAttr,
    value: () => checkedValue() ?? null,
    getControlElement: () => field.validation.getInputControl(),
    getValue: () => untrack(checkedValue) ?? null,
    getFormValue,
  })

  createFieldValueSync({
    field,
    value: checkedValue,
    name,
    getControlElement: () => groupInputEl ?? field.validation.getInputControl(),
    getValidationValue: () => untrack(checkedValue),
    isFilled: (currentValue) => currentValue !== undefined && currentValue !== null,
    isDirty: (nextValue, init) => !Object.is(nextValue, init),
  })

  const [focusWithin, setFocusWithin] = createSignal(false)

  const composite = createCompositeNavigation<RadioCompositeItem>({
    orientation,
    direction,
    loop,
    manageFocus: () => true,
    defaultActiveIndex: (items) => {
      const current = checkedValue()
      const idx = items.findIndex((item) => Object.is(current, item.value()))
      if (idx >= 0 && items[idx]?.disabled?.()) {
        return -1
      }
      return idx
    },
    preserveActiveIndex: focusWithin,
  })

  const setActiveItem = (item: RadioCompositeItem): void => {
    setFocusWithin(true)
    const idx = untrack(composite.items).indexOf(item)
    if (idx >= 0) {
      composite.setActiveIndex(idx)
    }
  }

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || untrack(disabled)) {
      return
    }
    if (event.key === 'Home' || event.key === 'End') {
      return
    }
    if (event.key.startsWith('Arrow')) {
      setTouched(true)
      composite.handleKeyDown(event)
    }
  }

  let blurDelivered = false
  let leaveHandled = false

  const commitGroupBlur = (
    event: FocusEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocusWithin(false)
      setTouched(false)
      field.setTouched(true)
      field.setFocused(false)

      if (untrack(field.validationMode) === 'onBlur') {
        void field.validation.commit(untrack(checkedValue))
      }
    }
  }

  const state: RadioGroupState = mergeGetterState(field.state, {
    get disabled() {
      return disabled()
    },
    get readOnly() {
      return readOnly()
    },
    get required() {
      return required()
    },
    get orientation() {
      return orientation()
    },
  })

  const syncNativeInputs = (): void => {
    const items = untrack(composite.items)
    for (const item of items) {
      const input = item.input()
      if (input && !untrack(item.checked)) {
        if (input.defaultChecked) {
          input.defaultChecked = false
        }
        if (input.checked) {
          input.checked = false
        }
      }
    }
    for (const item of items) {
      const input = item.input()
      if (input && untrack(item.checked)) {
        if (!input.defaultChecked) {
          input.defaultChecked = true
        }
        if (!input.checked) {
          input.checked = true
        }
      }
    }
  }

  const contextValue: RadioGroupContextValue<Value> = {
    disabled,
    readOnly,
    required,
    form: formAttr,
    name,
    checkedValue,
    isChecked,
    setCheckedValue: setCheckedValueState,
    touched,
    setTouched,
    validation: field.validation,
    registerInputRef,
    registerItem: composite.registerItem,
    getItemTabIndex: composite.getItemTabIndex,
    setActiveItem,
    registerControlId: labelable.registerControlId,
    syncNativeInputs,
  }

  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation: field.validation,
    disabled,
    stateInvalid: () => state.valid === false,
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const assignGroupRef = (el: HTMLDivElement): void => {
    assignRef(props.ref, el)
  }

  const onGroupKeyDown: ElementPropsOf<'div'>['onKeyDown'] = (event) => {
    invokeHandlers(event, props.onKeyDown as any, handleKeyDown)
  }

  const onGroupFocusOut: ElementPropsOf<'div'>['onFocusOut'] = (event) => {
    const baseEvent = ensureBaseUIEvent(event)
    if (props.onFocusOut) {
      callHandler(baseEvent, props.onFocusOut as any)
    }

    if (event.currentTarget.contains(event.relatedTarget as Node | null) || leaveHandled) {
      return
    }

    leaveHandled = true
    queueMicrotask(() => {
      leaveHandled = false
    })

    if (event.target !== event.currentTarget && props.onBlur && !blurDelivered) {
      blurDelivered = true
      queueMicrotask(() => {
        blurDelivered = false
      })
      callHandler(baseEvent, props.onBlur as any)
    }

    if (!baseEvent.baseUIHandlerPrevented) {
      commitGroupBlur(baseEvent)
    }
  }

  const onGroupBlur: ElementPropsOf<'div'>['onBlur'] = (event) => {
    const baseEvent = ensureBaseUIEvent(event)
    const leavesGroup = !event.currentTarget.contains(event.relatedTarget as Node | null)

    if (props.onBlur && !blurDelivered) {
      blurDelivered = true
      queueMicrotask(() => {
        blurDelivered = false
      })
      callHandler(baseEvent, props.onBlur as any)
    }

    if (!leavesGroup || leaveHandled) {
      return
    }

    leaveHandled = true
    queueMicrotask(() => {
      leaveHandled = false
    })

    if (!baseEvent.baseUIHandlerPrevented) {
      commitGroupBlur(baseEvent)
    }
  }

  const rest = omit(
    props,
    'ref',
    'id',
    'disabled',
    'readOnly',
    'required',
    'name',
    'form',
    'value',
    'defaultValue',
    'onValueChange',
    'inputRef',
    'orientation',
    'loop',
    'aria-labelledby',
    'aria-describedby',
    'aria-invalid',
    'onBlur',
    'onFocusOut',
    'onKeyDown',
  )

  return (
    <RadioGroupContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        id={props.id}
        role="radiogroup"
        data-base-ui-composite-root=""
        aria-orientation={
          orientation() === 'horizontal'
            ? 'horizontal'
            : orientation() === 'vertical'
              ? 'vertical'
              : undefined
        }
        aria-required={required() ? 'true' : undefined}
        aria-disabled={disabled() ? 'true' : undefined}
        aria-readonly={readOnly() ? 'true' : undefined}
        aria-labelledby={props['aria-labelledby'] ?? labelable.labelId() ?? fieldset?.legendId()}
        aria-describedby={ariaDescribedBy()}
        aria-invalid={ariaInvalid()}
        data-orientation={orientation()}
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
        ref={assignGroupRef}
        onKeyDown={onGroupKeyDown}
        onFocusOut={onGroupFocusOut}
        onBlur={onGroupBlur}
      />
    </RadioGroupContextProvider>
  )
}

export namespace RadioGroup {
  export type State = RadioGroupState
  export type Props<TValue = any> = RadioGroupProps<TValue>
  export type ChangeEventReason = RadioGroupChangeEventReason
  export type ChangeEventDetails = RadioGroupChangeEventDetails
}
