import type { JSX } from '@solidjs/web'
import { Show, omit } from 'solid-js'

import { useDialogContext } from '../../dialog/root/DialogRootContext'
import { createElementSetterRef } from '../../internals/element-ref'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import * as DrawerPopupCssVars from '../popup/DrawerPopupCssVars'

import * as DrawerBackdropCssVars from './DrawerBackdropCssVars'

export interface DrawerBackdropState extends Record<string, unknown> {
  /**
   * Whether the drawer is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface DrawerBackdropProps extends BaseUIComponentProps<'div', DrawerBackdropState> {
  /**
   * Whether the backdrop is forced to render even when nested.
   * @default false
   */
  forceRender?: boolean | undefined
}

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerBackdrop(props: DrawerBackdropProps): JSX.Element {
  const ctx = useDialogContext()
  const transitionRef = ctx.transition.createElementRef()
  const backdropRef = createElementSetterRef(ctx.setBackdropElement)

  const shouldRender = () => Boolean(props.forceRender) || !ctx.nested()

  const state: DrawerBackdropState = {
    get open() {
      return ctx.open()
    },
    get transitionStatus() {
      return ctx.transitionStatus()
    },
  }

  const rest = omit(props, 'forceRender', 'ref')

  const baseStyle = (): JSX.CSSProperties => ({
    'pointer-events': !ctx.open() ? 'none' : undefined,
    'user-select': 'none',
    '-webkit-user-select': 'none',
    [DrawerBackdropCssVars.swipeProgress]: '0',
    [DrawerPopupCssVars.swipeStrength]: '1',
  })

  return (
    <Show when={shouldRender()}>
      <Render
        defaultTag="div"
        state={state}
        role="presentation"
        hidden={!ctx.mounted() ? true : undefined}
        {...ctx.transition.dataAttrs}
        {...rest}
        ref={[props.ref, transitionRef, backdropRef]}
        baseStyle={baseStyle()}
      />
    </Show>
  )
}

export namespace DrawerBackdrop {
  export type Props = DrawerBackdropProps
  export type State = DrawerBackdropState
}
