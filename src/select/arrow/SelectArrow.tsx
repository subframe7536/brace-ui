import type { JSX } from '@solidjs/web'
import { Show, omit } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { Render } from '../../internals/render'
import type { Align, BaseUIComponentProps, Side } from '../../internals/types'
import { useSelectContext } from '../root/SelectRootContext'

export interface SelectArrowState extends Record<string, unknown> {
  open: boolean
  side: Side
  align: Align
  uncentered: boolean
}

export interface SelectArrowProps extends BaseUIComponentProps<'div', SelectArrowState> {}

/**
 * Displays an element positioned against the select popup anchor.
 * Renders a `<div>` element.
 */
export function SelectArrow(props: SelectArrowProps): JSX.Element {
  const ctx = useSelectContext()
  const arrowRef = createElementSetterRef(ctx.setArrowElement)

  const state: SelectArrowState = {
    get open() {
      return ctx.open()
    },
    get side() {
      return ctx.side()
    },
    get align() {
      return ctx.align()
    },
    get uncentered() {
      return false
    },
  }

  const rest = omit(props, 'ref')

  return (
    <Show when={!ctx.alignItemWithTriggerActive()}>
      <Render
        defaultTag="div"
        state={state}
        aria-hidden="true"
        data-open={ctx.open()}
        data-closed={!ctx.open()}
        data-side={ctx.side()}
        data-align={ctx.align()}
        {...rest}
        ref={[props.ref, arrowRef]}
      />
    </Show>
  )
}

export namespace SelectArrow {
  export type Props = SelectArrowProps
  export type State = SelectArrowState
}
