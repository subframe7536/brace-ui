import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { ComboboxCollection } from '../collection/ComboboxCollection'
import { useComboboxPositionerContext } from '../positioner/ComboboxPositionerContext'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import { clickHighlightedItem } from '../utils/parts'

export interface ComboboxListState extends Record<string, unknown> {
  /**
   * Whether the list is empty.
   */
  empty: boolean
}

export interface ComboboxListProps extends Omit<
  BaseUIComponentProps<'div', ComboboxListState>,
  'children'
> {
  children?: JSX.Element | ((item: any, index: number) => JSX.Element)
}

/**
 * A list container for the items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxList(props: ComboboxListProps): JSX.Element {
  const ctx = useComboboxRootContext()
  const hasPositionerContext = Boolean(useComboboxPositionerContext(true))

  const [el, setEl] = createSignal<HTMLElement>()
  const empty = createMemo(() => ctx.filteredItems().length === 0)

  const generatedId = createId(undefined, 'combobox-list')
  const defaultListId = untrack(ctx.listId) ?? untrack(generatedId)
  const fallbackId = () => props.id ?? defaultListId

  registerRenderedId({
    element: el,
    fallbackId,
    render: () => props.render,
    getCurrentId: ctx.listId,
    setCurrentId: ctx.setListId,
  })

  createEffect(el, (node) => {
    ctx.setListElement(node)
    if (!hasPositionerContext) {
      ctx.setPositionerElement(node)
    }
    return () => {
      if (untrack(ctx.listElement) === node) {
        ctx.setListElement(undefined)
      }
      if (!hasPositionerContext && untrack(ctx.positionerElement) === node) {
        ctx.setPositionerElement(undefined)
      }
    }
  })

  const state: ComboboxListState = {
    get empty() {
      return empty()
    },
  }

  const resolvedChildren = createMemo(() => {
    const child = props.children
    if (typeof child === 'function' && child.length > 0) {
      return (
        <ComboboxCollection>
          {child as (item: any, index: number) => JSX.Element}
        </ComboboxCollection>
      )
    }
    return child as JSX.Element
  })

  const rest = omit(props, 'id', 'children', 'ref', 'onKeyDown', 'onMouseLeave')

  return (
    <Render
      defaultTag="div"
      state={state}
      data-empty={empty()}
      id={fallbackId()}
      role={ctx.grid() ? 'grid' : 'listbox'}
      tabindex={props.tabindex ?? -1}
      aria-multiselectable={ctx.multiple() ? 'true' : undefined}
      aria-readonly={!ctx.grid() && ctx.readOnly() ? 'true' : undefined}
      {...rest}
      ref={[props.ref, (node) => setEl(node)]}
      onMouseLeave={composeHandlers(props.onMouseLeave, (event) => {
        if (!untrack(ctx.keepHighlight) && untrack(ctx.autoHighlight) !== 'always') {
          ctx.setActiveIndex(null, 'pointer', event)
        }
      })}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        if (untrack(ctx.disabled) || untrack(ctx.readOnly)) {
          return
        }
        if (event.key === 'Enter') {
          const activeIdx = untrack(ctx.activeIndex)
          if (activeIdx === undefined || activeIdx === null) {
            return
          }
          event.preventDefault()
          event.stopPropagation()
          clickHighlightedItem(ctx, activeIdx, event)
        }
      })}
    >
      {resolvedChildren()}
    </Render>
  )
}

export namespace ComboboxList {
  export type State = ComboboxListState
  export type Props = ComboboxListProps
}
