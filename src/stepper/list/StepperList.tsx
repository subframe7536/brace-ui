import type { JSX } from '@solidjs/web'
import { omit, untrack } from 'solid-js'

import { createCompositeNavigation } from '../../internals/composite'
import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf } from '../../internals/types'
import type { StepperRootOrientation } from '../root/StepperRoot'
import { useStepperRootContext } from '../root/StepperRootContext'
import type { StepperTriggerRegistration } from '../root/StepperRootContext'

import { StepperListContextProvider } from './StepperListContext'
import type { StepperListContextValue } from './StepperListContext'

export interface StepperListState extends Record<string, unknown> {
  /**
   * The component orientation.
   */
  orientation: StepperRootOrientation
  /**
   * Whether the stepper is disabled.
   */
  disabled: boolean
  /**
   * Whether the stepper prevents jumping ahead to uncompleted steps.
   */
  linear: boolean
}

export interface StepperListProps extends BaseUIComponentProps<'div', StepperListState> {}

/**
 * Container for the step headers that manages roving tabindex and arrow-key navigation.
 * Renders a `<div>` element with `role="list"`.
 */
export function StepperList(props: StepperListProps): JSX.Element {
  const root = useStepperRootContext()
  const direction = useDirection()

  const composite = createCompositeNavigation<StepperTriggerRegistration>({
    collection: root.triggersCollection,
    orientation: root.orientation,
    direction,
    loop: root.loopFocus,
    manageFocus: () => root.navigationMode() !== 'none',
    defaultActiveIndex: (items) => {
      const activeValue = root.value()
      return items.findIndex((item) => Object.is(item.value(), activeValue) && !item.disabled())
    },
  })

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || untrack(root.navigationMode) === 'none') {
      return
    }
    composite.handleKeyDown(event)
  }

  const contextValue: StepperListContextValue = {
    registerCompositeItem: composite.registerItem,
    getItemTabIndex: composite.getItemTabIndex,
    activeIndex: composite.activeIndex,
    setActiveIndex: composite.setActiveIndex,
    compositeItems: composite.items,
  }

  const state: StepperListState = {
    get orientation() {
      return root.orientation()
    },
    get disabled() {
      return root.disabled()
    },
    get linear() {
      return root.linear()
    },
  }

  const rest = omit(props, 'ref', 'onKeyDown')

  return (
    <StepperListContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        role="list"
        aria-orientation={root.orientation()}
        data-orientation={root.orientation()}
        data-disabled={root.disabled()}
        data-linear={root.linear()}
        {...rest}
        ref={props.ref}
        onKeyDown={
          composeHandlers(props.onKeyDown, handleKeyDown) as ElementPropsOf<'div'>['onKeyDown']
        }
      />
    </StepperListContextProvider>
  )
}

export namespace StepperList {
  export type State = StepperListState
  export type Props = StepperListProps
}
