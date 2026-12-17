import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreeRootContext } from '../root/TreeRootContext'
import type { TreeCheckedState } from '../utils/registry'
import type { TreeItemInstance } from '../utils/state'

import { TreeItemProvider } from './TreeItemContext'
import { TreeItemCssVars } from './TreeItemCssVars'

const ACTION_SELECTOR = '[data-tree-action]'
const INTERACTIVE_SELECTOR = `a, button, input, select, textarea, label, [role="checkbox"], [data-tree-trigger], [data-tree-checkbox], ${ACTION_SELECTOR}`
const POINTER_FOCUS_SELECTOR =
  'button, input[type="checkbox"], input[type="radio"], [role="checkbox"], [role="radio"], [data-tree-trigger], [data-tree-checkbox]'

function belongsToItem(event: Event): boolean {
  const host = event.currentTarget
  const target = event.target instanceof Element ? event.target : null
  if (!(host instanceof Element) || !target || target.closest('[role="treeitem"]') !== host) {
    return false
  }
  const group = target.closest('[role="group"]')
  return !group || !host.contains(group)
}

function isFromDescendant(event: Event, selector: string): boolean {
  const host = event.currentTarget
  const target = event.target instanceof Element ? event.target.closest(selector) : null
  return host instanceof Element && !!target && target !== host && host.contains(target)
}

export interface TreeItemState extends Record<string, unknown> {
  /**
   * One-based depth of the item in the tree.
   */
  level: number
  /**
   * Whether the branch item is open.
   */
  open: boolean
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * The check state of the item (`'checked'`, `'unchecked'`, or `'indeterminate'`).
   */
  checkedState: TreeCheckedState
  /**
   * Whether the item is disabled.
   */
  disabled: boolean
  /**
   * Whether the item has no children and cannot load any.
   */
  leaf: boolean
  /**
   * Whether a lazy branch item is currently loading its children.
   */
  loading: boolean
  /**
   * Whether the item currently holds focus within the tree.
   */
  focused: boolean
}

export interface TreeItemProps<T = unknown> extends BaseUIComponentProps<'div', TreeItem.State> {
  /**
   * The tree item instance received from `Tree.Root`'s `children` render function.
   */
  item: TreeItemInstance<T>
}

/**
 * Renders a single `role="treeitem"` node containing its `Tree.ItemRow` and, for branches,
 * an explicit `Tree.Group`.
 * Renders a `<div>` element.
 */
export function TreeItem<T = unknown>(props: TreeItemProps<T>): JSX.Element {
  const rootContext = useTreeRootContext()
  const [itemElement, setItemElement] = createSignal<HTMLElement>()

  createEffect(
    () => [itemElement(), props.item.value] as const,
    ([element, value]) => {
      if (element) {
        return rootContext.state.navigation.registerElement(value, element)
      }
    },
  )

  const state: TreeItemState = {
    get level() {
      return props.item.level
    },
    get open() {
      return props.item.open
    },
    get selected() {
      return props.item.selected
    },
    get checkedState() {
      return props.item.checkedState
    },
    get disabled() {
      return props.item.disabled
    },
    get leaf() {
      return props.item.leaf
    },
    get loading() {
      return props.item.loading
    },
    get focused() {
      return props.item.focused
    },
  }

  const onInternalClick = (event: MouseEvent) => {
    if (
      belongsToItem(event) &&
      !isFromDescendant(event, INTERACTIVE_SELECTOR) &&
      !props.item.disabled
    ) {
      rootContext.state.handleClick(event, props.item.value)
    }
  }

  const onInternalKeyDown = (event: KeyboardEvent) => {
    rootContext.state.navigation.onKeyDown(event, props.item.value)
  }

  const onInternalFocusIn = (event: FocusEvent) => {
    if (belongsToItem(event) && !props.item.disabled) {
      rootContext.state.setFocusedKey(props.item.value)
    }
  }

  const onInternalMouseDown = (event: MouseEvent) => {
    if (!belongsToItem(event) || props.item.disabled || isFromDescendant(event, ACTION_SELECTOR)) {
      return
    }
    if (
      isFromDescendant(event, POINTER_FOCUS_SELECTOR) ||
      (!isFromDescendant(event, INTERACTIVE_SELECTOR) && (event.detail > 1 || event.shiftKey))
    ) {
      event.preventDefault()
      if (event.currentTarget instanceof HTMLElement) {
        event.currentTarget.focus()
      }
    }
  }

  const elementProps = omit(
    props,
    'item',
    'ref',
    'onClick',
    'onKeyDown',
    'onFocusIn',
    'onMouseDown',
    'children',
  )

  return (
    <TreeItemProvider
      value={{
        get item() {
          return props.item
        },
      }}
    >
      <Render
        defaultTag="div"
        state={state}
        role="treeitem"
        aria-label={props.item.label}
        {...elementProps}
        baseStyle={{ [TreeItemCssVars.level]: String(props.item.level - 1) }}
        tabindex={
          props.item.disabled
            ? undefined
            : rootContext.state.navigation.isTabStop(props.item.value)
              ? 0
              : -1
        }
        aria-level={props.item.level}
        aria-posinset={props.item.posInSet}
        aria-setsize={props.item.setSize}
        aria-expanded={props.item.hasChildren ? (props.item.open ? 'true' : 'false') : undefined}
        aria-selected={
          rootContext.state.selectionMode() === 'none' || !props.item.selectable
            ? undefined
            : props.item.selected
              ? 'true'
              : 'false'
        }
        aria-checked={
          rootContext.state.options.checkable()
            ? props.item.checkedState === 'indeterminate'
              ? 'mixed'
              : props.item.checkedState === 'checked'
                ? 'true'
                : 'false'
            : undefined
        }
        aria-disabled={props.item.disabled ? 'true' : undefined}
        aria-busy={props.item.loading ? 'true' : undefined}
        data-open={props.item.open ? '' : undefined}
        data-closed={props.item.hasChildren && !props.item.open ? '' : undefined}
        data-selected={props.item.selected ? '' : undefined}
        data-checked={props.item.checkedState === 'checked' ? '' : undefined}
        data-indeterminate={props.item.checkedState === 'indeterminate' ? '' : undefined}
        data-disabled={props.item.disabled ? '' : undefined}
        data-leaf={props.item.leaf ? '' : undefined}
        data-loading={props.item.loading ? '' : undefined}
        data-focused={props.item.focused ? '' : undefined}
        ref={[props.ref, setItemElement]}
        onClick={composeHandlers(props.onClick, onInternalClick)}
        onKeyDown={composeHandlers(props.onKeyDown, onInternalKeyDown)}
        onFocusIn={composeHandlers(props.onFocusIn, onInternalFocusIn)}
        onMouseDown={composeHandlers(props.onMouseDown, onInternalMouseDown)}
      >
        {props.children}
      </Render>
    </TreeItemProvider>
  )
}

export namespace TreeItem {
  export type Props<T = unknown> = TreeItemProps<T>
  export type State = TreeItemState
}
