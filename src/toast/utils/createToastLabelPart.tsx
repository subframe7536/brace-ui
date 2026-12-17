import type { JSX } from '@solidjs/web'
import { Show, createSignal, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useToastRootContext } from '../root/ToastRootContext'
import type { ToastRootContextValue } from '../root/ToastRootContext'

import { isRenderableNode } from './isRenderableNode'

/**
 * Shared implementation for `<Toast.Title>` and `<Toast.Description>`.
 * @internal
 */
export function renderToastLabelPart<
  Tag extends 'h2' | 'p',
  State extends Record<string, unknown> & { type: string | undefined },
>(options: {
  defaultTag: Tag
  idPrefix: string
  getDefaultContent: (ctx: ToastRootContextValue) => JSX.Element | undefined
  getContextId: (ctx: ToastRootContextValue) => Accessor<string | undefined>
  setContextId: (ctx: ToastRootContextValue, value: string | undefined) => void
  props: BaseUIComponentProps<Tag, State>
}): JSX.Element {
  const rootCtx = useToastRootContext()
  const { props } = options
  const id = createId(() => props.id, options.idPrefix)
  const [el, setEl] = createSignal<HTMLElement | null>(null)

  const resolvedChildren = () => props.children ?? options.getDefaultContent(rootCtx)
  const shouldRender = () => isRenderableNode(resolvedChildren())

  registerRenderedId({
    active: shouldRender,
    element: el,
    fallbackId: id,
    render: () => props.render,
    getCurrentId: options.getContextId(rootCtx),
    setCurrentId: (value) => options.setContextId(rootCtx, value),
  })

  const state = {
    get type() {
      return rootCtx.toast().type
    },
  } as State

  const rest = omit(props as BaseUIComponentProps<'h2', State>, 'id', 'children', 'ref')

  return (
    <Show when={shouldRender()}>
      <Render
        defaultTag={options.defaultTag as 'h2'}
        state={state}
        data-type={rootCtx.toast().type}
        {...(rest as Record<string, unknown>)}
        id={id()}
        ref={[props.ref as JSX.Ref<HTMLHeadingElement>, (node) => setEl(node as HTMLElement)]}
      >
        {resolvedChildren()}
      </Render>
    </Show>
  )
}
