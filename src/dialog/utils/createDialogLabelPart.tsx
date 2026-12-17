import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useDialogContext } from '../root/DialogRootContext'
import type { DialogContextValue } from '../root/DialogRootContext'

/**
 * Shared implementation for `<Dialog.Title>` and `<Dialog.Description>`.
 * @internal
 */
export function renderDialogLabelPart<
  Tag extends 'h2' | 'p',
  State extends Record<string, unknown>,
>(options: {
  defaultTag: Tag
  idPrefix: string
  getContextId: (ctx: DialogContextValue<any>) => Accessor<string | undefined>
  setContextId: (ctx: DialogContextValue<any>, value: string | undefined) => void
  props: BaseUIComponentProps<Tag, State>
}): JSX.Element {
  const ctx = useDialogContext()
  const { props } = options
  const id = createId(() => props.id, options.idPrefix)
  const [el, setEl] = createSignal<HTMLElement>()

  registerRenderedId({
    element: el,
    fallbackId: id,
    render: () => props.render,
    getCurrentId: options.getContextId(ctx),
    setCurrentId: (value) => options.setContextId(ctx, value),
  })

  const rest = omit(props as BaseUIComponentProps<'h2', State>, 'id', 'ref')

  return (
    <Render
      defaultTag={options.defaultTag as 'h2'}
      {...(rest as Record<string, unknown>)}
      id={id()}
      ref={[props.ref as JSX.Ref<HTMLHeadingElement>, (node) => setEl(node)]}
    />
  )
}
