import type { JSX } from '@solidjs/web'
import { omit, untrack } from 'solid-js'

import { VISUALLY_HIDDEN_INPUT_STYLE } from './utils'

export interface HiddenInputProps extends Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'style'> {
  style?: JSX.CSSProperties | undefined
  visuallyHidden?: boolean | undefined
}

export function dispatchClickWithModifiers(input: HTMLInputElement, event: MouseEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    input.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: input.ownerDocument.defaultView,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
      }),
    )
    return
  }

  input.click()
}

export function HiddenInput(props: HiddenInputProps): JSX.Element {
  const rest = omit(props, 'style', 'visuallyHidden', 'ref', 'tabindex', 'aria-hidden')
  const initialValue = untrack(() => props.value)

  return (
    <input
      tabindex={props.tabindex ?? -1}
      aria-hidden={props['aria-hidden'] ?? 'true'}
      {...rest}
      ref={[
        props.ref,
        (el: HTMLInputElement) => {
          if (
            initialValue !== undefined &&
            el.type !== 'checkbox' &&
            el.type !== 'radio' &&
            el.type !== 'file'
          ) {
            const strVal = String(initialValue)
            el.defaultValue = strVal
            if (el.value !== strVal) {
              el.value = strVal
            }
          }
        },
      ]}
      style={
        props.visuallyHidden === false
          ? props.style
          : {
              ...VISUALLY_HIDDEN_INPUT_STYLE,
              ...props.style,
            }
      }
    />
  )
}
