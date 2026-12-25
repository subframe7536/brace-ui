import type { JSX } from '@solidjs/web'
import { For, omit, Show } from 'solid-js'

import {
  createCollapsiblePanel,
  getPanelDimensionsStyle,
} from '../../collapsible/panel/CollapsiblePanel'
import { createCollapsibleRoot } from '../../collapsible/root/CollapsibleRootContext'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import { isRenderPropChildren } from '../../internals/utils'
import { useTreeItemContext } from '../item/TreeItemContext'
import { useTreeRootContext } from '../root/TreeRootContext'
import type { TreeItemInstance } from '../utils/state'

import * as TreeGroupCssVars from './TreeGroupCssVars'

export interface TreeGroupState extends Record<string, unknown> {
  /**
   * Whether the owning branch item is open.
   */
  open: boolean
  /**
   * Whether the owning branch item is disabled.
   */
  disabled: boolean
  /**
   * The transition status of the group.
   */
  transitionStatus: TransitionStatus
}

export interface TreeGroupProps<T = unknown> extends Omit<
  BaseUIComponentProps<'div', TreeGroup.State>,
  'children'
> {
  /**
   * Explicit nested children to render inside the group.
   * Accepts either JSX children or a render function receiving each child `TreeItemInstance`.
   */
  children: JSX.Element | ((item: TreeItemInstance<T>) => JSX.Element)
  /**
   * Whether to keep the nested child group mounted in the DOM while closed.
   * Overrides `keepMounted` on `Tree.Root`.
   */
  keepMounted?: boolean | undefined
  /**
   * Allows the browser's built-in page search to find and expand closed branch contents
   * using `hidden="until-found"`. Overrides `hiddenUntilFound` on `Tree.Root`.
   */
  hiddenUntilFound?: boolean | undefined
}

/**
 * Renders the nested `role="group"` child container of a `Tree.Item` with height transition support.
 * Requires explicit `children` (either JSX elements or a child render function).
 * Renders a `<div>` element.
 */
function TreeBranchGroup<T = unknown>(props: TreeGroupProps<T>): JSX.Element {
  const rootContext = useTreeRootContext()
  const itemContext = useTreeItemContext()

  const hiddenUntilFound = (): boolean => props.hiddenUntilFound ?? rootContext.hiddenUntilFound()
  const keepMounted = (): boolean => props.keepMounted ?? rootContext.keepMounted()

  const collapsible = createCollapsibleRoot({
    open: () => itemContext.item.open,
    defaultOpen: () => false,
    disabled: () => itemContext.item.disabled,
    onOpenChange: (nextOpen) => {
      if (nextOpen) {
        itemContext.item.expand()
      } else {
        itemContext.item.collapse()
      }
    },
  })

  const panel = createCollapsiblePanel({
    context: collapsible,
    id: () => props.id,
    hiddenUntilFound,
    keepMounted,
    heightVar: TreeGroupCssVars.treeGroupHeight,
    resetDimensionsOnIdle: true,
  })

  const state: TreeGroupState = {
    get open() {
      return collapsible.open()
    },
    get disabled() {
      return collapsible.disabled()
    },
    get transitionStatus() {
      return collapsible.transitionStatus()
    },
  }

  const elementProps = omit(props, 'keepMounted', 'hiddenUntilFound', 'ref', 'children')

  return (
    <Show when={panel.shouldRender()}>
      <Render
        defaultTag="div"
        state={state}
        role="group"
        hidden={panel.isHidden() ? (hiddenUntilFound() ? 'until-found' : true) : undefined}
        {...elementProps}
        baseStyle={getPanelDimensionsStyle(
          TreeGroupCssVars.treeGroupHeight,
          TreeGroupCssVars.treeGroupWidth,
          panel.dimensions(),
        )}
        data-open={collapsible.open() ? '' : undefined}
        data-closed={!collapsible.open() ? '' : undefined}
        data-disabled={collapsible.disabled() ? '' : undefined}
        data-starting-style={
          collapsible.transitionStatus() === 'starting' || panel.persistStartingStyle()
            ? ''
            : undefined
        }
        data-ending-style={collapsible.transitionStatus() === 'ending' ? '' : undefined}
        ref={[props.ref, (el) => panel.setPanelEl(el)]}
      >
        <Show when={isRenderPropChildren(props)} fallback={props.children as JSX.Element}>
          <For each={itemContext.item.children as Array<TreeItemInstance<T>>}>
            {props.children as (item: TreeItemInstance<T>) => JSX.Element}
          </For>
        </Show>
      </Render>
    </Show>
  )
}

export function TreeGroup<T = unknown>(props: TreeGroupProps<T>): JSX.Element {
  const rootContext = useTreeRootContext()
  const itemContext = useTreeItemContext()

  return (
    <Show when={!rootContext.virtualized() && itemContext.item.hasChildren}>
      <TreeBranchGroup {...props} />
    </Show>
  )
}

export namespace TreeGroup {
  export type Props<T = unknown> = TreeGroupProps<T>
  export type State = TreeGroupState
}
