import type { JSX } from '@solidjs/web'
import { createEffect, omit, onSettled } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useSelectContext } from '../root/SelectRootContext'

export interface SelectListState extends Record<string, unknown> {}

export interface SelectListProps extends BaseUIComponentProps<'div', SelectListState> {}

const LIST_FUNCTIONAL_STYLES: JSX.CSSProperties = {
  position: 'relative',
  'max-height': '100%',
  'overflow-x': 'hidden',
  'overflow-y': 'auto',
}

/**
 * A container for the list of select items.
 * Renders a `<div>` element with `role="listbox"`.
 */
export function SelectList(props: SelectListProps): JSX.Element {
  const ctx = useSelectContext()
  onSettled(() => {
    ctx.setHasExplicitList(true)
    return () => {
      ctx.setHasExplicitList(false)
    }
  })

  const listRef = createElementSetterRef(ctx.setListElement)

  createEffect(
    () => props.id,
    (id) => {
      if (typeof id === 'string' && id) {
        ctx.setListId(id)
      }
    },
  )

  const baseStyle = (): JSX.CSSProperties | undefined => {
    if (!ctx.alignItemWithTriggerActive()) {
      return undefined
    }
    return {
      ...LIST_FUNCTIONAL_STYLES,
    }
  }

  const rest = omit(props, 'ref')

  return (
    <Render
      defaultTag="div"
      id={props.id ?? ctx.listId()}
      role="listbox"
      aria-multiselectable={ctx.multiple() ? 'true' : undefined}
      aria-readonly={ctx.readOnly() ? 'true' : undefined}
      aria-labelledby={props['aria-labelledby'] ?? ctx.labelId()}
      aria-activedescendant={ctx.virtualized() && !ctx.filter ? ctx.highlightedId() : undefined}
      tabindex={ctx.virtualized() && !ctx.filter ? -1 : undefined}
      {...rest}
      ref={[props.ref, listRef]}
      baseStyle={baseStyle()}
    />
  )
}

export namespace SelectList {
  export type Props = SelectListProps
  export type State = SelectListState
}
