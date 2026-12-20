import type { JSX } from '@solidjs/web'

import { ItemIndicator } from '../../internals/item-indicator'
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
 * Indicates whether the listbox item is selected.
 * Renders a `<span>` element.
 */
export function ListboxItemIndicator(props: ListboxItemIndicatorProps): JSX.Element {
  const itemCtx = useListboxItemContext()

  return <ItemIndicator {...props} selected={itemCtx.selected()} />
}

export namespace ListboxItemIndicator {
  export type Props = ListboxItemIndicatorProps
  export type State = ListboxItemIndicatorState
}
