import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { useFieldRootContext } from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { useLabel, useLabelableContext } from '../../internals/labelable-provider'
import { Render } from '../../internals/render'
import { observeElementId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import { useFieldItemContext } from '../item/FieldItemContext'

export interface FieldLabelState extends FieldRootState, Record<string, unknown> {}

export interface FieldLabelProps extends BaseUIComponentProps<'label', FieldLabelState> {
  /**
   * Whether the component renders a native `<label>` element when replacing it via the `render` prop.
   * Set to `false` if the rendered element is not a label (e.g. `<div>`).
   * @default true
   */
  nativeLabel?: boolean | undefined
}

/**
 * An accessible label that is automatically associated with the field control.
 * Renders a `<label>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldLabel(props: FieldLabelProps): JSX.Element {
  const fieldRoot = useFieldRootContext(false)
  const fieldItem = useFieldItemContext()
  const [labelEl, setLabelEl] = createSignal<HTMLElement>()

  const state: FieldLabelState = mergeGetterState(fieldRoot.state, {
    get disabled() {
      return Boolean(fieldRoot.disabled()) || fieldItem.disabled()
    },
  })
  const nativeLabel = () => props.nativeLabel ?? true
  const labelProps = useLabel({
    id: () => props.id,
    native: nativeLabel,
  })

  // A `render` callback can override or drop the `id`, so label the control with the id that
  // actually reached the DOM. Created after `useLabel`, so it lands after the registered id.
  const labelable = useLabelableContext()
  if (labelable.hasProvider) {
    createEffect(
      () => ({ node: labelEl(), id: labelProps.id, render: props.render }),
      ({ node }) => {
        if (!node) {
          return
        }
        let currentId: string | undefined
        const sync = () => {
          const domId = node.getAttribute('id') || undefined
          currentId = domId
          labelable.setLabelId(domId)
        }
        sync()
        const stopObserving = observeElementId(node, sync)
        return () => {
          stopObserving?.()
          if (currentId && untrack(labelable.labelId) === currentId) {
            labelable.setLabelId(undefined)
          }
        }
      },
    )
  }

  if (process.env.NODE_ENV !== 'production') {
    createEffect(
      () => ({ element: labelEl(), native: nativeLabel() }),
      ({ element, native }) => {
        if (!element) {
          return
        }

        const isLabelTag = element.tagName === 'LABEL'

        if (native ? !isLabelTag : isLabelTag) {
          const message = native
            ? '<Field.Label> expected a <label> element because the `nativeLabel` prop is true. ' +
              'Rendering a non-<label> disables native label association, so `for` will not ' +
              'work. Use a real <label> in the `render` prop, or set `nativeLabel` to `false`.'
            : '<Field.Label> expected a non-<label> element because the `nativeLabel` prop is false. ' +
              'Rendering a <label> assumes native label behavior while Base UI treats it as ' +
              'non-native, which can cause unexpected pointer behavior. Use a non-<label> in the ' +
              '`render` prop, or set `nativeLabel` to `true`.'
          console.error(`brace-ui: ${message}`)
        }
      },
    )
  }

  const rest = omit(props, 'ref', 'id', 'nativeLabel', 'onMouseDown', 'onClick', 'onPointerDown')

  return (
    <Render
      defaultTag="label"
      state={state}
      ref={[props.ref, (node) => setLabelEl(node)]}
      id={labelProps.id}
      for={labelProps.for}
      data-disabled={state.disabled}
      data-valid={state.valid === true}
      data-invalid={state.valid === false}
      data-touched={state.touched}
      data-dirty={state.dirty}
      data-filled={state.filled}
      data-focused={state.focused}
      {...rest}
      onMouseDown={composeHandlers(props.onMouseDown, (e) => labelProps.onMouseDown?.(e))}
      onClick={composeHandlers(props.onClick, (e) => labelProps.onClick?.(e))}
      onPointerDown={composeHandlers(props.onPointerDown, (e) => labelProps.onPointerDown?.(e))}
    />
  )
}

export namespace FieldLabel {
  export type State = FieldLabelState
  export type Props = FieldLabelProps
}
