import type { JSX } from '@solidjs/web'
import { merge, omit, Show } from 'solid-js'

import { Render } from './render'
import { createTransitionStatus } from './transition-status'
import type { TransitionStatus } from './transition-status'
import type { BaseUIComponentProps } from './types'

export interface ItemIndicatorState extends Record<string, unknown> {
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface ItemIndicatorProps extends BaseUIComponentProps<'span', ItemIndicatorState> {
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the owning item is currently selected.
   */
  selected: boolean
}

function MountedItemIndicator(props: ItemIndicatorProps): JSX.Element {
  const transition = createTransitionStatus({ open: () => props.selected })
  const transitionRef = transition.createElementRef()

  const state: ItemIndicatorState = {
    get selected() {
      return props.selected
    },
    get transitionStatus() {
      return transition.transitionStatus()
    },
  }

  const rest = omit(props, 'keepMounted', 'selected', 'ref')
  const merged = merge({ children: '✔️' }, rest)

  return (
    <Render
      defaultTag="span"
      state={state}
      aria-hidden="true"
      data-selected={props.selected}
      data-starting-style={transition.transitionStatus() === 'starting'}
      data-ending-style={transition.transitionStatus() === 'ending'}
      ref={[props.ref, transitionRef]}
      {...merged}
    />
  )
}

/**
 * Shared selection indicator used by `Listbox.ItemIndicator`, `Combobox.ItemIndicator`,
 * and `Select.ItemIndicator`.
 *
 * Mounts the inner transition-tracked element only when selected or `keepMounted` is true,
 * avoiding per-item transition hook overhead on unselected items.
 * @internal
 */
export function ItemIndicator(props: ItemIndicatorProps): JSX.Element {
  return (
    <Show when={Boolean(props.keepMounted) || props.selected}>
      <MountedItemIndicator {...props} />
    </Show>
  )
}
