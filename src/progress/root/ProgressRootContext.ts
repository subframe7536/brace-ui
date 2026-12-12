import type { Accessor, Setter } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { Orientation } from '../../internals/types'

import type { ProgressRootState, ProgressStatus } from './ProgressRoot'

export interface ProgressRootDataAttrs {
  readonly 'data-complete': boolean
  readonly 'data-indeterminate': boolean
  readonly 'data-progressing': boolean
  readonly 'data-orientation': Orientation
}

export interface ProgressRootContextValue {
  /**
   * The value normalized to a `0`–`100` percentage of the range, clamped to those bounds.
   * `null` while the progress is indeterminate.
   */
  percentageValue: Accessor<number | null>
  /**
   * Value of the component.
   */
  value: Accessor<number | null>
  /**
   * The formatted value string, or an empty string while indeterminate.
   */
  formattedValue: Accessor<string>
  /**
   * The current status of the progress bar.
   */
  status: Accessor<ProgressStatus>
  /**
   * The component orientation.
   */
  orientation: Accessor<Orientation>
  /**
   * The `id` of the associated label element.
   */
  labelId: Accessor<string | undefined>
  /**
   * Updates the `id` of the associated label element.
   */
  setLabelId: Setter<string | undefined>
  /**
   * Returns the current component state.
   */
  state: ProgressRootState
  /**
   * Shared `data-*` attributes reflecting the progress status.
   */
  dataAttrs: ProgressRootDataAttrs
}

/**
 * @internal
 */
export const [ProgressRootProvider, useProgressRootContext] =
  createContextProvider<ProgressRootContextValue>('ProgressRoot')
