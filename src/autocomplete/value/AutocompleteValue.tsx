import type { JSX } from '@solidjs/web'
import { Show } from 'solid-js'

import { useComboboxRootContext } from '../../combobox/root/ComboboxRootContext'
import { isRenderPropChildren } from '../../internals/utils'

export interface AutocompleteValueState {}

export interface AutocompleteValueProps {
  children?: JSX.Element | ((value: string) => JSX.Element)
}

/**
 * The current value of the autocomplete.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function AutocompleteValue(props: AutocompleteValueProps): JSX.Element {
  const { inputValue } = useComboboxRootContext()

  return (
    <Show
      when={isRenderPropChildren(props)}
      fallback={(props.children as JSX.Element) ?? inputValue()}
    >
      {(props.children as (value: string) => JSX.Element)(
        // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- runtime callers may pass numeric input values
        String(inputValue()),
      )}
    </Show>
  )
}

export namespace AutocompleteValue {
  export type State = AutocompleteValueState
  export type Props = AutocompleteValueProps
}
