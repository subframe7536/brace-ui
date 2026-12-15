import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { FieldRootContextValue } from '../../internals/field-root-context'
import type { Orientation } from '../../internals/types'

import type { RatingRootChangeEventReason, RatingRootState } from './RatingRoot'

export interface RatingItemRegistration {
  index: Accessor<number>
  element: Accessor<HTMLElement | undefined>
  disabled: Accessor<boolean>
}

export interface RatingRootContextValue {
  state: RatingRootState
  rootId: Accessor<string>
  labelId: Accessor<string | undefined>
  setLabelId: (id: string | undefined) => void
  value: Accessor<number>
  hoverValue: Accessor<number | null>
  displayValue: Accessor<number>
  count: Accessor<number>
  allowHalf: Accessor<boolean>
  allowClear: Accessor<boolean>
  orientation: Accessor<Orientation>
  disabled: Accessor<boolean>
  readOnly: Accessor<boolean>
  required: Accessor<boolean>
  activeTabIndex: Accessor<number>
  setFocusedIndex: (index: number | null) => void
  setHoverValue: (value: number | null) => void
  selectValue: (
    nextValue: number,
    reason: RatingRootChangeEventReason,
    event: Event,
    trigger?: Element,
  ) => boolean
  clearValue: (event: Event, trigger?: Element) => boolean
  registerItem: (item: RatingItemRegistration) => () => void
  focusItemByIndex: (index: number) => void
  focusActiveItem: () => void
  getEnabledIndices: () => Array<number>
  getItemAriaLabel: (index: number) => string
  field: FieldRootContextValue
}

export const [RatingRootContextProvider, useRatingRootContext] =
  createContextProvider<RatingRootContextValue>('RatingRoot')
