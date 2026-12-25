import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useStepperItemContext } from '../item/StepperItemContext'
import type { StepperRootOrientation } from '../root/StepperRoot'
import { useStepperRootContext } from '../root/StepperRootContext'

export interface StepperSeparatorState extends Record<string, unknown> {
  /**
   * Whether the associated step is completed.
   */
  completed: boolean
  /**
   * The component orientation.
   */
  orientation: StepperRootOrientation
  /**
   * Whether the associated step or stepper is disabled.
   */
  disabled: boolean
}

export interface StepperSeparatorProps extends BaseUIComponentProps<'div', StepperSeparatorState> {
  /**
   * Explicitly overrides whether the separator reflects a completed state.
   * When rendered inside a `Stepper.Item`, defaults to that item's `completed` state.
   */
  completed?: boolean | undefined
}

/**
 * A decorative visual connector between adjacent steps.
 * Renders a `<div>` element with `aria-hidden="true"`.
 */
export function StepperSeparator(props: StepperSeparatorProps): JSX.Element {
  const root = useStepperRootContext()
  const item = useStepperItemContext(true)

  const completed = (): boolean => {
    if (props.completed !== undefined) {
      return props.completed
    }
    return item ? item.completed() : false
  }

  const disabled = (): boolean => (item ? item.disabled() : root.disabled())

  const state: StepperSeparatorState = {
    get completed() {
      return completed()
    },
    get orientation() {
      return root.orientation()
    },
    get disabled() {
      return disabled()
    },
  }

  const rest = omit(props, 'completed', 'ref')

  return (
    <Render
      defaultTag="div"
      state={state}
      aria-hidden="true"
      data-completed={completed()}
      data-orientation={root.orientation()}
      data-disabled={disabled()}
      {...rest}
      ref={props.ref}
    />
  )
}

export namespace StepperSeparator {
  export type State = StepperSeparatorState
  export type Props = StepperSeparatorProps
}
