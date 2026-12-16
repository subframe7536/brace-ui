import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { useFieldItemContext } from '../../field/item/FieldItemContext'
import { createButtonBehavior } from '../../internals/button-behavior'
import { createChangeEventDetails } from '../../internals/event-details'
import { invokeHandlers } from '../../internals/events'
import {
  resolveFieldAriaProps,
  useFieldRootContext,
  useSetFieldFocused,
} from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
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
import { useRadioGroupContext } from '../../radio-group/RadioGroupContext'
import type { RadioCompositeItem } from '../../radio-group/RadioGroupContext'

import { RadioRootContextProvider } from './RadioRootContext'

function serializeValue(value: unknown): string {
  return typeof value === 'string' ? value : String(value)
}

export interface RadioRootState extends FieldRootState, Record<string, unknown> {
  /**
   * Whether the radio button is currently selected.
   */
  checked: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to select the radio button.
   */
  readOnly: boolean
  /**
   * Whether the user must choose a value before submitting a form.
   */
  required: boolean
}

export interface RadioRootProps<Value = any> extends Omit<
  BaseUIComponentProps<'span', RadioRootState>,
  'value'
> {
  /**
   * The unique identifying value of the radio in a group.
   */
  value: Value
  /**
   * Whether the component renders a native `<button>` element.
   * Set to `true` when rendering a native `<button>` via `render`.
   * @default false
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   */
  disabled?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   */
  required?: boolean | undefined
  /**
   * Whether the user should be unable to select the radio button.
   */
  readOnly?: boolean | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: JSX.Ref<HTMLInputElement> | undefined
}

const handleKeyDown = (event: KeyboardEvent & { preventBaseUIHandler?: () => void }): void => {
  if (event.key === 'Enter') {
    event.preventBaseUIHandler?.()
    event.preventDefault()
  }
}

const onHiddenInvalid = (event: Event): void => {
  event.preventDefault()
}

/**
 * Represents the radio button itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Radio](https://base-ui.com/react/components/radio-group)
 */
export function RadioRoot<Value = any>(props: RadioRootProps<Value>): JSX.Element {
  const groupContext = useRadioGroupContext()
  const field = useFieldRootContext(true)
  const fieldItem = useFieldItemContext()
  const labelable = useLabelableContext()

  const disabled = (): boolean =>
    Boolean(field.disabled() || fieldItem.disabled() || groupContext?.disabled() || props.disabled)
  const readOnly = (): boolean => Boolean(groupContext?.readOnly() || props.readOnly)
  const required = (): boolean => Boolean(groupContext?.required() || props.required)
  const form = (): string | undefined => groupContext?.form()
  const name = (): string | undefined => groupContext?.name()
  const isNativeButton = (): boolean => props.nativeButton ?? false

  const checked = (): boolean =>
    groupContext ? groupContext.isChecked(props.value) : props.value === ''

  const [radioElement, setRadioElement] = createSignal<HTMLElement | null>(null)
  const [inputElement, setInputElement] = createSignal<HTMLInputElement | null>(null)
  let radioEl: HTMLElement | null = null
  let inputEl: HTMLInputElement | null = null

  const setFieldFocused = useSetFieldFocused(disabled, radioElement)

  const id = createId(undefined, 'radio')
  const ownsControlId = groupContext?.registerControlId !== labelable.registerControlId
  const inputId = useLabelableId({
    id: () => props.id,
    enabled: () => ownsControlId,
  })
  const hiddenInputId = (): string | undefined => (isNativeButton() ? undefined : inputId())
  const rootId = (): string => (isNativeButton() ? inputId() : id())

  const compositeItem: RadioCompositeItem = {
    element: () => radioElement() ?? undefined,
    disabled: () => disabled() && !checked(),
    checked,
    value: () => props.value,
    input: () => inputEl,
  }

  createEffect(radioElement, (el) => {
    if (!el || !groupContext) {
      return
    }
    return groupContext.registerItem(compositeItem)
  })

  const validation = groupContext?.validation ?? field.validation

  createEffect(inputElement, (el) => {
    if (!el) {
      return
    }
    const unregister = validation.registerInput(el, {
      getControlElement: () => radioEl,
      value: undefined,
      isChecked: checked,
    })
    return () => {
      unregister?.()
    }
  })

  createEffect(
    () => [inputElement(), checked(), disabled()] as const,
    ([el, isChecked, isDisabled]) => {
      if (!el) {
        return
      }
      if (el.defaultChecked !== isChecked) {
        el.defaultChecked = isChecked
      }
      if (el.checked !== isChecked) {
        el.checked = isChecked
      }
      if (!groupContext) {
        return
      }
      if (isDisabled && isChecked) {
        groupContext.registerInputRef(null)
        return
      }
      const unregister = groupContext.registerInputRef(el, checked)
      return () => {
        unregister?.()
      }
    },
  )

  onCleanup(() => {
    radioEl = null
    inputEl = null
  })

  const computedTabIndex = createMemo((): number | string | undefined => {
    if (typeof props.tabindex === 'number' || typeof props.tabindex === 'string') {
      return props.tabindex
    }
    if (groupContext) {
      if (groupContext.disabled()) {
        return -1
      }
      if (checked()) {
        return 0
      }
      return groupContext.getItemTabIndex(compositeItem)
    }
    return disabled() ? -1 : 0
  })

  const button = createButtonBehavior({
    disabled,
    focusableWhenDisabled: () => Boolean(checked() && !groupContext?.disabled()),
    nativeButton: isNativeButton,
    tabIndex: computedTabIndex,
  })

  const ariaLabelledBy = useAriaLabelledBy(
    () => props['aria-labelledby'],
    labelable.labelId,
    inputElement,
    () => !isNativeButton(),
    hiddenInputId,
    () => props['aria-label'] || (radioEl?.getAttribute('aria-label') ?? undefined),
  )

  const state: RadioRootState = mergeGetterState(field.state, {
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

  const invokeUserRef = <T,>(ref: JSX.Ref<T> | undefined, el: T): void => {
    if (Array.isArray(ref)) {
      for (const item of ref) {
        invokeUserRef(item, el)
      }
      return
    }
    if (typeof ref === 'function') {
      ;(ref as (node: T) => void)(el)
    }
  }

  const assignRootRef = (el: HTMLElement): void => {
    radioEl = el
    setRadioElement(el)
    invokeUserRef(props.ref as JSX.Ref<HTMLElement> | undefined, el)
  }

  const assignInputRef = (el: HTMLInputElement): void => {
    inputEl = el
    const initialChecked = untrack(checked)
    el.defaultChecked = initialChecked
    el.checked = initialChecked
    setInputElement(el)
    invokeUserRef(props.inputRef, el)
  }

  const handleClick = (event: MouseEvent): void => {
    if (event.defaultPrevented || untrack(disabled) || untrack(readOnly)) {
      return
    }
    event.preventDefault()
    const input = inputEl
    if (!input) {
      return
    }
    dispatchClickWithModifiers(input, event)
  }

  const handleFocus = (event: FocusEvent): void => {
    setFieldFocused(true)
    if (groupContext) {
      groupContext.setActiveItem(compositeItem)
    }

    if (
      event.defaultPrevented ||
      untrack(disabled) ||
      untrack(readOnly) ||
      !groupContext ||
      !untrack(groupContext.touched)
    ) {
      return
    }

    inputEl?.click()
    groupContext.setTouched(false)
  }

  const handleBlur = (): void => {
    if (!groupContext) {
      setFieldFocused(false)
    }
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
    if (untrack(disabled) || untrack(readOnly) || props.value === undefined) {
      event.preventDefault()
      if (groupContext) {
        groupContext.syncNativeInputs()
      } else {
        event.currentTarget.checked = untrack(checked)
      }
      return
    }

    const details = createChangeEventDetails(REASONS.none, event)
    groupContext?.setCheckedValue(props.value, details)

    if (groupContext) {
      groupContext.syncNativeInputs()
    } else if (details.isCanceled) {
      event.currentTarget.checked = untrack(checked)
    }

    if (details.isCanceled) {
      return
    }

    field.setTouched(true)
  }

  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation,
    disabled,
    stateInvalid: () => state.valid === false,
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const onRootClick: ElementPropsOf<'span'>['onClick'] = (event) => {
    invokeHandlers(event, props.onClick as any, handleClick)
  }

  const onRootFocus: ElementPropsOf<'span'>['onFocus'] = (event) => {
    invokeHandlers(event, props.onFocus as any, handleFocus)
  }

  const onRootBlur: ElementPropsOf<'span'>['onBlur'] = (event) => {
    invokeHandlers(event, props.onBlur as any, handleBlur)
  }

  const onRootKeyDown: ElementPropsOf<'span'>['onKeyDown'] = (event) => {
    invokeHandlers(event, props.onKeyDown as any, (baseEvent) => {
      handleKeyDown(baseEvent)
      if (!baseEvent.baseUIHandlerPrevented) {
        button.handleKeyDown(baseEvent)
      }
    })
  }

  const onRootKeyUp: ElementPropsOf<'span'>['onKeyUp'] = (event) => {
    invokeHandlers(event, props.onKeyUp as any, button.handleKeyUp)
  }

  const onHiddenFocus = (): void => {
    radioEl?.focus()
  }

  const rest = omit(
    props,
    'ref',
    'nativeButton',
    'id',
    'value',
    'disabled',
    'readOnly',
    'required',
    'inputRef',
    'tabindex',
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
    <RadioRootContextProvider value={state}>
      <Render
        defaultTag="span"
        state={state}
        id={rootId()}
        role="radio"
        {...(isNativeButton()
          ? ({ type: button.type(), disabled: button.disabled() } as Record<string, unknown>)
          : {})}
        tabindex={computedTabIndex()}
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
        ref={assignRootRef}
        onClick={onRootClick}
        onFocus={onRootFocus}
        onBlur={onRootBlur}
        onKeyDown={onRootKeyDown}
        onKeyUp={onRootKeyUp}
      />
      <HiddenInput
        type="radio"
        checked={checked()}
        disabled={disabled()}
        form={form()}
        id={hiddenInputId()}
        name={name()}
        required={required()}
        readonly={readOnly()}
        tabindex={-1}
        aria-hidden="true"
        aria-invalid={ariaInvalid()}
        aria-describedby={ariaDescribedBy()}
        value={props.value !== undefined ? serializeValue(props.value) : undefined}
        ref={assignInputRef}
        onChange={handleInputChange}
        onClick={handleInputClick}
        onFocus={onHiddenFocus}
        onInvalid={onHiddenInvalid}
      />
    </RadioRootContextProvider>
  )
}

export namespace RadioRoot {
  export type State = RadioRootState
  export type Props<Value = any> = RadioRootProps<Value>
}
