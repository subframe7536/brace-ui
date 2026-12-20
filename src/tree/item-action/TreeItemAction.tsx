import type { JSX } from '@solidjs/web'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreeItemContext } from '../item/TreeItemContext'

export interface TreeItemActionState extends Record<string, unknown> {
  /**
   * Whether the owning item is selected.
   */
  selected: boolean
  /**
   * Whether the owning item is disabled.
   */
  disabled: boolean
}

export interface TreeItemActionProps extends BaseUIComponentProps<'div', TreeItemAction.State> {}

/**
 * Container for trailing interactive actions inside a `Tree.Item`.
 * Clicks inside `Tree.ItemAction` never select or expand the owning item.
 * Renders a `<div>` element.
 */
export function TreeItemAction(props: TreeItemActionProps): JSX.Element {
  const itemContext = useTreeItemContext()

  const state: TreeItemActionState = {
    get selected() {
      return itemContext.item.selected
    },
    get disabled() {
      return itemContext.item.disabled
    },
  }

  return <Render defaultTag="div" state={state} {...props} data-tree-action />
}

export namespace TreeItemAction {
  export type Props = TreeItemActionProps
  export type State = TreeItemActionState
}
