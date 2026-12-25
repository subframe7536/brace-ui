import type { JSX } from '@solidjs/web'
import { createEffect, onCleanup, createMemo, createSignal, omit, untrack } from 'solid-js'

import { createDomCollection } from '../../internals/composite'
import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation as BaseOrientation } from '../../internals/types'
import { createId } from '../../internals/utils'

import { StepperRootContextProvider } from './StepperRootContext'
import type {
  StepperItemRegistration,
  StepperRootContextValue,
  StepperTriggerRegistration,
} from './StepperRootContext'
import * as StepperRootCssVars from './StepperRootCssVars'

export type StepperValue = number | string

export type StepperStatus = 'completed' | 'active' | 'incomplete'

export type StepperRootOrientation = BaseOrientation

export type StepperNavigationMode = 'auto' | 'manual' | 'none'

export type StepperRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.keyboard
  | typeof REASONS.none

export type StepperRootChangeEventDetails = BaseUIChangeEventDetails<StepperRootChangeEventReason>

export interface StepperRootState extends Record<string, unknown> {
  /**
   * The component orientation.
   */
  orientation: StepperRootOrientation
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the stepper prevents jumping ahead to uncompleted steps.
   */
  linear: boolean
  /**
   * The zero-based index of the currently active step, or `-1` if no step matches.
   */
  activeIndex: number
  /**
   * The total number of registered steps.
   */
  count: number
}

export interface StepperRootProps extends BaseUIComponentProps<'div', StepperRootState> {
  /**
   * The `id` attribute for the root element, also used as a prefix for generated child trigger and content IDs.
   */
  id?: string | undefined
  /**
   * The value of the currently active step. Use when the component is controlled.
   */
  value?: StepperValue | undefined
  /**
   * The default active step value. Use when the component is uncontrolled.
   * @default 0
   */
  defaultValue?: StepperValue | undefined
  /**
   * Callback invoked when the active step is about to change.
   * Call `eventDetails.cancel()` to prevent the transition.
   */
  onValueChange?:
    | ((value: StepperValue, eventDetails: StepperRootChangeEventDetails) => void)
    | undefined
  /**
   * Validation function executed before advancing forward from the current step.
   * Return `true` (or a Promise resolving to `true`) to allow advancing, or `false` to fail validation.
   * When validation returns `false` on a step where `canSkipStep(currentValue)` returns `true`, the step is skipped instead.
   */
  validateStep?:
    | ((currentValue: StepperValue, nextValue: StepperValue) => boolean | Promise<boolean>)
    | undefined
  /**
   * Predicate returning whether a step can be skipped.
   * Skippable steps can be bypassed in `linear` mode or when `validateStep` returns `false`.
   */
  canSkipStep?: ((value: StepperValue) => boolean) | undefined
  /**
   * Callback invoked when `validateStep` returns `false` on a non-skippable step, or when `validateStep` throws/rejects.
   */
  onStepInvalid?:
    | ((value: StepperValue, eventDetails: StepperRootChangeEventDetails, error?: unknown) => void)
    | undefined
  /**
   * Callback invoked when a step is completed or skipped during a forward transition.
   * `skip` is `true` when the step was skipped via `canSkipStep`, or `false` when completed normally.
   */
  onStepComplete?:
    | ((value: StepperValue, eventDetails: StepperRootChangeEventDetails, skip: boolean) => void)
    | undefined
  /**
   * Whether to prevent jumping ahead to uncompleted steps.
   * @default false
   */
  linear?: boolean | undefined
  /**
   * The component orientation (layout flow direction).
   * @default 'horizontal'
   */
  orientation?: StepperRootOrientation | undefined
  /**
   * Whether the stepper and all its interactive controls should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether to loop keyboard focus back to the first or last step trigger
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Configures keyboard navigation and activation behavior across step triggers:
   * - `'auto'`: arrow keys move focus and immediately activate the focused step.
   * - `'manual'`: arrow keys move focus without activating until `Enter`/`Space`/click.
   * - `'none'`: disables arrow-key/Home/End composite navigation across triggers.
   * @default 'manual'
   */
  navigationMode?: StepperNavigationMode | undefined
}

function isPromiseLike<T>(value: T | PromiseLike<T>): value is PromiseLike<T> {
  return (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as PromiseLike<T>).then === 'function'
  )
}

/**
 * Groups the step list, step content panels, and navigation triggers.
 * Renders a `<div>` element.
 */
export function StepperRoot(props: StepperRootProps): JSX.Element {
  const initialDefaultValue: StepperValue = untrack(() =>
    props.defaultValue !== undefined ? props.defaultValue : 0,
  )

  const id = createId(() => props.id, 'stepper')
  const orientation = (): StepperRootOrientation => props.orientation ?? 'horizontal'
  const disabled = (): boolean => Boolean(props.disabled)
  const linear = (): boolean => Boolean(props.linear)
  const loopFocus = (): boolean => props.loopFocus ?? true
  const navigationMode = (): StepperNavigationMode => props.navigationMode ?? 'manual'
  const activateOnFocus = (): boolean => navigationMode() === 'auto'

  const isControlled = (): boolean => props.value !== undefined

  const [value, setValue] = createControllableValue<StepperValue, StepperRootChangeEventDetails>({
    value: () => props.value,
    defaultValue: () => initialDefaultValue,
  })

  const itemsCollection = createDomCollection<StepperItemRegistration>()
  const triggersCollection = createDomCollection<StepperTriggerRegistration>()

  const [mountedContents, setMountedContents] = createSignal<Map<StepperValue, string>>(new Map())
  const [invalidSteps, setInvalidSteps] = createSignal<Set<StepperValue>>(new Set())

  let transitionSeq = 0

  const activeIndex = createMemo(() => {
    const currentValue = value()
    return itemsCollection.items().findIndex((item) => Object.is(item.value(), currentValue))
  })

  const count = (): number => itemsCollection.items().length

  const progress = (): number => {
    const total = count()
    const current = activeIndex()
    if (total <= 1) {
      return total === 1 && current >= 0 ? 1 : 0
    }
    if (current < 0) {
      return 0
    }
    return Math.max(0, Math.min(1, current / (total - 1)))
  }

  const triggerByValueMap = createMemo(() => {
    const map = new Map<StepperValue, StepperTriggerRegistration>()
    for (const trigger of triggersCollection.items()) {
      const val = trigger.value()
      if (!map.has(val)) {
        map.set(val, trigger)
      }
    }
    return map
  })

  const isStepInvalid = (stepValue: StepperValue): boolean => invalidSteps().has(stepValue)

  const isStepSkippable = (stepValue: StepperValue): boolean =>
    Boolean(props.canSkipStep?.(stepValue))

  const markStepInvalid = (stepValue: StepperValue): void => {
    setInvalidSteps((prev) => {
      if (prev.has(stepValue)) {
        return prev
      }
      const next = new Set(prev)
      next.add(stepValue)
      return next
    })
  }

  const clearStepInvalid = (stepValue: StepperValue): void => {
    setInvalidSteps((prev) => {
      if (!prev.has(stepValue)) {
        return prev
      }
      const next = new Set(prev)
      next.delete(stepValue)
      return next
    })
  }

  const commitTransition = (
    nextValue: StepperValue,
    eventDetails: StepperRootChangeEventDetails,
    completedSteps: ReadonlyArray<{ value: StepperValue; skip: boolean }>,
  ): void => {
    untrack(() => props.onValueChange?.(nextValue, eventDetails))

    if (eventDetails.isCanceled) {
      return
    }

    for (const step of completedSteps) {
      untrack(() => props.onStepComplete?.(step.value, eventDetails, step.skip))
    }

    setValue(() => nextValue)
  }

  let disposed = false
  onCleanup(() => {
    disposed = true
    transitionSeq += 1
  })

  // Uncontrolled roots own automatic fallback when the active step is disabled or blocked by linear ordering.
  createEffect(
    () => {
      if (isControlled()) {
        return null
      }

      const items = itemsCollection.items()
      const isLinear = linear()
      const currentValue = untrack(value)
      const snapshots = items.map((item) => {
        const stepValue = item.value()
        return {
          value: stepValue,
          disabled: item.disabled(),
          completed: item.completed(),
          skippable: isLinear ? isStepSkippable(stepValue) : false,
        }
      })

      const currentIdx = snapshots.findIndex((item) => Object.is(item.value, currentValue))
      if (currentIdx < 0) {
        return null
      }

      const currentItem = snapshots[currentIdx]!
      if (currentItem.disabled) {
        const firstEnabled = snapshots.find((item) => !item.disabled)
        if (!firstEnabled) {
          return null
        }
        return { currentValue, fallbackValue: firstEnabled.value }
      }

      if (isLinear) {
        for (let i = 0; i < currentIdx; i += 1) {
          const priorItem = snapshots[i]!
          if (!priorItem.disabled && priorItem.completed === false && !priorItem.skippable) {
            return { currentValue, fallbackValue: priorItem.value }
          }
        }
      }

      return null
    },
    (change) => {
      if (!change || Object.is(change.fallbackValue, change.currentValue)) {
        return
      }
      setValue(() => change.fallbackValue)
      untrack(() =>
        props.onValueChange?.(change.fallbackValue, createChangeEventDetails(REASONS.none)),
      )
    },
  )

  const resolveForwardTransition = (
    fromValue: StepperValue,
    toValue: StepperValue,
  ): {
    isForward: boolean
    targetValid: boolean
    skippedIntermediate: Array<{ value: StepperValue; skip: boolean }>
  } | null => {
    const items = untrack(itemsCollection.items)
    const currentIdx = items.findIndex((item) => Object.is(untrack(item.value), fromValue))
    const nextIdx = items.findIndex((item) => Object.is(untrack(item.value), toValue))
    const targetItem = nextIdx >= 0 ? items[nextIdx] : undefined

    if (items.length > 0 && (!targetItem || untrack(targetItem.disabled))) {
      return null
    }

    const isForward = currentIdx >= 0 && nextIdx > currentIdx
    const skippedIntermediate: Array<{ value: StepperValue; skip: boolean }> = []
    if (isForward) {
      const isLinear = untrack(linear)
      for (let i = currentIdx + 1; i < nextIdx; i += 1) {
        const intermediate = items[i]
        if (
          !intermediate ||
          untrack(intermediate.disabled) ||
          untrack(intermediate.completed) === true
        ) {
          continue
        }
        const intermediateValue = untrack(intermediate.value)
        if (untrack(() => Boolean(props.canSkipStep?.(intermediateValue)))) {
          skippedIntermediate.push({ value: intermediateValue, skip: true })
        } else if (isLinear) {
          return null
        }
      }
    }

    return {
      isForward,
      targetValid: true,
      skippedIntermediate,
    }
  }

  const requestValueChange = (
    nextValue: StepperValue,
    eventDetails: StepperRootChangeEventDetails,
  ): void => {
    if (disposed || untrack(disabled)) {
      return
    }

    const currentValue = untrack(value)
    if (Object.is(currentValue, nextValue)) {
      return
    }

    const initialPath = resolveForwardTransition(currentValue, nextValue)
    if (!initialPath) {
      return
    }

    const seq = ++transitionSeq
    const validateFn = untrack(() => props.validateStep)

    if (!initialPath.isForward) {
      commitTransition(nextValue, eventDetails, [])
      return
    }

    if (!validateFn) {
      clearStepInvalid(currentValue)
      commitTransition(nextValue, eventDetails, [
        { value: currentValue, skip: false },
        ...initialPath.skippedIntermediate,
      ])
      return
    }

    const handleValidationResult = (isValid: boolean): void => {
      if (
        disposed ||
        seq !== transitionSeq ||
        untrack(disabled) ||
        !Object.is(untrack(value), currentValue)
      ) {
        return
      }

      const livePath = resolveForwardTransition(currentValue, nextValue)
      if (!livePath || !livePath.isForward) {
        return
      }

      if (isValid) {
        clearStepInvalid(currentValue)
        commitTransition(nextValue, eventDetails, [
          { value: currentValue, skip: false },
          ...livePath.skippedIntermediate,
        ])
        return
      }

      if (untrack(() => Boolean(props.canSkipStep?.(currentValue)))) {
        clearStepInvalid(currentValue)
        commitTransition(nextValue, eventDetails, [
          { value: currentValue, skip: true },
          ...livePath.skippedIntermediate,
        ])
        return
      }

      markStepInvalid(currentValue)
      untrack(() => props.onStepInvalid?.(currentValue, eventDetails, undefined))
    }

    const handleValidationThrow = (error: unknown): void => {
      if (
        disposed ||
        seq !== transitionSeq ||
        untrack(disabled) ||
        !Object.is(untrack(value), currentValue)
      ) {
        return
      }

      const livePath = resolveForwardTransition(currentValue, nextValue)
      if (!livePath || !livePath.isForward) {
        return
      }

      markStepInvalid(currentValue)
      untrack(() => props.onStepInvalid?.(currentValue, eventDetails, error))
    }

    try {
      const result = untrack(() => validateFn(currentValue, nextValue))
      if (isPromiseLike(result)) {
        result.then(handleValidationResult, handleValidationThrow)
      } else {
        handleValidationResult(result)
      }
    } catch (error) {
      handleValidationThrow(error)
    }
  }

  const getItemIndex = (item: StepperItemRegistration): number =>
    itemsCollection.items().indexOf(item)

  const getStatusByValue = (stepValue: StepperValue): StepperStatus => {
    if (Object.is(stepValue, value())) {
      return 'active'
    }
    const items = itemsCollection.items()
    const idx = items.findIndex((item) => Object.is(item.value(), stepValue))
    if (idx < 0) {
      return 'incomplete'
    }
    const explicitCompleted = items[idx]?.completed()
    if (explicitCompleted !== undefined) {
      return explicitCompleted ? 'completed' : 'incomplete'
    }
    const currentActive = activeIndex()
    return currentActive >= 0 && idx < currentActive ? 'completed' : 'incomplete'
  }

  const registerMountedContent = (stepValue: StepperValue, contentId: string): (() => void) => {
    setMountedContents((prev) => {
      const next = new Map(prev)
      next.set(stepValue, contentId)
      return next
    })

    return () => {
      setMountedContents((prev) => {
        if (prev.get(stepValue) !== contentId) {
          return prev
        }
        const next = new Map(prev)
        next.delete(stepValue)
        return next
      })
    }
  }

  const getContentIdByValue = (stepValue: StepperValue): string | undefined =>
    mountedContents().get(stepValue)

  const getTriggerIdByValue = (stepValue: StepperValue): string | undefined =>
    triggerByValueMap().get(stepValue)?.id()

  const contextValue: StepperRootContextValue = {
    id,
    value,
    requestValueChange,
    orientation,
    disabled,
    linear,
    loopFocus,
    activateOnFocus,
    navigationMode,
    isStepInvalid,
    isStepSkippable,
    items: itemsCollection.items,
    registerItem: itemsCollection.registerItem,
    getItemIndex,
    activeIndex,
    count,
    triggersCollection,
    getStatusByValue,
    getContentIdByValue,
    registerMountedContent,
    getTriggerIdByValue,
  }

  const state: StepperRootState = {
    get orientation() {
      return orientation()
    },
    get disabled() {
      return disabled()
    },
    get linear() {
      return linear()
    },
    get activeIndex() {
      return activeIndex()
    },
    get count() {
      return count()
    },
  }

  const rest = omit(
    props,
    'id',
    'value',
    'defaultValue',
    'onValueChange',
    'validateStep',
    'canSkipStep',
    'onStepInvalid',
    'onStepComplete',
    'linear',
    'orientation',
    'disabled',
    'loopFocus',
    'navigationMode',
    'ref',
  )

  return (
    <StepperRootContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        id={id()}
        data-orientation={orientation()}
        data-disabled={disabled()}
        data-linear={linear()}
        baseStyle={{
          [StepperRootCssVars.stepperIndex]: String(Math.max(0, activeIndex())),
          [StepperRootCssVars.stepperCount]: String(count()),
          [StepperRootCssVars.stepperProgress]: String(progress()),
        }}
        {...rest}
        ref={props.ref}
      />
    </StepperRootContextProvider>
  )
}

export namespace StepperRoot {
  export type Value = StepperValue
  export type Status = StepperStatus
  export type Orientation = StepperRootOrientation
  export type NavigationMode = StepperNavigationMode
  export type ChangeEventReason = StepperRootChangeEventReason
  export type ChangeEventDetails = StepperRootChangeEventDetails
  export type State = StepperRootState
  export type Props = StepperRootProps
}
