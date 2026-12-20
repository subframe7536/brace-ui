import type { JSX } from '@solidjs/web'
import { createMemo, For } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreeItemContext } from '../item/TreeItemContext'

export interface TreeIndentGuideState extends Record<string, unknown> {
  /**
   * One-based depth of the owning item in the tree.
   */
  level: number
  /**
   * Zero-based ancestor depth represented by this guide segment.
   */
  depth: number
  /**
   * Whether the owning branch item is open.
   */
  open: boolean
  /**
   * Whether the owning item is selected.
   */
  selected: boolean
  /**
   * Whether the owning item is disabled.
   */
  disabled: boolean
  /**
   * Whether the owning item is a leaf with no children.
   */
  leaf: boolean
}

export interface TreeIndentGuideProps extends BaseUIComponentProps<'span', TreeIndentGuide.State> {}

/**
 * Renders one indent guide segment per ancestor depth of the surrounding `Tree.Item`,
 * allowing full-width item rows without padding-based indentation.
 * Renders zero or more `<span>` elements.
 */
export function TreeIndentGuide(props: TreeIndentGuideProps): JSX.Element {
  const itemContext = useTreeItemContext()
  const depths = createMemo(() =>
    Array.from({ length: Math.max(0, itemContext.item.level - 1) }, (_, index) => index),
  )

  return (
    <For each={depths()}>
      {(depth) => {
        const state: TreeIndentGuideState = {
          get level() {
            return itemContext.item.level
          },
          depth,
          get open() {
            return itemContext.item.open
          },
          get selected() {
            return itemContext.item.selected
          },
          get disabled() {
            return itemContext.item.disabled
          },
          get leaf() {
            return itemContext.item.leaf
          },
        }

        return (
          <Render
            defaultTag="span"
            state={state}
            aria-hidden="true"
            {...props}
            data-tree-indent-guide
            data-depth={depth}
            data-level={itemContext.item.level}
            data-open={itemContext.item.open ? '' : undefined}
            data-closed={itemContext.item.hasChildren && !itemContext.item.open ? '' : undefined}
            data-selected={itemContext.item.selected ? '' : undefined}
            data-disabled={itemContext.item.disabled ? '' : undefined}
          />
        )
      }}
    </For>
  )
}

export namespace TreeIndentGuide {
  export type Props = TreeIndentGuideProps
  export type State = TreeIndentGuideState
}
