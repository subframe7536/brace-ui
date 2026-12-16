import type { JSX } from '@solidjs/web'
import { createEffect } from 'solid-js'
import type { Accessor } from 'solid-js'

import type { CompositeItem } from '../../internals/composite'
import { createContextProvider } from '../../internals/create-context-provider'
import type { Orientation } from '../../internals/types'

export type ToolbarCompositeItem = CompositeItem

export interface ToolbarRootContextValue {
  disabled: Accessor<boolean>
  orientation: Accessor<Orientation>
  registerItem: (item: ToolbarCompositeItem) => () => void
  getItemTabIndex: (item: ToolbarCompositeItem) => 0 | -1
}

export const [ToolbarRootContextProvider, useToolbarRootContext] =
  createContextProvider<ToolbarRootContextValue>('ToolbarRoot')

export const [ToolbarItemContextProvider, useToolbarItemContext] = createContextProvider<{
  registered: true
}>('ToolbarItem')

export function useToolbarCompositeItem(
  element: Accessor<HTMLElement | null>,
  itemDisabled: Accessor<boolean>,
  tabIndexProp: Accessor<number | string | JSX.RemoveAttribute>,
): { compositeItem: ToolbarCompositeItem; tabIndex: () => number | string } {
  const rootContext = useToolbarRootContext()

  const compositeItem: ToolbarCompositeItem = {
    element: () => element() ?? undefined,
    disabled: itemDisabled,
  }

  createEffect(element, (el) => {
    if (!el) {
      return
    }
    return rootContext.registerItem(compositeItem)
  })

  const tabIndex = (): number | string => {
    const prop = tabIndexProp()
    return typeof prop === 'number' || typeof prop === 'string'
      ? prop
      : rootContext.getItemTabIndex(compositeItem)
  }

  return { compositeItem, tabIndex }
}
