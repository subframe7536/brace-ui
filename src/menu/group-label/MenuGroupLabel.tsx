import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useMenuGroupContext } from '../group/MenuGroupContext'

export interface MenuGroupLabelState extends Record<string, unknown> {}

export interface MenuGroupLabelProps extends BaseUIComponentProps<'div', MenuGroupLabelState> {}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuGroupLabel(props: MenuGroupLabelProps): JSX.Element {
  const groupCtx = useMenuGroupContext()
  const id = createId(() => props.id, 'menu-group-label')
  const [el, setEl] = createSignal<HTMLElement | null>(null)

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
      id={id()}
      aria-hidden="true"
      {...rest}
      ref={[props.ref, (node) => setEl(node as HTMLElement)]}
    />
  )
}

export namespace MenuGroupLabel {
  export type Props = MenuGroupLabelProps
  export type State = MenuGroupLabelState
}
