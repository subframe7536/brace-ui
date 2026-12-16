import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import type { ProgressRootState } from '../root/ProgressRoot'
import { useProgressRootContext } from '../root/ProgressRootContext'

export interface ProgressLabelState extends ProgressRootState {}

export interface ProgressLabelProps extends BaseUIComponentProps<'span', ProgressLabelState> {}

/**
 * An accessible label for the progress bar.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function ProgressLabel(props: ProgressLabelProps): JSX.Element {
  const ctx = useProgressRootContext()
  const id = createId(() => props.id, 'progress-label')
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
      state={ctx.state}
      role="presentation"
      {...ctx.dataAttrs}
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

export namespace ProgressLabel {
  export type State = ProgressLabelState
  export type Props = ProgressLabelProps
}
