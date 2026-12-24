import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, flush, omit, untrack } from 'solid-js'

import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/event-details'
import {
  createFieldValueSync,
  useFieldRootContext,
  useRegisterFieldControl,
} from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { useLabelableContext } from '../../internals/labelable-provider'
import { compareDomPosition } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { createId, mergeGetterState } from '../../internals/utils'
import { getSliderValue } from '../utils/getSliderValue'
import { SLIDER_REASONS, areArraysEqual, asc, clamp } from '../utils/helpers'
import type { ThumbCollisionBehavior } from '../utils/resolveThumbCollision'
import { validateMinimumDistance } from '../utils/validateMinimumDistance'

import { SliderRootContextProvider } from './SliderRootContext'
import type { RegisteredThumb, SliderRootContextValue } from './SliderRootContext'

function areValuesEqual(
  newValue: number | ReadonlyArray<number>,
  oldValue: number | ReadonlyArray<number>,
): boolean {
  return (
    newValue === oldValue ||
    (Array.isArray(newValue) && Array.isArray(oldValue) && areArraysEqual(newValue, oldValue))
  )
}

function getActiveElement(doc: Document): Element | null {
  let active = doc.activeElement
  while (active && 'shadowRoot' in active && active.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement
  }
  return active
}

export interface SliderRootState extends FieldRootState, Record<string, unknown> {
  /**
   * The index of the active thumb.
   */
  activeThumbIndex: number
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to change the slider value.
   */
  readOnly: boolean
  /**
   * Whether the slider direction is reversed.
   */
  reversed: boolean
  /**
   * Whether the thumb is currently being dragged.
   */
  dragging: boolean
  /**
   * The maximum value.
   */
  max: number
  /**
   * The minimum value.
   */
  min: number
  /**
   * The minimum steps between values in a range slider.
   * @default 0
   */
  minStepsBetweenValues: number
  /**
   * The component orientation.
   */
  orientation: Orientation
  /**
   * The step increment of the slider when incrementing or decrementing. It will snap
   * to multiples of this value. Decimal values are supported.
   * @default 1
   */
  step: number
  /**
   * The raw number value of the slider.
   */
  values: ReadonlyArray<number>
}

export interface SliderRootChangeEventCustomProperties {
  /**
   * The index of the active thumb at the time of the change.
   */
  activeThumbIndex: number
}

export type SliderRootChangeEventReason =
  | typeof SLIDER_REASONS.inputChange
  | typeof SLIDER_REASONS.trackPress
  | typeof SLIDER_REASONS.drag
  | typeof SLIDER_REASONS.keyboard
  | typeof SLIDER_REASONS.none

export type SliderRootChangeEventDetails = BaseUIChangeEventDetails<
  SliderRootChangeEventReason,
  SliderRootChangeEventCustomProperties
>

export type SliderRootCommitEventReason =
  | typeof SLIDER_REASONS.inputChange
  | typeof SLIDER_REASONS.trackPress
  | typeof SLIDER_REASONS.drag
  | typeof SLIDER_REASONS.keyboard
  | typeof SLIDER_REASONS.none

export type SliderRootCommitEventDetails = BaseUIGenericEventDetails<SliderRootCommitEventReason>

export interface SliderRootProps<
  Value extends number | ReadonlyArray<number> = number | ReadonlyArray<number>,
> extends BaseUIComponentProps<'div', SliderRootState> {
  /**
   * The uncontrolled value of the slider when it's initially rendered.
   *
   * To render a controlled slider, use the `value` prop instead.
   */
  defaultValue?: Value | undefined
  /**
   * Whether the slider should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the slider value while keeping it focusable.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the slider direction is reversed (high-to-low along the track).
   * @default false
   */
  reversed?: boolean | undefined
  /**
   * Options to format the value.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The maximum allowed value of the slider.
   * Should not be equal to min.
   * @default 100
   */
  max?: number | undefined
  /**
   * The minimum allowed value of the slider.
   * Should not be equal to max.
   * @default 0
   */
  min?: number | undefined
  /**
   * The minimum steps between values in a range slider.
   * @default 0
   */
  minStepsBetweenValues?: number | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the slider inputs.
   * Useful when the slider is rendered outside the form.
   */
  form?: string | undefined
  /**
   * The component orientation.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
  /**
   * The granularity with which the slider can step through values. (A "discrete" slider.)
   * The `min` prop serves as the origin for the valid values.
   * We recommend (max - min) to be evenly divisible by the step.
   * @default 1
   */
  step?: number | 'any' | undefined
  /**
   * The granularity with which the slider can step through values when using Page Up/Page Down or Shift + Arrow Up/Arrow Down.
   * @default 10
   */
  largeStep?: number | undefined
  /**
   * How the thumb(s) are aligned relative to `Slider.Control` when the value is at `min` or `max`:
   * - `center`: The center of the thumb is aligned with the control edge
   * - `edge`: The thumb is inset within the control such that its edge is aligned with the control edge
   * - `edge-client-only`: Same as `edge` but renders after hydration on the client
   * @default 'center'
   */
  thumbAlignment?: 'center' | 'edge' | 'edge-client-only' | undefined
  /**
   * Controls how thumbs behave when they collide during pointer interactions.
   *
   * - `'push'` (default): Thumbs push each other without restoring their previous positions when dragged back.
   * - `'swap'`: Thumbs swap places when dragged past each other.
   * - `'none'`: Thumbs cannot move past each other; excess movement is ignored.
   *
   * @default 'push'
   */
  thumbCollisionBehavior?: ThumbCollisionBehavior | undefined
  /**
   * The value of the slider.
   * For range sliders, provide an array with one value per thumb.
   */
  value?: Value | undefined
  /**
   * Callback function that is fired when the slider's value changed.
   */
  onValueChange?:
    | ((
        value: Value extends number ? number : Value,
        eventDetails: SliderRoot.ChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Callback function that is fired when a value change is committed.
   * Does not fire if the value did not change, or if the change was canceled.
   * **Warning**: This is a generic event, not a change event.
   */
  onValueCommitted?:
    | ((
        value: Value extends number ? number : Value,
        eventDetails: SliderRoot.CommitEventDetails,
      ) => void)
    | undefined
}

/**
 * Groups all parts of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
function flushOutsideAction(): void {
  try {
    flush()
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('FLUSH_IN_ACTION')) {
      throw error
    }
  }
}

export function SliderRoot<
  Value extends number | ReadonlyArray<number> = number | ReadonlyArray<number>,
>(props: SliderRootProps<Value>): JSX.Element {
  const field = useFieldRootContext(true)
  const labelable = useLabelableContext()

  const id = createId(() => props.id, 'slider')
  const rootLabelId = createMemo(() => `${id()}-label`)

  const min = (): number => props.min ?? 0
  const max = (): number => props.max ?? 100
  const stepProp = (): number | 'any' => props.step ?? 1
  const step = (): number => (stepProp() === 'any' ? 1 : (stepProp() as number))
  const largeStep = (): number => props.largeStep ?? 10
  const minStepsBetweenValues = (): number => props.minStepsBetweenValues ?? 0
  const orientation = (): Orientation => props.orientation ?? 'horizontal'
  const thumbCollisionBehavior = (): ThumbCollisionBehavior =>
    props.thumbCollisionBehavior ?? 'push'
  const thumbAlignment = () => props.thumbAlignment ?? 'center'
  const inset = (): boolean => thumbAlignment() !== 'center'
  const renderBeforeHydration = (): boolean => thumbAlignment() === 'edge'
  const fieldset = useFieldsetRootContext(true)
  const disabled = (): boolean =>
    Boolean(fieldset?.disabled() || field.disabled() || props.disabled)
  const readOnly = (): boolean => Boolean(props.readOnly)
  const reversed = (): boolean => Boolean(props.reversed)
  const nameProp = (): string | undefined => props.name
  const name = (): string | undefined => field.name() ?? props.name
  const form = (): string | undefined => props.form
  const format = (): Intl.NumberFormatOptions | undefined => props.format
  const locale = (): Intl.LocalesArgument | undefined => props.locale

  const [labelId, setLabelId] = createSignal<string | undefined>(undefined)
  const ariaLabelledby = createMemo<string | undefined>(
    () => (props['aria-labelledby'] || undefined) ?? labelId() ?? labelable.labelId(),
  )

  const initialUncontrolledValue = untrack(() => props.defaultValue ?? min())
  const [uncontrolledValue, setUncontrolledValue] = createSignal<number | ReadonlyArray<number>>(
    initialUncontrolledValue,
  )
  let latestUncontrolledValue: number | ReadonlyArray<number> = initialUncontrolledValue
  const isControlled = (): boolean => props.value !== undefined
  const valueUnwrapped = createMemo<number | ReadonlyArray<number>>(() =>
    isControlled() ? (props.value as number | ReadonlyArray<number>) : uncontrolledValue(),
  )

  let sliderNode: HTMLDivElement | null = null
  let controlEl: HTMLElement | null = null
  let thumbElements: Array<HTMLElement | null> = []
  let pressedThumbCenterOffset: number | null = null
  let pressedThumbIndex = -1
  let lastChangeReason: SliderRoot.ChangeEventReason = SLIDER_REASONS.none

  const [active, setActiveState] = createSignal<number>(
    (prev) => (disabled() || prev === undefined ? -1 : prev),
    { ownedWrite: true },
  )
  const [lastUsedThumbIndex, setLastUsedThumbIndex] = createSignal(-1)
  const [dragging, setDragging] = createSignal<boolean>(
    (prev) => (disabled() || prev === undefined ? false : prev),
    { ownedWrite: true },
  )
  const [indicatorPosition, setIndicatorPosition] = createSignal<Array<number | undefined>>([
    undefined,
    undefined,
  ])
  const [thumbEntries, setThumbEntries] = createSignal<Array<RegisteredThumb>>([])

  const setActive = (index: number): void => {
    setActiveState(index)
    if (index !== -1) {
      setLastUsedThumbIndex(index)
    }
  }

  const registerThumb = (entry: RegisteredThumb): void => {
    setThumbEntries((prev) => {
      const idx = prev.findIndex((item) => item.id === entry.id)
      const next = idx === -1 ? [...prev, entry] : prev.map((item, i) => (i === idx ? entry : item))
      // Keep DOM order when elements are attached.
      next.sort((a, b) => compareDomPosition(a.element, b.element))
      thumbElements = next.map((item) => item.element)
      return next
    })
  }

  const unregisterThumb = (entryId: symbol): void => {
    setThumbEntries((prev) => {
      const next = prev.filter((item) => item.id !== entryId)
      thumbElements = next.map((item) => item.element)
      return next
    })
  }

  const range = (): boolean => Array.isArray(valueUnwrapped())

  const values = createMemo<ReadonlyArray<number>>(() => {
    const raw = valueUnwrapped()
    const currentMin = min()
    const currentMax = max()
    if (!Array.isArray(raw)) {
      return [clamp(raw as number, currentMin, currentMax)]
    }
    return raw.map((val) => clamp(val, currentMin, currentMax)).sort(asc)
  })

  const defaultValues = createMemo<ReadonlyArray<number>>(() => {
    if (isControlled()) {
      return values()
    }
    const raw = props.defaultValue ?? min()
    const currentMin = min()
    const currentMax = max()
    if (!Array.isArray(raw)) {
      return [clamp(raw as number, currentMin, currentMax)]
    }
    return raw.map((val) => clamp(val, currentMin, currentMax)).sort(asc)
  })

  const fieldValue = createMemo<number | ReadonlyArray<number>>(() =>
    range() ? values() : values()[0]!,
  )

  useRegisterFieldControl({
    field,
    enabled: () => !disabled(),
    id,
    name: nameProp,
    form,
    value: fieldValue,
    getControlElement: () => field.validation.getInputElement(),
  })

  createFieldValueSync({
    field,
    value: fieldValue,
    name,
    getControlElement: () =>
      field.validation.getInputElement() ?? sliderNode?.querySelector('input[type="range"]'),
    equals: areValuesEqual,
    isDirty: (nextValue, rawInitial) => {
      const initialValue = rawInitial as number | ReadonlyArray<number> | undefined
      return Array.isArray(nextValue) && Array.isArray(initialValue)
        ? !areArraysEqual(nextValue, initialValue)
        : nextValue !== initialValue
    },
  })

  const onValueCommitted = (
    newValue: number | ReadonlyArray<number>,
    details: SliderRoot.CommitEventDetails,
  ): void => {
    ;(
      props.onValueCommitted as
        | ((val: number | ReadonlyArray<number>, d: SliderRoot.CommitEventDetails) => void)
        | undefined
    )?.(newValue, details)
  }

  const setValue = (
    newValue: number | Array<number>,
    details: SliderRoot.ChangeEventDetails,
  ): boolean => {
    const currentCompareValue = untrack(isControlled)
      ? untrack(valueUnwrapped)
      : latestUncontrolledValue
    if (
      (typeof newValue === 'number' && Number.isNaN(newValue)) ||
      areValuesEqual(newValue, currentCompareValue)
    ) {
      return false
    }

    const nativeEvent = details.event
    const EventConstructor = (nativeEvent?.constructor ?? Event) as typeof Event
    let clonedEvent: Event
    try {
      clonedEvent = new EventConstructor(nativeEvent.type, nativeEvent as EventInit)
    } catch {
      clonedEvent = new Event(nativeEvent?.type ?? 'change')
    }

    Object.defineProperty(clonedEvent, 'target', {
      writable: true,
      value: { value: newValue, name: untrack(name) },
    })

    details.event = clonedEvent as never
    ;(
      props.onValueChange as
        | ((val: number | Array<number>, d: SliderRoot.ChangeEventDetails) => void)
        | undefined
    )?.(newValue, details)

    if (details.isCanceled) {
      return false
    }

    lastChangeReason = details.reason
    if (!untrack(isControlled)) {
      latestUncontrolledValue = newValue
      setUncontrolledValue(newValue)
    }

    return true
  }

  const normalizeValues = (raw: number | ReadonlyArray<number>): Array<number> => {
    const currentMin = untrack(min)
    const currentMax = untrack(max)
    if (!Array.isArray(raw)) {
      return [clamp(raw as number, currentMin, currentMax)]
    }
    return raw.map((val) => clamp(val, currentMin, currentMax)).sort(asc)
  }

  const getImmediateValues = (): Array<number> => {
    const raw = untrack(isControlled)
      ? (untrack(() => props.value) as number | ReadonlyArray<number>)
      : latestUncontrolledValue
    return normalizeValues(raw)
  }

  const getImmediateThumbValue = (thumbIndex: number): number => {
    const currentMin = untrack(min)
    return getImmediateValues()[thumbIndex] ?? currentMin
  }

  const handleInputChange = (
    valueInput: number,
    index: number,
    event: KeyboardEvent | Event,
  ): number => {
    const immediateValues = getImmediateValues()
    // A range thumb rendered beyond the provided values has no value of its own. Interacting with
    // it must not append a value or commit `NaN`.
    if (
      Number.isNaN(valueInput) ||
      (untrack(range) && !Number.isFinite(immediateValues[index] as number))
    ) {
      return getImmediateThumbValue(index)
    }
    const newValue = getSliderValue(
      valueInput,
      index,
      untrack(min),
      untrack(max),
      untrack(range),
      immediateValues,
    )

    if (validateMinimumDistance(newValue, untrack(step), untrack(minStepsBetweenValues))) {
      const reason = 'key' in event ? SLIDER_REASONS.keyboard : SLIDER_REASONS.inputChange
      const applied = setValue(
        newValue,
        createChangeEventDetails(reason, event as never, undefined, {
          activeThumbIndex: index,
        }),
      )
      field.setTouched(true)

      if (applied) {
        if (untrack(isControlled) && props.onValueChange) {
          flushOutsideAction()
        }
        const target = event.currentTarget as { tagName?: string; value?: string } | null
        if (target && target.tagName === 'INPUT' && typeof target.value === 'string') {
          const expected = String(getImmediateThumbValue(index))
          if (target.value !== expected) {
            target.value = expected
          }
        }
        onValueCommitted(newValue, createGenericEventDetails(reason, event as never))
      }
    }

    return getImmediateThumbValue(index)
  }

  // Blur active descendant thumb when slider becomes disabled.
  createEffect(
    () => disabled(),
    (isDisabled) => {
      if (!isDisabled) {
        return
      }
      const el = sliderNode
      if (el) {
        const activeEl = getActiveElement(el.ownerDocument ?? document)
        if (activeEl && el.contains(activeEl) && activeEl instanceof HTMLElement) {
          activeEl.blur()
        }
      }
    },
  )

  const state: SliderRootState = mergeGetterState(field.state, {
    get activeThumbIndex() {
      return active()
    },
    get disabled() {
      return disabled()
    },
    get readOnly() {
      return readOnly()
    },
    get reversed() {
      return reversed()
    },
    get dragging() {
      return dragging()
    },
    get orientation() {
      return orientation()
    },
    get max() {
      return max()
    },
    get min() {
      return min()
    },
    get minStepsBetweenValues() {
      return minStepsBetweenValues()
    },
    get step() {
      return step()
    },
    get values() {
      return values()
    },
  })

  const contextValue: SliderRootContextValue = {
    getControlElement: () => controlEl,
    setControlElement: (el) => {
      controlEl = el
    },
    format,
    handleInputChange,
    indicatorPosition,
    inset,
    renderBeforeHydration,
    isArrayValue: range,
    labelId: ariaLabelledby,
    rootLabelId,
    largeStep,
    lastUsedThumbIndex,
    getLastChangeReason: () => lastChangeReason,
    form,
    locale,
    name,
    onValueCommitted,
    getPressedThumbCenterOffset: () => pressedThumbCenterOffset,
    setPressedThumbCenterOffset: (offset) => {
      pressedThumbCenterOffset = offset
    },
    getPressedThumbIndex: () => pressedThumbIndex,
    setPressedThumbIndex: (index) => {
      pressedThumbIndex = index
    },
    setActive,
    setDragging,
    setIndicatorPosition,
    setLabelId,
    setValue,
    defaultValues,
    state,
    stepProp,
    thumbCollisionBehavior,
    thumbEntries,
    registerThumb,
    unregisterThumb,
    getThumbElements: () => thumbElements,
  }

  const assignRef = (el: HTMLDivElement): void => {
    sliderNode = el
  }

  const rest = omit(
    props,
    'aria-labelledby',
    'defaultValue',
    'disabled',
    'readOnly',
    'reversed',
    'id',
    'format',
    'largeStep',
    'locale',
    'max',
    'min',
    'minStepsBetweenValues',
    'form',
    'name',
    'onValueChange',
    'onValueCommitted',
    'orientation',
    'step',
    'thumbCollisionBehavior',
    'thumbAlignment',
    'value',
    'ref',
    'children',
  )

  return (
    <SliderRootContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        id={id()}
        role="group"
        aria-labelledby={ariaLabelledby()}
        data-dragging={dragging()}
        data-orientation={orientation()}
        data-disabled={disabled()}
        data-readonly={readOnly()}
        data-reversed={reversed()}
        data-valid={state.valid === true}
        data-invalid={state.valid === false}
        data-touched={state.touched}
        data-dirty={state.dirty}
        data-focused={state.focused}
        {...rest}
        ref={[props.ref, assignRef]}
      >
        {props.children}
      </Render>
    </SliderRootContextProvider>
  )
}

export namespace SliderRoot {
  export type State = SliderRootState
  export type Props<Value extends number | ReadonlyArray<number> = number | ReadonlyArray<number>> =
    SliderRootProps<Value>
  export type ChangeEventReason = SliderRootChangeEventReason
  export type ChangeEventDetails = SliderRootChangeEventDetails
  export type CommitEventReason = SliderRootCommitEventReason
  export type CommitEventDetails = SliderRootCommitEventDetails
}
