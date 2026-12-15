import type { JSX } from '@solidjs/web'
import { Show, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { createTransitionStatus } from '../../internals/transition-status'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import { useSelectItemContext } from '../root/SelectRootContext'

export interface SelectItemIndicatorState extends Record<string, unknown> {
  selected: boolean
  transitionStatus: TransitionStatus
}

export interface SelectItemIndicatorProps extends BaseUIComponentProps<
  'span',
  SelectItemIndicatorState
> {
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * Indicates whether the select item is selected.
 * Renders a `<span>` element.
 */
export function SelectItemIndicator(props: SelectItemIndicatorProps): JSX.Element {
  const itemCtx = useSelectItemContext()
  const transition = createTransitionStatus({ open: itemCtx.selected })
  const transitionRef = transition.createElementRef()
  const shouldRender = () => Boolean(props.keepMounted) || transition.mounted()

  const state: SelectItemIndicatorState = {
    get selected() {
      return itemCtx.selected()
    },
    get transitionStatus() {
      return transition.transitionStatus()
    },
  }

  const rest = omit(props, 'keepMounted', 'children', 'ref')

  return (
    <Show when={shouldRender()}>
      <Render
        defaultTag="span"
        state={state}
        aria-hidden="true"
        data-selected={itemCtx.selected()}
        data-starting-style={transition.transitionStatus() === 'starting'}
        data-ending-style={transition.transitionStatus() === 'ending'}
        ref={[props.ref, transitionRef]}
        {...rest}
      >
        {props.children ?? '✓'}
      </Render>
    </Show>
  )
}

export namespace SelectItemIndicator {
  export type Props = SelectItemIndicatorProps
  export type State = SelectItemIndicatorState
}
