import type { JSX } from '@solidjs/web'
import { createSignal, omit, untrack } from 'solid-js'

import { invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'
import { useListboxRootContext } from '../root/ListboxRootContext'
import { focusElementWithVisible } from '../utils/dom'

export interface ListboxLabelState extends Record<string, unknown> {}

export type ListboxLabelProps = Omit<BaseUIComponentProps<'div', ListboxLabelState>, 'id'>

/**
 * An accessible label that is automatically associated with the listbox.
 * Renders a `<div>` element.
 */
export function ListboxLabel(props: ListboxLabelProps): JSX.Element {
  const ctx = useListboxRootContext()
  const [labelEl, setLabelEl] = createSignal<HTMLDivElement | null>(null, { ownedWrite: true })

  const defaultLabelId = () => `${ctx.id()}-label`

  registerRenderedId({
    element: labelEl,
    fallbackId: defaultLabelId,
    render: () => props.render,
    getCurrentId: ctx.labelId,
    setCurrentId: ctx.setLabelId,
  })

  const rest = omit(
    props as ListboxLabelProps & { id?: unknown },
    'id',
    'ref',
    'onClick',
    'onMouseDown',
  )

  return (
    <Render
      defaultTag="div"
      state={EMPTY_STATE}
      id={defaultLabelId()}
      ref={[props.ref, (el: HTMLDivElement) => setLabelEl(el)]}
      onMouseDown={(event) => {
        invokeHandlers(event, props.onMouseDown, (e) => {
          const target = e.target as HTMLElement | null
          if (target?.closest('button, input, select, textarea')) {
            return
          }
          if (!e.defaultPrevented && e.detail > 1) {
            e.preventDefault()
          }
        })
      }}
      onClick={(event) => {
        invokeHandlers(event, props.onClick, () => {
          const listElement = untrack(ctx.listElement)
          if (listElement && !untrack(ctx.disabled)) {
            focusElementWithVisible(listElement)
          }
        })
      }}
      {...rest}
    />
  )
}

export namespace ListboxLabel {
  export type State = ListboxLabelState
  export type Props = ListboxLabelProps
}
