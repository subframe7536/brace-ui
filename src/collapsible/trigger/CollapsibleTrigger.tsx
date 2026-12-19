import type { JSX } from '@solidjs/web'
import { omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import type { CollapsibleRootState } from '../root/CollapsibleRoot'
import { useCollapsibleRootContext } from '../root/CollapsibleRootContext'

export interface CollapsibleTriggerState extends CollapsibleRootState {}

export interface CollapsibleTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CollapsibleTriggerState> {}

/**
 * A button that opens and closes the collapsible panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Collapsible](https://base-ui.com/react/components/collapsible)
 */
export function CollapsibleTrigger(props: CollapsibleTriggerProps): JSX.Element {
  const context = useCollapsibleRootContext()

  const disabled = (): boolean => Boolean(props.disabled || context.disabled())
  const isNativeButton = (): boolean => props.nativeButton ?? true

  const button = createButtonBehavior({
    disabled,
    nativeButton: isNativeButton,
    tabIndex: () => props.tabindex,
    type: () => props.type,
  })

  const state: CollapsibleTriggerState = mergeGetterState(context.state, {
    get disabled() {
      return disabled()
    },
  })

  const rest = omit(
    props,
    'disabled',
    'nativeButton',
    'tabindex',
    'type',
    'onClick',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      type={button.type()}
      disabled={button.disabled()}
      role={button.role()}
      tabindex={button.tabIndex()}
      aria-disabled={button.ariaDisabled()}
      aria-controls={context.open() || context.panelMounted() ? context.panelId() : undefined}
      aria-expanded={context.open() ? 'true' : 'false'}
      data-panel-open={context.open()}
      data-disabled={button.dataDisabled()}
      data-starting-style={context.transitionStatus() === 'starting'}
      data-ending-style={context.transitionStatus() === 'ending'}
      {...rest}
      onClick={(event) => {
        if (untrack(disabled)) {
          event.preventDefault()
          return
        }
        invokeHandlers(event, props.onClick, (e) => {
          button.handleClick(e, (ev) => context.handleTrigger(ev))
        })
      }}
      onKeyDown={(event) => {
        if (untrack(disabled)) {
          button.handleKeyDown(event)
          return
        }
        invokeHandlers(event, props.onKeyDown, button.handleKeyDown)
      }}
      onKeyUp={(event) => {
        if (untrack(disabled)) {
          button.handleKeyUp(event)
          return
        }
        invokeHandlers(event, props.onKeyUp, button.handleKeyUp)
      }}
    />
  )
}

export namespace CollapsibleTrigger {
  export type State = CollapsibleTriggerState
  export type Props = CollapsibleTriggerProps
}
