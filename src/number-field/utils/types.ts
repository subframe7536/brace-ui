import type { NUMBER_FIELD_REASONS } from './constants'

export type Direction = -1 | 1

export type DirectionalChangeReason =
  | typeof NUMBER_FIELD_REASONS.incrementPress
  | typeof NUMBER_FIELD_REASONS.decrementPress
  | typeof NUMBER_FIELD_REASONS.wheel
  | typeof NUMBER_FIELD_REASONS.scrub
  | typeof NUMBER_FIELD_REASONS.keyboard

export interface ChangeEventCustomProperties {
  direction?: Direction | undefined
  /**
   * The signed step offset applied during directional changes.
   */
  offset?: number | undefined
}

export interface IncrementValueParameters {
  direction: Direction
  event?: Event | undefined
  reason: DirectionalChangeReason
  steps?: number
  currentValue?: number | null | undefined
}

export interface EventWithOptionalKeyState {
  altKey?: boolean | undefined
  shiftKey?: boolean | undefined
}
