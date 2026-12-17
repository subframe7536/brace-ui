import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useFieldsetRootContext } from '../root/FieldsetRootContext'

export interface FieldsetLegendState extends Record<string, unknown> {
  /**
   * Whether the parent fieldset is disabled.
   */
  disabled: boolean
}

export interface FieldsetLegendProps extends BaseUIComponentProps<'div', FieldsetLegendState> {}

/**
 * An accessible label that is automatically associated with the fieldset.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Fieldset](https://base-ui.com/react/components/fieldset)
 */
export function FieldsetLegend(props: FieldsetLegendProps): JSX.Element {
  const { setLegendId, legendId, disabled } = useFieldsetRootContext(false)
  const id = createId(() => props.id, 'fieldset-legend')
  const [el, setEl] = createSignal<HTMLElement>()

  registerRenderedId({
    element: el,
    fallbackId: id,
    render: () => props.render,
    getCurrentId: legendId,
    setCurrentId: setLegendId,
  })

  const state: FieldsetLegendState = {
    get disabled() {
      return disabled()
    },
  }

  const rest = omit(props, 'id', 'ref')

  return (
    <Render
      defaultTag="div"
      state={state}
      data-disabled={disabled()}
      {...rest}
      id={id()}
      ref={[
        props.ref,
        (node) => {
          setEl(node)
        },
      ]}
    />
  )
}

export namespace FieldsetLegend {
  export type State = FieldsetLegendState
  export type Props = FieldsetLegendProps
}
