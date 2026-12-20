import type { JSX } from '@solidjs/web'
import { omit, untrack } from 'solid-js'

import { createElementRegistrationRef } from '../../internals/element-ref'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMenuRootContext } from '../root/MenuRootContext'

export interface MenuBackdropState extends Record<string, unknown> {
  /**
   * Whether the menu is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface MenuBackdropProps extends BaseUIComponentProps<'div', MenuBackdropState> {}

/**
 * An overlay displayed beneath the menu popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuBackdrop(props: MenuBackdropProps): JSX.Element {
  const ctx = useMenuRootContext()
  const transitionRef = ctx.transition.createElementRef()
  const [backdropRef] = createElementRegistrationRef<HTMLElement>((node) => {
    const p = untrack(ctx.parent)
    if (p.type === 'context-menu') {
      p.context.setBackdropElement(node)
    }
  })

  const state: MenuBackdropState = {
    get open() {
      return ctx.open()
    },
    get transitionStatus() {
      return ctx.transitionStatus()
    },
  }

  const baseStyle = (): JSX.CSSProperties => ({
    'pointer-events': ctx.openReason() === REASONS.triggerHover ? 'none' : undefined,
    'user-select': 'none',
    '-webkit-user-select': 'none',
  })

  const rest = omit(props, 'ref')

  return (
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
  )
}

export namespace MenuBackdrop {
  export type Props = MenuBackdropProps
  export type State = MenuBackdropState
}
