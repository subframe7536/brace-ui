import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreeItemContext } from '../item/TreeItemContext'
import { useTreeRootContext } from '../root/TreeRootContext'

export interface TreeItemTriggerState extends Record<string, unknown> {
  /**
   * Whether the owning branch item is open.
   */
  open: boolean
  /**
   * Whether the owning item is a leaf with no children.
   */
  leaf: boolean
  /**
   * Whether the owning lazy branch is currently loading its children.
   */
  loading: boolean
  /**
   * Whether the owning item is disabled.
   */
  disabled: boolean
}

export interface TreeItemTriggerProps extends BaseUIComponentProps<'span', TreeItemTrigger.State> {}

/**
 * Expand/collapse trigger for a `Tree.Item`. Clicking it toggles the branch without
 * adding an extra tab stop (the `treeitem` owns keyboard focus and expansion).
 * Renders a `<span>` element.
 */
export function TreeItemTrigger(props: TreeItemTriggerProps): JSX.Element {
  const rootContext = useTreeRootContext()
  const itemContext = useTreeItemContext()

  const state: TreeItemTriggerState = {
    get open() {
      return itemContext.item.open
    },
    get leaf() {
      return itemContext.item.leaf
    },
    get loading() {
      return itemContext.item.loading
    },
    get disabled() {
      return itemContext.item.disabled
    },
  }

  const onInternalClick = (event: MouseEvent) => {
    event.preventDefault()
    rootContext.state.toggle(itemContext.item.value, event)
  }

  const elementProps = omit(props, 'onClick', 'children')

  return (
    <Render
      defaultTag="span"
      state={state}
      {...elementProps}
      aria-hidden="true"
      data-tree-trigger=""
      data-open={itemContext.item.open ? '' : undefined}
      data-closed={itemContext.item.hasChildren && !itemContext.item.open ? '' : undefined}
      data-leaf={itemContext.item.leaf ? '' : undefined}
      data-loading={itemContext.item.loading ? '' : undefined}
      data-disabled={itemContext.item.disabled ? '' : undefined}
      onClick={composeHandlers(props.onClick, onInternalClick)}
    >
      {props.children}
    </Render>
  )
}

export namespace TreeItemTrigger {
  export type Props = TreeItemTriggerProps
  export type State = TreeItemTriggerState
}
