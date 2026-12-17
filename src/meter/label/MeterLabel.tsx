import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import type { MeterRootState } from '../root/MeterRoot'
import { useMeterRootContext } from '../root/MeterRootContext'

export interface MeterLabelState extends MeterRootState {}

export interface MeterLabelProps extends BaseUIComponentProps<'span', MeterLabelState> {}

/**
 * An accessible label for the meter.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export function MeterLabel(props: MeterLabelProps): JSX.Element {
  const ctx = useMeterRootContext()
  const id = createId(() => props.id, 'meter-label')
  const [el, setEl] = createSignal<HTMLElement>()

  registerRenderedId({
    element: el,
    fallbackId: id,
    render: () => props.render,
    getCurrentId: ctx.labelId,
    setCurrentId: ctx.setLabelId,
  })

  const rest = omit(props, 'id', 'ref')

  return (
    <Render
      defaultTag="span"
      role="presentation"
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

export namespace MeterLabel {
  export type State = MeterLabelState
  export type Props = MeterLabelProps
}
