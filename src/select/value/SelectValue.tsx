import type { JSX } from '@solidjs/web'
import { createMemo, omit, Show } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { isRenderPropChildren } from '../../internals/utils'
import { useSelectContext } from '../root/SelectRootContext'

export interface SelectValueState extends Record<string, unknown> {
  value: unknown
  placeholder: boolean
}

export interface SelectValueProps extends Omit<
  BaseUIComponentProps<'span', SelectValueState>,
  'children'
> {
  /**
   * Placeholder content displayed when no value is selected.
   */
  placeholder?: JSX.Element
  /**
   * Custom content or render function receiving the current selected value.
   */
  children?: JSX.Element | ((value: unknown) => JSX.Element)
}

/**
 * A text label of the currently selected item.
 * Renders a `<span>` element.
 */
export function SelectValue(props: SelectValueProps): JSX.Element {
  const ctx = useSelectContext()
  const valueRef = createElementSetterRef(ctx.setValueElement, ctx.valueElement)

  const nullItemLabel = createMemo(() => {
    const current = ctx.value()
    if (current === null) {
      return ctx.getLabelForValue(null)
    }
    return undefined
  })

  const isPlaceholder = createMemo(() => !ctx.hasValue() && nullItemLabel() === undefined)

  const state: SelectValueState = {
    get value() {
      return ctx.value()
    },
    get placeholder() {
      return isPlaceholder()
    },
  }

  const defaultContent = createMemo<JSX.Element>(() => {
    const current = ctx.value()
    if (Array.isArray(current)) {
      if (current.length === 0) {
        return props.placeholder
      }
      const labels = current
        .map((entry) => ctx.getLabelForValue(entry))
        .filter((label) => label !== undefined && label !== null && label !== '')
      if (labels.every((label) => typeof label === 'string')) {
        return (labels as Array<string>).join(', ')
      }
      const nodes: Array<JSX.Element> = []
      labels.forEach((label, index) => {
        if (index > 0) {
          nodes.push(', ')
        }
        nodes.push(label)
      })
      return nodes
    }
    if (current === null) {
      const nullLabel = nullItemLabel()
      if (nullLabel !== undefined) {
        return nullLabel
      }
      return props.placeholder
    }
    if (isPlaceholder()) {
      return props.placeholder
    }
    return ctx.getLabelForValue(current)
  })

  const rest = omit(props, 'placeholder', 'children', 'ref')

  return (
    <Render
      defaultTag="span"
      state={state}
      data-placeholder={isPlaceholder()}
      {...rest}
      ref={[props.ref, valueRef]}
    >
      <Show
        when={isRenderPropChildren(props)}
        fallback={(props.children as JSX.Element) ?? defaultContent()}
      >
        {(props.children as (value: unknown) => JSX.Element)(ctx.value())}
      </Show>
    </Render>
  )
}

export namespace SelectValue {
  export type Props = SelectValueProps
  export type State = SelectValueState
}
