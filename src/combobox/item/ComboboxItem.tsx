import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { composeHandlers } from '../../internals/events'
import { compareItemEquality } from '../../internals/item-equality'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import { useComboboxRowContext } from '../row/ComboboxRowContext'

import { ComboboxItemContextProvider } from './ComboboxItemContext'

export interface ComboboxItemState extends Record<string, unknown> {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
}

export interface ComboboxItemProps
  extends NativeButtonProps, BaseUIComponentProps<'div', ComboboxItemState> {
  /**
   * A unique value that identifies this item.
   * @default null
   */
  value?: any
  /**
   * The index of the item in the list. Improves performance when specified.
   */
  index?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * An individual item in the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxItem(props: ComboboxItemProps): JSX.Element {
  const ctx = useComboboxRootContext()
  const isRow = useComboboxRowContext()
  const id = createId(() => props.id, 'combobox-item')
  const [el, setEl] = createSignal<HTMLElement>()

  const itemValue = () => (props.value !== undefined ? props.value : null)
  // Honor root disabled, explicit item disabled prop, and logical item `{ disabled: true }` metadata.
  const disabled = () =>
    ctx.disabled() || Boolean(props.disabled) || ctx.isItemDisabled(itemValue())
  const selected = createMemo(() => ctx.isValueSelected(itemValue()))
  const resolvedIndex = createMemo<number | undefined>(() => {
    if (props.index !== undefined) {
      return props.index
    }
    if (!ctx.virtualized()) {
      return undefined
    }
    const list = ctx.flatFilteredItems()
    const eq = ctx.isItemEqualToValue()
    const resolvedVal = ctx.resolveItemValue(itemValue())
    const idx = list.findIndex((entry) =>
      compareItemEquality(ctx.resolveSourceItemValue(entry), resolvedVal, eq),
    )
    return idx >= 0 ? idx : undefined
  })
  // A virtualized item that is not among the filtered values is neither registered nor given an id.
  const unregistered = () =>
    props.index === undefined && ctx.logicalVirtualized() && resolvedIndex() === undefined
  const highlightedById = ctx.useItemHighlighted
    ? ctx.useItemHighlighted(id)
    : () => ctx.highlightedId() === id()
  const highlightedByIndex = ctx.useItemHighlightedByIndex?.(resolvedIndex)
  const highlighted = () => {
    if (ctx.virtualized()) {
      const idx = resolvedIndex()
      if (idx !== undefined) {
        return highlightedByIndex ? highlightedByIndex() : ctx.activeIndex() === idx
      }
    }
    return highlightedById()
  }

  createEffect(
    () => ({ node: el(), itemId: id(), val: itemValue(), idx: resolvedIndex() }),
    ({ node, itemId, val, idx }) => {
      if (!node || untrack(unregistered)) {
        return
      }
      return ctx.registerItem({
        id: itemId,
        value: val,
        disabled,
        element: el,
        index: () => idx,
      })
    },
  )

  const state: ComboboxItemState = {
    get disabled() {
      return disabled()
    },
    get selected() {
      return selected()
    },
    get highlighted() {
      return highlighted()
    },
  }

  const buttonBehavior = createButtonBehavior({
    disabled,
    focusableWhenDisabled: () => true,
    nativeButton: () => Boolean(props.nativeButton),
    composite: () => true,
    type: () => (props as { type?: JSX.ButtonHTMLAttributes<HTMLButtonElement>['type'] }).type,
  })

  const rest = omit(
    props,
    'id',
    'nativeButton',
    'value',
    'index',
    'disabled',
    'ref',
    'onClick',
    'onPointerDown',
    'onMouseDown',
    'onMouseUp',
    'onMouseMove',
  )

  return (
    <ComboboxItemContextProvider value={{ selected, highlighted, disabled }}>
      <Render
        defaultTag="div"
        state={state}
        id={unregistered() ? undefined : id()}
        {...(buttonBehavior.type()
          ? ({ type: buttonBehavior.type() } as Record<string, unknown>)
          : {})}
        role={isRow ? 'gridcell' : 'option'}
        tabindex={highlighted() ? 0 : -1}
        aria-selected={ctx.selectionMode() !== 'none' ? (selected() ? 'true' : 'false') : undefined}
        aria-disabled={buttonBehavior.ariaDisabled()}
        data-selected={ctx.selectionMode() !== 'none' && selected()}
        data-highlighted={highlighted()}
        data-disabled={disabled()}
        {...rest}
        ref={[props.ref, (node) => setEl(node)]}
        onPointerDown={composeHandlers(props.onPointerDown, (event) => {
          event.preventDefault()
        })}
        onMouseDown={composeHandlers(props.onMouseDown, (event) => {
          // Keep focus on the input when clicking items
          event.preventDefault()
        })}
        onMouseUp={composeHandlers(props.onMouseUp, (event) => {
          if (
            !ctx.isTriggerDragActive() ||
            untrack(disabled) ||
            untrack(ctx.readOnly) ||
            event.button !== 0 ||
            !untrack(highlighted)
          ) {
            return
          }
          ctx.setTriggerDragActive(false)
          ctx.handleSelection(
            untrack(() => ctx.resolveItemValue(itemValue())),
            event,
            'item-press',
          )
        })}
        onMouseMove={composeHandlers(props.onMouseMove, (event) => {
          if (untrack(disabled) || !untrack(ctx.highlightItemOnHover) || untrack(highlighted)) {
            return
          }
          if (untrack(ctx.virtualized)) {
            const idx = untrack(resolvedIndex)
            if (idx !== undefined && idx >= 0 && untrack(ctx.activeIndex) !== idx) {
              ctx.setActiveIndex(idx, 'pointer', event)
            }
            return
          }
          const currentId = untrack(id)
          const idx = untrack(ctx.items).findIndex((item) => item.id === currentId)
          if (idx >= 0 && untrack(ctx.activeIndex) !== idx) {
            ctx.setActiveIndex(idx, 'pointer', event)
          }
        })}
        onClick={composeHandlers(props.onClick, (event) => {
          if (untrack(disabled) || untrack(ctx.readOnly)) {
            event.preventDefault()
            return
          }
          ctx.handleSelection(
            untrack(() => ctx.resolveItemValue(itemValue())),
            event,
            'item-press',
          )
        })}
      />
    </ComboboxItemContextProvider>
  )
}

export namespace ComboboxItem {
  export type State = ComboboxItemState
  export type Props = ComboboxItemProps
}
