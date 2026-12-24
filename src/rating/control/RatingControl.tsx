import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { useDirection } from '../../internals/direction-context'
import { invokeHandlers } from '../../internals/events'
import { resolveFieldAriaProps } from '../../internals/field-root-context'
import { useLabelableContext } from '../../internals/labelable-provider'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { warnOnceIfUnnamed } from '../../internals/warn-once'
import type { RatingRoot } from '../root/RatingRoot'
import { useRatingRootContext } from '../root/RatingRootContext'

export type RatingControlState = RatingRoot.State

export interface RatingControlProps extends BaseUIComponentProps<'div', RatingControlState> {}

/**
 * The interactive radiogroup container for rating items, managing pointer hover preview
 * and keyboard navigation.
 * Renders a `<div>` element.
 */
export function RatingControl(props: RatingControlProps): JSX.Element {
  const {
    state,
    labelId,
    value,
    allowHalf,
    allowClear,
    orientation,
    disabled,
    readOnly,
    required,
    setHoverValue,
    setFocusedIndex,
    selectValue,
    clearValue,
    focusItemByIndex,
    getEnabledIndices,
    field,
  } = useRatingRootContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetRootContext(true)
  const direction = useDirection()
  const [controlElement, setControlElement] = createSignal<HTMLElement | null>(null)

  if (process.env.NODE_ENV !== 'production') {
    createEffect(
      () =>
        [
          controlElement(),
          props['aria-labelledby'],
          props['aria-label'],
          labelId(),
          labelable.labelId(),
          fieldset?.legendId(),
        ] as const,
      ([element]) =>
        warnOnceIfUnnamed(
          element,
          'Rating radiogroup has no accessible name. Provide `aria-label`, `aria-labelledby`, ' +
            'a `Rating.Label`, a `Field.Label`, or a `Fieldset.Legend`.',
        ),
    )
  }

  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation: field.validation,
    disabled,
    stateInvalid: () => state.valid === false,
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const handlePointerLeave = (): void => {
    if (untrack(disabled) || untrack(readOnly)) {
      return
    }
    setHoverValue(null)
  }

  const handleFocusIn = (): void => {
    if (!untrack(disabled)) {
      field.setFocused(true)
    }
  }

  const handleFocusOut = (
    event: FocusEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocusedIndex(null)
      field.setFocused(false)
      field.setTouched(true)
      if (untrack(field.validationMode) === 'onBlur') {
        void field.validation.commit(untrack(value))
      }
    }
  }

  const handleKeyDown = (
    event: KeyboardEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    if (event.defaultPrevented || untrack(disabled) || untrack(readOnly)) {
      return
    }

    if (event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const enabledIndices = untrack(getEnabledIndices)
    if (enabledIndices.length === 0) {
      return
    }

    const current = untrack(value)
    const half = untrack(allowHalf)
    const clearable = untrack(allowClear)
    const isRtl = untrack(direction) === 'rtl'

    const selectableValues: Array<number> = []
    if (clearable) {
      selectableValues.push(0)
    }
    for (const idx of enabledIndices) {
      if (half) {
        selectableValues.push(idx - 0.5)
      }
      selectableValues.push(idx)
    }

    const findNextHigher = (val: number): number => {
      for (const candidate of selectableValues) {
        if (candidate > val) {
          return candidate
        }
      }
      return selectableValues.at(-1)!
    }

    const findNextLower = (val: number): number => {
      for (let i = selectableValues.length - 1; i >= 0; i -= 1) {
        const candidate = selectableValues[i]!
        if (candidate < val) {
          return candidate
        }
      }
      return selectableValues[0]!
    }

    let nextValue: number

    switch (event.key) {
      case 'ArrowRight':
        nextValue = isRtl ? findNextLower(current) : findNextHigher(current)
        break
      case 'ArrowLeft':
        nextValue = isRtl ? findNextHigher(current) : findNextLower(current)
        break
      case 'ArrowUp':
        nextValue = findNextHigher(current)
        break
      case 'ArrowDown':
        nextValue = findNextLower(current)
        break
      case 'Home':
        nextValue = half ? enabledIndices[0]! - 0.5 : enabledIndices[0]!
        break
      case 'End':
        nextValue = enabledIndices.at(-1)!
        break
      case 'Backspace':
      case 'Delete':
      case '0':
        if (clearable) {
          event.preventDefault()
          clearValue(event, event.target)
          focusItemByIndex(enabledIndices[0]!)
        }
        return

      default:
        return
    }

    event.preventDefault()
    if (nextValue !== current) {
      selectValue(nextValue, REASONS.keyboard, event, event.target)
    }
    focusItemByIndex(nextValue > 0 ? Math.ceil(nextValue) : enabledIndices[0]!)
  }

  const onPointerLeave = (
    event: PointerEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onPointerLeave as any, handlePointerLeave)
  }

  const onFocusIn = (
    event: FocusEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onFocusIn as any, handleFocusIn)
  }

  const onFocusOut = (
    event: FocusEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onFocusOut as any, handleFocusOut)
  }

  const onKeyDown = (
    event: KeyboardEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onKeyDown as any, handleKeyDown)
  }

  const rest = omit(
    props,
    'ref',
    'aria-labelledby',
    'aria-describedby',
    'aria-invalid',
    'onPointerLeave',
    'onFocusIn',
    'onFocusOut',
    'onKeyDown',
  )

  return (
    <Render
      defaultTag="div"
      state={state}
      role="radiogroup"
      ref={[props.ref, (el: HTMLElement) => setControlElement(el)]}
      aria-orientation={orientation()}
      aria-disabled={disabled() ? 'true' : undefined}
      aria-readonly={readOnly() ? 'true' : undefined}
      aria-required={required() ? 'true' : undefined}
      aria-labelledby={
        props['aria-labelledby'] ?? labelId() ?? labelable.labelId() ?? fieldset?.legendId()
      }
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
      onPointerLeave={onPointerLeave}
      onFocusIn={onFocusIn}
      onFocusOut={onFocusOut}
      onKeyDown={onKeyDown}
    />
  )
}

export namespace RatingControl {
  export type State = RatingControlState
  export type Props = RatingControlProps
}
