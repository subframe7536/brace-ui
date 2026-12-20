import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onSettled, Show, untrack } from 'solid-js'

import { Input } from '../../input/Input'
import type {
  InputChangeEventDetails,
  InputChangeEventReason,
  InputProps,
  InputState,
} from '../../input/Input'
import { useCSPContext } from '../../internals/csp-context'
import { FieldControlOwnerProvider, useFieldRootContext } from '../../internals/field-root-context'
import { useLabelableContext } from '../../internals/labelable-provider'
import type { BaseUIComponentProps } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import { PASSWORD_FORM_RESET_REASON, PASSWORD_FORM_SUBMIT_REASON } from '../root/PasswordFieldRoot'
import { usePasswordFieldRootContext } from '../root/PasswordFieldRootContext'

export const HIDE_NATIVE_REVEAL_CLASS_NAME = 'base-ui-hide-native-reveal'
const HIDE_NATIVE_REVEAL_CSS = `.${HIDE_NATIVE_REVEAL_CLASS_NAME}::-ms-reveal{display:none}`

function isShadowRoot(node: Node | null | undefined): node is ShadowRoot {
  return typeof ShadowRoot !== 'undefined' && node instanceof ShadowRoot
}

export interface PasswordFieldInputState extends InputState {
  /**
   * Whether the password is currently revealed as plain text.
   */
  revealed: boolean
}

export interface PasswordFieldInputProps
  extends
    Omit<InputProps, 'type' | 'disabled' | 'class' | 'style' | 'render'>,
    Pick<BaseUIComponentProps<'input', PasswordFieldInputState>, 'class' | 'style' | 'render'> {
  /**
   * The id of the input element.
   * The toggle's `aria-controls` follows it once the input mounts. To point it at the input in
   * server-rendered markup, set `id` on `PasswordField.Root` instead. Inside a Field, the Field's
   * id is used until hydration.
   */
  id?: string | undefined
  /**
   * The browser autofill hint for the input.
   * Use `'new-password'` on sign-up or change-password forms so browsers and password managers
   * offer to generate one.
   * While the password is revealed, the input renders `autocomplete="off"` instead.
   * Set it here rather than on a `render` element, whose props take precedence.
   * @default 'current-password'
   */
  autoComplete?: InputProps['autocomplete'] | undefined
}

export type PasswordFieldInputChangeEventReason = InputChangeEventReason
export type PasswordFieldInputChangeEventDetails = InputChangeEventDetails

/**
 * The password input.
 * Renders an `<input>` element.
 * It turns `autocomplete` off while revealed, so browsers don't save the password to autofill
 * history.
 *
 * Documentation: [Base UI Password Field](https://base-ui.com/react/components/password-field)
 */
export function PasswordFieldInput(props: PasswordFieldInputProps): JSX.Element {
  const root = usePasswordFieldRootContext()
  const field = useFieldRootContext(true)
  const labelable = useLabelableContext()
  const csp = useCSPContext()

  const revealed = (): boolean => root.state.revealed
  const disabled = (): boolean => root.state.disabled

  // A field that starts revealed mounts as `type="password"` and switches to text once mounted.
  // WebKit, Blink and Gecko all remember that a field has been a password field and keep
  // treating it as one once it's revealed, so they still offer to save a password typed while it
  // shows as text. A field that starts hidden already mounts as one, so it doesn't re-render.
  // This keeps the server-rendered markup masked too.
  const [maskedForMount, setMaskedForMount] = createSignal<boolean>(untrack(revealed))
  const showsText = (): boolean => revealed() && !maskedForMount()

  const [inputElement, setInputElement] = createSignal<HTMLInputElement | null>(null)
  let lastInput: HTMLInputElement | null = null

  const state: PasswordFieldInputState = mergeGetterState(field.state, {
    get disabled() {
      return disabled()
    },
    get revealed() {
      return revealed()
    },
  })

  // The input's form is read when the events fire, so a late or changed form owner is followed.
  const handleFormEvent = (event: Event): void => {
    const input = root.getInputElement()
    if (input && event.target === input.form) {
      root.requestRevealed(
        event.type === 'submit' ? PASSWORD_FORM_SUBMIT_REASON : PASSWORD_FORM_RESET_REASON,
        event,
      )
    }
  }

  createEffect(
    () => inputElement(),
    (input) => {
      if (!input) {
        return
      }

      root.setInputElement(input)

      // A native input that replaces another one while revealed is created as text. Making it a
      // password field once gives it the same classification as the first one.
      if (input !== lastInput && input.type !== 'password') {
        const currentType = input.type
        input.type = 'password'
        input.type = currentType
      }

      lastInput = input

      // Capture listeners run before a form handler can stop propagation. `submit` and `reset`
      // don't leave a shadow root, so the input's shadow root is listened to as well as its
      // document, which also covers an input moved into its form after it attaches.
      const doc = input.ownerDocument ?? document
      const rootNode = input.getRootNode()
      const targets: Array<Document | ShadowRoot> = isShadowRoot(rootNode) ? [doc, rootNode] : [doc]

      for (const target of targets) {
        target.addEventListener('reset', handleFormEvent, true)
        target.addEventListener('submit', handleFormEvent, true)
      }

      return () => {
        for (const target of targets) {
          target.removeEventListener('reset', handleFormEvent, true)
          target.removeEventListener('submit', handleFormEvent, true)
        }
        if (root.getInputElement() === input) {
          root.setInputElement(null)
        }
      }
    },
  )

  onSettled(() => {
    setMaskedForMount(false)
  })

  const resolvedId = (): string | undefined => props.id ?? root.fallbackInputId()

  // Publish rendered id and keep renderedInputId synced when `props.id`, `Root` id, or Field `controlId` changes.
  let lastPublishedId: string | undefined
  createEffect(
    () => [inputElement(), resolvedId(), labelable.controlId()] as const,
    ([input]) => {
      const nextId = input?.id || undefined
      if (nextId !== lastPublishedId) {
        lastPublishedId = nextId
        root.setRenderedInputId(nextId)
      }
    },
  )

  onSettled(() => () => {
    if (lastPublishedId !== undefined) {
      lastPublishedId = undefined
      root.setRenderedInputId(undefined)
    }
  })

  const rest = omit(
    props,
    'id',
    'autoComplete',
    'autocomplete',
    'autocapitalize',
    'autocorrect',
    'spellcheck',
    'class',
    'style',
    'render',
    'ref',
  )

  const resolvedRender = (): InputProps['render'] => {
    const renderFn = props.render
    if (!renderFn) {
      return undefined
    }
    return (p) => (
      <FieldControlOwnerProvider value={{ state }}>
        {untrack(() => renderFn(p, state))}
      </FieldControlOwnerProvider>
    )
  }

  return (
    <>
      <Show when={!csp.disableStyleElements()}>
        <style nonce={csp.nonce()}>{HIDE_NATIVE_REVEAL_CSS}</style>
      </Show>
      <Input
        {...rest}
        id={resolvedId()}
        disabled={disabled()}
        type={showsText() ? 'text' : 'password'}
        autocomplete={
          showsText() ? 'off' : (props.autoComplete ?? props.autocomplete ?? 'current-password')
        }
        autocapitalize={props.autocapitalize ?? 'off'}
        autocorrect={props.autocorrect ?? 'off'}
        spellcheck={
          (props.spellcheck === undefined
            ? 'false'
            : String(props.spellcheck)) as unknown as boolean
        }
        data-revealed={revealed()}
        ref={[props.ref, (el) => setInputElement(el as HTMLInputElement)]}
        render={resolvedRender()}
        class={[
          HIDE_NATIVE_REVEAL_CLASS_NAME,
          typeof props.class === 'function' ? props.class(state) : props.class,
        ]}
        style={typeof props.style === 'function' ? props.style(state) : props.style}
      />
    </>
  )
}

export namespace PasswordFieldInput {
  export type State = PasswordFieldInputState
  export type Props = PasswordFieldInputProps
  export type ChangeEventReason = PasswordFieldInputChangeEventReason
  export type ChangeEventDetails = PasswordFieldInputChangeEventDetails
}
