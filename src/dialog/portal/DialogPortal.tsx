import { Portal, isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit } from 'solid-js'

import { resolvePortalMount } from '../../internals/overlay/dom'
import { InternalBackdrop } from '../../internals/overlay/internal-backdrop'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDialogContext } from '../root/DialogRootContext'

import { DialogPortalProvider, useDialogPortalContext } from './DialogPortalContext'

export interface DialogPortalState extends Record<string, unknown> {}

export interface DialogPortalProps extends BaseUIComponentProps<'div', DialogPortalState> {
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
export function DialogPortal(props: DialogPortalProps): JSX.Element {
  const ctx = useDialogContext()
  const parentPortal = useDialogPortalContext(true)
  const keepMounted = () => Boolean(props.keepMounted)
  const shouldRender = () => keepMounted() || ctx.mounted()
  const rest = omit(props, 'container', 'keepMounted', 'ref', 'children')
  const [portalNode, setPortalNode] = createSignal<HTMLElement | undefined>(undefined)

  const inheritsParentPortal = () => props.container === undefined && Boolean(parentPortal)
  const parentPortalNode = () => (inheritsParentPortal() ? parentPortal?.portalNode?.() : undefined)
  const parentPortalDocument = () =>
    inheritsParentPortal() ? parentPortal?.portalDocument?.() : undefined

  const canRenderPortal = () =>
    shouldRender() && (!inheritsParentPortal() || Boolean(parentPortalNode()))

  const mount = createMemo<Element | ShadowRoot | undefined>(() => {
    if (props.container) {
      return props.container
    }
    const inheritedNode = parentPortalNode()
    if (inheritedNode) {
      return inheritedNode
    }
    return resolvePortalMount(props.container, ctx.triggerElement())
  })

  // Propagate the reactive physical destination document through DialogPortalContext so inferred
  // nested children rebind scroll lock, ARIA, Escape, and overlay-stack state even if Solid keeps
  // the same wrapper/popup DOM object across parent iframe migrations (A -> B -> A) or when the
  // outer portal clears back to the default host body mount (mount() === undefined).
  const portalDocument = createMemo<Document | undefined>(() => {
    if (!canRenderPortal()) {
      return undefined
    }
    if (props.container) {
      return props.container.ownerDocument ?? undefined
    }
    const inheritedDoc = parentPortalDocument()
    if (inheritedDoc) {
      return inheritedDoc
    }
    return (
      mount()?.ownerDocument ??
      ctx.triggerElement()?.ownerDocument ??
      (!isServer && typeof document !== 'undefined' ? document : undefined)
    )
  })
  const resolvedPortalNode = () => (canRenderPortal() ? portalNode() : undefined)

  createEffect(
    () => undefined,
    () => ctx.registerPortalDocument?.(portalDocument),
  )

  return (
    <Show when={canRenderPortal()}>
      <DialogPortalProvider
        value={{
          get keepMounted() {
            return keepMounted()
          },
          portalNode: resolvedPortalNode,
          portalDocument,
        }}
      >
        <Portal mount={mount()}>
          <Render
            defaultTag="div"
            {...rest}
            ref={[props.ref, (node: HTMLElement) => setPortalNode(node)]}
          >
            <Show when={ctx.mounted() && ctx.modal() === true}>
              <InternalBackdrop inert={!ctx.open()} />
            </Show>
            {props.children}
          </Render>
        </Portal>
      </DialogPortalProvider>
    </Show>
  )
}

export namespace DialogPortal {
  export type State = DialogPortalState
  export type Props = DialogPortalProps
}
