import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createElementRegistrationRef, createElementSetterRef } from '../../internals/element-ref'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useOptionalSelectContext, useSelectItemContext } from '../root/SelectRootContext'

export interface SelectItemTextState extends Record<string, unknown> {}

export interface SelectItemTextProps extends BaseUIComponentProps<'div', SelectItemTextState> {}

/**
 * A text label of the select item.
 * Renders a `<div>` element.
 */
export function SelectItemText(props: SelectItemTextProps): JSX.Element {
  const selectCtx = useOptionalSelectContext()
  const itemCtx = useSelectItemContext()
  const rest = omit(props, 'ref')
  const bindRef = !selectCtx?.filter
    ? createElementSetterRef(itemCtx.setTextElement)
    : createElementRegistrationRef<HTMLElement>((node) => {
        itemCtx.setTextElement(node)
        const text = node.textContent?.trim() ?? ''
        if (text) {
          itemCtx.setTextLabel(text)
        }
        return () => {
          itemCtx.setTextElement(undefined)
        }
      })[0]

  return <Render defaultTag="div" {...rest} ref={[props.ref, bindRef]} />
}

export namespace SelectItemText {
  export type State = SelectItemTextState
  export type Props = SelectItemTextProps
}
