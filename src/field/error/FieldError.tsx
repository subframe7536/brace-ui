import type { JSX } from '@solidjs/web'
import { For, Show, createMemo, createSignal, omit, untrack } from 'solid-js'

import {
  getFormError,
  useFieldMessageId,
  useFieldRootContext,
} from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { useFormContext } from '../../internals/form-context'
import { Render } from '../../internals/render'
import { createTransitionStatus } from '../../internals/transition-status'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import { mergeGetterState, createId } from '../../internals/utils'

export interface FieldErrorState extends FieldRootState, Record<string, unknown> {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface FieldErrorProps extends BaseUIComponentProps<'div', FieldErrorState> {
  /**
   * Determines whether to show the error message according to the field's ValidityState.
   * Specifying `true` will always show the error message.
   */
  match?: boolean | keyof ValidityState | undefined
  /**
   * Whether to force showing the error message regardless of field validity or disabled state.
   * @default false
   */
  forceShow?: boolean | undefined
}

/**
 * An error message displayed if the field control fails validation.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldError(props: FieldErrorProps): JSX.Element {
  const {
    validityData,
    state: fieldState,
    name,
    formError: fieldFormError,
  } = useFieldRootContext(false)
  const { errors } = useFormContext()

  const defaultId = createId(() => props.id, 'field-error')
  const resolvedId = () => (props.id === '' ? '' : defaultId())
  const [el, setEl] = createSignal<HTMLElement>()

  const formError = () => (fieldFormError ? fieldFormError() : getFormError(errors(), name()))

  const hasFormError = () => {
    const err = formError()
    return Boolean(Array.isArray(err) ? err.length : err)
  }

  const hasSpecificMatch = () => typeof props.match === 'string'

  const rendered = createMemo(() => {
    if (props.forceShow || props.match === true) {
      return true
    }
    if (fieldState.disabled) {
      return false
    }
    if (hasSpecificMatch()) {
      return Boolean(validityData().state[props.match as keyof ValidityState])
    }
    return (
      hasFormError() ||
      (props.children !== undefined ? fieldState.valid === false : Boolean(validityData().error))
    )
  })

  const transition = createTransitionStatus({ open: rendered, element: el })

  useFieldMessageId(el, resolvedId, rendered, () => props.render)

  const resolvedError = createMemo<string | Array<string> | null | undefined>(() => {
    const vd = validityData()
    if (!hasSpecificMatch() && hasFormError()) {
      return formError()
    }
    if (vd.errors.length > 1) {
      return vd.errors
    }
    return vd.error
  })

  const displayError = createMemo<string | Array<string> | null | undefined>((prev) =>
    rendered() ? resolvedError() : (prev ?? untrack(resolvedError)),
  )

  const state: FieldErrorState = mergeGetterState(fieldState, {
    get transitionStatus() {
      return transition.transitionStatus()
    },
  })

  const rest = omit(props, 'id', 'match', 'forceShow', 'children', 'ref')

  const renderErrorMessage = (): JSX.Element => {
    if (props.children !== undefined) {
      return props.children
    }
    const err = displayError()
    if (Array.isArray(err)) {
      if (err.length > 1) {
        return (
          <ul>
            <For each={err}>{(message) => <li>{message}</li>}</For>
          </ul>
        )
      }
      return err[0]
    }
    return err ?? undefined
  }

  return (
    <Show when={transition.mounted()}>
      <Render
        defaultTag="div"
        state={state}
        data-disabled={fieldState.disabled}
        data-valid={fieldState.valid === true}
        data-invalid={fieldState.valid === false}
        data-touched={fieldState.touched}
        data-dirty={fieldState.dirty}
        data-filled={fieldState.filled}
        data-focused={fieldState.focused}
        data-starting-style={transition.transitionStatus() === 'starting'}
        data-ending-style={transition.transitionStatus() === 'ending'}
        {...rest}
        id={resolvedId()}
        ref={[props.ref, (node) => setEl(node)]}
      >
        {renderErrorMessage()}
      </Render>
    </Show>
  )
}

export namespace FieldError {
  export type State = FieldErrorState
  export type Props = FieldErrorProps
}
