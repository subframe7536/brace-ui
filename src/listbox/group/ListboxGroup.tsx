import type { JSX } from '@solidjs/web'
import { createSignal } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { EMPTY_STATE } from '../../internals/utils'

import { ListboxGroupContextProvider } from './ListboxGroupContext'

export interface ListboxGroupState extends Record<string, unknown> {}

export interface ListboxGroupProps extends BaseUIComponentProps<'div', ListboxGroupState> {}

/**
 * Groups related listbox items with the corresponding label.
 * Renders a `<div>` element.
 */
export function ListboxGroup(props: ListboxGroupProps): JSX.Element {
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true })

  return (
    <ListboxGroupContextProvider value={{ labelId, setLabelId }}>
      <Render
        defaultTag="div"
        state={EMPTY_STATE}
        role="group"
        aria-labelledby={labelId()}
        {...props}
      />
    </ListboxGroupContextProvider>
  )
}

export namespace ListboxGroup {
  export type State = ListboxGroupState
  export type Props = ListboxGroupProps
}
