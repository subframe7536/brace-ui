import type { Accessor } from 'solid-js'

import type { CompositeItem } from './composite'
import { createContextProvider } from './create-context-provider'

export interface ToggleGroupContextValue {
  value: Accessor<ReadonlyArray<any>>
  setGroupValue: (newValue: string, nextPressed: boolean, eventDetails: any) => void
  disabled: Accessor<boolean>
  registerItem?: (item: CompositeItem) => () => void
  getItemTabIndex?: (item: CompositeItem) => number | string
}

export const [ToggleGroupContextProvider, useToggleGroupContext] =
  createContextProvider<ToggleGroupContextValue>('ToggleGroup')

export const useOptionalToggleGroupContext = () => useToggleGroupContext(true)
