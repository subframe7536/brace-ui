import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useComboboxGroupContext } from '../group/ComboboxGroupContext'

export interface ComboboxGroupLabelState extends Record<string, unknown> {}

export interface ComboboxGroupLabelProps extends BaseUIComponentProps<
  'div',
  ComboboxGroupLabelState
> {}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxGroupLabel(props: ComboboxGroupLabelProps): JSX.Element {
  const groupCtx = useComboboxGroupContext()
  const id = createId(() => props.id, 'combobox-group-label')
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
      role="presentation"
      {...rest}
      ref={[props.ref, (node) => setEl(node as HTMLElement)]}
    />
  )
}

export namespace ComboboxGroupLabel {
  export type State = ComboboxGroupLabelState
  export type Props = ComboboxGroupLabelProps
}
