import { Portal } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, omit } from 'solid-js'

import { resolvePortalMount } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useComboboxRootContext } from '../root/ComboboxRootContext'

import { ComboboxPortalProvider } from './ComboboxPortalContext'

export interface ComboboxPortalState extends Record<string, unknown> {}

export interface ComboboxPortalProps extends BaseUIComponentProps<'div', ComboboxPortalState> {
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
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxPortal(props: ComboboxPortalProps): JSX.Element {
  const ctx = useComboboxRootContext()
  const keepMounted = () => Boolean(props.keepMounted)
  const rest = omit(props, 'container', 'keepMounted', 'ref')
  const mount = createMemo(() =>
    resolvePortalMount(props.container, ctx.triggerElement() ?? ctx.inputElement()),
  )

  createEffect(mount, (target) => {
    ctx.setPortalContainer(target)
    return () => {
      ctx.setPortalContainer(undefined)
    }
  })

  return (
    <Show when={keepMounted() || ctx.mounted() || ctx.forceMounted()}>
      <ComboboxPortalProvider
        value={{
          get keepMounted() {
            return keepMounted()
          },
        }}
      >
        <Portal mount={mount()}>
          <Render defaultTag="div" {...rest} ref={props.ref} />
        </Portal>
      </ComboboxPortalProvider>
    </Show>
  )
}

export namespace ComboboxPortal {
  export type State = ComboboxPortalState
  export type Props = ComboboxPortalProps
}
