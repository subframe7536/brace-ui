import type { JSX } from '@solidjs/web'
import { Show, createMemo, omit } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { callHandler } from '../../internals/utils'
import { useToastRootContext } from '../root/ToastRootContext'
import { isRenderableNode } from '../utils/isRenderableNode'

export interface ToastActionState extends Record<string, unknown> {
  /**
   * The type of the toast.
   */
  type: string | undefined
}

export interface ToastActionProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ToastActionState> {}

/**
 * Performs an action when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastAction(props: ToastActionProps): JSX.Element {
  const rootCtx = useToastRootContext()

  const actionProps = () => rootCtx.toast().actionProps
  const computedChildren = createMemo(() => actionProps()?.children ?? props.children)
  const shouldRender = () => isRenderableNode(computedChildren())

  const isNativeButton = () => props.nativeButton ?? true
  const isDisabled = () => Boolean(props.disabled ?? actionProps()?.disabled)

  const button = createButtonBehavior({
    disabled: isDisabled,
    nativeButton: isNativeButton,
    tabIndex: () => props.tabindex ?? actionProps()?.tabindex,
    type: () => props.type ?? actionProps()?.type,
  })

  const state: ToastActionState = {
    get type() {
      return rootCtx.toast().type
    },
  }

  const rest = omit(
    props,
    'disabled',
    'nativeButton',
    'children',
    'ref',
    'type',
    'tabindex',
    'style',
    'onClick',
    'onKeyDown',
    'onKeyUp',
  )

  const mergedActionRest = () => {
    const ap = actionProps()
    if (!ap) {
      return undefined
    }
    const {
      children: _c,
      disabled: _d,
      type: _t,
      tabindex: _ti,
      style: _s,
      onClick: _oc,
      onKeyDown: _okd,
      onKeyUp: _oku,
      ...otherActionProps
    } = ap
    return otherActionProps
  }

  return (
    <Show when={shouldRender()}>
      <Render
        defaultTag="button"
        state={state}
        data-type={rootCtx.toast().type}
        {...rest}
        {...mergedActionRest()}
        style={actionProps()?.style || props.style}
        type={button.type()}
        disabled={button.disabled()}
        aria-disabled={button.ariaDisabled()}
        data-disabled={button.dataDisabled()}
        role={button.role()}
        tabindex={button.tabIndex()}
        ref={props.ref}
        onClick={composeHandlers(props.onClick, (event) => {
          button.handleClick(event, (ev) => {
            const actionOnClick = actionProps()?.onClick
            if (actionOnClick) {
              callHandler(ev, actionOnClick)
            }
          })
        })}
        onKeyDown={composeHandlers(props.onKeyDown, (event) => {
          const actionOnKeyDown = actionProps()?.onKeyDown
          if (actionOnKeyDown) {
            callHandler(event, actionOnKeyDown)
          }
          button.handleKeyDown(event)
        })}
        onKeyUp={composeHandlers(props.onKeyUp, (event) => {
          const actionOnKeyUp = actionProps()?.onKeyUp
          if (actionOnKeyUp) {
            callHandler(event, actionOnKeyUp)
          }
          button.handleKeyUp(event)
        })}
      >
        {computedChildren()}
      </Render>
    </Show>
  )
}

export namespace ToastAction {
  export type State = ToastActionState
  export type Props = ToastActionProps
}
