import type { JSX } from '@solidjs/web'
import { createMemo, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf, NativeButtonProps } from '../../internals/types'
import type { StepperRootOrientation } from '../root/StepperRoot'
import { useStepperRootContext } from '../root/StepperRootContext'
import type { StepperItemRegistration } from '../root/StepperRootContext'

export interface StepperPreviousState extends Record<string, unknown> {
  /**
   * Whether the button is disabled (including when already at the first enabled step).
   */
  disabled: boolean
  /**
   * The component orientation.
   */
  orientation: StepperRootOrientation
}

export interface StepperPreviousProps
  extends NativeButtonProps, BaseUIComponentProps<'button', StepperPreviousState> {
  /**
   * Whether the button should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * A button that navigates to the previous enabled step.
 * Automatically disabled when already on the first enabled step or when the stepper is disabled.
 * Renders a `<button>` element.
 */
export function StepperPrevious(props: StepperPreviousProps): JSX.Element {
  const root = useStepperRootContext()

  const prevItem = createMemo<StepperItemRegistration | undefined>(() => {
    const items = root.items()
    const currentIdx = root.activeIndex()
    if (currentIdx <= 0) {
      return undefined
    }
    for (let i = currentIdx - 1; i >= 0; i -= 1) {
      const candidate = items[i]
      if (candidate && !candidate.disabled()) {
        return candidate
      }
    }
    return undefined
  })

  const disabled = (): boolean => props.disabled || root.disabled() || prevItem() === undefined
  const nativeButton = (): boolean => props.nativeButton ?? true

  const button = createButtonBehavior({
    disabled,
    nativeButton,
    tabIndex: () => props.tabindex,
    type: () => props.type,
  })

  const handleClick = (event: MouseEvent): void => {
    button.handleClick(event, (ev) => {
      const target = untrack(prevItem)
      if (!target) {
        return
      }
      const trigger = ev.currentTarget instanceof Element ? ev.currentTarget : undefined
      root.requestValueChange(
        untrack(target.value),
        createChangeEventDetails(REASONS.triggerPress, ev, trigger),
      )
    })
  }

  const state: StepperPreviousState = {
    get disabled() {
      return disabled()
    },
    get orientation() {
      return root.orientation()
    },
  }

  const rest = omit(
    props,
    'disabled',
    'nativeButton',
    'type',
    'tabindex',
    'ref',
    'onClick',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      type={button.type()}
      role={button.role()}
      disabled={button.disabled()}
      aria-disabled={button.ariaDisabled()}
      tabindex={button.tabIndex()}
      data-disabled={button.dataDisabled()}
      data-orientation={root.orientation()}
      {...rest}
      ref={props.ref}
      onClick={composeHandlers(props.onClick, handleClick) as ElementPropsOf<'button'>['onClick']}
      onKeyDown={
        composeHandlers(
          props.onKeyDown,
          button.handleKeyDown,
        ) as ElementPropsOf<'button'>['onKeyDown']
      }
      onKeyUp={
        composeHandlers(props.onKeyUp, button.handleKeyUp) as ElementPropsOf<'button'>['onKeyUp']
      }
    />
  )
}

export namespace StepperPrevious {
  export type State = StepperPreviousState
  export type Props = StepperPreviousProps
}
