import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createInitialLiveRegionTextMutation } from '../../internals/initial-live-region-text-mutation'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'

export interface ComboboxStatusState extends Record<string, unknown> {}

export interface ComboboxStatusProps extends BaseUIComponentProps<'div', ComboboxStatusState> {}

/**
 * Displays a status message whose content changes are announced politely to screen readers.
 * Useful for conveying the status of an asynchronously loaded list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxStatus(props: ComboboxStatusProps): JSX.Element {
  const rest = omit(props, 'ref')
  const statusRef = createInitialLiveRegionTextMutation<HTMLDivElement>()

  return (
    <Render
      defaultTag="div"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      {...rest}
      ref={[props.ref, statusRef]}
    />
  )
}

export namespace ComboboxStatus {
  export type State = ComboboxStatusState
  export type Props = ComboboxStatusProps
}
