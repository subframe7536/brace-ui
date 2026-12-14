import { Portal } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Show, createMemo, omit } from 'solid-js'

import { resolvePortalMount } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useSelectContext } from '../root/SelectRootContext'

export interface SelectPortalState extends Record<string, unknown> {}

export interface SelectPortalProps extends BaseUIComponentProps<'div', SelectPortalState> {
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
 */
export function SelectPortal(props: SelectPortalProps): JSX.Element {
  const ctx = useSelectContext()
  const shouldRender = () => Boolean(props.keepMounted) || ctx.mounted() || ctx.forceMounted()
  const rest = omit(props, 'container', 'keepMounted', 'ref')
  const mount = createMemo(() => resolvePortalMount(props.container, ctx.triggerElement()))

  return (
    <Show when={shouldRender()}>
      <Portal mount={mount()}>
        <Render defaultTag="div" {...rest} ref={props.ref} />
      </Portal>
    </Show>
  )
}

export namespace SelectPortal {
  export type Props = SelectPortalProps
  export type State = SelectPortalState
}
