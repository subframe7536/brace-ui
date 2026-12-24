import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack, Show } from 'solid-js'

import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { createButtonBehavior } from '../../internals/button-behavior'
import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { composeHandlers, invokeHandlers } from '../../internals/events'
import {
  createFieldValueSync,
  resolveFieldAriaProps,
  useFieldRootContext,
  useRegisterFieldControl,
  useSetFieldFocused,
} from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import {
  createInputClickTracker,
  dispatchClickWithModifiers,
  HiddenInput,
} from '../../internals/hidden-input'
import {
  useAriaLabelledBy,
  useLabelableContext,
  useLabelableId,
} from '../../internals/labelable-provider'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf } from '../../internals/types'
import { createId, isExemptFromFieldsetDisabled, mergeGetterState } from '../../internals/utils'

import { SwitchRootProvider } from './SwitchRootContext'

export interface SwitchRootState extends FieldRootState, Record<string, unknown> {
  /**
   * Whether the switch is currently active.
   */
  checked: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to activate or deactivate the switch.
   */
  readOnly: boolean
  /**
   * Whether the user must activate the switch before submitting a form.
   */
  required: boolean
}

export type SwitchRootChangeEventReason = typeof REASONS.none

export type SwitchRootChangeEventDetails = BaseUIChangeEventDetails<SwitchRootChangeEventReason>

export interface SwitchRootProps extends Omit<
  BaseUIComponentProps<'span', SwitchRootState>,
  'onChange'
> {
  /**
   * Whether the component renders a native `<button>` element.
   * Set to `true` when rendering a native `<button>` via `render`.
   * @default false
   */
  nativeButton?: boolean | undefined
  /**
   * The id of the hidden input element.
   *
   * When `nativeButton` is `true`, the id is applied to the root element.
   */
  id?: string | undefined
  /**
   * Whether the switch is currently active.
   *
   * To render an uncontrolled switch, use the `defaultChecked` prop instead.
   */
  checked?: boolean | undefined
  /**
   * Whether the switch is initially active.
   *
   * To render a controlled switch, use the `checked` prop instead.
   * @default false
   */
  defaultChecked?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A ref to access the hidden `<input>` element.
   */
  inputRef?: JSX.Ref<HTMLInputElement> | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the switch is rendered outside the form.
   */
  form?: string | undefined
  /**
   * Event handler called when the switch is activated or deactivated.
   */
  onCheckedChange?:
    | ((checked: boolean, eventDetails: SwitchRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Whether the user should be unable to activate or deactivate the switch.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must activate the switch before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * The value submitted with the form when the switch is on.
   * By default, switch submits the "on" value, matching native checkbox behavior.
   */
  value?: string | undefined
  /**
   * The value submitted with the form when the switch is off.
   * By default, unchecked switches do not submit any value, matching native checkbox behavior.
   */
  uncheckedValue?: string | undefined
}

/**
 * Represents the switch itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Switch](https://base-ui.com/react/components/switch)
 */
export function SwitchRoot(props: SwitchRootProps): JSX.Element {
  const field = useFieldRootContext(true)
  const fieldset = useFieldsetRootContext(true)
  const labelable = useLabelableContext()
  const [fieldsetLegendExempt, setFieldsetLegendExempt] = createSignal(false)
  const fieldsetDisabled = (): boolean => Boolean(fieldset?.disabled()) && !fieldsetLegendExempt()

  const disabled = (): boolean => Boolean(fieldsetDisabled() || field.disabled() || props.disabled)
  const readOnly = (): boolean => Boolean(props.readOnly)
  const required = (): boolean => Boolean(props.required)
  const isNativeButton = (): boolean => props.nativeButton ?? false
  const propName = (): string | undefined => props.name
  const name = (): string | undefined => field.name() ?? propName()

  const id = createId(undefined, 'switch')
  const controlId = useLabelableId({ id: () => props.id })
  const hiddenInputId = (): string | undefined => (isNativeButton() ? undefined : controlId())
  const rootId = (): string => (isNativeButton() ? controlId() : id())

  const [checked, setCheckedState] = createControllableValue<boolean, SwitchRootChangeEventDetails>(
    {
      value: () => props.checked,
      defaultValue: () => Boolean(props.defaultChecked),
      onChange: (nextChecked, details) => props.onCheckedChange?.(nextChecked, details),
    },
  )

  const [switchElement, setSwitchElement] = createSignal<HTMLElement | null>(null)
  createEffect(
    () => [fieldset?.disabled(), switchElement()] as const,
    ([isFieldsetDisabled, el]) => {
      setFieldsetLegendExempt(Boolean(isFieldsetDisabled) && isExemptFromFieldsetDisabled(el))
    },
  )
  const [inputElement, setInputElement] = createSignal<HTMLInputElement | null>(null)
  let switchEl: HTMLElement | null = null
  let inputEl: HTMLInputElement | null = null

  const setFocused = useSetFieldFocused(disabled, switchElement)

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

  const state: SwitchRootState = mergeGetterState(field.state, {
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
  })

  useRegisterFieldControl({
    field,
    enabled: () => !disabled(),
    id: rootId,
    name: propName,
    form: () => props.form,
    value: checked,
    getControlElement: () => switchEl,
    getValue: () => untrack(checked),
    onCleanup() {
      if (inputEl && field.validation.getInputElement() === inputEl) {
        field.validation.setInputElement(null)
      }
      switchEl = null
      inputEl = null
    },
  })

  createEffect(
    () => [checked(), inputElement()] as const,
    ([isChecked, el]) => {
      if (!el) {
        return
      }
      if (el.defaultChecked !== isChecked) {
        el.defaultChecked = isChecked
      }
      if (el.checked !== isChecked) {
        el.checked = isChecked
      }
    },
  )

  createFieldValueSync({
    field,
    value: checked,
    name,
    getControlElement: () => inputEl,
    isFilled: (isChecked) => isChecked,
    isDirty: (nextChecked, init) => nextChecked !== Boolean(init),
  })

  const assignRootRef = (el: HTMLElement): void => {
    switchEl = el
    setSwitchElement(el)
  }

  const assignInputRef = (el: HTMLInputElement): void => {
    inputEl = el
    field.validation.setInputElement(el)
    const initialChecked = untrack(checked)
    el.defaultChecked = initialChecked
    el.checked = initialChecked
    setInputElement(el)
  }

  const handleFocus = (): void => {
    setFocused(true)
  }

  const handleBlur = (): void => {
    const el = inputEl
    if (!el || untrack(disabled)) {
      return
    }
    field.setTouched(true)
    setFocused(false)
    if (untrack(field.validationMode) === 'onBlur') {
      void field.validation.commit(el.checked)
    }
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

  const inputClick = createInputClickTracker()

  const handleInputClick = (
    event: MouseEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (untrack(readOnly) || untrack(disabled)) {
      event.preventDefault()
    }
    inputClick.track(event)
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
    const eventDetails = createChangeEventDetails(REASONS.none, inputClick.take(event))
    setCheckedState(nextChecked, eventDetails)

    if (event.currentTarget.checked !== untrack(checked)) {
      event.currentTarget.checked = untrack(checked)
    }
  }

  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation: field.validation,
    disabled,
    stateInvalid: () => state.valid === false,
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const rest = omit(
    props,
    'ref',
    'nativeButton',
    'id',
    'checked',
    'defaultChecked',
    'disabled',
    'inputRef',
    'name',
    'form',
    'onCheckedChange',
    'readOnly',
    'required',
    'value',
    'uncheckedValue',
    'tabindex',
    'role',
    'aria-labelledby',
    'aria-invalid',
    'aria-describedby',
    'onClick',
    'onFocus',
    'onBlur',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <SwitchRootProvider value={state}>
      <Render
        defaultTag="span"
        state={state}
        id={rootId()}
        role={props.role ?? 'switch'}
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
        aria-checked={checked() ? 'true' : 'false'}
        aria-disabled={button.ariaDisabled()}
        aria-readonly={readOnly() ? 'true' : undefined}
        aria-required={required() ? 'true' : undefined}
        aria-labelledby={ariaLabelledBy()}
        aria-invalid={ariaInvalid()}
        aria-describedby={ariaDescribedBy()}
        data-checked={checked()}
        data-unchecked={!checked()}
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
        onClick={
          ((event: MouseEvent) => {
            if (untrack(disabled)) {
              event.preventDefault()
              return
            }
            invokeHandlers(event as never, props.onClick, handleClick)
          }) as ElementPropsOf<'span'>['onClick']
        }
        onFocus={composeHandlers(props.onFocus, handleFocus) as ElementPropsOf<'span'>['onFocus']}
        onBlur={composeHandlers(props.onBlur, handleBlur) as ElementPropsOf<'span'>['onBlur']}
        onKeyDown={composeHandlers(props.onKeyDown, button.handleKeyDown)}
        onKeyUp={composeHandlers(props.onKeyUp, button.handleKeyUp)}
      />
      <Show when={!checked() && name() && props.uncheckedValue !== undefined} fallback={null}>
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
        name={name()}
        required={required()}
        tabindex={-1}
        aria-hidden="true"
        aria-invalid={ariaInvalid()}
        aria-describedby={ariaDescribedBy()}
        {...(props.value !== undefined ? { value: props.value } : {})}
        ref={[props.inputRef, assignInputRef]}
        onChange={handleInputChange}
        onClick={handleInputClick}
        onFocus={() => switchEl?.focus()}
        onInvalid={(event) => event.preventDefault()}
      />
    </SwitchRootProvider>
  )
}

export namespace SwitchRoot {
  export type State = SwitchRootState
  export type Props = SwitchRootProps
  export type ChangeEventReason = SwitchRootChangeEventReason
  export type ChangeEventDetails = SwitchRootChangeEventDetails
}
