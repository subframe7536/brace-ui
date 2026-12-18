import type { CompositeItem, CompositeNavigation } from '../../internals/composite'
import { createContextProvider } from '../../internals/create-context-provider'

export interface IndicatorRegistration extends CompositeItem {
  page: () => number
}

export const [IndicatorGroupProvider, useIndicatorGroup] = createContextProvider<
  CompositeNavigation<IndicatorRegistration>
>('CarouselIndicatorGroup', { optional: true })
