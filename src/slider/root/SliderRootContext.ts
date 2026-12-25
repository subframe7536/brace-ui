import type { Accessor, Setter } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { ThumbCollisionBehavior } from '../utils/resolveThumbCollision'

import type { SliderRoot, SliderRootState } from './SliderRoot'

export interface RegisteredThumb {
  id: symbol
  element: HTMLElement | null
  inputId: string | undefined
}

export interface SliderRootContextValue {
  /**
   * The index of the most recently interacted thumb.
   */
  lastUsedThumbIndex: Accessor<number>
  controlElement: Accessor<HTMLElement | null>
  getControlElement: () => HTMLElement | null
  setControlElement: (element: HTMLElement | null) => void
  /**
   * Options to format the value.
   */
  format: Accessor<Intl.NumberFormatOptions | undefined>
  handleInputChange: (valueInput: number, index: number, event: KeyboardEvent | Event) => number
  indicatorPosition: Accessor<Array<number | undefined>>
  inset: Accessor<boolean>
  renderBeforeHydration: Accessor<boolean>
  /**
   * Whether the slider value is an array, including single-thumb arrays.
   */
  isArrayValue: Accessor<boolean>
  labelId: Accessor<string | undefined>
  rootLabelId: Accessor<string | undefined>
  /**
   * The large step value of the slider when incrementing or decrementing while the shift key is held,
   * or when using Page-Up or Page-Down keys.
   * @default 10
   */
  largeStep: Accessor<number>
  getLastChangeReason: () => SliderRoot.ChangeEventReason
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value.
   */
  locale: Accessor<Intl.LocalesArgument | undefined>
  form: Accessor<string | undefined>
  name: Accessor<string | undefined>
  /**
   * Function to be called when drag ends and the pointer is released.
   */
  onValueCommitted: (
    newValue: number | ReadonlyArray<number>,
    data: SliderRoot.CommitEventDetails,
  ) => void
  getPressedThumbCenterOffset: () => number | null
  setPressedThumbCenterOffset: (offset: number | null) => void
  getPressedThumbIndex: () => number
  setPressedThumbIndex: (index: number) => void
  setActive: (index: number) => void
  setDragging: Setter<boolean>
  setIndicatorPosition: Setter<Array<number | undefined>>
  setLabelId: Setter<string | undefined>
  /**
   * Applies a new value through `onValueChange` for keyboard, input, track-press,
   * and drag interactions.
   */
  setValue: (newValue: number | Array<number>, details: SliderRoot.ChangeEventDetails) => boolean
  defaultValues: Accessor<ReadonlyArray<number>>
  state: SliderRootState
  stepProp: Accessor<number | 'any'>
  thumbCollisionBehavior: Accessor<ThumbCollisionBehavior>
  thumbEntries: Accessor<Array<RegisteredThumb>>
  registerThumb: (entry: RegisteredThumb) => void
  unregisterThumb: (id: symbol) => void
  getThumbElements: () => ReadonlyArray<HTMLElement | null>
}

export const [SliderRootContextProvider, useSliderRootContext] =
  createContextProvider<SliderRootContextValue>('SliderRoot')
