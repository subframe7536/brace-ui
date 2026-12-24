import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { composeHandlers, invokeHandlers } from '../../internals/events'
import {
  resolveFieldAriaProps,
  useFieldRootContext,
  useSetFieldFocused,
} from '../../internals/field-root-context'
import { useLabelableContext, useLabelableId } from '../../internals/labelable-provider'
import { PrehydrationScript } from '../../internals/prehydration-script'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, BaseUIEvent } from '../../internals/types'
import { createId, mergeGetterState, VISUALLY_HIDDEN_STYLE } from '../../internals/utils'
import { warnOnceIfUnnamed } from '../../internals/warn-once'
import type { SliderRootState } from '../root/SliderRoot'
import { useSliderRootContext } from '../root/SliderRootContext'
import { getSliderValue } from '../utils/getSliderValue'
import { clamp, formatSliderNumber, getMidpoint, valueToPercent } from '../utils/helpers'
import { getDecimalPrecision, roundValueToStep } from '../utils/roundValueToStep'

// The literal `${...}` sequences belong to the minified script's own template strings.
const PREHYDRATION_SCRIPT =
  // oxlint-disable-next-line no-template-curly-in-string
  '!function(){const t=document.currentScript?.parentElement;if(!t)return;const e=t.closest("[data-base-ui-slider-control]");if(!e)return;const r=e.querySelector("[data-base-ui-slider-indicator]"),i=e.getBoundingClientRect(),n="vertical"===e.getAttribute("data-orientation")?"height":"width",o=e.querySelectorAll(\'input[type="range"]\'),l=o.length>1,s=o.length-1;let a=null,u=null;for(let t=0;t<o.length;t+=1){const e=o[t],y=parseFloat(e.getAttribute("value")??"");if(Number.isNaN(y))return;const c=e.parentElement;if(!c)return;const p=parseFloat(e.getAttribute("max")??"100"),g=parseFloat(e.getAttribute("min")??"0"),b=c?.getBoundingClientRect(),d=i[n]-b[n],m=100*(y-g)/(p-g),v=(b[n]/2+d*m/100)/i[n]*100;c.style.setProperty("--position",`${v}%`),Number.isFinite(v)&&(c.style.removeProperty("visibility"),r&&(0===t?(a=v,r.style.setProperty("--start-position",`${v}%`),l||r.style.removeProperty("visibility")):t===s&&(u=v-(a??0),r.style.setProperty("--end-position",`${v}%`),r.style.setProperty("--relative-size",`${u}%`),r.style.removeProperty("visibility"))))}}();'

const COMPOSITE_KEYS = new Set(['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'Home', 'End'])
const ALL_KEYS = new Set([...COMPOSITE_KEYS, 'PageUp', 'PageDown'])

function getDefaultAriaValueText(
  values: ReadonlyArray<number>,
  index: number,
  format: Intl.NumberFormatOptions | undefined,
  locale: Intl.LocalesArgument | undefined,
): string | undefined {
  if (index < 0 || index >= values.length) {
    return undefined
  }
  if (values.length === 2) {
    return `${formatSliderNumber(values[index], locale, format)} ${index === 0 ? 'start' : 'end'} range`
  }
  return format ? formatSliderNumber(values[index], locale, format) : undefined
}

function getNewValue(
  thumbValue: number,
  increment: number,
  direction: number,
  min: number,
  max: number,
): number {
  const value = thumbValue + increment * direction
  const roundedValue = Number(
    value.toFixed(
      Math.max(
        getDecimalPrecision(thumbValue),
        getDecimalPrecision(increment),
        getDecimalPrecision(min),
      ),
    ),
  )
  return clamp(roundedValue, min, max)
}

export interface ThumbMetadata {
  inputId: string | undefined
}

export interface SliderThumbState extends SliderRootState {}

export interface SliderThumbProps extends Omit<
  BaseUIComponentProps<'div', SliderThumbState>,
  'onBlur' | 'onFocus' | 'onKeyDown'
> {
  /**
   * Whether the thumb should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A string value forwarded to the `aria-valuetext` attribute of the `input`.
   * Ignored when `getAriaValueText` is provided.
   */
  'aria-valuetext'?: JSX.AriaAttributes['aria-valuetext'] | undefined
  /**
   * A function which returns a string value for the `aria-label` attribute of the `input`.
   */
  getAriaLabel?: ((index: number) => string) | null | undefined
  /**
   * A function which returns a string value for the `aria-valuetext` attribute of the `input`.
   */
  getAriaValueText?:
    | ((formattedValue: string, value: number, index: number) => string)
    | null
    | undefined
  /**
   * The index of the thumb which corresponds to the index of its value in the
   * `value` or `defaultValue` array.
   */
  index?: number | undefined
  /**
   * A ref to access the nested input element.
   */
  inputRef?: JSX.Ref<HTMLInputElement> | undefined
  /**
   * A blur handler forwarded to the `input`.
   */
  onBlur?: JSX.EventHandlerUnion<HTMLInputElement, BaseUIEvent<FocusEvent>> | undefined
  /**
   * A focus handler forwarded to the `input`.
   */
  onFocus?: JSX.EventHandlerUnion<HTMLInputElement, BaseUIEvent<FocusEvent>> | undefined
  /**
   * A keydown handler forwarded to the `input`.
   */
  onKeyDown?: JSX.EventHandlerUnion<HTMLInputElement, BaseUIEvent<KeyboardEvent>> | undefined
  /**
   * Optional tab index attribute forwarded to the `input`.
   */
  tabIndex?: number | undefined
}

/**
 * The draggable part of the slider at the tip of the indicator.
 * Renders a `<div>` element and a nested `<input type="range">`.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderThumb(props: SliderThumbProps): JSX.Element {
  const root = useSliderRootContext()
  const direction = useDirection()
  const field = useFieldRootContext(true)

  const id = createId(() => props.id, 'slider-thumb')
  const defaultInputId = createId(undefined, 'slider-input')
  const labelableId = useLabelableId()

  const disabled = (): boolean => Boolean(props.disabled || root.state.disabled)
  const range = (): boolean => root.state.values.length > 1
  const vertical = (): boolean => root.state.orientation === 'vertical'
  const rtl = (): boolean => direction() === 'rtl'
  const formatLocale = () => root.locale() ?? (isServer ? 'en-US' : undefined)

  const inputId = createMemo(() => (range() ? defaultInputId() : labelableId()))

  const thumbSymbol = Symbol('slider-thumb')
  const [thumbElement, setThumbElement] = createSignal<HTMLDivElement | null>(null)
  const [inputElement, setInputElement] = createSignal<HTMLInputElement | null>(null)
  const [focusVisible, setFocusVisible] = createSignal(false)
  let pointerDownOnThumb = false
  let restoringFocusVisible = false
  let thumbEl: HTMLDivElement | null = null
  let inputEl: HTMLInputElement | null = null

  const setFocused = useSetFieldFocused(disabled, inputElement)

  createEffect(
    () => [thumbElement(), inputId()] as const,
    ([el, currentInputId]) => {
      if (!el) {
        return
      }
      root.registerThumb({ id: thumbSymbol, element: el, inputId: currentInputId })
      return () => {
        root.unregisterThumb(thumbSymbol)
      }
    },
  )

  onCleanup(() => {
    if (inputEl && field.validation.getInputElement() === inputEl) {
      field.validation.setInputElement(null)
    }
  })

  const registeredIndex = createMemo(() => {
    const idx = root.thumbEntries().findIndex((entry) => entry.id === thumbSymbol)
    return idx === -1 ? 0 : idx
  })

  const index = createMemo(() => (!range() ? 0 : (props.index ?? registeredIndex())))
  const last = createMemo(() => index() === root.state.values.length - 1)
  const thumbValue = createMemo(() => root.state.values[index()] ?? root.state.min)

  // Keep the native <input type="range"> HTML value attribute (defaultValue) synced with the
  // current thumb value so native form.reset() preserves managed slider state (matching Base UI).
  createEffect(
    () => ({ el: inputElement(), def: String(thumbValue()) }),
    ({ el, def }) => {
      if (el) {
        if (el.defaultValue !== def) {
          el.defaultValue = def
        }
        if (el.value !== def) {
          el.value = def
        }
      }
    },
  )
  const thumbValuePercent = createMemo(() =>
    valueToPercent(thumbValue(), root.state.min, root.state.max),
  )

  const [positionPercent, setPositionPercent] = createSignal<number | undefined>(undefined)

  const updateInsetPosition = (): void => {
    const control = root.getControlElement()
    const thumb = thumbEl
    if (!control || !thumb) {
      return
    }
    const thumbRect = thumb.getBoundingClientRect()
    const controlRect = control.getBoundingClientRect()
    const side = untrack(vertical) ? 'height' : 'width'
    if (!controlRect[side]) {
      return
    }
    const controlSize = controlRect[side] - thumbRect[side]
    const thumbOffsetFromControlEdge =
      thumbRect[side] / 2 + (controlSize * untrack(thumbValuePercent)) / 100
    const nextPositionPercent = (thumbOffsetFromControlEdge / controlRect[side]) * 100
    const nextInsetPosition = Number.isFinite(nextPositionPercent) ? nextPositionPercent : undefined

    setPositionPercent(nextInsetPosition)
    const idx = untrack(index)
    if (idx === 0) {
      root.setIndicatorPosition((prev) => [nextInsetPosition, prev[1]])
    } else if (untrack(last)) {
      root.setIndicatorPosition((prev) => [prev[0], nextInsetPosition])
    }
  }

  createEffect(
    () => {
      if (!root.inset()) {
        return null
      }
      return [vertical(), thumbValuePercent(), index(), last(), thumbElement()] as const
    },
    (deps) => {
      if (deps) {
        updateInsetPosition()
      }
    },
  )

  createEffect(
    () => (root.inset() ? thumbElement() : null),
    (thumb) => {
      if (!thumb) {
        return
      }
      let active = true
      let observer: ResizeObserver | undefined
      queueMicrotask(() => {
        if (!active) {
          return
        }
        updateInsetPosition()
        const control = root.getControlElement()
        if (typeof ResizeObserver === 'function' && control) {
          observer = new ResizeObserver(() => {
            updateInsetPosition()
          })
          observer.observe(control)
          observer.observe(thumb)
        }
      })
      return () => {
        active = false
        observer?.disconnect()
      }
    },
  )

  const thumbStyle = createMemo<JSX.CSSProperties>(() => {
    const isInset = root.inset()
    const percent = thumbValuePercent()
    if (!isInset && !Number.isFinite(percent)) {
      return VISUALLY_HIDDEN_STYLE
    }

    const isVertical = vertical()
    const isRtl = rtl()
    const isReversed = root.state.reversed
    const startEdge = isVertical
      ? isReversed
        ? 'top'
        : 'bottom'
      : isReversed
        ? 'inset-inline-end'
        : 'inset-inline-start'
    const crossEdge = isVertical ? 'left' : 'top'
    const idx = index()
    const activeIdx = root.state.activeThumbIndex
    const lastUsed = root.lastUsedThumbIndex()
    const safeLastUsed = lastUsed >= 0 && lastUsed < root.state.values.length ? lastUsed : -1

    let zIndex: number | undefined
    if (range()) {
      if (activeIdx === idx) {
        zIndex = 2
      } else if (safeLastUsed === idx) {
        zIndex = 1
      }
    } else if (activeIdx === idx) {
      zIndex = 1
    }

    const translateXSign = isVertical ? -1 : isRtl !== isReversed ? 1 : -1
    const translateYSign = isVertical ? (isReversed ? -1 : 1) : -1
    const base: JSX.CSSProperties & Record<string, unknown> = {
      position: 'absolute',
      '--slider-thumb-percentage': `${percent}%`,
      [startEdge]: isInset ? 'var(--position)' : `${percent}%`,
      [crossEdge]: '50%',
      translate: `${translateXSign * 50}% ${translateYSign * 50}%`,
      'z-index': zIndex,
    }

    if (isInset) {
      base['--position'] = `${positionPercent() ?? 0}%`
      if (positionPercent() === undefined) {
        base.visibility = 'hidden'
      }
    }

    return base
  })

  const thumbState: SliderThumbState = mergeGetterState(root.state, {
    get disabled() {
      return disabled()
    },
  })

  const ariaLabel = (): string | JSX.RemoveAttribute =>
    typeof props.getAriaLabel === 'function' ? props.getAriaLabel(index()) : props['aria-label']

  const ariaValueText = (): string | JSX.RemoveAttribute => {
    const val = thumbValue()
    const idx = index()
    if (typeof props.getAriaValueText === 'function') {
      return props.getAriaValueText(
        formatSliderNumber(val, formatLocale(), root.format()),
        val,
        idx,
      )
    }
    return (
      (props['aria-valuetext'] || undefined) ??
      getDefaultAriaValueText(root.state.values, idx, root.format(), formatLocale())
    )
  }

  const assignThumbRef = (el: HTMLDivElement): void => {
    thumbEl = el
    setThumbElement(el)
  }

  const assignInputRef = (el: HTMLInputElement): void => {
    inputEl = el
    field.validation.setInputElement(el)
    setInputElement(el)
  }

  const handleThumbPointerDown = (
    event: PointerEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    pointerDownOnThumb = true
    if (untrack(disabled) || untrack(() => root.state.readOnly)) {
      return
    }
    root.setPressedThumbIndex(untrack(index))
    const isVertical = untrack(vertical)
    const midpoint = getMidpoint(event.currentTarget, isVertical)
    root.setPressedThumbCenterOffset((isVertical ? event.clientY : event.clientX) - midpoint)
  }

  const restoreInputValue = (target: HTMLInputElement): void => {
    const expected = String(untrack(thumbValue))
    if (target.value !== expected) {
      target.value = expected
    }
  }

  const handleRangeInput = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (untrack(disabled) || untrack(() => root.state.readOnly)) {
      restoreInputValue(event.currentTarget)
    }
  }

  const handleRangeChange = (
    event: Event & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (untrack(disabled) || untrack(() => root.state.readOnly)) {
      restoreInputValue(event.currentTarget)
      return
    }
    const immediateValue = root.handleInputChange(
      event.currentTarget.valueAsNumber,
      untrack(index),
      event,
    )
    const expected = String(immediateValue)
    if (event.currentTarget.value !== expected) {
      event.currentTarget.value = expected
    }
  }

  const handleInputFocus = (
    event: FocusEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    const isRestoringFocusVisible = restoringFocusVisible
    restoringFocusVisible = false
    root.setActive(untrack(index))
    setFocused(true)
    if (isRestoringFocusVisible) {
      setFocusVisible(true)
      event.stopPropagation()
      return
    }
    const wasPointer = pointerDownOnThumb
    pointerDownOnThumb = false
    let isFocusVisible = !wasPointer
    try {
      isFocusVisible = event.currentTarget.matches(':focus-visible')
    } catch {
      // jsdom or environments without :focus-visible support fall back to non-pointer heuristic.
    }
    setFocusVisible(isFocusVisible)
  }

  const handleInputBlur = (
    event: FocusEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (restoringFocusVisible) {
      event.stopPropagation()
      return
    }
    root.setActive(-1)
    setFocusVisible(false)

    const relatedTarget = event.relatedTarget as Node | null
    if (relatedTarget && root.getThumbElements().some((thumb) => thumb?.contains(relatedTarget))) {
      return
    }

    field.setTouched(true)
    setFocused(false)

    if (untrack(field.validationMode) === 'onBlur') {
      void field.validation.commit(
        getSliderValue(
          untrack(thumbValue),
          untrack(index),
          untrack(() => root.state.min),
          untrack(() => root.state.max),
          untrack(root.isArrayValue),
          untrack(() => root.state.values),
        ),
      )
    }
  }

  const handleInputKeyDown = (
    event: KeyboardEvent & { currentTarget: HTMLInputElement; target: Element },
  ): void => {
    if (event.defaultPrevented || untrack(disabled)) {
      return
    }
    if (!ALL_KEYS.has(event.key)) {
      return
    }
    if (untrack(() => root.state.readOnly)) {
      // Native <input type="range"> ignores the HTML `readonly` attribute, so block its default
      // value-changing key action while keeping the input focusable.
      event.preventDefault()
      return
    }
    if (COMPOSITE_KEYS.has(event.key)) {
      event.stopPropagation()
    }

    const currentStep = untrack(() => root.state.step)
    const currentLargeStep = untrack(root.largeStep)
    const currentMin = untrack(() => root.state.min)
    const currentMax = untrack(() => root.state.max)
    const currentValues = untrack(() => root.state.values)
    const currentIndex = untrack(index)
    const isRange = untrack(range)
    const isRtl = untrack(rtl)
    const minSteps = untrack(() => root.state.minStepsBetweenValues)

    let newValue: number | null = null
    let dir = 0
    let increment = event.shiftKey ? currentLargeStep : currentStep
    const roundedValue = roundValueToStep(untrack(thumbValue), currentStep, currentMin)

    switch (event.key) {
      case 'ArrowUp':
        dir = 1
        break
      case 'ArrowRight':
        dir = isRtl ? -1 : 1
        break
      case 'ArrowDown':
        dir = -1
        break
      case 'ArrowLeft':
        dir = isRtl ? 1 : -1
        break
      case 'PageUp':
        increment = currentLargeStep
        dir = 1
        break
      case 'PageDown':
        increment = currentLargeStep
        dir = -1
        break
      case 'End':
        newValue =
          isRange && Number.isFinite(currentValues[currentIndex + 1])
            ? currentValues[currentIndex + 1]! - currentStep * minSteps
            : currentMax
        break
      case 'Home':
        newValue =
          isRange && Number.isFinite(currentValues[currentIndex - 1])
            ? currentValues[currentIndex - 1]! + currentStep * minSteps
            : currentMin
        break
      default:
        break
    }

    if (dir !== 0) {
      const effectiveDir = untrack(() => root.state.reversed) ? -dir : dir
      newValue = getNewValue(roundedValue, increment, effectiveDir, currentMin, currentMax)
    }

    if (newValue !== null) {
      const input = event.currentTarget
      let matchesVisible: boolean
      try {
        matchesVisible = input.matches(':focus-visible')
      } catch {
        matchesVisible = untrack(focusVisible)
      }
      if (!matchesVisible || !untrack(focusVisible)) {
        if (!matchesVisible) {
          restoringFocusVisible = true
          input.blur()
          try {
            input.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
          } catch {
            input.focus({ preventScroll: true })
          }
          restoringFocusVisible = false
        }
        setFocusVisible(true)
      }
      root.handleInputChange(newValue, currentIndex, event)
      event.preventDefault()
    }
  }

  const labelable = useLabelableContext()

  if (process.env.NODE_ENV !== 'production') {
    createEffect(
      () => [inputElement(), root.labelId(), ariaLabel(), props['aria-labelledby']] as const,
      ([input]) =>
        warnOnceIfUnnamed(
          input,
          'Slider.Thumb has no accessible name. Provide `aria-label`, `aria-labelledby`, ' +
            '`getAriaLabel`, a `Slider.Label`, or a `Field.Label`.',
        ),
    )
  }
  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation: field.validation,
    disabled,
    stateInvalid: () => thumbState.valid === false,
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const inputStyle = createMemo<JSX.CSSProperties>(() => ({
    ...VISUALLY_HIDDEN_STYLE,
    margin: 0,
    width: '100%',
    height: '100%',
    'writing-mode': vertical() ? (rtl() ? 'vertical-rl' : 'vertical-lr') : undefined,
  }))

  const rest = omit(
    props,
    'children',
    'ref',
    'aria-describedby',
    'aria-invalid',
    'aria-label',
    'aria-labelledby',
    'aria-valuetext',
    'disabled',
    'getAriaLabel',
    'getAriaValueText',
    'id',
    'index',
    'inputRef',
    'onBlur',
    'onFocus',
    'onKeyDown',
    'onPointerDown',
    'tabIndex',
    'tabindex',
  )

  return (
    <Render
      defaultTag="div"
      state={thumbState}
      id={id()}
      data-index={index()}
      data-dragging={thumbState.dragging}
      data-orientation={thumbState.orientation}
      data-disabled={disabled()}
      data-readonly={thumbState.readOnly}
      data-reversed={thumbState.reversed}
      data-focus-visible={focusVisible()}
      data-valid={thumbState.valid === true}
      data-invalid={thumbState.valid === false}
      data-touched={thumbState.touched}
      data-dirty={thumbState.dirty}
      data-focused={thumbState.focused}
      {...rest}
      ref={[props.ref, assignThumbRef]}
      baseStyle={thumbStyle()}
      onPointerDown={composeHandlers(props.onPointerDown, handleThumbPointerDown)}
    >
      {props.children}
      <input
        ref={[props.inputRef, assignInputRef]}
        type="range"
        id={inputId()}
        name={root.name()}
        form={root.form()}
        min={root.state.min}
        max={root.state.max}
        step={root.stepProp()}
        value={thumbValue()}
        disabled={disabled()}
        tabindex={props.tabIndex ?? props.tabindex}
        aria-label={ariaLabel()}
        aria-labelledby={
          props['aria-labelledby'] ??
          (ariaLabel() === undefined || ariaLabel() === null ? root.labelId() : undefined)
        }
        aria-describedby={ariaDescribedBy()}
        aria-orientation={root.state.orientation}
        aria-readonly={root.state.readOnly ? 'true' : undefined}
        aria-valuemin={(() => {
          const idx = index()
          const vals = root.state.values
          if (
            range() &&
            idx > 0 &&
            (root.thumbCollisionBehavior() === 'none' || root.state.minStepsBetweenValues > 0)
          ) {
            const prev = vals[idx - 1]
            if (prev !== undefined) {
              return Math.max(
                root.state.min,
                prev + root.state.step * root.state.minStepsBetweenValues,
              )
            }
          }
          return root.state.min
        })()}
        aria-valuemax={(() => {
          const idx = index()
          const vals = root.state.values
          if (
            range() &&
            idx < vals.length - 1 &&
            (root.thumbCollisionBehavior() === 'none' || root.state.minStepsBetweenValues > 0)
          ) {
            const next = vals[idx + 1]
            if (next !== undefined) {
              return Math.min(
                root.state.max,
                next - root.state.step * root.state.minStepsBetweenValues,
              )
            }
          }
          return root.state.max
        })()}
        aria-valuenow={thumbValue()}
        aria-valuetext={ariaValueText()}
        aria-invalid={ariaInvalid()}
        style={inputStyle()}
        onInput={handleRangeInput}
        onChange={handleRangeChange}
        onFocus={(event) => {
          if (restoringFocusVisible) {
            handleInputFocus(event)
            return
          }
          invokeHandlers(event, props.onFocus, handleInputFocus)
        }}
        onBlur={(event) => {
          if (restoringFocusVisible) {
            handleInputBlur(event)
            return
          }
          invokeHandlers(event, props.onBlur, handleInputBlur)
        }}
        onKeyDown={(event) => invokeHandlers(event, props.onKeyDown, handleInputKeyDown)}
      />
      <Show when={root.inset() && last() && root.renderBeforeHydration()}>
        <PrehydrationScript script={PREHYDRATION_SCRIPT} />
      </Show>
    </Render>
  )
}

export namespace SliderThumb {
  export type State = SliderThumbState
  export type Props = SliderThumbProps
}
