import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack, Show } from 'solid-js'

import { useCheckboxGroupContext } from '../../checkbox-group/CheckboxGroupContext'
import { useFieldItemContext } from '../../field/item/FieldItemContext'
import { createButtonBehavior } from '../../internals/button-behavior'
import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import {
  createFieldValueSync,
  resolveFieldAriaProps,
  useFieldRootContext,
  useRegisterFieldControl,
  useSetFieldFocused,
} from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import {
  createFormResetListener,
  getResetFormFromEvent,
  preserveNativeControlOnReset,
} from '../../internals/form-reset'
import { dispatchClickWithModifiers, HiddenInput } from '../../internals/hidden-input'
import {
  useAriaLabelledBy,
  useLabelableContext,
  useLabelableId,
} from '../../internals/labelable-provider'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf } from '../../internals/types'
import { createId, mergeGetterState } from '../../internals/utils'

import { CheckboxRootContextProvider } from './CheckboxRootContext'

export const PARENT_CHECKBOX = 'data-parent'

function getDefaultFormSubmitter(form: HTMLFormElement | null): HTMLElement | null {
  if (!form) {
    return null
  }
  const elements = form.elements
  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i]
    if (
      el instanceof HTMLElement &&
      !el.matches(':disabled') &&
      ((el instanceof HTMLButtonElement && el.type === 'submit') ||
        (el instanceof HTMLInputElement && (el.type === 'submit' || el.type === 'image')))
    ) {
      return el
    }
  }
  return null
}

export interface CheckboxRootState extends FieldRootState, Record<string, unknown> {
  /**
   * Whether the checkbox is currently ticked.
   */
  checked: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to tick or untick the checkbox.
   */
  readOnly: boolean
  /**
   * Whether the user must tick the checkbox before submitting a form.
   */
  required: boolean
  /**
   * Whether the checkbox is in a mixed state: neither ticked, nor unticked.
   */
  indeterminate: boolean
}

export type CheckboxRootChangeEventReason = typeof REASONS.none

export type CheckboxRootChangeEventDetails = BaseUIChangeEventDetails<CheckboxRootChangeEventReason>

export interface CheckboxRootProps extends Omit<
  BaseUIComponentProps<'span', CheckboxRootState>,
  'onChange' | 'value'
> {
  /**
   * Whether the component renders a native `<button>` element.
   * Set to `true` when rendering a native `<button>` via `render`.
   * @default false
   */
  nativeButton?: boolean | undefined
  /**
   * The id of the input element.
   */
  id?: string | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the checkbox is rendered outside the form.
   */
  form?: string | undefined
  /**
   * Whether the checkbox is currently ticked.
   * To render an uncontrolled checkbox, use the `defaultChecked` prop instead.
   */
  checked?: boolean | undefined
  /**
   * Whether the checkbox is initially ticked.
   * To render a controlled checkbox, use the `checked` prop instead.
   * @default false
   */
  defaultChecked?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Event handler called when the checkbox is ticked or unticked.
   */
  onCheckedChange?:
    | ((checked: boolean, eventDetails: CheckboxRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether the user should be unable to tick or untick the checkbox.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must tick the checkbox before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the checkbox is in a mixed state: neither ticked, nor unticked.
   * @default false
   */
  indeterminate?: boolean | undefined
  /**
   * A ref to access the hidden `<input>` element.
   */
  inputRef?: JSX.Ref<HTMLInputElement> | undefined
  /**
   * Whether the checkbox controls a group of child checkboxes.
   * Must be used in a CheckboxGroup.
   * @default false
   */
  parent?: boolean | undefined
  /**
   * The value submitted with the form when the checkbox is unchecked.
   * By default, unchecked checkboxes do not submit any value, matching native checkbox behavior.
   */
  uncheckedValue?: string | undefined
  /**
   * The checkbox's value. Identifies it within a CheckboxGroup, falling back to `name` when omitted.
   * When submitting a form, a checked box submits `value`; with no `value`, it submits the native "on".
   */
  value?: string | undefined
}

/**
 * Represents the checkbox itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Checkbox](https://base-ui.com/react/components/checkbox)
 */
export function CheckboxRoot(props: CheckboxRootProps): JSX.Element {
  const field = useFieldRootContext(true)
  const fieldItem = useFieldItemContext()
  const labelable = useLabelableContext()
  const groupContext = useCheckboxGroupContext()

  const parentContext = () =>
    groupContext?.allValues() === undefined ? undefined : groupContext.parent
  const isGroupedWithParent = () => parentContext() !== undefined

  const disabled = (): boolean =>
    Boolean(field.disabled() || fieldItem.disabled() || groupContext?.disabled() || props.disabled)
  const readOnly = (): boolean => Boolean(props.readOnly)
  const required = (): boolean => Boolean(props.required)
  const isParent = (): boolean => Boolean(props.parent)
  const isNativeButton = (): boolean => props.nativeButton ?? false
  const propName = (): string | undefined => props.name
  const name = (): string | undefined => field.name() ?? propName()
  const value = (): string | undefined => props.value ?? name()

  const id = createId(undefined, 'checkbox')
  const ownsControlId = groupContext?.registerControlId !== labelable.registerControlId
  const controlId = useLabelableId({
    id: () => props.id || undefined,
    enabled: () => ownsControlId,
  })
  const hiddenInputId = (): string | undefined => (isNativeButton() ? undefined : controlId())
  const rootId = (): string => {
    if (isNativeButton()) {
      return controlId()
    }
    return props.id || id()
  }

  const groupProps = createMemo(() => {
    const pCtx = parentContext()
    if (!pCtx) {
      return undefined
    }
    if (isParent()) {
      return pCtx.getParentProps()
    }
    const v = value()
    if (v !== undefined) {
      return pCtx.getChildProps(v)
    }
    return undefined
  })

  const controlledChecked = (): boolean | undefined => {
    const gp = groupProps()
    if (gp !== undefined) {
      return gp.checked
    }
    const v = value()
    if (v !== undefined && groupContext !== undefined && !isParent()) {
      return groupContext.value().includes(v)
    }
    return props.checked
  }

  const [checked, setCheckedState] = createControllableValue<
    boolean,
    CheckboxRootChangeEventDetails
  >({
    value: controlledChecked,
    defaultValue: () => Boolean(props.defaultChecked),
  })

  const computedIndeterminate = createMemo((): boolean => {
    const gp = groupProps()
    const groupIndeterminate =
      gp !== undefined && 'indeterminate' in gp ? Boolean(gp.indeterminate) : false
    return Boolean(groupIndeterminate || props.indeterminate)
  })

  const validation = groupContext?.validation ?? field.validation

  const [controlElement, setControlElement] = createSignal<HTMLElement | null>(null)
  const [inputElement, setInputElement] = createSignal<HTMLInputElement | null>(null)
  let controlEl: HTMLElement | null = null
  let inputEl: HTMLInputElement | null = null

  const setFocused = useSetFieldFocused(disabled, controlElement)

  const button = createButtonBehavior({
    disabled,
    nativeButton: isNativeButton,
    tabIndex: () => props.tabindex,
  })

  const ariaLabelledBy = useAriaLabelledBy(
    () => props['aria-labelledby'],
    labelable.labelId,
    inputElement,
    () => !isNativeButton(),
    hiddenInputId,
    () => props['aria-label'],
  )

  const state: CheckboxRootState = mergeGetterState(field.state, {
    get checked() {
      return checked()
    },
    get disabled() {
      return disabled()
    },
    get readOnly() {
      return readOnly()
    },
    get required() {
      return required()
    },
    get indeterminate() {
      return computedIndeterminate()
    },
  })

  useRegisterFieldControl({
    field,
    enabled: () => !groupContext && !disabled(),
    id: rootId,
    name: propName,
    value: checked,
    getControlElement: () => controlEl,
    getValue: () => untrack(checked),
    onCleanup() {
      controlEl = null
      inputEl = null
    },
  })

  createEffect(
    () => [inputElement(), isParent(), value()] as const,
    ([el, parentFlag, val]) => {
      if (!el || parentFlag) {
        return
      }
      const unregister = validation.registerInput(el, {
        getControlElement: () => controlEl,
        value: groupContext ? val : undefined,
      })
      return () => {
        unregister?.()
      }
    },
  )

  createEffect(
    () => [parentContext(), disabled(), value()] as const,
    ([pCtx, isDisabled, val]) => {
      if (!pCtx || val === undefined) {
        return
      }
      const disabledStates = pCtx.disabledStates
      disabledStates.set(val, isDisabled)
      return () => {
        disabledStates.delete(val)
      }
    },
  )

  createEffect(
    () => [parentContext(), isParent(), value(), rootId()] as const,
    ([pCtx, parentFlag, val, currentId]) => {
      if (!pCtx || parentFlag || val === undefined || !currentId) {
        return
      }
      return pCtx.registerChildId(val, currentId)
    },
  )

  let initializedInput: HTMLInputElement | null = null
  createEffect(
    () =>
      [
        checked(),
        computedIndeterminate(),
        inputElement(),
        controlledChecked() !== undefined,
      ] as const,
    ([isChecked, isIndeterminate, el, isControlled]) => {
      if (el) {
        if (initializedInput !== el) {
          initializedInput = el
          el.defaultChecked =
            groupContext || isControlled ? isChecked : Boolean(untrack(() => props.defaultChecked))
        } else if (isControlled && el.defaultChecked !== isChecked) {
          el.defaultChecked = isChecked
        }
        if (el.checked !== isChecked) {
          el.checked = isChecked
        }
        el.indeterminate = isIndeterminate
      }
    },
  )

  createFieldValueSync({
    field,
    enabled: () => !groupContext,
    value: checked,
    name,
    validation,
    isFilled: (isChecked) => isChecked,
    isDirty: (nextChecked, init) => nextChecked !== Boolean(init),
  })

  createFormResetListener(inputElement, (event) => {
    if (groupContext) {
      return
    }
    if (untrack(() => props.checked) !== undefined) {
      preserveNativeControlOnReset(
        untrack(inputElement),
        untrack(checked),
        getResetFormFromEvent(event),
      )
      return
    }
    const defaultVal = Boolean(untrack(() => props.defaultChecked))
    if (defaultVal === untrack(checked)) {
      return
    }
    const details = createChangeEventDetails(REASONS.none, event)
    props.onCheckedChange?.(defaultVal, details)
    if (details.isCanceled) {
      preserveNativeControlOnReset(
        untrack(inputElement),
        untrack(checked),
        getResetFormFromEvent(event),
      )
      return
    }
    setCheckedState(defaultVal, details)
    const el = untrack(inputElement)
    if (el) {
      el.checked = untrack(checked)
    }
  })

  const assignRootRef = (el: HTMLElement): void => {
    controlEl = el
    setControlElement(el)
  }

  const assignInputRef = (el: HTMLInputElement): void => {
    inputEl = el
    setInputElement(el)
  }

  const handleFocus = (): void => {
    setFocused(true)
  }

  const handleBlur = (): void => {
    if (!inputEl) {
      return
    }
    field.setTouched(true)
    setFocused(false)
    if (untrack(field.validationMode) === 'onBlur') {
      void validation.commit(groupContext ? untrack(groupContext.value) : inputEl.checked)
    }
  }

  const handleKeyDown = (
    event: KeyboardEvent & {
      currentTarget: HTMLSpanElement
      target: Element
      preventBaseUIHandler?: () => void
    },
  ): void => {
    if (event.key !== 'Enter') {
      return
    }

    event.preventBaseUIHandler?.()

    if (event.defaultPrevented) {
      return
    }

    const formToSubmit = inputEl?.form ?? null
    event.preventDefault()
    queueMicrotask(() => {
      getDefaultFormSubmitter(formToSubmit)?.click()
    })
  }

  const handleClick = (event: MouseEvent): void => {
    if (untrack(readOnly) || untrack(disabled)) {
      return
    }
    event.preventDefault()
    const input = inputEl
    if (!input) {
      return
    }
    dispatchClickWithModifiers(input, event)
  }

  const handleInputClick = (
    event: MouseEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (untrack(readOnly) || untrack(disabled)) {
      event.preventDefault()
    }
    event.stopPropagation()
  }

  const handleInputChange = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (event.defaultPrevented) {
      return
    }
    if (untrack(readOnly) || untrack(disabled)) {
      event.preventDefault()
      event.currentTarget.checked = untrack(checked)
      return
    }

    const nextChecked = event.currentTarget.checked
    const details = createChangeEventDetails(REASONS.none, event)

    props.onCheckedChange?.(nextChecked, details)
    if (details.isCanceled) {
      event.currentTarget.checked = untrack(checked)
      return
    }

    const gp = untrack(groupProps)
    gp?.onCheckedChange(nextChecked, details)
    if (details.isCanceled) {
      event.currentTarget.checked = untrack(checked)
      return
    }

    setCheckedState(nextChecked, details)

    const currentVal = untrack(value)
    if (
      currentVal !== undefined &&
      groupContext !== undefined &&
      !untrack(isParent) &&
      !untrack(isGroupedWithParent)
    ) {
      const currentGroupVal = untrack(groupContext.value)
      const nextGroupValue = nextChecked
        ? [...currentGroupVal, currentVal]
        : currentGroupVal.filter((item) => item !== currentVal)
      groupContext.setValue(nextGroupValue, details)
    }

    if (event.currentTarget.checked !== untrack(checked)) {
      event.currentTarget.checked = untrack(checked)
    }
  }

  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation,
    disabled,
    stateInvalid: () => state.valid === false,
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const ariaControls = (): string | undefined => {
    const gp = groupProps()
    if (gp !== undefined && 'aria-controls' in gp && typeof gp['aria-controls'] === 'string') {
      return gp['aria-controls']
    }
    return typeof props['aria-controls'] === 'string' ? props['aria-controls'] : undefined
  }

  const rest = omit(
    props,
    'ref',
    'nativeButton',
    'id',
    'name',
    'form',
    'checked',
    'defaultChecked',
    'disabled',
    'onCheckedChange',
    'readOnly',
    'required',
    'indeterminate',
    'inputRef',
    'parent',
    'uncheckedValue',
    'value',
    'tabindex',
    'aria-labelledby',
    'aria-invalid',
    'aria-describedby',
    'aria-controls',
    'onClick',
    'onFocus',
    'onBlur',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <CheckboxRootContextProvider value={state}>
      <Render
        defaultTag="span"
        state={state}
        id={rootId()}
        role="checkbox"
        {...(isNativeButton()
          ? ({ type: button.type(), disabled: button.disabled() } as Record<string, unknown>)
          : {})}
        tabindex={
          disabled() && !isNativeButton()
            ? props.tabindex === false
              ? undefined
              : (props.tabindex ?? -1)
            : button.tabIndex()
        }
        aria-checked={computedIndeterminate() ? 'mixed' : checked() ? 'true' : 'false'}
        aria-disabled={button.ariaDisabled()}
        aria-readonly={readOnly() ? 'true' : undefined}
        aria-required={required() ? 'true' : undefined}
        aria-labelledby={ariaLabelledBy()}
        aria-invalid={ariaInvalid()}
        aria-describedby={ariaDescribedBy()}
        aria-controls={ariaControls()}
        data-parent={isParent()}
        data-checked={checked() && !computedIndeterminate()}
        data-unchecked={!checked() && !computedIndeterminate()}
        data-indeterminate={computedIndeterminate()}
        data-disabled={disabled()}
        data-readonly={readOnly()}
        data-required={required()}
        data-valid={state.valid === true}
        data-invalid={state.valid === false}
        data-dirty={state.dirty}
        data-touched={state.touched}
        data-filled={state.filled}
        data-focused={state.focused}
        {...rest}
        ref={[props.ref, assignRootRef]}
        onClick={composeHandlers(props.onClick, handleClick) as ElementPropsOf<'span'>['onClick']}
        onFocus={composeHandlers(props.onFocus, handleFocus) as ElementPropsOf<'span'>['onFocus']}
        onBlur={composeHandlers(props.onBlur, handleBlur) as ElementPropsOf<'span'>['onBlur']}
        onKeyDown={composeHandlers(
          props.onKeyDown,
          composeHandlers(handleKeyDown, button.handleKeyDown),
        )}
        onKeyUp={composeHandlers(props.onKeyUp, button.handleKeyUp)}
      />
      <Show
        when={
          !checked() && !groupContext && name() && !isParent() && props.uncheckedValue !== undefined
        }
        fallback={null}
      >
        <input
          type="hidden"
          form={props.form}
          name={name()}
          value={props.uncheckedValue}
          disabled={disabled()}
        />
      </Show>
      <HiddenInput
        type="checkbox"
        checked={checked()}
        disabled={disabled()}
        form={props.form}
        id={hiddenInputId()}
        name={isParent() ? undefined : name()}
        required={required()}
        tabindex={-1}
        aria-hidden="true"
        aria-invalid={ariaInvalid()}
        aria-describedby={ariaDescribedBy()}
        {...(props.value !== undefined
          ? { value: (groupContext ? checked() && props.value : props.value) || '' }
          : {})}
        ref={[props.inputRef, assignInputRef]}
        onChange={handleInputChange}
        onClick={handleInputClick}
        onFocus={() => controlEl?.focus()}
        onInvalid={(event) => event.preventDefault()}
      />
    </CheckboxRootContextProvider>
  )
}

export namespace CheckboxRoot {
  export type State = CheckboxRootState
  export type Props = CheckboxRootProps
  export type ChangeEventReason = CheckboxRootChangeEventReason
  export type ChangeEventDetails = CheckboxRootChangeEventDetails
}
