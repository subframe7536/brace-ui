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
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * Mounted indicator body. Rendered only when the parent item is selected or
 * `keepMounted` is true, matching Base UI's split to avoid per-item transition
 * hook overhead on unselected items.
 */
function MountedListboxItemIndicator(props: ListboxItemIndicatorProps): JSX.Element {
  const itemCtx = useListboxItemContext()
  const transition = createTransitionStatus({ open: itemCtx.selected })
  const transitionRef = transition.createElementRef()

  const state: ListboxItemIndicatorState = {
    get selected() {
      return itemCtx.selected()
    },
    get transitionStatus() {
      return transition.transitionStatus()
    },
  }

  const rest = omit(props, 'keepMounted', 'children', 'ref')

  // Mirrors Base UI's right-hand prop override: only truly omitted `children` falls back to '✔️'.
  const resolvedChildren = (): JSX.Element => {
    if ('children' in props) {
      return props.children
    }
    return '✔️'
  }

  return (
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
      {resolvedChildren()}
    </Render>
  )
}

/**
 * Indicates whether the listbox item is selected.
 * Renders a `<span>` element.
 */
export function ListboxItemIndicator(props: ListboxItemIndicatorProps): JSX.Element {
  const itemCtx = useListboxItemContext()
  // Conditionally mount so unselected items skip transition hooks and unmount immediately unless kept mounted.
  const shouldRender = () => Boolean(props.keepMounted) || itemCtx.selected()

  return (
    <Show when={shouldRender()}>
      <MountedListboxItemIndicator {...props} />
    </Show>
  )
}

export namespace ListboxItemIndicator {
  export type Props = ListboxItemIndicatorProps
  export type State = ListboxItemIndicatorState
}
