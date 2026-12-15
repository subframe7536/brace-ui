import type { JSX } from '@solidjs/web'
import { createEffect, createProjection, createSignal, latest, omit, untrack, Show } from 'solid-js'

import { isEligibleInput } from '../../field/root/useFieldValidation'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { createCompositeNavigation } from '../../internals/composite'
import { createControllableValue } from '../../internals/controllable-value'
import { useDirection } from '../../internals/direction-context'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { invokeHandlers } from '../../internals/events'
import {
  createFieldValueSync,
  resolveFieldAriaProps,
  useFieldRootContext,
  useRegisterFieldControl,
} from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { useFormContext } from '../../internals/form-context'
import {
  createFormResetListener,
  getResetFormFromEvent,
  preserveNativeControlOnReset,
} from '../../internals/form-reset'
import { HiddenInput } from '../../internals/hidden-input'
import { useLabelableContext, useLabelableId } from '../../internals/labelable-provider'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf, Orientation } from '../../internals/types'
import { createId, mergeGetterState } from '../../internals/utils'
import { useToolbarRootContext } from '../../toolbar/root/ToolbarRootContext'

import { SegmentedControlRootContextProvider } from './SegmentedControlRootContext'
import type {
  SegmentedControlCompositeItem,
  SegmentedControlRootContextValue,
} from './SegmentedControlRootContext'

export type SegmentedControlOrientation = Orientation

export type SegmentedControlRootChangeEventReason =
  | typeof REASONS.itemPress
  | typeof REASONS.listNavigation
  | typeof REASONS.reset
  | typeof REASONS.imperativeAction

export type SegmentedControlRootChangeEventDetails =
  BaseUIChangeEventDetails<SegmentedControlRootChangeEventReason>

export interface SegmentedControlRootActions<T extends string = string> {
  /**
   * Returns the currently checked item's value, or `null` when nothing is checked.
   */
  getValue: () => T | null
  /**
   * Checks an item programmatically, running `onValueChange`.
   * Disabled items and read-only controls ignore it.
   * Returns `false` if blocked or canceled.
   */
  setValue: (
    value: T | null,
    details?: {
      reason?: SegmentedControlRootChangeEventReason
      event?: Event
    },
  ) => boolean
  /**
   * Moves focus to the checked item, or the first enabled item.
   */
  focus: () => void
}

export interface SegmentedControlRootState extends FieldRootState, Record<string, unknown> {
  /**
   * The checked item's value, or `null` when nothing is checked.
   */
  value: string | null
  /**
   * Whether the segmented control is disabled.
   */
  disabled: boolean
  /**
   * Whether the segmented control is read-only.
   */
  readOnly: boolean
  /**
   * Whether a selection is required before submitting a form.
   */
  required: boolean
  /**
   * Which way the items run.
   */
  orientation: SegmentedControlOrientation
}

export interface SegmentedControlRootProps<T extends string = string> extends Omit<
  BaseUIComponentProps<'div', SegmentedControlRootState>,
  'value'
> {
  /**
   * The checked item's value. Pass it to control the segmented control.
   * `null` checks nothing.
   */
  value?: T | null | undefined
  /**
   * The item checked at first, when uncontrolled. A form reset returns to it.
   */
  defaultValue?: T | null | undefined
  /**
   * Callback fired when the checked value wants to change.
   * `eventDetails.reason` says why, and `eventDetails.cancel()` stops it.
   */
  onValueChange?:
    | ((value: T | null, eventDetails: SegmentedControlRootChangeEventDetails) => void)
    | undefined
  /**
   * Disables every item: they can't be focused or changed, and the value isn't submitted.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Keeps the items focusable and the value submitted, but stops changes.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Blocks form submission until an item is checked.
   * @default false
   */
  required?: boolean | undefined
  /**
   * The name the value submits under. Without one, the segmented control submits nothing.
   */
  name?: string | undefined
  /**
   * The id of a form to belong to, when the segmented control isn't inside that form.
   */
  form?: string | undefined
  /**
   * Whether arrow keys wrap from the last item to the first.
   * @default true
   */
  loop?: boolean | undefined
  /**
   * Which way the items run, for styling and for screen readers.
   * Arrow keys on both axes move between items either way outside a toolbar.
   * @default 'horizontal'
   */
  orientation?: SegmentedControlOrientation | undefined
  /**
   * A ref to imperative actions (`getValue`, `setValue`, `focus`).
   */
  actionsRef?: ((actions: SegmentedControlRootActions<T>) => void) | undefined
}

/**
 * A row or column of options where at most one is checked, like a radio group
 * drawn as buttons, with an optional sliding indicator.
 * Renders a `<div>` element.
 */
export function SegmentedControlRoot<T extends string = string>(
  props: SegmentedControlRootProps<T>,
): JSX.Element {
  const field = useFieldRootContext(true)
  const labelable = useLabelableContext()
  const form = useFormContext()
  const fieldset = useFieldsetRootContext(true)
  const toolbar = useToolbarRootContext(true)
  const direction = useDirection()

  const rootDisabled = (): boolean =>
    Boolean(field.disabled() || fieldset?.disabled() || props.disabled)
  const toolbarDisabled = (): boolean => Boolean(toolbar?.disabled())
  const disabled = (): boolean => rootDisabled() || toolbarDisabled()
  const readOnly = (): boolean => Boolean(props.readOnly)
  const required = (): boolean => Boolean(props.required)
  const loop = (): boolean => props.loop ?? true
  const orientation = (): SegmentedControlOrientation => props.orientation ?? 'horizontal'
  const name = (): string | undefined => field.name() ?? props.name
  const formAttr = (): string | undefined => props.form

  const [rawValue, setRawValue] = createControllableValue<
    T | null | undefined,
    SegmentedControlRootChangeEventDetails
  >({
    value: () => props.value,
    defaultValue: () => props.defaultValue ?? null,
    onChange: (next, details) => props.onValueChange?.((next ?? null) as T | null, details),
  })

  const checkedValue = (): T | null => (rawValue() ?? null) as T | null

  let previousCheckedKey: string | null = null
  const checkedMap = createProjection<Record<string, boolean>>((draft) => {
    const next = checkedValue()
    if (previousCheckedKey !== null && previousCheckedKey !== next) {
      delete draft[previousCheckedKey]
    }
    if (next !== null) {
      draft[next] = true
    }
    previousCheckedKey = next
  }, {})

  const isChecked = (val: string): boolean => checkedMap[val] === true

  useLabelableId({ id: null })

  const id = createId(() => props.id, 'segmented-control')
  const [rootElement, setRootElement] = createSignal<HTMLDivElement | null>(null)
  const [focusWithin, setFocusWithin] = createSignal(false)

  const composite = createCompositeNavigation<SegmentedControlCompositeItem>({
    orientation: () => 'both',
    direction,
    loop,
    manageFocus: () => true,
    defaultActiveIndex: (items) => {
      const current = checkedValue()
      if (current === null) {
        return -1
      }
      return items.findIndex((item) => item.value() === current)
    },
    preserveActiveIndex: focusWithin,
  })

  const getItemElement = (val: string): HTMLElement | undefined => {
    const item = composite.items().find((entry) => untrack(entry.value) === val)
    return item ? untrack(item.element) : undefined
  }

  const selectValue = (
    nextValue: string | null,
    options?: {
      reason?: SegmentedControlRootChangeEventReason
      event?: Event
      trigger?: Element
    },
  ): boolean => {
    const reason = options?.reason ?? REASONS.imperativeAction
    if (reason !== REASONS.reset) {
      if (untrack(disabled) || untrack(readOnly)) {
        return false
      }
      if (nextValue !== null) {
        const target = untrack(composite.items).find((item) => untrack(item.value) === nextValue)
        if (target && untrack(target.itemDisabled)) {
          return false
        }
      }
    }

    const current = untrack(checkedValue)
    if (Object.is(current, nextValue)) {
      return false
    }

    const details = createChangeEventDetails<SegmentedControlRootChangeEventReason>(
      reason,
      options?.event,
      options?.trigger,
    )
    setRawValue(nextValue as T | null, details)
    return !details.isCanceled
  }

  const focusControl = (): void => {
    const items = untrack(composite.items)
    const focusable = items.filter((item) => !untrack(item.itemDisabled) && !untrack(rootDisabled))
    if (focusable.length === 0) {
      return
    }
    const current = untrack(checkedValue)
    const target =
      (current !== null ? focusable.find((item) => untrack(item.value) === current) : undefined) ??
      focusable[0]
    target && untrack(target.element)?.focus()
  }

  createEffect(
    () => props.actionsRef,
    (actionsRef) => {
      actionsRef?.({
        getValue: () => latest(checkedValue),
        setValue: (nextValue, details) =>
          selectValue(nextValue, {
            reason: details?.reason ?? REASONS.imperativeAction,
            event: details?.event,
          }),
        focus: focusControl,
      })
    },
  )

  const getFormValue = (): T | null => {
    const currentValue = untrack(checkedValue)
    const formElement = form.getElement()
    if (!formElement) {
      return currentValue
    }

    for (const input of field.validation.registeredInputs.keys()) {
      if (input.checked && isEligibleInput(input, formElement)) {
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
    value: checkedValue,
    getControlElement: () => field.validation.getInputControl(),
    getValue: getFormValue,
  })

  createFieldValueSync({
    field,
    value: checkedValue,
    name,
    isFilled: (currentValue) => currentValue !== null,
    isDirty: (nextValue, init) => !Object.is(nextValue, init),
  })

  const formResetAnchor = (): Element | null => {
    const el = rootElement()
    const formId = formAttr()
    if (el && formId) {
      return el.ownerDocument.getElementById(formId) ?? el
    }
    return el
  }

  const [validationInputElement, setValidationInputElement] = createSignal<HTMLInputElement | null>(
    null,
  )

  const preserveOwnedRadiosOnReset = (
    targetValue: string | null,
    resetForm: HTMLFormElement | null,
  ): void => {
    const validationInput = untrack(validationInputElement)
    if (validationInput && validationInput.isConnected) {
      preserveNativeControlOnReset(validationInput, targetValue === null ? '' : '1', resetForm)
    }
    const root = untrack(rootElement)
    const groupInputName = untrack(name)
    if (!root || !groupInputName) {
      return
    }
    const radios = root.querySelectorAll<HTMLInputElement>('input[type="radio"]')
    for (const radio of radios) {
      if (radio.name !== groupInputName) {
        continue
      }
      preserveNativeControlOnReset(radio, radio.value === targetValue, resetForm)
    }
  }

  createFormResetListener(
    formResetAnchor,
    (event) => {
      const resetForm = getResetFormFromEvent(event)
      const current = untrack(checkedValue)
      if (untrack(() => props.value !== undefined)) {
        preserveOwnedRadiosOnReset(current, resetForm)
        return
      }
      const resetValue = untrack(() => props.defaultValue ?? null)
      if (Object.is(current, resetValue)) {
        preserveOwnedRadiosOnReset(current, resetForm)
        return
      }
      const details = createChangeEventDetails<SegmentedControlRootChangeEventReason>(
        REASONS.reset,
        event,
      )
      setRawValue(resetValue, details)
      if (details.isCanceled) {
        preserveOwnedRadiosOnReset(current, resetForm)
        return
      }
      preserveOwnedRadiosOnReset(resetValue, resetForm)
    },
    formAttr,
  )

  const setActiveItem = (item: SegmentedControlCompositeItem): void => {
    setFocusWithin(true)
    const idx = untrack(composite.items).indexOf(item)
    if (idx >= 0) {
      composite.setActiveIndex(idx)
    }
  }

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || untrack(disabled) || toolbar) {
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return
    }
    if (event.key === 'Home' || event.key === 'End') {
      return
    }
    if (event.key.startsWith('Arrow')) {
      const ownerDoc = untrack(rootElement)?.ownerDocument ?? document
      const prevActiveEl = ownerDoc.activeElement
      composite.handleKeyDown(event)
      const nextActiveEl = ownerDoc.activeElement
      if (nextActiveEl && nextActiveEl !== prevActiveEl && !untrack(readOnly)) {
        const nextItem = untrack(composite.items).find(
          (item) => untrack(item.element) === nextActiveEl,
        )
        if (nextItem) {
          selectValue(untrack(nextItem.value), {
            reason: REASONS.listNavigation,
            event,
            trigger: nextActiveEl,
          })
        }
      }
    }
  }

  const handleBlur = (
    event: FocusEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocusWithin(false)
      field.setTouched(true)
      field.setFocused(false)

      if (untrack(field.validationMode) === 'onBlur') {
        void field.validation.commit(untrack(checkedValue))
      }
    }
  }

  const state: SegmentedControlRootState = mergeGetterState(field.state, {
    get value() {
      return checkedValue()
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
    get orientation() {
      return orientation()
    },
  })

  const contextValue: SegmentedControlRootContextValue = {
    rootElement,
    value: checkedValue,
    disabled,
    rootDisabled,
    toolbarDisabled,
    readOnly,
    required,
    orientation,
    loop,
    name,
    groupName: id,
    form: formAttr,
    items: composite.items,
    isChecked,
    selectValue,
    registerItem: composite.registerItem,
    getItemTabIndex: composite.getItemTabIndex,
    setActiveItem,
    getItemElement,
    validation: field.validation,
  }

  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation: field.validation,
    disabled,
    stateInvalid: () => state.valid === false,
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const onRootKeyDown: ElementPropsOf<'div'>['onKeyDown'] = (event) => {
    invokeHandlers(event, props.onKeyDown as any, handleKeyDown)
  }

  const onRootFocusOut: ElementPropsOf<'div'>['onFocusOut'] = (event) => {
    invokeHandlers(event, props.onFocusOut as any, handleBlur)
  }

  const rest = omit(
    props,
    'ref',
    'id',
    'value',
    'defaultValue',
    'onValueChange',
    'disabled',
    'readOnly',
    'required',
    'name',
    'form',
    'loop',
    'orientation',
    'actionsRef',
    'aria-labelledby',
    'aria-describedby',
    'aria-invalid',
    'onKeyDown',
    'onFocusOut',
  )

  return (
    <SegmentedControlRootContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        id={props.id}
        role="radiogroup"
        aria-orientation={orientation()}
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
        ref={[props.ref, (el) => setRootElement(el as HTMLDivElement)]}
        onKeyDown={onRootKeyDown}
        onFocusOut={onRootFocusOut}
      />
      <Show when={name() === undefined && required() && !toolbarDisabled()}>
        <HiddenInput
          ref={setValidationInputElement}
          type="text"
          form={formAttr()}
          value={checkedValue() === null ? '' : '1'}
          disabled={disabled()}
          required
          tabindex={-1}
          aria-hidden="true"
          onFocus={() => {
            const current = untrack(checkedValue)
            const el =
              (current !== null ? getItemElement(current) : undefined) ??
              untrack(composite.items)
                .find((item) => !(item.disabled ? untrack(item.disabled) : false))
                ?.element()
            el?.focus()
          }}
        />
      </Show>
    </SegmentedControlRootContextProvider>
  )
}

export namespace SegmentedControlRoot {
  export type Orientation = SegmentedControlOrientation
  export type State = SegmentedControlRootState
  export type Props<T extends string = string> = SegmentedControlRootProps<T>
  export type Actions<T extends string = string> = SegmentedControlRootActions<T>
  export type ChangeEventReason = SegmentedControlRootChangeEventReason
  export type ChangeEventDetails = SegmentedControlRootChangeEventDetails
}
