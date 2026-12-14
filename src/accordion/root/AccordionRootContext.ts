import type { Accessor } from 'solid-js'

import type { CompositeItem } from '../../internals/composite'
import { createContextProvider } from '../../internals/create-context-provider'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import type { REASONS } from '../../internals/reasons'
import type { Orientation } from '../../internals/types'

export type AccordionValue<Value = any> = Array<Value>

export type AccordionRootChangeEventReason = typeof REASONS.triggerPress | typeof REASONS.none

export type AccordionRootChangeEventDetails =
  BaseUIChangeEventDetails<AccordionRootChangeEventReason>

export interface AccordionRootState<Value = any> extends Record<string, unknown> {
  /**
   * The current value.
   * Treat it as read-only: it may be a shared frozen array when no value is set.
   */
  value: AccordionValue<Value>
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * The visual and keyboard navigation orientation of the accordion.
   */
  orientation: Orientation
}

export interface AccordionRootContextValue<Value = any> {
  disabled: Accessor<boolean>
  handleValueChange: (
    newValue: Value,
    nextOpen: boolean,
    eventDetails: AccordionRootChangeEventDetails,
  ) => void
  hiddenUntilFound: Accessor<boolean>
  keepMounted: Accessor<boolean>
  orientation: Accessor<Orientation>
  state: AccordionRootState<Value>
  value: Accessor<AccordionValue<Value>>
  registerItem: (item: CompositeItem) => () => void
  getItemIndex: (item: CompositeItem) => number
}

/**
 * @internal
 */
export const [AccordionRootProvider, useAccordionRootContext] =
  createContextProvider<AccordionRootContextValue<any>>('AccordionRoot')
