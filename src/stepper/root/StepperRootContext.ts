import type { Accessor } from 'solid-js'

import type { CompositeItem, DomCollection } from '../../internals/composite'
import { createContextProvider } from '../../internals/create-context-provider'

import type {
  StepperNavigationMode,
  StepperRootChangeEventDetails,
  StepperRootOrientation,
  StepperStatus,
  StepperValue,
} from './StepperRoot'

export interface StepperItemRegistration extends CompositeItem {
  value: Accessor<StepperValue>
  disabled: Accessor<boolean>
  completed: Accessor<boolean | undefined>
  invalid: Accessor<boolean>
}

export interface StepperTriggerRegistration extends CompositeItem {
  value: Accessor<StepperValue>
  disabled: Accessor<boolean>
  id: Accessor<string | undefined>
}

export interface StepperRootContextValue {
  /**
   * The root element's resolved `id`, used to derive deterministic child IDs.
   */
  id: Accessor<string>
  /**
   * The value of the currently active step.
   */
  value: Accessor<StepperValue>
  /**
   * Requests a change to a new step value, running validation/skip checks and respecting `eventDetails.cancel()`.
   */
  requestValueChange: (value: StepperValue, eventDetails: StepperRootChangeEventDetails) => void
  /**
   * The stepper orientation.
   */
  orientation: Accessor<StepperRootOrientation>
  /**
   * Whether the entire stepper is disabled.
   */
  disabled: Accessor<boolean>
  /**
   * Whether the stepper prevents jumping ahead to uncompleted steps.
   */
  linear: Accessor<boolean>
  /**
   * Whether arrow key navigation loops around the ends of the step list.
   */
  loopFocus: Accessor<boolean>
  /**
   * Whether focusing a step trigger automatically activates it.
   */
  activateOnFocus: Accessor<boolean>
  /**
   * Keyboard navigation mode across step triggers.
   */
  navigationMode: Accessor<StepperNavigationMode>
  /**
   * Returns whether a step is currently marked invalid by `Stepper.Root`'s `validateStep` callback.
   */
  isStepInvalid: (stepValue: StepperValue) => boolean
  /**
   * Returns whether a step can be skipped according to `Stepper.Root`'s `canSkipStep` predicate.
   */
  isStepSkippable: (stepValue: StepperValue) => boolean
  /**
   * Registered step items in DOM order.
   */
  items: Accessor<Array<StepperItemRegistration>>
  /**
   * Registers a `Stepper.Item` in DOM order.
   */
  registerItem: (item: StepperItemRegistration) => () => void
  /**
   * Returns the zero-based DOM index of a registered item, or `-1` if unregistered.
   */
  getItemIndex: (item: StepperItemRegistration) => number
  /**
   * The zero-based index of the currently active step, or `-1` if none matches.
   */
  activeIndex: Accessor<number>
  /**
   * The total number of registered steps.
   */
  count: Accessor<number>
  /**
   * Shared DOM-ordered collection of registered step triggers.
   */
  triggersCollection: DomCollection<StepperTriggerRegistration>
  /**
   * Resolves the status of a step by its value.
   */
  getStatusByValue: (stepValue: StepperValue) => StepperStatus
  /**
   * Returns the `id` of the mounted `Stepper.Content` for a step value.
   */
  getContentIdByValue: (stepValue: StepperValue) => string | undefined
  /**
   * Registers a mounted `Stepper.Content` element ID for its step value.
   */
  registerMountedContent: (stepValue: StepperValue, contentId: string) => () => void
  /**
   * Returns the `id` of the `Stepper.Trigger` corresponding to a step value.
   */
  getTriggerIdByValue: (stepValue: StepperValue) => string | undefined
}

export const [StepperRootContextProvider, useStepperRootContext] =
  createContextProvider<StepperRootContextValue>('StepperRoot')
