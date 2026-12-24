import { Portal } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit } from 'solid-js'

import { resolvePortalMount } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId, VISUALLY_HIDDEN_STYLE } from '../../internals/utils'
import { useMenuRootContext } from '../root/MenuRootContext'

import { MenuPortalProvider } from './MenuPortalContext'

export interface MenuPortalState extends Record<string, unknown> {}

export interface MenuPortalProps extends BaseUIComponentProps<'div', MenuPortalState> {
  /**
   * A parent element to render the portal element into.
   */
  container?: Element | ShadowRoot | null | undefined
  /**
   * Whether to keep the portal mounted in the DOM while the popup is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuPortal(props: MenuPortalProps): JSX.Element {
  const ctx = useMenuRootContext()
  const keepMounted = () => Boolean(props.keepMounted)
  const shouldRender = () => keepMounted() || ctx.mounted()
  const rest = omit(props, 'container', 'keepMounted', 'ref', 'id')
  const id = createId(() => props.id, 'menu-portal')
  const [portal, setPortal] = createSignal<HTMLElement>()
  const [ownedId, setOwnedId] = createSignal<string>()
  createEffect(
    () => (shouldRender() ? portal() : undefined),
    (node) => {
      if (!node) {
        setOwnedId(undefined)
        return
      }
      const sync = () => setOwnedId(node.id || undefined)
      sync()
      const observer = new MutationObserver(sync)
      observer.observe(node, { attributes: true, attributeFilter: ['id'] })
      return () => observer.disconnect()
    },
  )
  // The hidden `aria-owns` owner needs `group` only under role-constrained parents.
  const portalOwnerRole = () => {
    const type = ctx.parent().type
    return type === 'menu' || type === 'menubar' ? 'group' : undefined
  }
  const mount = createMemo(() => resolvePortalMount(props.container, ctx.triggerElement()))

  createEffect(mount, (target) => {
    ctx.setPortalContainer(target)
    return () => {
      ctx.setPortalContainer(undefined)
    }
  })

  return (
    <Show when={shouldRender()}>
      <MenuPortalProvider value={{ keepMounted }}>
        <Show when={ctx.open() && ownedId()}>
          <span role={portalOwnerRole()} aria-owns={ownedId()} style={VISUALLY_HIDDEN_STYLE} />
        </Show>
        <Portal mount={mount()}>
          <Render
            defaultTag="div"
            id={id()}
            {...rest}
            ref={[props.ref, (node) => setPortal(node)]}
          />
        </Portal>
      </MenuPortalProvider>
    </Show>
  )
}

export namespace MenuPortal {
  export type State = MenuPortalState
  export type Props = MenuPortalProps
}
