import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import type { ListKeyCommand } from '../utils/listKeyCommand'
import type { PressModifiers, SelectionReason } from '../utils/listSelection'
import type { RenderedItem } from '../utils/renderedItems'

export interface ListboxRootContextValue {
  readonly id: Accessor<string>
  readonly labelId: Accessor<string | undefined>
  readonly setLabelId: (id: string | undefined) => void
  readonly multiple: Accessor<boolean | 'opt-in'>
  readonly activateOnFocus: Accessor<boolean>
  readonly orientation: Accessor<'vertical' | 'horizontal'>
  readonly disabled: Accessor<boolean>
  readonly selectedValues: Accessor<Array<unknown>>
  readonly activeIndex: Accessor<number | null>
  readonly getActiveIndex: () => number | null
  readonly itemFocused: Accessor<boolean>
  readonly highlightedIndex: Accessor<number | null>
  readonly listElement: Accessor<HTMLElement | null>
  readonly setListElement: (element: HTMLElement | null) => void
  readonly collectionVersion: Accessor<number>
  readonly isSelected: (value: unknown) => boolean
  readonly isActive: (index: number) => boolean
  readonly isHighlighted: (index: number) => boolean
  readonly getIndexForElement: (element: HTMLElement | null) => number
  readonly getCount: () => number
  readonly getElementAt: (index: number) => HTMLElement | null | undefined
  readonly getLabelAt: (index: number) => string | null
  readonly isItemDisabled: (index: number) => boolean
  readonly isHoldingFocus: () => boolean
  readonly setPointerPressed: (pressed: boolean) => void
  readonly setFinishPreventedKeyDown: (fn: () => void) => void
  readonly finishPreventedKeyDown: () => void
  readonly registerItem: (element: HTMLElement, item: RenderedItem) => void
  readonly replaceItemElement: (
    prevElement: HTMLElement,
    nextElement: HTMLElement,
    item: RenderedItem,
  ) => void
  readonly unregisterItem: (element: HTMLElement) => void
  readonly itemPropsChanged: (
    element: HTMLElement,
    item: RenderedItem,
    affectsTabStop: boolean,
  ) => void
  readonly itemMounted: (element: HTMLElement | null, value: unknown) => void
  readonly itemUnmounting: (element: HTMLElement | null, value: unknown) => void
  readonly syncRenderedItems: () => void
  readonly pressItem: (
    index: number,
    modifiers: PressModifiers,
    event: MouseEvent | KeyboardEvent,
  ) => void
  readonly focusItem: (index: number, value: unknown, event: FocusEvent) => void
  readonly unhighlightItem: (event?: Event) => void
  readonly focusList: () => void
  readonly leaveList: (
    options: { unhighlight: boolean; resetTabStop: boolean },
    event: Event,
  ) => void
  readonly navigateToItem: (
    index: number,
    event: KeyboardEvent,
  ) => BaseUIChangeEventDetails<SelectionReason> | undefined
  readonly runKeyCommand: (command: ListKeyCommand, event: KeyboardEvent) => void
}

export const [ListboxRootContextProvider, useListboxRootContext] =
  createContextProvider<ListboxRootContextValue>('ListboxRoot')
