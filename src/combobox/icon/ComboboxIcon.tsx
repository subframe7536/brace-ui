import type { JSX } from '@solidjs/web'
import { merge } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'

export interface ComboboxIconState extends Record<string, unknown> {}

export interface ComboboxIconProps extends BaseUIComponentProps<'span', ComboboxIconState> {}

/**
 * An icon that indicates that the trigger button opens a popup.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxIcon(props: ComboboxIconProps): JSX.Element {
  const merged = merge({ children: '▼' }, props)

  return <Render defaultTag="span" aria-hidden="true" {...merged} />
}

export namespace ComboboxIcon {
  export type State = ComboboxIconState
  export type Props = ComboboxIconProps
}
