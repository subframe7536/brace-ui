import type { JSX } from '@solidjs/web'
import { createSignal, omit, onSettled, untrack } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { DISABLE_SCROLLBAR_CLASS_NAME } from '../../scroll-area/constants'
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

  const [el, setEl] = createSignal<HTMLElement>()
  const listRef = createElementSetterRef(ctx.setListElement)
  const generatedId = createId(undefined, 'select-list')
  const defaultListId = untrack(ctx.listId) ?? untrack(generatedId)
  const fallbackId = () => props.id ?? defaultListId

  registerRenderedId({
    element: el,
    fallbackId,
    render: () => props.render,
    getCurrentId: ctx.listId,
    setCurrentId: ctx.setListId,
  })

  const baseStyle = (): JSX.CSSProperties | undefined => {
    if (!ctx.alignItemWithTriggerActive()) {
      return undefined
    }
    return {
      ...LIST_FUNCTIONAL_STYLES,
    }
  }

  const rest = omit(props, 'id', 'ref')

  return (
    <Render
      defaultTag="div"
      id={fallbackId()}
      role="listbox"
      aria-multiselectable={ctx.multiple() ? 'true' : undefined}
      aria-readonly={ctx.readOnly() ? 'true' : undefined}
      aria-labelledby={props['aria-labelledby'] ?? ctx.labelId()}
      {...rest}
      ref={[props.ref, listRef, (node) => setEl(node)]}
      baseClass={
        ctx.hasScrollArrows() && ctx.openMethod() !== 'touch'
          ? DISABLE_SCROLLBAR_CLASS_NAME
          : undefined
      }
      baseStyle={baseStyle()}
    />
  )
}

export namespace SelectList {
  export type Props = SelectListProps
  export type State = SelectListState
}
