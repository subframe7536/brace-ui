import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'

export interface ListboxItemContextValue {
  selected: Accessor<boolean>
}

export const [ListboxItemContextProvider, useListboxItemContext] =
  createContextProvider<ListboxItemContextValue>('ListboxItem')
