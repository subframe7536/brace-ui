import type { JSX } from '@solidjs/web'
import { Show, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { createTransitionStatus } from '../../internals/transition-status'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import { useListboxItemContext } from '../item/ListboxItemContext'

export interface ListboxItemIndicatorState extends Record<string, unknown> {
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface ListboxItemIndicatorProps extends BaseUIComponentProps<
  'span',
  ListboxItemIndicatorState
> {
  children?: JSX.Element
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * Indicates whether the listbox item is selected.
 * Renders a `<span>` element.
 */
export function ListboxItemIndicator(props: ListboxItemIndicatorProps): JSX.Element {
  const itemCtx = useListboxItemContext()
  const transition = createTransitionStatus({ open: itemCtx.selected })
  const transitionRef = transition.createElementRef()
  const shouldRender = () => Boolean(props.keepMounted) || transition.mounted()

  const state: ListboxItemIndicatorState = {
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

export namespace ListboxItemIndicator {
  export type Props = ListboxItemIndicatorProps
  export type State = ListboxItemIndicatorState
}
