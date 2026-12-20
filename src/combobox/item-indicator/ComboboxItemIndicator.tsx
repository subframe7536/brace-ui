import type { JSX } from '@solidjs/web'

import { ItemIndicator } from '../../internals/item-indicator'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import { useComboboxItemContext } from '../item/ComboboxItemContext'

export interface ComboboxItemIndicatorState extends Record<string, unknown> {
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface ComboboxItemIndicatorProps extends BaseUIComponentProps<
  'span',
  ComboboxItemIndicatorState
> {
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * Indicates whether the item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxItemIndicator(props: ComboboxItemIndicatorProps): JSX.Element {
  const itemCtx = useComboboxItemContext()

  return <ItemIndicator {...props} selected={itemCtx.selected()} />
}

export namespace ComboboxItemIndicator {
  export type State = ComboboxItemIndicatorState
  export type Props = ComboboxItemIndicatorProps
}
