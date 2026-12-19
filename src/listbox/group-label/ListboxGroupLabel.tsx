import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE, createId } from '../../internals/utils'
import { useListboxGroupContext } from '../group/ListboxGroupContext'

export interface ListboxGroupLabelState extends Record<string, unknown> {}

export interface ListboxGroupLabelProps extends BaseUIComponentProps<
  'div',
  ListboxGroupLabelState
> {}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 */
export function ListboxGroupLabel(props: ListboxGroupLabelProps): JSX.Element {
  const groupCtx = useListboxGroupContext()
  const [labelEl, setLabelEl] = createSignal<HTMLDivElement | null>(null, { ownedWrite: true })
  const resolvedId = createId(() => props.id, 'brace-ui-listbox-group-label')

  registerRenderedId({
    element: labelEl,
    fallbackId: resolvedId,
    render: () => props.render,
    getCurrentId: groupCtx.labelId,
    setCurrentId: groupCtx.setLabelId,
  })

  const rest = omit(props, 'id', 'ref')

  return (
    <Render
      defaultTag="div"
      state={EMPTY_STATE}
      id={resolvedId()}
      aria-hidden="true"
      ref={[props.ref, (el: HTMLDivElement) => setLabelEl(el)]}
      {...rest}
    />
  )
}

export namespace ListboxGroupLabel {
  export type State = ListboxGroupLabelState
  export type Props = ListboxGroupLabelProps
}
