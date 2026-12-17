import { describe, expect, expectTypeOf, it } from 'vitest'

import type { FileFieldRoot } from '../file-field/root/FileFieldRoot'
import type { NumberFieldRoot } from '../number-field/root/NumberFieldRoot'
import type { PasswordFieldRoot } from '../password-field/root/PasswordFieldRoot'
import type { SliderRoot } from '../slider/root/SliderRoot'

import { createChangeEventDetails } from './event-details'

describe('reason-aware event typings (B4+F4)', () => {
  it('narrows native event types by reason across components', () => {
    type PwDetails = Parameters<NonNullable<PasswordFieldRoot.Props['onRevealedChange']>>[1]
    type FileDetails = Parameters<NonNullable<FileFieldRoot.Props['onValueChange']>>[1]
    type NumDetails = Parameters<NonNullable<NumberFieldRoot.Props['onValueChange']>>[1]
    type SliderDetails = Parameters<NonNullable<SliderRoot.Props['onValueChange']>>[1]

    expectTypeOf<
      Extract<PwDetails, { reason: 'form-submit' }>['event']
    >().toEqualTypeOf<SubmitEvent>()
    expectTypeOf<Extract<PwDetails, { reason: 'form-reset' }>['event']>().toEqualTypeOf<Event>()
    expectTypeOf<Extract<FileDetails, { reason: 'drop' }>['event']>().toEqualTypeOf<DragEvent>()
    expectTypeOf<
      Extract<FileDetails, { reason: 'paste' }>['event']
    >().toEqualTypeOf<ClipboardEvent>()
    expectTypeOf<
      Extract<NumDetails, { reason: 'input-paste' }>['event']
    >().toEqualTypeOf<ClipboardEvent>()
    expectTypeOf<Extract<NumDetails, { reason: 'wheel' }>['event']>().toEqualTypeOf<WheelEvent>()
    expectTypeOf<Extract<NumDetails, { reason: 'scrub' }>['event']>().toEqualTypeOf<PointerEvent>()
    expectTypeOf<Extract<NumDetails, { reason: 'increment-press' }>['event']>().toEqualTypeOf<
      PointerEvent | MouseEvent | KeyboardEvent
    >()
    expectTypeOf<Extract<SliderDetails, { reason: 'track-press' }>['event']>().toEqualTypeOf<
      PointerEvent | TouchEvent | MouseEvent
    >()

    const details = createChangeEventDetails('form-reset')
    expect(details.reason).toBe('form-reset')
  })
})
