import type { JSX } from '@solidjs/web'
import { omit, Show } from 'solid-js'

import { createInitialLiveRegionTextMutation } from '../../internals/initial-live-region-text-mutation'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useComboboxRootContext } from '../root/ComboboxRootContext'

export interface ComboboxEmptyState extends Record<string, unknown> {}

export interface ComboboxEmptyProps extends BaseUIComponentProps<'div', ComboboxEmptyState> {}

/**
 * Renders its children only when the list is empty.
 * Requires the `items` prop on the root component.
 * Announces changes politely to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxEmpty(props: ComboboxEmptyProps): JSX.Element {
  const ctx = useComboboxRootContext()

  const rest = omit(props, 'children', 'ref')
  const emptyRef = createInitialLiveRegionTextMutation<HTMLDivElement>()

  return (
    <Render
      defaultTag="div"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      {...rest}
      ref={[props.ref, emptyRef]}
    >
      <Show when={ctx.filteredItems().length === 0}>{props.children}</Show>
    </Render>
  )
}

export namespace ComboboxEmpty {
  export type State = ComboboxEmptyState
  export type Props = ComboboxEmptyProps
}
