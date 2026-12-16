import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { createButtonBehavior } from '../internals/button-behavior'
import { ensureBaseUIEvent, invokeHandlers } from '../internals/events'
import { Render } from '../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../internals/types'
import { callHandler } from '../internals/utils'

export interface ButtonState extends Record<string, unknown> {
  /**
   * Whether the button should ignore user interaction.
   */
  disabled: boolean
}

export interface ButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ButtonState> {
  /**
   * Whether the button should be focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
}

/**
 * A button component that can be used to trigger actions.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Button](https://base-ui.com/react/components/button)
 */
export function Button(props: ButtonProps): JSX.Element {
  const disabled = () => Boolean(props.disabled)
  const focusableWhenDisabled = () => Boolean(props.focusableWhenDisabled)
  const isNativeButton = () => props.nativeButton ?? true
  const [buttonElement, setButtonElement] = createSignal<HTMLElement | null>(null)

  const behavior = createButtonBehavior({
    disabled,
    focusableWhenDisabled,
    nativeButton: isNativeButton,
    element: buttonElement,
    tabIndex: () => props.tabindex,
    type: () => props.type,
  })

  const state: ButtonState = {
    get disabled() {
      return disabled()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'focusableWhenDisabled',
    'type',
    'ref',
    'tabindex',
    'onClick',
    'onMouseDown',
    'onPointerDown',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      type={behavior.type()}
      role={behavior.role()}
      disabled={behavior.disabled()}
      aria-disabled={behavior.ariaDisabled()}
      data-disabled={behavior.dataDisabled()}
      tabindex={behavior.tabIndex()}
      {...rest}
      ref={[props.ref, (el) => setButtonElement(el as HTMLElement)]}
      onClick={(event) => {
        // oxlint-disable-next-line subf/solid-reactivity -- callback runs inside an event handler, not during render
        behavior.handleClick(event, (ev) => {
          if (props.onClick) {
            callHandler(ensureBaseUIEvent(ev), props.onClick)
          }
        })
      }}
      onMouseDown={(event) => {
        if (disabled()) {
          return
        }
        if (props.onMouseDown) {
          callHandler(ensureBaseUIEvent(event), props.onMouseDown)
        }
      }}
      onPointerDown={(event) => {
        if (disabled()) {
          event.preventDefault()
          return
        }
        if (props.onPointerDown) {
          callHandler(ensureBaseUIEvent(event), props.onPointerDown)
        }
      }}
      onKeyDown={(event) => {
        if (disabled()) {
          behavior.handleKeyDown(event)
          return
        }
        invokeHandlers(event, props.onKeyDown, behavior.handleKeyDown)
      }}
      onKeyUp={(event) => {
        if (disabled()) {
          return
        }
        invokeHandlers(event, props.onKeyUp, behavior.handleKeyUp)
      }}
    />
  )
}

export namespace Button {
  export type State = ButtonState
  export type Props = ButtonProps
}
