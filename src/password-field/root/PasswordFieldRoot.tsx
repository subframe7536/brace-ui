import type { JSX } from '@solidjs/web'
import { createSignal, untrack } from 'solid-js'

import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { useFieldRootContext } from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { useLabelableContext } from '../../internals/labelable-provider'
import { REASONS } from '../../internals/reasons'
import { createId, mergeGetterState } from '../../internals/utils'

import { PasswordFieldRootContextProvider } from './PasswordFieldRootContext'
import type { PasswordFieldRootContextValue } from './PasswordFieldRootContext'

export const PASSWORD_FORM_SUBMIT_REASON = 'form-submit' as const
export const PASSWORD_FORM_RESET_REASON = 'form-reset' as const

export interface PasswordFieldRootState extends FieldRootState, Record<string, unknown> {
  /**
   * Whether the password is currently revealed as plain text.
   */
  revealed: boolean
}

export type PasswordFieldRootChangeEventReason =
  | typeof REASONS.none
  | typeof PASSWORD_FORM_SUBMIT_REASON
  | typeof PASSWORD_FORM_RESET_REASON

export type PasswordFieldRootChangeEventDetails =
  BaseUIChangeEventDetails<PasswordFieldRoot.ChangeEventReason>

export interface PasswordFieldRootProps {
  /**
   * The id of the input element.
   */
  id?: string | undefined
  /**
   * Whether the password is currently revealed as plain text.
   *
   * To render an uncontrolled password field, use the `defaultRevealed` prop instead.
   */
  revealed?: boolean | undefined
  /**
   * Whether the password is initially revealed as plain text.
   *
   * To render a controlled password field, use the `revealed` prop instead.
   * @default false
   */
  defaultRevealed?: boolean | undefined
  /**
   * Callback fired when the password visibility is requested to change.
   * Besides the toggle, submitting the owning form hides the password (`'form-submit'`), and
   * resetting it restores the initial visibility (`'form-reset'`). When `revealed` is controlled,
   * a submit or reset is reported even if the visibility already matches.
   * To submit from code, call `form.requestSubmit()`: `form.submit()` fires no `submit` event, so
   * the password stays revealed. To prevent either change, call `eventDetails.cancel()`. Calling
   * `preventDefault()` on the form's event only cancels what the browser does, such as resetting
   * the values.
   */
  onRevealedChange?:
    | ((revealed: boolean, eventDetails: PasswordFieldRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Whether the component should ignore user interaction.
   * Applies to both the input and the toggle.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The parts of the password field.
   */
  children?: JSX.Element
}

/**
 * Provides the password visibility and the input's id to the other parts.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Password Field](https://base-ui.com/react/components/password-field)
 */
export function PasswordFieldRoot(props: PasswordFieldRootProps): JSX.Element {
  // A native `<fieldset disabled>` doesn't disable a non-native toggle, so the Fieldset's state is
  // read directly, as `Field.Root` does, for a field that isn't wrapped in one.
  const fieldset = useFieldsetRootContext(true)
  const field = useFieldRootContext(true)
  const labelable = useLabelableContext()

  const disabled = (): boolean =>
    Boolean(fieldset?.disabled() || field.disabled() || props.disabled)

  // A Field control resolves its id as `controlId ?? id`. Inside a Field, an input without an
  // explicit id takes the Field's id, so only a standalone input needs a generated one.
  const defaultId = createId(undefined, 'password-field')
  const fallbackInputId = (): string | undefined =>
    props.id ?? (!labelable.hasProvider ? defaultId() : undefined)

  // An id on the input's render element wins, so the Input publishes it once mounted.
  const [renderedInputId, setRenderedInputId] = createSignal<string | undefined>(undefined)
  const inputId = (): string | undefined =>
    (renderedInputId() ?? labelable.controlId() ?? fallbackInputId()) || undefined

  const isControlled = (): boolean => props.revealed !== undefined
  const initialRevealed = untrack(() => props.revealed ?? props.defaultRevealed ?? false)
  const [uncontrolledRevealed, setUncontrolledRevealed] = createSignal<boolean>(initialRevealed)

  const revealed = (): boolean =>
    isControlled() ? Boolean(props.revealed) : uncontrolledRevealed()

  let inputEl: HTMLInputElement | null = null

  // Uncontrolled, the visibility that the latest accepted change leads to. A handler can toggle,
  // reset and submit in one go, before Solid 2 flushes signals, so each change applies to the one
  // before it.
  let pendingRevealed = initialRevealed

  // Submitting the owning form hides the password, and resetting it restores the initial
  // visibility. Neither has to happen before the browser reads the form, because `autocomplete`
  // and mounting as a password protect the value whatever its type is then.
  const requestRevealed = (
    reason: PasswordFieldRoot.ChangeEventReason,
    event: Event,
    trigger?: Element,
  ): void => {
    const controlled = untrack(isControlled)
    const currentRevealed = controlled ? untrack(revealed) : pendingRevealed

    let nextRevealed = !currentRevealed
    if (reason === PASSWORD_FORM_SUBMIT_REASON) {
      nextRevealed = false
    } else if (reason === PASSWORD_FORM_RESET_REASON) {
      nextRevealed = initialRevealed
    }

    // A controlled parent may not have applied an earlier change yet, such as a reveal in a
    // transition, so a submit or reset is always reported.
    const alwaysReported = controlled && reason !== REASONS.none
    if (nextRevealed === currentRevealed && !alwaysReported) {
      return
    }

    const eventDetails = createChangeEventDetails(reason, event, trigger)
    props.onRevealedChange?.(nextRevealed, eventDetails)

    if (eventDetails.isCanceled) {
      return
    }

    if (!controlled) {
      pendingRevealed = nextRevealed
      setUncontrolledRevealed(nextRevealed)
    }
  }

  const state: PasswordFieldRootState = mergeGetterState(field.state, {
    get disabled() {
      return disabled()
    },
    get revealed() {
      return revealed()
    },
  })

  const contextValue: PasswordFieldRootContextValue = {
    state,
    requestRevealed,
    inputId,
    fallbackInputId,
    setRenderedInputId,
    getInputElement: () => inputEl,
    setInputElement: (el) => {
      inputEl = el
    },
  }

  return (
    <PasswordFieldRootContextProvider value={contextValue}>
      {props.children}
    </PasswordFieldRootContextProvider>
  )
}

export namespace PasswordFieldRoot {
  export type State = PasswordFieldRootState
  export type Props = PasswordFieldRootProps
  export type ChangeEventReason = PasswordFieldRootChangeEventReason
  export type ChangeEventDetails = PasswordFieldRootChangeEventDetails
}
