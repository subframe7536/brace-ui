import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { usePopoverContext } from '../root/PopoverRootContext'

export interface PopoverTitleState extends Record<string, unknown> {}

export interface PopoverTitleProps extends BaseUIComponentProps<'h2', PopoverTitleState> {}

/**
 * A heading that labels the popover.
 * Renders an `<h2>` element.
 */
export function PopoverTitle(props: PopoverTitleProps): JSX.Element {
  const ctx = usePopoverContext()
  const id = createId(() => props.id, 'popover-title')
  const [el, setEl] = createSignal<HTMLElement>()

  registerRenderedId({
    element: el,
    fallbackId: id,
    render: () => props.render,
    getCurrentId: ctx.titleId,
    setCurrentId: ctx.setTitleId,
  })

  const rest = omit(props, 'id', 'ref')

  return <Render defaultTag="h2" {...rest} id={id()} ref={[props.ref, (node) => setEl(node)]} />
}

export namespace PopoverTitle {
  export type Props = PopoverTitleProps
  export type State = PopoverTitleState
}
