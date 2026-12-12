import type { JSX } from '@solidjs/web'

import { ComboboxItem } from '../../combobox/item/ComboboxItem'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

export interface AutocompleteItemState extends Record<string, unknown> {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
}

export interface AutocompleteItemProps
  extends NativeButtonProps, BaseUIComponentProps<'div', AutocompleteItemState> {
  /**
   * The index of the item in the list. Improves performance when specified.
   */
  index?: number | undefined
  /**
   * A unique value that identifies this item.
   * @default null
   */
  value?: any
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * An individual item in the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
const BaseAutocompleteItem = ComboboxItem as (props: AutocompleteItemProps) => JSX.Element

export function AutocompleteItem(props: AutocompleteItemProps): JSX.Element {
  return BaseAutocompleteItem(props)
}

export namespace AutocompleteItem {
  export type State = AutocompleteItemState
  export type Props = AutocompleteItemProps
}
