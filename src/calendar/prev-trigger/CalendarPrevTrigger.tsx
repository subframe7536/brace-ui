import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useCalendarRootContext } from '../root/CalendarRootContext'
import type { CalendarNavigationStep } from '../utils/types'

export interface CalendarPrevTriggerState extends Record<string, unknown> {
  /**
   * Whether backward navigation is disabled.
   */
  disabled: boolean
}

export interface CalendarPrevTriggerProps
  extends BaseUIComponentProps<'button', CalendarPrevTriggerState>, NativeButtonProps {
  /**
   * Navigation step unit (`'auto'`, `'month'`, `'year'`, or `'decade'`).
   * @default 'auto'
   */
  step?: CalendarNavigationStep | undefined
}

/**
 * Button that navigates the calendar backward by one month, page, year, or decade
 * depending on `step` and the active view. Renders a `<button>` element.
 */
export function CalendarPrevTrigger(props: CalendarPrevTriggerProps): JSX.Element {
  const rest = omit(
    props,
    'step',
    'nativeButton',
    'disabled',
    'type',
    'tabindex',
    'onClick',
    'onKeyDown',
    'onKeyUp',
    'render',
    'class',
    'style',
  )

  const root = useCalendarRootContext()
  const step = (): CalendarNavigationStep => props.step ?? 'auto'
  const isDisabled = (): boolean => props.disabled || !root.canNavigatePrev(step())

  const button = createButtonBehavior({
    disabled: isDisabled,
    nativeButton: () => props.nativeButton ?? true,
    tabIndex: () => props.tabindex,
    type: () => props.type,
  })

  const state: CalendarPrevTriggerState = {
    get disabled() {
      return isDisabled()
    },
  }

  return (
    <Render
      {...rest}
      defaultTag="button"
      render={props.render}
      state={state}
      class={props.class}
      style={props.style}
      type={button.type()}
      role={props.role ?? button.role()}
      tabindex={button.tabIndex()}
      disabled={button.disabled()}
      aria-disabled={button.ariaDisabled()}
      aria-label={props['aria-label'] ?? 'Previous'}
      data-disabled={button.dataDisabled()}
      onClick={composeHandlers(props.onClick, (event) => {
        if (button.handleClick(event)) {
          root.navigatePrev(
            step(),
            event,
            event.currentTarget instanceof Element ? event.currentTarget : undefined,
          )
        }
      })}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        button.handleKeyDown(event)
      })}
      onKeyUp={composeHandlers(props.onKeyUp, (event) => {
        button.handleKeyUp(event)
      })}
    />
  )
}

export namespace CalendarPrevTrigger {
  export type State = CalendarPrevTriggerState
  export type Props = CalendarPrevTriggerProps
}
