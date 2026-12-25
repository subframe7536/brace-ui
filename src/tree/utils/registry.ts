export type TreeSelectionMode = 'none' | 'single' | 'multiple'

/** Cascading check state of one node. */
export type TreeCheckedState = 'checked' | 'unchecked' | 'indeterminate'

export interface TreeRegistryOptions<T> {
  itemToStringValue?: ((item: T) => string) | undefined
  getItemChildren?: ((item: T) => ReadonlyArray<T> | undefined) | undefined
  itemToStringLabel?: ((item: T) => string | undefined) | undefined
  isItemDisabled?: ((item: T) => boolean) | undefined
  isItemSelectable?: ((item: T) => boolean) | undefined
  isItemLeaf?: ((item: T) => boolean) | undefined
  loadChildren?: ((item: T) => Promise<ReadonlyArray<T>>) | undefined
  disabled?: boolean | undefined
}

export interface TreeNode<T> {
  key: string
  raw: T
  parentKey: string | undefined
  childrenKeys: ReadonlyArray<string>
  /** One-based position among siblings, matching `aria-posinset`. */
  posInSet: number
  /** Total sibling count, matching `aria-setsize`. */
  setSize: number
  /** One-based depth, matching `aria-level`. */
  level: number
  /** True for nodes with known children and for unloaded lazy branches. */
  hasChildren: boolean
  /** True when the node is a lazy branch whose children have not been loaded. */
  needsLoad: boolean
  disabled: boolean
  selectable: boolean
  label: string
}

/** Children fetched by `loadChildren`, kept only while the node keeps the same source item. */
export interface LoadedChildren<T> {
  raw: T
  children: ReadonlyArray<T>
}

export interface TreeRegistry<T> {
  /** Nodes indexed by value in pre-order. */
  nodes: ReadonlyMap<string, TreeNode<T>>
  rootKeys: ReadonlyArray<string>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function defaultItemToStringValue<T>(raw: T, fallbackPath: string): string {
  if (typeof raw === 'string') {
    return raw
  }
  if (isRecord(raw)) {
    if (typeof raw.id === 'string' || typeof raw.id === 'number') {
      return String(raw.id)
    }
    if (typeof raw.value === 'string' || typeof raw.value === 'number') {
      return String(raw.value)
    }
  }
  return fallbackPath
}

function defaultItemToStringLabel<T>(raw: T, value: string): string {
  if (typeof raw === 'string') {
    return raw
  }
  if (isRecord(raw)) {
    if (typeof raw.label === 'string') {
      return raw.label
    }
    if (typeof raw.name === 'string') {
      return raw.name
    }
  }
  return value
}

function defaultGetItemChildren<T>(raw: T): ReadonlyArray<T> | undefined {
  if (isRecord(raw) && Array.isArray(raw.children)) {
    return raw.children as ReadonlyArray<T>
  }
  return undefined
}

function defaultIsItemDisabled<T>(raw: T): boolean {
  return isRecord(raw) && raw.disabled === true
}

/** Indexes nested data by value in pre-order. A value seen more than once keeps its first occurrence. */
export function buildRegistry<T>(
  items: ReadonlyArray<T>,
  options: TreeRegistryOptions<T>,
  loaded: Readonly<Record<string, LoadedChildren<T>>>,
): TreeRegistry<T> {
  const nodes = new Map<string, TreeNode<T>>()
  const canLoad = Boolean(options.loadChildren)
  const rootDisabled = Boolean(options.disabled)

  function visit(
    list: ReadonlyArray<T>,
    parentKey: string | undefined,
    level: number,
    pathPrefix: string,
  ): Array<string> {
    const keys: Array<string> = []
    const siblingNodes: Array<TreeNode<T>> = []
    list.forEach((raw, index) => {
      const path = pathPrefix ? `${pathPrefix}.${index}` : String(index)
      const key = options.itemToStringValue
        ? options.itemToStringValue(raw)
        : defaultItemToStringValue(raw, path)
      if (nodes.has(key)) {
        return
      }
      const cached = loaded[key]
      const rawChildren = options.getItemChildren
        ? options.getItemChildren(raw)
        : defaultGetItemChildren(raw)
      const children = rawChildren ?? (cached?.raw === raw ? cached.children : undefined)
      const needsLoad = children === undefined && canLoad && !options.isItemLeaf?.(raw)
      const disabled =
        rootDisabled ||
        (options.isItemDisabled ? options.isItemDisabled(raw) : defaultIsItemDisabled(raw))
      const selectable = options.isItemSelectable ? options.isItemSelectable(raw) : true
      const label = options.itemToStringLabel
        ? (options.itemToStringLabel(raw) ?? key)
        : defaultItemToStringLabel(raw, key)
      const node: TreeNode<T> = {
        key,
        raw,
        parentKey,
        childrenKeys: [],
        posInSet: 0,
        setSize: 0,
        level,
        hasChildren: children ? children.length > 0 : needsLoad,
        needsLoad,
        disabled,
        selectable,
        label,
      }
      nodes.set(key, node)
      keys.push(key)
      siblingNodes.push(node)
      if (children?.length) {
        node.childrenKeys = visit(children, key, level + 1, path)
      }
    })
    const setSize = siblingNodes.length
    for (let i = 0; i < setSize; i += 1) {
      siblingNodes[i]!.posInSet = i + 1
      siblingNodes[i]!.setSize = setSize
    }
    return keys
  }

  return { nodes, rootKeys: visit(items, undefined, 1, '') }
}

/** Pre-order list of keys that are visible under the given expansion state. */
export function flattenKeys<T>(
  registry: TreeRegistry<T>,
  isExpanded: (key: string) => boolean,
): Array<string> {
  const result: Array<string> = []
  function visit(keys: ReadonlyArray<string>): void {
    for (const key of keys) {
      result.push(key)
      const node = registry.nodes.get(key)
      if (node && node.childrenKeys.length > 0 && isExpanded(key)) {
        visit(node.childrenKeys)
      }
    }
  }
  visit(registry.rootKeys)
  return result
}

/** Ancestor keys ordered from the nearest parent to the root. */
export function getAncestorKeys<T>(registry: TreeRegistry<T>, key: string): Array<string> {
  const result: Array<string> = []
  let parentKey = registry.nodes.get(key)?.parentKey
  while (parentKey !== undefined) {
    result.push(parentKey)
    parentKey = registry.nodes.get(parentKey)?.parentKey
  }
  return result
}

/** Descendant keys of a node in pre-order, excluding the node itself. */
export function getDescendantKeys<T>(registry: TreeRegistry<T>, key: string): Array<string> {
  const result: Array<string> = []
  function visit(keys: ReadonlyArray<string>): void {
    for (const childKey of keys) {
      result.push(childKey)
      const childNode = registry.nodes.get(childKey)
      if (childNode) {
        visit(childNode.childrenKeys)
      }
    }
  }
  visit(registry.nodes.get(key)?.childrenKeys ?? [])
  return result
}

export function getSiblingKeys<T>(registry: TreeRegistry<T>, key: string): ReadonlyArray<string> {
  const parentKey = registry.nodes.get(key)?.parentKey
  return parentKey === undefined
    ? registry.rootKeys
    : (registry.nodes.get(parentKey)?.childrenKeys ?? [])
}

export function sameKeys(left: ReadonlyArray<string>, right: ReadonlyArray<string>): boolean {
  return left.length === right.length && left.every((key, index) => key === right[index])
}

/**
 * Derives every node's check state in pre-order. With cascading, a key checks its enabled
 * subtree and a branch with enabled children derives its state from them.
 */
export function resolveCheckedStates<T>(
  registry: TreeRegistry<T>,
  keys: ReadonlySet<string>,
  cascade: boolean,
): Map<string, TreeCheckedState> {
  const states = new Map<string, TreeCheckedState>()
  if (!cascade) {
    for (const key of registry.nodes.keys()) {
      states.set(key, keys.has(key) ? 'checked' : 'unchecked')
    }
    return states
  }

  function visit(key: string, forced: boolean): void {
    const node = registry.nodes.get(key)
    if (!node) {
      return
    }
    const selfChecked = (!node.disabled && forced) || keys.has(key)
    states.set(key, selfChecked ? 'checked' : 'unchecked')
    if (node.childrenKeys.length === 0) {
      return
    }
    let checked = 0
    let unchecked = 0
    let enabledCount = 0
    for (const childKey of node.childrenKeys) {
      visit(childKey, !node.disabled && selfChecked)
      if (registry.nodes.get(childKey)?.disabled) {
        continue
      }
      enabledCount += 1
      const state = states.get(childKey)
      if (state === 'checked') {
        checked += 1
      } else if (state === 'unchecked') {
        unchecked += 1
      }
    }
    if (enabledCount > 0) {
      states.set(
        key,
        checked === enabledCount
          ? 'checked'
          : unchecked === enabledCount
            ? 'unchecked'
            : 'indeterminate',
      )
    }
  }

  for (const key of registry.rootKeys) {
    visit(key, false)
  }
  return states
}

export function collectCheckedKeys(states: ReadonlyMap<string, TreeCheckedState>): Array<string> {
  const result: Array<string> = []
  for (const [key, state] of states) {
    if (state === 'checked') {
      result.push(key)
    }
  }
  return result
}
