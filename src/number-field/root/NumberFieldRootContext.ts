import type { JSX } from '@solidjs/web'
import type { Accessor, Setter } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { EventWithOptionalKeyState, IncrementValueParameters } from '../utils/types'

import type { NumberFieldRoot, NumberFieldRootState } from './NumberFieldRoot'

export type InputMode = 'numeric' | 'decimal' | 'text'

export interface NumberFieldRootContextValue {
  minWithDefault: Accessor<number>
  maxWithDefault: Accessor<number>
  id: Accessor<string | undefined>
  form: Accessor<string | undefined>
  setValue: (value: number | null, details: NumberFieldRoot.ChangeEventDetails) => boolean
  getStepAmount: (event?: EventWithOptionalKeyState) => number
  incrementValue: (amount: number, params: IncrementValueParameters) => boolean
  inputElement: Accessor<HTMLInputElement | null>
  setInputElement: Setter<HTMLInputElement | null>
  focusInput: () => void
  getAllowInputSync: () => boolean
  setAllowInputSync: (allow: boolean) => void
  getLastChangedValue: () => number | null
  setLastChangedValue: (value: number | null) => void
  getHasPendingCommit: () => boolean
  name: Accessor<string | undefined>
  nameProp: Accessor<string | undefined>
  inputMode: Accessor<InputMode>
  getAllowedNonNumericKeys: () => Set<string>
  min: Accessor<number | undefined>
  max: Accessor<number | undefined>
  setInputValue: Setter<string>
  locale: Accessor<Intl.LocalesArgument | undefined>
  format: Accessor<Intl.NumberFormatOptions | undefined>
  setIsScrubbing: Setter<boolean>
  state: NumberFieldRootState
  onValueCommitted: (value: number | null, eventDetails: NumberFieldRoot.CommitEventDetails) => void
  stepDelay: Accessor<number>
  stepInterval: Accessor<number>
  visibleInputRef: () => JSX.Ref<HTMLInputElement> | undefined
}

export const [NumberFieldRootContextProvider, useNumberFieldRootContext] =
  createContextProvider<NumberFieldRootContextValue>('NumberFieldRoot')
