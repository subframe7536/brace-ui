import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useComboboxRootContext } from '../root/ComboboxRootContext'

import { ComboboxGroupContextProvider } from './ComboboxGroupContext'

export interface ComboboxGroupState extends Record<string, unknown> {}

export interface ComboboxGroupProps extends BaseUIComponentProps<'div', ComboboxGroupState> {
  /**
   * The items belonging to this group (when rendering grouped collections).
   */
  items?: ReadonlyArray<any> | undefined
}

/**
 * Groups related combobox items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxGroup(props: ComboboxGroupProps): JSX.Element {
  const rootCtx = useComboboxRootContext(true)
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined)

  const rest = omit(props, 'items')

  return (
    <ComboboxGroupContextProvider value={{ labelId, setLabelId, items: () => props.items }}>
      <Render
        defaultTag="div"
        role={rootCtx?.grid() ? 'rowgroup' : 'group'}
        aria-labelledby={labelId()}
        {...rest}
      />
    </ComboboxGroupContextProvider>
  )
}

export namespace ComboboxGroup {
  export type State = ComboboxGroupState
  export type Props = ComboboxGroupProps
}
