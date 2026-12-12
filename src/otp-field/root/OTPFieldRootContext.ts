import type { JSX } from '@solidjs/web'
import type { Accessor, Setter } from 'solid-js'

import type { CompositeItem } from '../../internals/composite'
import { createContextProvider } from '../../internals/create-context-provider'
import type { OTPInvalidReasons } from '../utils/otp'

import type { OTPFieldRoot, OTPFieldRootState } from './OTPFieldRoot'

export interface OTPFieldSlotItem extends CompositeItem {
  element: Accessor<HTMLInputElement | undefined>
}

export interface OTPFieldRootContextValue {
  activeIndex: Accessor<number>
  isActiveSlot: (index: number) => boolean
  autoComplete: Accessor<string | undefined>
  form: Accessor<string | undefined>
  focusInput: (index: number) => void
  getInputId: (index: number) => string | undefined
  handleInputBlur: (event: FocusEvent) => void
  handleInputFocus: (index: number, event: FocusEvent & { currentTarget: HTMLInputElement }) => void
  inputMode: Accessor<JSX.InputHTMLAttributes<HTMLInputElement>['inputmode']>
  inputAriaLabelledBy: Accessor<string | JSX.RemoveAttribute>
  invalid: Accessor<boolean | undefined>
  length: Accessor<number>
  mask: Accessor<boolean>
  pattern: Accessor<string | undefined>
  reportValueInvalid: (value: string, details: OTPFieldRoot.InvalidEventDetails) => void
  normalizeInput: (
    rawValue: string,
    replaceAtIndex?: number,
  ) => readonly [
    normalizedDigits: string,
    nextValue: string,
    didRejectCharacters: boolean,
    invalidReasons: OTPInvalidReasons,
  ]
  setFocused: Setter<boolean>
  setValue: (
    value: string,
    details: OTPFieldRoot.ChangeEventDetails,
    focusIndex?: number,
  ) => string | null
  state: OTPFieldRootState
  allocateSlotIndex: () => number
  registerInput: (item: OTPFieldSlotItem) => () => void
  getInputIndex: (item: OTPFieldSlotItem) => number
}

export const [OTPFieldRootContextProvider, useOTPFieldRootContext] =
  createContextProvider<OTPFieldRootContextValue>('OTPFieldRoot')
