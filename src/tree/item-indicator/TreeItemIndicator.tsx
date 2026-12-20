import type { JSX } from '@solidjs/web'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreeItemContext } from '../item/TreeItemContext'

export interface TreeItemIndicatorState extends Record<string, unknown> {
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

export interface TreeItemIndicatorProps extends BaseUIComponentProps<
  'span',
  TreeItemIndicator.State
> {}

/**
 * Pure visual expand/collapse state indicator (e.g. a chevron or spinner icon) for a `Tree.Item`.
 * Does not bind click handlers on its own; wrap it in `Tree.ItemTrigger` when using
 * `expandOnClick={false}` to restrict branch toggling to the trigger.
 * Renders a `<span>` element.
 */
export function TreeItemIndicator(props: TreeItemIndicatorProps): JSX.Element {
  const itemContext = useTreeItemContext()

  const state: TreeItemIndicatorState = {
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

  return (
    <Render
      defaultTag="span"
      state={state}
      {...props}
      aria-hidden="true"
      data-open={itemContext.item.open ? '' : undefined}
      data-closed={itemContext.item.hasChildren && !itemContext.item.open ? '' : undefined}
      data-leaf={itemContext.item.leaf ? '' : undefined}
      data-loading={itemContext.item.loading ? '' : undefined}
      data-disabled={itemContext.item.disabled ? '' : undefined}
    />
  )
}

export namespace TreeItemIndicator {
  export type Props = TreeItemIndicatorProps
  export type State = TreeItemIndicatorState
}
