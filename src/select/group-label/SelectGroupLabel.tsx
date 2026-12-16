import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useSelectGroupContext } from '../root/SelectRootContext'

export interface SelectGroupLabelState extends Record<string, unknown> {}

export interface SelectGroupLabelProps extends BaseUIComponentProps<'div', SelectGroupLabelState> {}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 */
export function SelectGroupLabel(props: SelectGroupLabelProps): JSX.Element {
  const groupCtx = useSelectGroupContext()
  const id = createId(() => props.id, 'select-group-label')
  const [el, setEl] = createSignal<HTMLElement>()

  registerRenderedId({
    element: el,
    fallbackId: id,
    render: () => props.render,
    getCurrentId: groupCtx.labelId,
    setCurrentId: groupCtx.setLabelId,
  })

  const rest = omit(props, 'id', 'ref')

  return (
    <Render
      defaultTag="div"
      role="presentation"
      aria-hidden={props['aria-hidden'] ?? 'true'}
      {...rest}
      id={id()}
      ref={[props.ref, (node) => setEl(node)]}
    />
  )
}

export namespace SelectGroupLabel {
  export type Props = SelectGroupLabelProps
  export type State = SelectGroupLabelState
}
