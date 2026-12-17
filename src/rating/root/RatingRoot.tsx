import type { JSX } from '@solidjs/web'
import { Show, createMemo, createSignal, omit, untrack } from 'solid-js'

import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import {
  createFieldValueSync,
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
import {
  LabelableProvider,
  useLabelableContext,
  useLabelableId,
} from '../../internals/labelable-provider'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { clamp, createId, mergeGetterState } from '../../internals/utils'

import { RatingRootContextProvider } from './RatingRootContext'
import type { RatingItemRegistration, RatingRootContextValue } from './RatingRootContext'

function normalizeCount(raw: number | undefined): number {
  if (raw === undefined || !Number.isFinite(raw)) {
    return 5
  }
  return Math.max(1, Math.floor(raw))
}

function normalizeRatingValue(raw: number | undefined, count: number, allowHalf: boolean): number {
  if (raw === undefined || !Number.isFinite(raw) || raw <= 0) {
    return 0
  }
  const clamped = clamp(raw, 0, count)
  return allowHalf ? Math.round(clamped * 2) / 2 : Math.round(clamped)
}

export interface RatingRootState extends FieldRootState, Record<string, unknown> {
  /**
   * The current rating value (`0` when unrated).
   */
  value: number
  /**
   * The currently hovered preview value, or `null` when not hovering.
   */
  hoverValue: number | null
  /**
   * The total number of rating items.
   */
  count: number
  /**
   * Whether half-star increments are enabled.
   */
  allowHalf: boolean
  /**
   * Whether the rating can be cleared back to `0`.
   */
  allowClear: boolean
  /**
   * The orientation of the rating control.
   */
  orientation: Orientation
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to change the rating value.
   */
  readOnly: boolean
  /**
   * Whether a non-zero rating is required before submitting a form.
   */
  required: boolean
}

export type RatingRootChangeEventReason =
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.clearPress
  | typeof REASONS.none

export type RatingRootChangeEventDetails = BaseUIChangeEventDetails<RatingRootChangeEventReason>

export interface RatingRootProps extends Omit<
  BaseUIComponentProps<'div', RatingRootState>,
  'value'
> {
  /**
   * The controlled rating value (`0` represents no rating).
   *
   * To render an uncontrolled rating, use the `defaultValue` prop instead.
   */
  value?: number | undefined
  /**
   * The uncontrolled initial rating value.
   *
   * To render an uncontrolled rating, use the `value` prop instead.
   * @default 0
   */
  defaultValue?: number | undefined
  /**
   * Callback fired when the rating value changes.
   */
  onValueChange?: ((value: number, eventDetails: RatingRoot.ChangeEventDetails) => void) | undefined
  /**
   * The controlled hover preview value, or `null` when no item is hovered.
   */
  hoverValue?: number | null | undefined
  /**
   * Callback fired when the hovered preview value changes.
   */
  onHoverValueChange?: ((value: number | null) => void) | undefined
  /**
   * The total number of rating items.
   * @default 5
   */
  count?: number | undefined
  /**
   * Whether half-unit (0.5) ratings are allowed.
   * @default false
   */
  allowHalf?: boolean | undefined
  /**
   * Whether clicking the active rating or pressing Backspace/Delete/0 clears the value to `0`.
   * @default false
   */
  allowClear?: boolean | undefined
  /**
   * The orientation of the rating control.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the rating value.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether a non-zero rating is required before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the rating is rendered outside the form.
   */
  form?: string | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: JSX.Ref<HTMLInputElement> | undefined
  /**
   * Accepts a function which returns a string value that provides a user-friendly name for
   * each item, such as a localized "3 stars". Receives the 1-based item index and the item count.
   * An `aria-label` or `aria-labelledby` on an individual `Rating.Item` takes precedence.
   * @default (index) => `${index} ${index === 1 ? 'star' : 'stars'}`
   */
  getItemAriaLabel?: ((index: number, count: number) => string) | undefined
}

function defaultGetItemAriaLabel(index: number): string {
  return `${index} ${index === 1 ? 'star' : 'stars'}`
}

function RatingRootInner(props: RatingRootProps): JSX.Element {
  const field = useFieldRootContext(true)
  const fieldset = useFieldsetRootContext(true)
  const formContext = useFormContext()

  useLabelableId({ id: null })

  const rootId = createId(() => props.id, 'rating')
  const count = createMemo(() => normalizeCount(props.count))
  const allowHalf = (): boolean => Boolean(props.allowHalf)
  const allowClear = (): boolean => Boolean(props.allowClear)
  const orientation = (): Orientation => props.orientation ?? 'horizontal'
  const disabled = (): boolean =>
    Boolean(fieldset?.disabled() || field.disabled() || props.disabled)
  const readOnly = (): boolean => Boolean(props.readOnly)
  const required = (): boolean => Boolean(props.required)
  const name = (): string | undefined => field.name() ?? props.name
  const formAttr = (): string | undefined => props.form

  const [labelId, setLabelId] = createSignal<string | undefined>(undefined)
  const [hiddenInputElement, setHiddenInputElement] = createSignal<HTMLInputElement | null>(null)
  const [rootElement, setRootElement] = createSignal<HTMLDivElement | null>(null)
  const [focusedIndex, setFocusedIndex] = createSignal<number | null>(null)

  const [rawValue, setRawValue] = createControllableValue<number, RatingRootChangeEventDetails>({
    value: () => props.value,
    defaultValue: () =>
      normalizeRatingValue(props.defaultValue, untrack(count), untrack(allowHalf)),
    onChange: (next, details) => props.onValueChange?.(next, details),
  })

  const value = createMemo(() => normalizeRatingValue(rawValue(), count(), allowHalf()))

  const [uncontrolledHoverValue, setUncontrolledHoverValue] = createSignal<number | null>(null)
  const hoverValue = createMemo<number | null>(() => {
    if (props.hoverValue !== undefined) {
      return props.hoverValue === null
        ? null
        : normalizeRatingValue(props.hoverValue, count(), allowHalf())
    }
    if (disabled() || readOnly()) {
      return null
    }
    return uncontrolledHoverValue()
  })

  const setHoverValue = (next: number | null): void => {
    const normalized =
      next === null ? null : normalizeRatingValue(next, untrack(count), untrack(allowHalf))
    if (Object.is(untrack(hoverValue), normalized)) {
      return
    }
    if (props.hoverValue === undefined) {
      setUncontrolledHoverValue(normalized)
    }
    props.onHoverValueChange?.(normalized)
  }

  const displayValue = createMemo(() => {
    const hovered = hoverValue()
    return hovered !== null ? hovered : value()
  })

  const items = new Set<RatingItemRegistration>()
  const [itemsVersion, setItemsVersion] = createSignal(0)

  const registerItem = (item: RatingItemRegistration): (() => void) => {
    items.add(item)
    setItemsVersion((v) => v + 1)
    return () => {
      items.delete(item)
      setItemsVersion((v) => v + 1)
    }
  }

  const getEnabledIndices = (): Array<number> => {
    itemsVersion()
    const total = count()
    if (disabled()) {
      return []
    }
    if (items.size === 0) {
      const all: Array<number> = []
      for (let i = 1; i <= total; i += 1) {
        all.push(i)
      }
      return all
    }
    const disabledByIndex = new Map<number, boolean>()
    for (const item of items) {
      const idx = item.index()
      if (idx >= 1 && idx <= total) {
        const isItemDisabled = item.disabled()
        disabledByIndex.set(idx, (disabledByIndex.get(idx) ?? true) && isItemDisabled)
      }
    }
    const enabled: Array<number> = []
    for (let i = 1; i <= total; i += 1) {
      const stateDisabled = disabledByIndex.get(i)
      if (stateDisabled !== true) {
        enabled.push(i)
      }
    }
    return enabled
  }

  const focusItemByIndex = (targetIndex: number): void => {
    const clampedIndex = clamp(Math.round(targetIndex), 1, untrack(count))
    let match: HTMLElement | undefined
    for (const item of items) {
      if (untrack(item.index) === clampedIndex && !untrack(item.disabled)) {
        match = untrack(item.element)
        break
      }
    }
    match?.focus()
  }

  const activeTabIndex = createMemo(() => {
    const enabled = getEnabledIndices()
    if (enabled.length === 0) {
      return -1
    }
    const focused = focusedIndex()
    if (focused !== null && enabled.includes(focused)) {
      return focused
    }
    const current = value()
    if (current > 0) {
      const currentIdx = clamp(Math.ceil(current), 1, count())
      if (enabled.includes(currentIdx)) {
        return currentIdx
      }
    }
    return enabled[0]!
  })

  const focusActiveItem = (): void => {
    focusItemByIndex(untrack(activeTabIndex))
  }

  const commitValue = (
    nextValue: number,
    reason: RatingRootChangeEventReason,
    event: Event,
    trigger?: Element,
  ): boolean => {
    const details = createChangeEventDetails(reason, event as never, trigger)
    const changed = setRawValue(nextValue, details)
    if (details.isCanceled || !changed) {
      return false
    }

    field.setTouched(true)
    formContext.clearErrors(untrack(name), untrack(hiddenInputElement))
    if (untrack(field.validationMode) === 'onChange') {
      void field.validation.commit(nextValue)
    }
    return true
  }

  const selectValue = (
    nextRaw: number,
    reason: RatingRootChangeEventReason,
    event: Event,
    trigger?: Element,
  ): boolean => {
    if (untrack(disabled) || untrack(readOnly)) {
      return false
    }

    const normalized = normalizeRatingValue(nextRaw, untrack(count), untrack(allowHalf))
    const current = untrack(value)

    if (
      untrack(allowClear) &&
      (reason === REASONS.itemPress || reason === REASONS.keyboard) &&
      normalized === current &&
      current > 0
    ) {
      return commitValue(0, REASONS.clearPress, event, trigger)
    }

    return commitValue(normalized, reason, event, trigger)
  }

  const clearValue = (event: Event, trigger?: Element): boolean => {
    if (untrack(disabled) || untrack(readOnly) || !untrack(allowClear)) {
      return false
    }
    if (untrack(value) === 0) {
      return false
    }
    return commitValue(0, REASONS.clearPress, event, trigger)
  }

  useRegisterFieldControl({
    field,
    enabled: () => !disabled(),
    id: rootId,
    name: () => props.name,
    form: formAttr,
    value,
    getControlElement: () => hiddenInputElement() ?? rootElement(),
    getValue: () => untrack(value),
  })

  createFieldValueSync({
    field,
    value,
    name,
    getControlElement: () => untrack(hiddenInputElement),
    isFilled: (currentValue) => currentValue > 0,
    isDirty: (nextValue, initialValue) => !Object.is(nextValue, initialValue),
  })

  createFormResetListener(
    () => hiddenInputElement() ?? rootElement(),
    (event) => {
      const resetForm = getResetFormFromEvent(event)
      const currentVal = untrack(value)
      const currentSerialized = currentVal > 0 ? String(currentVal) : ''
      if (untrack(() => props.value !== undefined)) {
        preserveNativeControlOnReset(untrack(hiddenInputElement), currentSerialized, resetForm)
        return
      }
      const resetVal = normalizeRatingValue(
        untrack(() => props.defaultValue),
        untrack(count),
        untrack(allowHalf),
      )
      if (Object.is(untrack(rawValue), resetVal)) {
        preserveNativeControlOnReset(untrack(hiddenInputElement), currentSerialized, resetForm)
        return
      }
      const details = createChangeEventDetails(REASONS.none, event)
      setRawValue(resetVal, details)
      if (details.isCanceled) {
        preserveNativeControlOnReset(untrack(hiddenInputElement), currentSerialized, resetForm)
        return
      }
      preserveNativeControlOnReset(
        untrack(hiddenInputElement),
        resetVal > 0 ? String(resetVal) : '',
        resetForm,
      )
      setHoverValue(null)
      formContext.clearErrors(untrack(name), untrack(hiddenInputElement))
    },
    formAttr,
  )

  const state: RatingRootState = mergeGetterState(field.state, {
    get value() {
      return value()
    },
    get hoverValue() {
      return hoverValue()
    },
    get count() {
      return count()
    },
    get allowHalf() {
      return allowHalf()
    },
    get allowClear() {
      return allowClear()
    },
    get orientation() {
      return orientation()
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
    get filled() {
      return value() > 0
    },
  })

  const contextValue: RatingRootContextValue = {
    state,
    rootId,
    labelId,
    setLabelId,
    value,
    hoverValue,
    displayValue,
    count,
    allowHalf,
    allowClear,
    orientation,
    disabled,
    readOnly,
    required,
    activeTabIndex,
    setFocusedIndex,
    setHoverValue,
    selectValue,
    clearValue,
    registerItem,
    focusItemByIndex,
    focusActiveItem,
    getEnabledIndices,
    getItemAriaLabel: (index) =>
      (props.getItemAriaLabel ?? defaultGetItemAriaLabel)(index, count()),
    field,
  }

  const handleHiddenInputInvalid = (event: Event & { currentTarget: HTMLInputElement }): void => {
    if (event.defaultPrevented) {
      return
    }
    field.validation.commit(untrack(value))
  }

  const rest = omit(
    props,
    'ref',
    'id',
    'value',
    'defaultValue',
    'onValueChange',
    'hoverValue',
    'onHoverValueChange',
    'count',
    'allowHalf',
    'allowClear',
    'orientation',
    'disabled',
    'readOnly',
    'required',
    'name',
    'form',
    'inputRef',
    'getItemAriaLabel',
  )

  return (
    <RatingRootContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        id={props.id}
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
      />
      <HiddenInput
        ref={[
          props.inputRef,
          (el) => {
            field.validation.setInputElement(el)
            setHiddenInputElement(el)
          },
        ]}
        type="text"
        name={name()}
        form={formAttr()}
        value={value() > 0 ? String(value()) : ''}
        disabled={disabled()}
        readonly={readOnly()}
        required={required()}
        aria-hidden="true"
        tabindex={-1}
        onFocus={focusActiveItem}
        onInvalid={handleHiddenInputInvalid}
      />
    </RatingRootContextProvider>
  )
}

/**
 * Groups all parts of the rating component and manages shared state and form integration.
 * Renders a `<div>` element.
 */
export function RatingRoot(props: RatingRootProps): JSX.Element {
  const outerLabelable = useLabelableContext()
  return (
    <Show
      when={outerLabelable.hasProvider}
      fallback={
        <LabelableProvider>
          <RatingRootInner {...props} />
        </LabelableProvider>
      }
    >
      <RatingRootInner {...props} />
    </Show>
  )
}

export namespace RatingRoot {
  export type State = RatingRootState
  export type Props = RatingRootProps
  export type ChangeEventReason = RatingRootChangeEventReason
  export type ChangeEventDetails = RatingRootChangeEventDetails
}
