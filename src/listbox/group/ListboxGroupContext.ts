import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'

export interface ListboxGroupContextValue {
  labelId: Accessor<string | undefined>
  setLabelId: (id: string | undefined) => void
}

export const [ListboxGroupContextProvider, useListboxGroupContext] =
  createContextProvider<ListboxGroupContextValue>('ListboxGroup')
