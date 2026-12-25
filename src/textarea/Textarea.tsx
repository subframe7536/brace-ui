import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, onSettled, untrack, Show } from 'solid-js'

import { createChangeEventDetails } from '../internals/event-details'
import type { BaseUIChangeEventDetails } from '../internals/event-details'
import { composeHandlers } from '../internals/events'
import {
  resolveFieldAriaProps,
  useFieldRootContext,
  useRegisterFieldControl,
  useSetFieldFocused,
} from '../internals/field-root-context'
import type { FieldRootState } from '../internals/field-root-context'
import { useFormContext } from '../internals/form-context'
import {
  createFormResetListener,
  getResetFormFromEvent,
  preserveNativeControlOnReset,
} from '../internals/form-reset'
import { useLabelableContext, useLabelableId } from '../internals/labelable-provider'
import { REASONS } from '../internals/reasons'
import { Render } from '../internals/render'
import type { BaseUIComponentProps, ElementPropsOf } from '../internals/types'
import { mergeGetterState } from '../internals/utils'

function serializeValue(value: unknown): string | undefined {
  return value === undefined || value === null ? undefined : String(value)
}

function toOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function supportsFieldSizing(): boolean {
  return (
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('field-sizing', 'content')
  )
}

interface TextareaBoxMetrics {
  isBorderBox: boolean
  lineHeight: number
  paddingTop: number
  paddingBottom: number
  borderTop: number
  borderBottom: number
}

interface TextareaAutoResizer {
  fit: (force?: boolean) => void
  setMaxRows: (maxRows: number | undefined) => void
  dispose: () => void
}

function getTextareaBoxMetrics(el: HTMLTextAreaElement): TextareaBoxMetrics {
  const win = el.ownerDocument.defaultView
  const cs = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(el) : null
  const parsedLineHeight = cs ? Number.parseFloat(cs.lineHeight) : Number.NaN
  const parsedFontSize = cs ? Number.parseFloat(cs.fontSize) : Number.NaN
  const lineHeight = Number.isFinite(parsedLineHeight)
    ? parsedLineHeight
    : Number.isFinite(parsedFontSize)
      ? parsedFontSize * 1.2
      : 20
  return {
    isBorderBox: cs?.boxSizing === 'border-box',
    lineHeight,
    paddingTop: cs ? Number.parseFloat(cs.paddingTop) || 0 : 0,
    paddingBottom: cs ? Number.parseFloat(cs.paddingBottom) || 0 : 0,
    borderTop: cs ? Number.parseFloat(cs.borderTopWidth) || 0 : 0,
    borderBottom: cs ? Number.parseFloat(cs.borderBottomWidth) || 0 : 0,
  }
}

function computeMaxRowsHeight(
  maxRows: number | undefined,
  metrics: TextareaBoxMetrics,
): number | undefined {
  if (maxRows === undefined || !Number.isFinite(maxRows) || maxRows <= 0) {
    return undefined
  }
  const contentHeight = metrics.lineHeight * maxRows
  return metrics.isBorderBox
    ? contentHeight +
        metrics.paddingTop +
        metrics.paddingBottom +
        metrics.borderTop +
        metrics.borderBottom
    : contentHeight
}

/**
 * Sizes a textarea to its text content. Browsers that support `field-sizing: content`
 * handle it natively via CSS. Elsewhere, it measures `scrollHeight` on input, controlled
 * value syncs, form resets, `maxRows` updates, and width changes via `ResizeObserver`.
 * CSS `min-height` and `max-height` bound its height in both modes.
 */
function createTextareaAutoResize(
  el: HTMLTextAreaElement,
  initialMaxRows?: number,
): TextareaAutoResizer {
  const prevMaxHeight = el.style.maxHeight
  const prevOverflowY = el.style.overflowY
  let currentMaxRows = initialMaxRows
  let appliedMaxHeight = false

  if (supportsFieldSizing()) {
    el.style.setProperty('field-sizing', 'content')
    const applyMaxHeight = (maxRows: number | undefined): void => {
      const maxHeightPx =
        maxRows !== undefined ? computeMaxRowsHeight(maxRows, getTextareaBoxMetrics(el)) : undefined
      if (maxHeightPx !== undefined) {
        el.style.maxHeight = `${maxHeightPx}px`
        appliedMaxHeight = true
      } else if (appliedMaxHeight) {
        el.style.maxHeight = prevMaxHeight
        appliedMaxHeight = false
      }
    }
    applyMaxHeight(initialMaxRows)

    return {
      fit() {},
      setMaxRows(nextMaxRows) {
        if (nextMaxRows === currentMaxRows) {
          return
        }
        currentMaxRows = nextMaxRows
        applyMaxHeight(nextMaxRows)
      },
      dispose() {
        el.style.removeProperty('field-sizing')
        if (appliedMaxHeight) {
          el.style.maxHeight = prevMaxHeight
        }
      },
    }
  }

  let metrics: TextareaBoxMetrics | undefined
  let lastValue: string | undefined
  let lastWidth = -1
  let lastMaxHeight: string | undefined
  let overflowing = false

  const fit = (force = false): void => {
    const currentValue = el.value
    if (!force && currentValue === lastValue) {
      return
    }
    lastValue = currentValue

    const resolvedMetrics = (metrics ??= getTextareaBoxMetrics(el))
    el.style.height = 'auto'
    const measuredBorders = Math.max(0, el.offsetHeight - el.clientHeight)
    const borders =
      measuredBorders > 0
        ? measuredBorders
        : resolvedMetrics.borderTop + resolvedMetrics.borderBottom
    const desired = resolvedMetrics.isBorderBox
      ? el.scrollHeight + borders
      : Math.max(0, el.scrollHeight - resolvedMetrics.paddingTop - resolvedMetrics.paddingBottom)
    const resolvedMax =
      currentMaxRows !== undefined
        ? computeMaxRowsHeight(currentMaxRows, resolvedMetrics)
        : undefined

    if (resolvedMax !== undefined) {
      const nextMaxHeight = `${resolvedMax}px`
      if (nextMaxHeight !== lastMaxHeight) {
        el.style.maxHeight = nextMaxHeight
        lastMaxHeight = nextMaxHeight
        appliedMaxHeight = true
      }
      const shouldOverflow = desired > resolvedMax
      el.style.height = `${shouldOverflow ? resolvedMax : desired}px`
      if (shouldOverflow !== overflowing) {
        el.style.overflowY = shouldOverflow ? 'auto' : prevOverflowY
        overflowing = shouldOverflow
      }
    } else {
      if (appliedMaxHeight) {
        el.style.maxHeight = prevMaxHeight
        lastMaxHeight = undefined
        appliedMaxHeight = false
      }
      if (overflowing) {
        el.style.overflowY = prevOverflowY
        overflowing = false
      }
      el.style.height = `${desired}px`
    }
  }

  fit(true)

  const observer =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver((entries) => {
          const entry = entries[0]
          if (!entry || entry.contentRect.width === lastWidth) {
            return
          }
          lastWidth = entry.contentRect.width
          metrics = undefined
          fit(true)
        })
  observer?.observe(el)

  return {
    fit,
    setMaxRows(nextMaxRows) {
      if (nextMaxRows === currentMaxRows) {
        return
      }
      currentMaxRows = nextMaxRows
      metrics = undefined
      fit(true)
    },
    dispose() {
      observer?.disconnect()
      el.style.removeProperty('height')
      if (appliedMaxHeight) {
        el.style.maxHeight = prevMaxHeight
      }
      if (overflowing) {
        el.style.overflowY = prevOverflowY
      }
    },
  }
}

export interface TextareaState extends FieldRootState, Record<string, unknown> {}

export type TextareaChangeEventReason = typeof REASONS.none

export type TextareaChangeEventDetails = BaseUIChangeEventDetails<TextareaChangeEventReason>

export interface TextareaProps extends BaseUIComponentProps<'textarea', TextareaState> {
  /**
   * Callback fired when the `value` changes. Use when controlled.
   */
  onValueChange?: ((value: string, eventDetails: Textarea.ChangeEventDetails) => void) | undefined
  /**
   * The default value of the textarea. Use when uncontrolled.
   */
  defaultValue?: ElementPropsOf<'textarea'>['value'] | undefined
  /**
   * The value of the textarea. Use when controlled.
   */
  value?: ElementPropsOf<'textarea'>['value'] | undefined
  /**
   * Whether the textarea automatically grows and shrinks to fit its text content.
   * Bound its height with CSS `min-height` and `max-height`; past `max-height`, the text scrolls.
   * Uses native CSS `field-sizing: content` when supported, falling back to measuring `scrollHeight`.
   * @default false
   */
  autoResize?: boolean | undefined
  /**
   * Maximum number of visible text rows when `autoResize` is enabled.
   * Past this limit, the textarea scrolls vertically.
   */
  maxRows?: number | undefined
}

/**
 * A native multi-line textarea element that automatically works with [Field](/components/field)
 * and supports optional content-based auto-resizing.
 * Renders a `<textarea>` element.
 */
function syncControlledElementValue(el: HTMLTextAreaElement, controlledVal: string): void {
  if (el.defaultValue !== controlledVal) {
    el.defaultValue = controlledVal
  }
  if (el.value !== controlledVal) {
    const isActive = el.ownerDocument?.activeElement === el
    const prevStart = isActive ? el.selectionStart : null
    const prevEnd = isActive ? el.selectionEnd : null
    const prevDir = isActive ? el.selectionDirection : null
    el.value = controlledVal
    if (isActive && prevStart !== null && prevEnd !== null) {
      const nextLen = controlledVal.length
      const nextStart = Math.min(prevStart, nextLen)
      const nextEnd = Math.min(prevEnd, nextLen)
      try {
        el.setSelectionRange(nextStart, nextEnd, prevDir ?? undefined)
      } catch {
        // Ignore environments where selection APIs are unavailable.
      }
    }
  }
}

export function Textarea(props: TextareaProps): JSX.Element {
  const field = useFieldRootContext(true)
  const form = useFormContext()
  const labelable = useLabelableContext()

  const disabled = (): boolean => Boolean(field.disabled() || props.disabled)
  const propName = (): string | undefined => toOptionalString(props.name)
  const name = (): string | undefined => field.name() ?? propName()
  const id = useLabelableId({ id: () => props.id })

  const isControlled = (): boolean => props.value !== undefined
  const serializedValue = (): string | undefined => serializeValue(props.value)

  const [textareaElement, setTextareaElement] = createSignal<HTMLTextAreaElement | null>(null)
  const [inputSyncCount, setInputSyncCount] = createSignal(0)
  let textareaEl: HTMLTextAreaElement | null = null
  let autoResizer: TextareaAutoResizer | undefined
  let resetFitTimer: ReturnType<typeof setTimeout> | undefined
  let disposed = false
  onCleanup(() => {
    disposed = true
    if (resetFitTimer !== undefined) {
      clearTimeout(resetFitTimer)
    }
  })

  let hasAppliedDefaultValue = serializeValue(untrack(() => props.defaultValue)) !== undefined
  let uncontrolledValue = serializeValue(untrack(() => props.defaultValue)) ?? ''
  let lastEmittedValue = untrack(serializedValue) ?? uncontrolledValue

  const setFocused = useSetFieldFocused(disabled, textareaElement)

  const state: TextareaState = mergeGetterState(field.state, {
    get disabled() {
      return disabled()
    },
  })

  useRegisterFieldControl({
    field,
    enabled: () => !disabled(),
    id,
    name: propName,
    form: () => (typeof props.form === 'string' ? props.form : undefined),
    value: serializedValue,
    getControlElement: () => textareaEl,
    getValue: () => textareaEl?.value,
    onCleanup() {
      if (textareaEl && field.validation.getInputElement() === textareaEl) {
        field.validation.setInputElement(null)
      }
      textareaEl = null
    },
  })

  createEffect(
    () => [serializedValue(), textareaElement(), inputSyncCount()] as const,
    ([controlledVal, el]) => {
      if (controlledVal !== undefined && el) {
        syncControlledElementValue(el, controlledVal)
        lastEmittedValue = controlledVal
        autoResizer?.fit()
      }
    },
  )

  createEffect(
    () => [isControlled(), serializeValue(props.defaultValue), textareaElement()] as const,
    ([controlled, defaultVal, el]) => {
      if (controlled || !el) {
        return
      }
      if (defaultVal === undefined && !hasAppliedDefaultValue) {
        return
      }
      hasAppliedDefaultValue = true
      const nextDefault = defaultVal ?? ''
      if (el.defaultValue !== nextDefault) {
        el.defaultValue = nextDefault
      }
    },
  )

  createEffect(
    () => [Boolean(props.autoResize), textareaElement()] as const,
    ([autoResize, el]) => {
      if (!autoResize || !el) {
        autoResizer = undefined
        return
      }
      const resizer = createTextareaAutoResize(
        el,
        untrack(() => props.maxRows),
      )
      autoResizer = resizer
      return () => {
        if (autoResizer === resizer) {
          autoResizer = undefined
        }
        resizer.dispose()
      }
    },
  )

  createEffect(
    () => [Boolean(props.autoResize), props.maxRows, textareaElement()] as const,
    ([autoResize, maxRows]) => {
      if (autoResize) {
        autoResizer?.setMaxRows(maxRows)
      }
    },
  )

  onSettled(() => {
    if (!field.hasProvider) {
      return
    }
    const currentValue = untrack(serializedValue) ?? textareaEl?.value
    if (currentValue !== undefined) {
      field.setFilled(currentValue !== '')
    }
  })

  let previousSerializedValue = untrack(serializedValue)
  createEffect(
    () => serializedValue(),
    (nextValue) => {
      if (nextValue === undefined) {
        previousSerializedValue = undefined
        return
      }

      lastEmittedValue = nextValue

      if (nextValue === previousSerializedValue) {
        return
      }

      previousSerializedValue = nextValue
      if (field.hasProvider) {
        field.setFilled(nextValue !== '')
        field.setDirty(nextValue !== (untrack(field.validityData).initialValue ?? ''))
      }
      form.clearErrors(untrack(name), textareaEl)
      field.validation.change(nextValue)
    },
    { defer: true },
  )

  createFormResetListener(
    textareaElement,
    (event) => {
      if (untrack(isControlled)) {
        preserveNativeControlOnReset(
          untrack(textareaElement),
          untrack(serializedValue) ?? '',
          getResetFormFromEvent(event),
        )
        return
      }

      const el = untrack(textareaElement)
      const resetValue = el?.defaultValue ?? serializeValue(untrack(() => props.defaultValue)) ?? ''
      const details = createChangeEventDetails(REASONS.none, event)
      props.onValueChange?.(resetValue, details)

      if (details.isCanceled) {
        preserveNativeControlOnReset(el, uncontrolledValue, getResetFormFromEvent(event))
        return
      }

      uncontrolledValue = resetValue
      lastEmittedValue = resetValue
      field.setDirty(resetValue !== (untrack(field.validityData).initialValue ?? ''))
      field.setFilled(resetValue !== '')
      form.clearErrors(untrack(name), el)

      if (autoResizer) {
        if (resetFitTimer !== undefined) {
          clearTimeout(resetFitTimer)
        }
        resetFitTimer = setTimeout(() => {
          resetFitTimer = undefined
          if (!event.defaultPrevented) {
            autoResizer?.fit()
          }
        }, 0)
      }
    },
    () => (typeof props.form === 'string' ? props.form : undefined),
  )

  const assignRef = (el: HTMLTextAreaElement): void => {
    textareaEl = el
    field.validation.setInputElement(el)

    if (untrack(isControlled)) {
      const controlledVal = untrack(serializedValue) ?? ''
      el.value = controlledVal
      lastEmittedValue = controlledVal
    } else {
      const defaultVal = serializeValue(untrack(() => props.defaultValue))
      if (defaultVal !== undefined) {
        if (el.defaultValue !== defaultVal) {
          el.defaultValue = defaultVal
          el.value = defaultVal
        }
        uncontrolledValue = el.value
        lastEmittedValue = el.value
      } else {
        uncontrolledValue = el.value
        lastEmittedValue = el.value
      }
    }

    setTextareaElement(el)
  }

  const handleValueEvent = (
    event: Event & { currentTarget: HTMLTextAreaElement; target: Element },
  ): void => {
    const textareaValue = event.currentTarget.value
    const details = createChangeEventDetails(REASONS.none, event)
    props.onValueChange?.(textareaValue, details)

    if (untrack(isControlled)) {
      if (details.isCanceled) {
        const controlledVal = untrack(serializedValue) ?? ''
        syncControlledElementValue(event.currentTarget, controlledVal)
        lastEmittedValue = controlledVal
      } else {
        lastEmittedValue = textareaValue
        setInputSyncCount((c) => c + 1)
      }
      autoResizer?.fit(!details.isCanceled)
      return
    }

    if (details.isCanceled) {
      event.currentTarget.value = uncontrolledValue
      autoResizer?.fit()
      return
    }

    uncontrolledValue = textareaValue
    lastEmittedValue = textareaValue

    field.setDirty(textareaValue !== (untrack(field.validityData).initialValue ?? ''))
    field.setFilled(textareaValue !== '')

    if (!event.defaultPrevented) {
      form.clearErrors(untrack(name), event.currentTarget)
      field.validation.change(textareaValue)
    }
    autoResizer?.fit(true)
  }

  const handleChange = (
    event: Event & { currentTarget: HTMLTextAreaElement; target: Element },
  ): void => {
    if (event.currentTarget.value !== lastEmittedValue) {
      handleValueEvent(event)
    }
  }

  const handleFocus = (): void => {
    setFocused(true)
  }

  const handleBlur = (
    event: FocusEvent & { currentTarget: HTMLTextAreaElement; target: Element },
  ): void => {
    field.setTouched(true)
    setFocused(false)

    if (untrack(field.validationMode) === 'onBlur') {
      const textareaValue = event.currentTarget.value
      void field.validation.commit(textareaValue)

      if (untrack(isControlled)) {
        queueMicrotask(() => {
          if (disposed) {
            return
          }
          const nextValue = textareaEl?.value
          if (
            nextValue !== undefined &&
            nextValue !== textareaValue &&
            nextValue !== (untrack(field.validityData).initialValue ?? '')
          ) {
            void field.validation.commit(nextValue)
          }
        })
      }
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
    'id',
    'name',
    'disabled',
    'value',
    'defaultValue',
    'children',
    'onValueChange',
    'autoResize',
    'maxRows',
    'aria-invalid',
    'aria-describedby',
    'aria-labelledby',
    'onInput',
    'onChange',
    'onFocus',
    'onBlur',
  )

  const initialServerValue = isServer
    ? (untrack(serializedValue) ?? serializeValue(untrack(() => props.defaultValue)))
    : undefined

  return (
    <Render
      defaultTag="textarea"
      state={state}
      id={id()}
      name={name()}
      disabled={disabled()}
      aria-labelledby={props['aria-labelledby'] ?? labelable.labelId()}
      aria-invalid={ariaInvalid()}
      aria-describedby={ariaDescribedBy()}
      data-disabled={disabled()}
      data-valid={state.valid === true}
      data-invalid={state.valid === false}
      data-dirty={state.dirty}
      data-touched={state.touched}
      data-filled={state.filled}
      data-focused={state.focused}
      {...rest}
      ref={[props.ref, assignRef]}
      onInput={
        composeHandlers(
          props.onInput as JSX.EventHandlerUnion<HTMLTextAreaElement, InputEvent> | undefined,
          handleValueEvent,
        ) as ElementPropsOf<'textarea'>['onInput']
      }
      onChange={
        composeHandlers(
          props.onChange as JSX.EventHandlerUnion<HTMLTextAreaElement, Event> | undefined,
          handleChange,
        ) as ElementPropsOf<'textarea'>['onChange']
      }
      onFocus={
        composeHandlers(
          props.onFocus as JSX.EventHandlerUnion<HTMLTextAreaElement, FocusEvent> | undefined,
          handleFocus,
        ) as ElementPropsOf<'textarea'>['onFocus']
      }
      onBlur={
        composeHandlers(
          props.onBlur as JSX.EventHandlerUnion<HTMLTextAreaElement, FocusEvent> | undefined,
          handleBlur,
        ) as ElementPropsOf<'textarea'>['onBlur']
      }
    >
      <Show when={isServer && props.children === undefined} fallback={props.children}>
        {initialServerValue}
      </Show>
    </Render>
  )
}

export namespace Textarea {
  export type Props = TextareaProps
  export type State = TextareaState
  export type ChangeEventReason = TextareaChangeEventReason
  export type ChangeEventDetails = TextareaChangeEventDetails
}
