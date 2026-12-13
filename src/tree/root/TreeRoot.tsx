import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, For, Match, omit, Switch, untrack } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { getTreeStoreState } from '../createTree'
import type { TreeStore } from '../createTree'
import { TreeGroup } from '../group/TreeGroup'
import { TreeIndentGuide } from '../indent-guide/TreeIndentGuide'
import { TreeItemCheckbox } from '../item-checkbox/TreeItemCheckbox'
import { TreeItemIndicator } from '../item-indicator/TreeItemIndicator'
import { TreeItemLabel } from '../item-label/TreeItemLabel'
import { TreeItemRow } from '../item-row/TreeItemRow'
import { TreeItemTrigger } from '../item-trigger/TreeItemTrigger'
import { TreeItem } from '../item/TreeItem'
import type { TreeCheckedState, TreeSelectionMode } from '../utils/registry'
import { createTreeState } from '../utils/state'
import type {
  TreeItemInstance,
  TreeRootChangeEventDetails,
  TreeRootChangeEventReason,
  TreeRootFocusEventDetails,
  TreeSelectionValueInput,
} from '../utils/state'

import { TreeRootProvider } from './TreeRootContext'

export type {
  TreeCheckedState,
  TreeItemInstance,
  TreeRootChangeEventDetails,
  TreeRootChangeEventReason,
  TreeRootFocusEventDetails,
  TreeSelectionMode,
}

export type TreeRootValue<Mode extends TreeSelectionMode = 'single'> = Mode extends 'multiple'
  ? ReadonlyArray<string>
  : Mode extends 'none'
    ? never
    : string | null

export type TreeRootOutputValue<Mode extends TreeSelectionMode = 'single'> = Mode extends 'multiple'
  ? Array<string>
  : Mode extends 'none'
    ? never
    : string | null

export interface TreeRootState extends Record<string, unknown> {
  /**
   * Whether the entire tree is disabled.
   */
  disabled: boolean
  /**
   * The active selection mode (`'none'`, `'single'`, or `'multiple'`).
   */
  selectionMode: TreeSelectionMode
  /**
   * Whether checkboxes are enabled on tree items.
   */
  checkable: boolean
}

export interface TreeRootActions<T = unknown> {
  /** Expands a branch. A lazy branch loads its children first. */
  expand: (value: string) => void
  /** Collapses an open branch. */
  collapse: (value: string) => void
  /** Toggles a branch's open state. */
  toggle: (value: string) => void
  /** Expands every enabled branch. */
  expandAll: () => void
  /** Collapses every open branch except disabled ones. */
  collapseAll: () => void
  /** Expands every ancestor of the item so it becomes visible. */
  expandTo: (value: string) => void
  /** Selects the item. */
  select: (value: string) => void
  /** Removes the item from the selection. */
  deselect: (value: string) => void
  /** Toggles selection of the item. */
  toggleSelect: (value: string) => void
  /** Selects every enabled loaded item in `'multiple'` mode. */
  selectAll: () => void
  /** Clears all selected items. */
  clearSelection: () => void
  /** Checks the item (and enabled descendants when `checkCascade` is enabled). */
  check: (value: string) => void
  /** Unchecks the item (and enabled descendants when `checkCascade` is enabled). */
  uncheck: (value: string) => void
  /** Toggles the check state of the item. */
  toggleCheck: (value: string) => void
  /** Moves the roving tab stop and DOM focus to the item, expanding ancestors if needed. */
  focus: (value: string) => void
  /** Returns the item instance for a value, or `undefined`. */
  getItem: (value: string) => TreeItemInstance<T> | undefined
  /** Returns whether the branch with this value is currently loading its children. */
  isLoading: (value: string) => boolean
  /** Returns the currently expanded item values. */
  getExpandedValue: () => ReadonlyArray<string>
  /** Returns the currently selected item values. */
  getValue: () => ReadonlyArray<string>
  /** Returns the currently checked item values. */
  getCheckedValue: () => ReadonlyArray<string>
  /** Returns the currently focused item value, if any. */
  getFocusedValue: () => string | undefined
  /** Returns the visible items in pre-order. */
  getFlattenedItems: () => ReadonlyArray<TreeItemInstance<T>>
}

export interface TreeRootBaseProps<T = unknown> extends Omit<
  BaseUIComponentProps<'div', TreeRoot.State>,
  'children'
> {
  /**
   * Whether the tree rows are rendered by an external virtualizer.
   * When `true`, nested `Tree.Group` containers are skipped so flattened items can be positioned directly.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Whether closed branches keep their child `role="group"` mounted in the DOM.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Allows the browser's built-in page search to find and expand closed branch contents
   * using `hidden="until-found"`.
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Render function for each visible item, or custom JSX children (such as a virtualized list
   * reading `Tree.useFlattenedItems()`). Defaults to a `Tree.Item` with `Tree.ItemRow`,
   * `Tree.IndentGuide`, `Tree.ItemTrigger`, `Tree.ItemIndicator`, `Tree.ItemCheckbox`,
   * `Tree.ItemLabel`, and `Tree.Group`.
   */
  children?: JSX.Element | ((item: TreeItemInstance<T>) => JSX.Element) | undefined
  /**
   * A ref callback receiving imperative tree actions.
   */
  actionsRef?: ((actions: TreeRootActions<T>) => void) | undefined
}

type TreeRootOwnedStateKeys =
  | 'items'
  | 'itemToStringValue'
  | 'itemToStringLabel'
  | 'getItemChildren'
  | 'isItemDisabled'
  | 'isItemLeaf'
  | 'loadChildren'
  | 'onLoadChildrenSuccess'
  | 'onLoadChildrenError'
  | 'disabled'
  | 'loopFocus'
  | 'expandedValue'
  | 'defaultExpandedValue'
  | 'onExpandedValueChange'
  | 'expandOnClick'
  | 'selectionMode'
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'checkable'
  | 'checkCascade'
  | 'checkedValue'
  | 'defaultCheckedValue'
  | 'onCheckedValueChange'
  | 'typeahead'
  | 'onAction'
  | 'onItemFocused'

export interface TreeRootStoreProps<T = unknown>
  extends TreeRootBaseProps<T>, Partial<Record<TreeRootOwnedStateKeys, never>> {
  /**
   * External tree store created by `Tree.createTree(...)` (or `createTree(...)`).
   *
   * Single-owner contract: when `store` is supplied, all items, state, configuration, and
   * callbacks are owned by the store rather than `Tree.Root` props. The store reference is
   * bound once at setup time (not reactively swapped) and is intended for a single mounted
   * `Tree.Root` instance.
   */
  store: TreeStore<T>
}

export type TreeRootProps<T = unknown, Mode extends TreeSelectionMode = 'single'> =
  | TreeRootOwnedProps<T, Mode>
  | TreeRootStoreProps<T>

export interface TreeRootOwnedProps<
  T = unknown,
  Mode extends TreeSelectionMode = 'single',
> extends TreeRootBaseProps<T> {
  /**
   * The root items to render in the tree.
   */
  items: ReadonlyArray<T>
  store?: never | undefined
  /**
   * Converts an item to its unique string identifier.
   * Defaults to the item itself when it is a string, otherwise `item.id`, `item.value`, or its index path.
   */
  itemToStringValue?: ((item: T) => string) | undefined
  /**
   * Converts an item to its accessible label and typeahead string.
   * Defaults to the item itself when it is a string, otherwise `item.label`, `item.name`, or its value.
   */
  itemToStringLabel?: ((item: T) => string | undefined) | undefined
  /**
   * Returns the children of an item. Defaults to `item.children` when present.
   * Return `undefined` with `loadChildren` set to mark an item as a lazy branch.
   */
  getItemChildren?: ((item: T) => ReadonlyArray<T> | undefined) | undefined
  /**
   * Returns whether an item is disabled. Defaults to `Boolean(item.disabled)`.
   */
  isItemDisabled?: ((item: T) => boolean) | undefined
  /**
   * Marks an item as a leaf so it is never treated as a lazy branch when `loadChildren` is set.
   */
  isItemLeaf?: ((item: T) => boolean) | undefined
  /**
   * Loads the children of a lazy branch on demand.
   */
  loadChildren?: ((item: T) => Promise<ReadonlyArray<T>>) | undefined
  /**
   * Callback fired after `loadChildren` resolves for an item.
   */
  onLoadChildrenSuccess?: ((details: { item: T; children: ReadonlyArray<T> }) => void) | undefined
  /**
   * Callback fired when `loadChildren` rejects or throws for an item.
   */
  onLoadChildrenError?: ((details: { item: T; error: unknown }) => void) | undefined
  /**
   * Whether the entire tree should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether arrow-key navigation loops from the last visible item back to the first and vice versa.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * Controlled values of open branches.
   */
  expandedValue?: ReadonlyArray<string> | undefined
  /**
   * Initial values of open branches for uncontrolled usage.
   * @default []
   */
  defaultExpandedValue?: ReadonlyArray<string> | undefined
  /**
   * Event handler called when the open branches change.
   */
  onExpandedValueChange?:
    | ((value: Array<string>, eventDetails: TreeRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether clicking a branch row toggles its open state.
   * @default true
   */
  expandOnClick?: boolean | undefined
  /**
   * How many items can be selected (`'none'`, `'single'`, or `'multiple'`).
   * @default 'single'
   */
  selectionMode?: Mode | undefined
  /**
   * Controlled selected value (`string | null` in `'single'` mode, `ReadonlyArray<string>` in `'multiple'` mode).
   */
  value?: TreeRootValue<Mode> | undefined
  /**
   * Initial selected value for uncontrolled usage (`string | null` in `'single'` mode, `ReadonlyArray<string>` in `'multiple'` mode).
   */
  defaultValue?: TreeRootValue<Mode> | undefined
  /**
   * Event handler called when the selected value changes.
   */
  onValueChange?:
    | ((value: TreeRootOutputValue<Mode>, eventDetails: TreeRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether items expose a check state (`aria-checked` and `Tree.ItemCheckbox`).
   * @default false
   */
  checkable?: boolean | undefined
  /**
   * Whether checking a branch cascades to enabled descendants and derives indeterminate state.
   * @default true
   */
  checkCascade?: boolean | undefined
  /**
   * Controlled values of checked items.
   */
  checkedValue?: ReadonlyArray<string> | undefined
  /**
   * Initial values of checked items for uncontrolled usage.
   * @default []
   */
  defaultCheckedValue?: ReadonlyArray<string> | undefined
  /**
   * Event handler called when the checked values change.
   */
  onCheckedValueChange?:
    | ((value: Array<string>, eventDetails: TreeRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether typing characters moves focus to the next matching visible item.
   * @default true
   */
  typeahead?: boolean | undefined
  /**
   * Callback fired when an item is activated with `Enter`.
   */
  onAction?: ((item: TreeItemInstance<T>) => void) | undefined
  /**
   * Callback fired when keyboard navigation or imperative focus moves to an item,
   * providing its flattened pre-order index for external virtualization.
   */
  onItemFocused?:
    | ((item: TreeItemInstance<T> | undefined, eventDetails: TreeRootFocusEventDetails) => void)
    | undefined
}

function DefaultTreeItem<T>(props: { item: TreeItemInstance<T> }): JSX.Element {
  return (
    <TreeItem item={props.item}>
      <TreeItemRow>
        <TreeIndentGuide />
        <TreeItemTrigger>
          <TreeItemIndicator />
        </TreeItemTrigger>
        <TreeItemCheckbox />
        <TreeItemLabel />
      </TreeItemRow>
      <TreeGroup>{(child) => <DefaultTreeItem item={child} />}</TreeGroup>
    </TreeItem>
  )
}

/**
 * Groups all parts of an accessible hierarchical tree view with keyboard navigation,
 * expansion, single/multi selection, cascading checkboxes, and lazy loading.
 * Renders a `<div>` element with `role="tree"`.
 */
export function TreeRoot<T = unknown, Mode extends TreeSelectionMode = 'single'>(
  props: TreeRootProps<T, Mode>,
): JSX.Element {
  const [rootElement, setRootElement] = createSignal<HTMLElement>()

  const ownedProps = props as TreeRootOwnedProps<T, Mode>
  const externalStore = untrack(() => props.store)
  const treeState = externalStore
    ? getTreeStoreState(externalStore)
    : createTreeState<T>({
        items: () => ownedProps.items ?? [],
        get itemToStringValue() {
          return ownedProps.itemToStringValue
        },
        get getItemChildren() {
          return ownedProps.getItemChildren
        },
        get itemToStringLabel() {
          return ownedProps.itemToStringLabel
        },
        get isItemDisabled() {
          return ownedProps.isItemDisabled
        },
        get isItemLeaf() {
          return ownedProps.isItemLeaf
        },
        get loadChildren() {
          return ownedProps.loadChildren
        },
        onLoadChildrenSuccess: (details) => ownedProps.onLoadChildrenSuccess?.(details),
        onLoadChildrenError: (details) => ownedProps.onLoadChildrenError?.(details),
        disabled: () => Boolean(ownedProps.disabled),
        loopFocus: () => Boolean(ownedProps.loopFocus),
        expandedValue: () => ownedProps.expandedValue,
        defaultExpandedValue: () => ownedProps.defaultExpandedValue,
        onExpandedValueChange: (value, details) =>
          ownedProps.onExpandedValueChange?.(value, details),
        expandOnClick: () => ownedProps.expandOnClick !== false,
        selectionMode: () => ownedProps.selectionMode ?? 'single',
        value: () => ownedProps.value as TreeSelectionValueInput,
        defaultValue: () => ownedProps.defaultValue as TreeSelectionValueInput,
        onValueChange: (value, details) =>
          ownedProps.onValueChange?.(value as TreeRootOutputValue<Mode>, details),
        checkable: () => Boolean(ownedProps.checkable),
        checkCascade: () => ownedProps.checkCascade !== false,
        checkedValue: () => ownedProps.checkedValue,
        defaultCheckedValue: () => ownedProps.defaultCheckedValue,
        onCheckedValueChange: (value, details) => ownedProps.onCheckedValueChange?.(value, details),
        typeahead: () => ownedProps.typeahead !== false,
        onAction: (item) => ownedProps.onAction?.(item),
        onItemFocused: (item, details) => ownedProps.onItemFocused?.(item, details),
      })

  createEffect(rootElement, (element) => {
    if (!element) {
      return
    }
    return treeState.navigation.registerRoot(element)
  })

  const actions: TreeRootActions<T> = {
    expand: (value) => treeState.expand(value),
    collapse: (value) => treeState.collapse(value),
    toggle: (value) => treeState.toggle(value),
    expandAll: () => treeState.expandAll(),
    collapseAll: () => treeState.collapseAll(),
    expandTo: (value) => treeState.expandTo(value),
    select: (value) => treeState.select(value),
    deselect: (value) => treeState.deselect(value),
    toggleSelect: (value) => treeState.toggleSelect(value),
    selectAll: () => treeState.selectAll(),
    clearSelection: () => treeState.clearSelection(),
    check: (value) => treeState.check(value),
    uncheck: (value) => treeState.uncheck(value),
    toggleCheck: (value) => treeState.toggleCheck(value),
    focus: (value) => treeState.focus(value),
    getItem: (value) => treeState.getItem(value),
    isLoading: (value) => treeState.isLoading(value),
    getExpandedValue: () => treeState.expandedKeys(),
    getValue: () => treeState.selectedKeys(),
    getCheckedValue: () => treeState.checkedKeys(),
    getFocusedValue: () => treeState.navigation.focusedKey(),
    getFlattenedItems: () => treeState.flattenedItems(),
  }

  createEffect(
    () => props.actionsRef,
    (actionsRef) => {
      if (typeof actionsRef === 'function') {
        actionsRef(actions)
      }
    },
  )

  const isDisabled = () => treeState.options.disabled()
  const isCheckable = () => treeState.options.checkable()

  const state: TreeRootState = {
    get disabled() {
      return isDisabled()
    },
    get selectionMode() {
      return treeState.selectionMode()
    },
    get checkable() {
      return isCheckable()
    },
  }

  const elementProps = omit(
    props,
    'items',
    'store',
    'itemToStringValue',
    'itemToStringLabel',
    'getItemChildren',
    'isItemDisabled',
    'isItemLeaf',
    'loadChildren',
    'onLoadChildrenSuccess',
    'onLoadChildrenError',
    'disabled',
    'loopFocus',
    'expandedValue',
    'defaultExpandedValue',
    'onExpandedValueChange',
    'expandOnClick',
    'selectionMode',
    'value',
    'defaultValue',
    'onValueChange',
    'checkable',
    'checkCascade',
    'checkedValue',
    'defaultCheckedValue',
    'onCheckedValueChange',
    'typeahead',
    'onAction',
    'onItemFocused',
    'virtualized',
    'keepMounted',
    'hiddenUntilFound',
    'actionsRef',
    'ref',
    'children',
  )

  return (
    <TreeRootProvider
      value={{
        state: treeState,
        keepMounted: () => Boolean(props.keepMounted),
        hiddenUntilFound: () => Boolean(props.hiddenUntilFound),
        virtualized: () => Boolean(props.virtualized),
      }}
    >
      <Render
        defaultTag="div"
        state={state}
        role="tree"
        aria-disabled={isDisabled() ? 'true' : undefined}
        aria-multiselectable={treeState.selectionMode() === 'multiple' ? 'true' : undefined}
        {...elementProps}
        ref={[props.ref, setRootElement]}
        data-disabled={isDisabled() ? '' : undefined}
        data-selection-mode={treeState.selectionMode()}
        data-checkable={isCheckable() ? '' : undefined}
      >
        {(() => {
          const child = props.children
          return (
            <Switch
              fallback={
                <For each={treeState.rootItems()}>{(item) => <DefaultTreeItem item={item} />}</For>
              }
            >
              <Match
                when={
                  typeof child === 'function' && (child as (...args: Array<any>) => any).length > 0
                }
              >
                <For each={treeState.rootItems()}>
                  {(item) => (child as (entry: TreeItemInstance<T>) => JSX.Element)(item)}
                </For>
              </Match>
              <Match when={child !== undefined}>{child as JSX.Element}</Match>
            </Switch>
          )
        })()}
      </Render>
    </TreeRootProvider>
  )
}

export namespace TreeRoot {
  export type Props<T = unknown, Mode extends TreeSelectionMode = 'single'> = TreeRootProps<T, Mode>
  export type State = TreeRootState
  export type Actions<T = unknown> = TreeRootActions<T>
  export type ItemInstance<T = unknown> = TreeItemInstance<T>
  export type SelectionMode = TreeSelectionMode
  export type Value<Mode extends TreeSelectionMode = 'single'> = TreeRootValue<Mode>
  export type OutputValue<Mode extends TreeSelectionMode = 'single'> = TreeRootOutputValue<Mode>
  export type CheckedState = TreeCheckedState
  export type ChangeEventReason = TreeRootChangeEventReason
  export type ChangeEventDetails = TreeRootChangeEventDetails
  export type FocusEventDetails = TreeRootFocusEventDetails
}
