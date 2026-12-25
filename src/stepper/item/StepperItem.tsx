import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import type { StepperRootOrientation, StepperStatus, StepperValue } from '../root/StepperRoot'
import { useStepperRootContext } from '../root/StepperRootContext'
import type { StepperItemRegistration } from '../root/StepperRootContext'

import { StepperItemContextProvider } from './StepperItemContext'
import type { StepperItemContextValue } from './StepperItemContext'

export interface StepperItemState extends Record<string, unknown> {
  /**
   * The component orientation.
   */
  orientation: StepperRootOrientation
  /**
   * The current status of the step.
   */
  status: StepperStatus
  /**
   * Whether the step is currently active.
   */
  active: boolean
  /**
   * Whether the step is completed.
   */
  completed: boolean
  /**
   * Whether the step is marked invalid.
   */
  invalid: boolean
  /**
   * Whether the step can be skipped according to `Stepper.Root`'s `canSkipStep` predicate.
   */
  skippable: boolean
  /**
   * Whether the step is disabled.
   */
  disabled: boolean
  /**
   * The zero-based index of the step in the stepper list.
   */
  index: number
}

export interface StepperItemProps extends Omit<
  BaseUIComponentProps<'div', StepperItemState>,
  'value'
> {
  /**
   * The unique value that identifies this step.
   */
  value: StepperValue
  /**
   * Whether this step should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Explicitly overrides whether this step is marked as completed.
   * When omitted, steps positioned before the active step are automatically treated as completed.
   */
  completed?: boolean | undefined
  /**
   * Explicitly overrides whether this step is in an invalid / error state.
   * When omitted, reflects validation errors tracked by `Stepper.Root`'s `validateStep` callback.
   */
  invalid?: boolean | undefined
}

/**
 * Wraps a single step header, including its trigger, indicator, title, description, and optional separator.
 * Renders a `<div>` element with `role="listitem"`.
 */
export function StepperItem(props: StepperItemProps): JSX.Element {
  const root = useStepperRootContext()

  const value = (): StepperValue => props.value
  const disabled = (): boolean => props.disabled || root.disabled()
  const invalid = (): boolean =>
    props.invalid !== undefined ? props.invalid : root.isStepInvalid(value())
  const skippable = (): boolean => root.isStepSkippable(value())

  const [itemElement, setItemElement] = createSignal<HTMLElement | null>(null)

  const itemRegistration: StepperItemRegistration = {
    element: () => itemElement() ?? undefined,
    value,
    disabled,
    completed: () => props.completed,
    invalid,
  }

  createEffect(
    () => itemElement(),
    (el) => {
      if (!el) {
        return
      }
      return root.registerItem(itemRegistration)
    },
  )

  const index = createMemo((): number => root.getItemIndex(itemRegistration))
  const active = createMemo((): boolean => Object.is(value(), root.value()))

  const completed = createMemo((): boolean => {
    if (props.completed !== undefined) {
      return props.completed
    }
    const activeIdx = root.activeIndex()
    const currentIdx = index()
    return activeIdx >= 0 && currentIdx >= 0 && currentIdx < activeIdx
  })

  const status = createMemo((): StepperStatus => {
    if (active()) {
      return 'active'
    }
    if (completed()) {
      return 'completed'
    }
    return 'incomplete'
  })

  const blocked = createMemo((): boolean => {
    if (!root.linear()) {
      return false
    }
    const activeIdx = root.activeIndex()
    const currentIdx = index()
    if (activeIdx < 0 || currentIdx < 0 || currentIdx <= activeIdx || completed()) {
      return false
    }

    const items = root.items()
    for (let i = activeIdx + 1; i < currentIdx; i += 1) {
      const step = items[i]
      if (!step) {
        return true
      }
      const canPass =
        step.disabled() || step.completed() === true || root.isStepSkippable(step.value())
      if (!canPass) {
        return true
      }
    }
    return false
  })

  const triggerDisabled = createMemo((): boolean => disabled() || blocked())

  const state: StepperItemState = {
    get orientation() {
      return root.orientation()
    },
    get status() {
      return status()
    },
    get active() {
      return active()
    },
    get completed() {
      return completed()
    },
    get invalid() {
      return invalid()
    },
    get skippable() {
      return skippable()
    },
    get disabled() {
      return disabled()
    },
    get index() {
      return index()
    },
  }

  const contextValue: StepperItemContextValue = {
    value,
    index,
    status,
    active,
    completed,
    invalid,
    skippable,
    disabled,
    blocked,
    triggerDisabled,
    state,
  }

  const rest = omit(props, 'value', 'disabled', 'completed', 'invalid', 'ref')

  return (
    <StepperItemContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        role="listitem"
        data-status={status()}
        data-active={active()}
        data-completed={completed()}
        data-invalid={invalid()}
        data-skippable={skippable()}
        data-disabled={disabled()}
        data-orientation={root.orientation()}
        data-index={index() >= 0 ? index() : undefined}
        {...rest}
        ref={[props.ref, (el) => setItemElement(el as HTMLElement)]}
      />
    </StepperItemContextProvider>
  )
}

export namespace StepperItem {
  export type State = StepperItemState
  export type Props = StepperItemProps
}
