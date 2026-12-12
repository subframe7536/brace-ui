import type { Accessor } from 'solid-js'

import type { TreeRootOutputValue, TreeRootValue } from './root/TreeRoot'
import type { TreeCheckedState, TreeSelectionMode } from './utils/registry'
import { createTreeState } from './utils/state'
import type {
  TreeItemInstance,
  TreeRootChangeEventDetails,
  TreeRootFocusEventDetails,
  TreeSelectionValueInput,
  TreeState,
} from './utils/state'

const TREE_STORE_STATE = Symbol('TreeStoreState')

type MaybeAccessor<T> = T | Accessor<T>

function toAccessor<T>(value: MaybeAccessor<T>): Accessor<T> {
  return typeof value === 'function' ? (value as Accessor<T>) : () => value
}

export interface CreateTreeOptions<T = unknown, Mode extends TreeSelectionMode = 'single'> {
  /**
   * The root items in the tree (static array or reactive accessor).
   */
  items: MaybeAccessor<ReadonlyArray<T>>
  itemToStringValue?: ((item: T) => string) | undefined
  itemToStringLabel?: ((item: T) => string | undefined) | undefined
  getItemChildren?: ((item: T) => ReadonlyArray<T> | undefined) | undefined
  isItemDisabled?: ((item: T) => boolean) | undefined
  isItemLeaf?: ((item: T) => boolean) | undefined
  loadChildren?: ((item: T) => Promise<ReadonlyArray<T>>) | undefined
  onLoadChildrenSuccess?: ((details: { item: T; children: ReadonlyArray<T> }) => void) | undefined
  onLoadChildrenError?: ((details: { item: T; error: unknown }) => void) | undefined
  disabled?: MaybeAccessor<boolean | undefined> | undefined
  loopFocus?: MaybeAccessor<boolean | undefined> | undefined
  expandedValue?: MaybeAccessor<ReadonlyArray<string> | undefined> | undefined
  defaultExpandedValue?: MaybeAccessor<ReadonlyArray<string> | undefined> | undefined
  onExpandedValueChange?:
    | ((value: Array<string>, eventDetails: TreeRootChangeEventDetails) => void)
    | undefined
  expandOnClick?: MaybeAccessor<boolean | undefined> | undefined
  selectionMode?: MaybeAccessor<Mode | undefined> | undefined
  value?: MaybeAccessor<TreeRootValue<Mode> | undefined> | undefined
  defaultValue?: MaybeAccessor<TreeRootValue<Mode> | undefined> | undefined
  onValueChange?:
    | ((value: TreeRootOutputValue<Mode>, eventDetails: TreeRootChangeEventDetails) => void)
    | undefined
  checkable?: MaybeAccessor<boolean | undefined> | undefined
  checkCascade?: MaybeAccessor<boolean | undefined> | undefined
  checkedValue?: MaybeAccessor<ReadonlyArray<string> | undefined> | undefined
  defaultCheckedValue?: MaybeAccessor<ReadonlyArray<string> | undefined> | undefined
  onCheckedValueChange?:
    | ((value: Array<string>, eventDetails: TreeRootChangeEventDetails) => void)
    | undefined
  typeahead?: MaybeAccessor<boolean | undefined> | undefined
  onAction?: ((item: TreeItemInstance<T>) => void) | undefined
  onItemFocused?:
    | ((item: TreeItemInstance<T> | undefined, eventDetails: TreeRootFocusEventDetails) => void)
    | undefined
}

export interface TreeStore<T = unknown> {
  readonly rootItems: Accessor<ReadonlyArray<TreeItemInstance<T>>>
  readonly flattenedItems: Accessor<ReadonlyArray<TreeItemInstance<T>>>
  readonly expandedValue: Accessor<ReadonlyArray<string>>
  readonly value: Accessor<ReadonlyArray<string>>
  readonly checkedValue: Accessor<ReadonlyArray<string>>
  readonly loadingValue: Accessor<ReadonlyArray<string>>
  readonly focusedValue: Accessor<string | undefined>
  readonly selectionMode: Accessor<TreeSelectionMode>
  expand: (value: string) => void
  collapse: (value: string) => void
  toggle: (value: string) => void
  expandAll: () => void
  collapseAll: () => void
  expandTo: (value: string) => void
  select: (value: string) => void
  deselect: (value: string) => void
  toggleSelect: (value: string) => void
  selectAll: () => void
  clearSelection: () => void
  check: (value: string) => void
  uncheck: (value: string) => void
  toggleCheck: (value: string) => void
  focus: (value: string) => void
  getItem: (value: string) => TreeItemInstance<T> | undefined
  isExpanded: (value: string) => boolean
  isSelected: (value: string) => boolean
  isLoading: (value: string) => boolean
  getCheckedState: (value: string) => TreeCheckedState
  /** @internal */
  readonly [TREE_STORE_STATE]: TreeState<T>
}

export function getTreeStoreState<T>(store: TreeStore<T>): TreeState<T> {
  return store[TREE_STORE_STATE]
}

/**
 * Creates a Solid-native headless tree store that can be queried and controlled
 * independently before mounting, and optionally passed to `<Tree.Root store={tree}>`.
 */
export function createTree<T = unknown, Mode extends TreeSelectionMode = 'single'>(
  options: CreateTreeOptions<T, Mode>,
): TreeStore<T> {
  const items = toAccessor(options.items)
  const disabled = options.disabled !== undefined ? toAccessor(options.disabled) : () => false
  const loopFocus = options.loopFocus !== undefined ? toAccessor(options.loopFocus) : () => false
  const expandedValue =
    options.expandedValue !== undefined ? toAccessor(options.expandedValue) : () => undefined
  const defaultExpandedValue =
    options.defaultExpandedValue !== undefined
      ? toAccessor(options.defaultExpandedValue)
      : () => undefined
  const expandOnClick =
    options.expandOnClick !== undefined ? toAccessor(options.expandOnClick) : () => true
  const selectionMode =
    options.selectionMode !== undefined ? toAccessor(options.selectionMode) : () => 'single' as Mode
  const value = options.value !== undefined ? toAccessor(options.value) : () => undefined
  const defaultValue =
    options.defaultValue !== undefined ? toAccessor(options.defaultValue) : () => undefined
  const checkable = options.checkable !== undefined ? toAccessor(options.checkable) : () => false
  const checkCascade =
    options.checkCascade !== undefined ? toAccessor(options.checkCascade) : () => true
  const checkedValue =
    options.checkedValue !== undefined ? toAccessor(options.checkedValue) : () => undefined
  const defaultCheckedValue =
    options.defaultCheckedValue !== undefined
      ? toAccessor(options.defaultCheckedValue)
      : () => undefined
  const typeahead = options.typeahead !== undefined ? toAccessor(options.typeahead) : () => true

  const state = createTreeState<T>({
    items,
    itemToStringValue: options.itemToStringValue,
    itemToStringLabel: options.itemToStringLabel,
    getItemChildren: options.getItemChildren,
    isItemDisabled: options.isItemDisabled,
    isItemLeaf: options.isItemLeaf,
    loadChildren: options.loadChildren,
    onLoadChildrenSuccess: options.onLoadChildrenSuccess,
    onLoadChildrenError: options.onLoadChildrenError,
    disabled: () => Boolean(disabled()),
    loopFocus: () => Boolean(loopFocus()),
    expandedValue,
    defaultExpandedValue,
    onExpandedValueChange: options.onExpandedValueChange,
    expandOnClick: () => expandOnClick() !== false,
    selectionMode: () => (selectionMode() ?? 'single') as TreeSelectionMode,
    value: () => value() as TreeSelectionValueInput,
    defaultValue: () => defaultValue() as TreeSelectionValueInput,
    onValueChange: options.onValueChange
      ? (nextValue, details) =>
          options.onValueChange?.(nextValue as TreeRootOutputValue<Mode>, details)
      : undefined,
    checkable: () => Boolean(checkable()),
    checkCascade: () => checkCascade() !== false,
    checkedValue,
    defaultCheckedValue,
    onCheckedValueChange: options.onCheckedValueChange,
    typeahead: () => typeahead() !== false,
    onAction: options.onAction,
    onItemFocused: options.onItemFocused,
  })

  return {
    rootItems: state.rootItems,
    flattenedItems: state.flattenedItems,
    expandedValue: state.expandedKeys,
    value: state.selectedKeys,
    checkedValue: state.checkedKeys,
    loadingValue: state.loadingKeys,
    focusedValue: state.navigation.focusedKey,
    selectionMode: state.selectionMode,
    expand: (key) => state.expand(key),
    collapse: (key) => state.collapse(key),
    toggle: (key) => state.toggle(key),
    expandAll: () => state.expandAll(),
    collapseAll: () => state.collapseAll(),
    expandTo: (key) => state.expandTo(key),
    select: (key) => state.select(key),
    deselect: (key) => state.deselect(key),
    toggleSelect: (key) => state.toggleSelect(key),
    selectAll: () => state.selectAll(),
    clearSelection: () => state.clearSelection(),
    check: (key) => state.check(key),
    uncheck: (key) => state.uncheck(key),
    toggleCheck: (key) => state.toggleCheck(key),
    focus: (key) => state.focus(key),
    getItem: (key) => state.getItem(key),
    isExpanded: (key) => state.isExpanded(key),
    isSelected: (key) => state.isSelected(key),
    isLoading: (key) => state.isLoading(key),
    getCheckedState: (key) => state.getCheckedState(key),
    [TREE_STORE_STATE]: state,
  }
}
