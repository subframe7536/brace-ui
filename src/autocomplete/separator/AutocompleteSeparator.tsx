import type { JSX } from '@solidjs/web'

import { ComboboxSeparator } from '../../combobox/separator/ComboboxSeparator'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'

export interface AutocompleteSeparatorState extends Record<string, unknown> {
  /**
   * The orientation of the separator.
   */
  orientation: Orientation
}

export interface AutocompleteSeparatorProps extends BaseUIComponentProps<
  'div',
  AutocompleteSeparatorState
> {
  /**
   * The orientation of the separator.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
}

/**
 * A visual separator between items or groups.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
const BaseAutocompleteSeparator = ComboboxSeparator

export function AutocompleteSeparator(props: AutocompleteSeparatorProps): JSX.Element {
  return BaseAutocompleteSeparator(props)
}

export namespace AutocompleteSeparator {
  export type Props = AutocompleteSeparatorProps
  export type State = AutocompleteSeparatorState
}
