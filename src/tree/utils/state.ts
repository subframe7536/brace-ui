import {
  createEffect,
  createMemo,
  createProjection,
  createSignal,
  onSettled,
  untrack,
} from 'solid-js'
import type { Accessor } from 'solid-js'

import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { REASONS } from '../../internals/reasons'

import { createTreeNavigation } from './navigation'
import type { TreeNavigation, TreeRootFocusEventDetails } from './navigation'
import {
  buildRegistry,
  collectCheckedKeys,
  flattenKeys,
  getAncestorKeys,
  getDescendantKeys,
  resolveCheckedStates,
  sameKeys,
} from './registry'
import type {
  LoadedChildren,
  TreeCheckedState,
  TreeNode,
  TreeRegistry,
  TreeSelectionMode,
} from './registry'

export type TreeRootChangeEventReason =
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type TreeRootChangeEventDetails = BaseUIChangeEventDetails<TreeRootChangeEventReason>
export type { TreeRootFocusEventDetails }

/**
 * Stable per-key handle that carries item data, reactive state, and actions.
 */
export interface TreeItemInstance<T = unknown> {
  readonly value: string
  readonly raw: T
  readonly level: number
  readonly posInSet: number
  readonly setSize: number
  readonly hasChildren: boolean
  readonly leaf: boolean
  readonly lastChild: boolean
  readonly parentValue: string | undefined
  readonly children: ReadonlyArray<TreeItemInstance<T>>
  readonly label: string
  readonly open: boolean
  readonly selected: boolean
  readonly loading: boolean
  readonly focused: boolean
  readonly disabled: boolean
  readonly selectable: boolean
  readonly checkedState: TreeCheckedState
  expand: () => void
  collapse: () => void
  toggle: () => void
  select: () => void
  toggleSelect: () => void
  toggleCheck: () => void
  focus: () => void
}

export type TreeSelectionValueInput = string | null | ReadonlyArray<string> | undefined

export interface TreeStateOptions<T> {
  items: () => ReadonlyArray<T>
  itemToStringValue?: ((item: T) => string) | undefined
  getItemChildren?: ((item: T) => ReadonlyArray<T> | undefined) | undefined
  itemToStringLabel?: ((item: T) => string | undefined) | undefined
  isItemDisabled?: ((item: T) => boolean) | undefined
  isItemSelectable?: ((item: T) => boolean) | undefined
  isItemLeaf?: ((item: T) => boolean) | undefined
  loadChildren?: ((item: T) => Promise<ReadonlyArray<T>>) | undefined
  onLoadChildrenSuccess?: ((details: { item: T; children: ReadonlyArray<T> }) => void) | undefined
  onLoadChildrenError?: ((details: { item: T; error: unknown }) => void) | undefined
  disabled: () => boolean
  loopFocus: () => boolean
  expandedValue: () => ReadonlyArray<string> | undefined
  defaultExpandedValue: () => ReadonlyArray<string> | undefined
  onExpandedValueChange?:
    | ((value: Array<string>, eventDetails: TreeRootChangeEventDetails) => void)
    | undefined
  expandOnClick: () => boolean
  selectionMode: () => TreeSelectionMode
  value: () => TreeSelectionValueInput
  defaultValue: () => TreeSelectionValueInput
  onValueChange?:
    | ((value: Array<string> | string | null, eventDetails: TreeRootChangeEventDetails) => void)
    | undefined
  checkable: () => boolean
  checkCascade: () => boolean
  checkedValue: () => ReadonlyArray<string> | undefined
  defaultCheckedValue: () => ReadonlyArray<string> | undefined
  onCheckedValueChange?:
    | ((value: Array<string>, eventDetails: TreeRootChangeEventDetails) => void)
    | undefined
  typeahead: () => boolean
  onAction?: ((item: TreeItemInstance<T>) => void) | undefined
  onItemFocused?:
    | ((item: TreeItemInstance<T> | undefined, eventDetails: TreeRootFocusEventDetails) => void)
    | undefined
}

class TreeItemHandle<T> implements TreeItemInstance<T> {
  readonly value: string
  private readonly getState: () => TreeState<T>
  private lastNode: TreeNode<T>

  constructor(getState: () => TreeState<T>, node: TreeNode<T>) {
    this.getState = getState
    this.value = node.key
    this.lastNode = node
  }

  private get state(): TreeState<T> {
    return this.getState()
  }

  private get node(): TreeNode<T> {
    const node = this.state.registry().nodes.get(this.value)
    if (node) {
      this.lastNode = node
    }
    return this.lastNode
  }

  get raw(): T {
    return this.node.raw
  }
  get level(): number {
    return this.node.level
  }
  get posInSet(): number {
    return this.node.posInSet
  }
  get setSize(): number {
    return this.node.setSize
  }
  get hasChildren(): boolean {
    return this.node.hasChildren
  }
  get leaf(): boolean {
    return !this.node.hasChildren
  }
  get lastChild(): boolean {
    const node = this.node
    return node.posInSet === node.setSize
  }
  get parentValue(): string | undefined {
    return this.node.parentKey
  }
  get children(): ReadonlyArray<TreeItemInstance<T>> {
    return this.node.childrenKeys.flatMap((key) => this.state.getItem(key) ?? [])
  }
  get label(): string {
    return this.node.label
  }
  get disabled(): boolean {
    return this.node.disabled
  }
  get selectable(): boolean {
    return this.node.selectable
  }
  get open(): boolean {
    return this.state.isExpanded(this.value)
  }
  get selected(): boolean {
    return this.state.isSelected(this.value)
  }
  get loading(): boolean {
    return this.state.isLoading(this.value)
  }
  get focused(): boolean {
    return this.state.navigation.isFocused(this.value)
  }
  get checkedState(): TreeCheckedState {
    return this.state.getCheckedState(this.value)
  }

  expand(): void {
    this.state.expand(this.value)
  }
  collapse(): void {
    this.state.collapse(this.value)
  }
  toggle(): void {
    this.state.toggle(this.value)
  }
  select(): void {
    this.state.select(this.value)
  }
  toggleSelect(): void {
    this.state.toggleSelect(this.value)
  }
  toggleCheck(): void {
    this.state.toggleCheck(this.value)
  }
  focus(): void {
    this.state.focus(this.value)
  }
}

export interface TreeState<T> {
  options: TreeStateOptions<T>
  registry: Accessor<TreeRegistry<T>>
  expandedKeys: Accessor<ReadonlyArray<string>>
  selectedKeys: Accessor<ReadonlyArray<string>>
  checkedKeys: Accessor<ReadonlyArray<string>>
  loadingKeys: Accessor<ReadonlyArray<string>>
  flattenedKeys: Accessor<ReadonlyArray<string>>
  flattenedItems: Accessor<ReadonlyArray<TreeItemInstance<T>>>
  rootItems: () => ReadonlyArray<TreeItemInstance<T>>
  selectionMode: () => TreeSelectionMode
  navigation: TreeNavigation
  isExpanded: (key: string) => boolean
  isSelected: (key: string) => boolean
  isLoading: (key: string) => boolean
  getCheckedState: (key: string) => TreeCheckedState
  setChecked: (key: string, checked: boolean, event?: Event) => void
  setFocusedKey: (key: string | undefined) => void
  handleClick: (event: MouseEvent, key: string) => void
  expand: (key: string, event?: Event) => void
  collapse: (key: string, event?: Event) => void
  toggle: (key: string, event?: Event) => void
  expandAll: () => void
  collapseAll: () => void
  expandTo: (key: string) => void
  select: (key: string, event?: Event) => void
  deselect: (key: string, event?: Event) => void
  toggleSelect: (key: string, event?: Event) => void
  selectAll: (event?: Event) => void
  clearSelection: () => void
  check: (key: string, event?: Event) => void
  uncheck: (key: string, event?: Event) => void
  toggleCheck: (key: string, event?: Event) => void
  focus: (key: string) => void
  getItem: (key: string) => TreeItemInstance<T> | undefined
}

function isKeyboardClickEvent(event: Event): boolean {
  if (event.type !== 'click') {
    return false
  }
  if (typeof PointerEvent !== 'undefined' && event instanceof PointerEvent) {
    return event.pointerType === '' && event.detail === 0
  }
  if (typeof MouseEvent !== 'undefined' && event instanceof MouseEvent) {
    if ('pointerType' in event && typeof event.pointerType === 'string') {
      return event.pointerType === '' && event.detail === 0
    }
    return event.isTrusted && event.detail === 0
  }
  return false
}

function reasonFromEvent(event?: Event): TreeRootChangeEventReason {
  if (!event) {
    return REASONS.imperativeAction
  }
  if (
    (typeof KeyboardEvent !== 'undefined' && event instanceof KeyboardEvent) ||
    isKeyboardClickEvent(event)
  ) {
    return REASONS.keyboard
  }
  return REASONS.pointer
}

function normalizeSelection(input: TreeSelectionValueInput): ReadonlyArray<string> | undefined {
  if (input === undefined) {
    return undefined
  }
  if (input === null) {
    return []
  }
  return typeof input === 'string' ? [input] : input
}

export function createTreeState<T>(options: TreeStateOptions<T>): TreeState<T> {
  const [focusedKey, setFocusedKey] = createSignal<string | undefined>()
  const [loadingKeys, setLoadingKeys] = createSignal<ReadonlyArray<string>>([])
  const [loaded, setLoaded] = createSignal<Readonly<Record<string, LoadedChildren<T>>>>({})
  const inFlight = new Map<string, Promise<boolean>>()
  const handles = new Map<string, TreeItemHandle<T>>()

  const items = createMemo(() => options.items())
  const registry = createMemo(() => {
    const next = buildRegistry(
      items(),
      {
        itemToStringValue: options.itemToStringValue,
        getItemChildren: options.getItemChildren,
        itemToStringLabel: options.itemToStringLabel,
        isItemDisabled: options.isItemDisabled,
        isItemSelectable: options.isItemSelectable,
        isItemLeaf: options.isItemLeaf,
        loadChildren: options.loadChildren,
        disabled: options.disabled(),
      },
      loaded(),
    )
    for (const key of handles.keys()) {
      if (!next.nodes.has(key)) {
        handles.delete(key)
      }
    }
    return next
  })

  const isDisabled = (key: string): boolean => Boolean(state.registry().nodes.get(key)?.disabled)

  let previousLoadingKeys = new Set<string>()
  const loadingMap = createProjection<Record<string, boolean>>((draft) => {
    const nextKeys = new Set(loadingKeys())
    for (const key of nextKeys) {
      if (!previousLoadingKeys.has(key)) {
        draft[key] = true
      }
    }
    for (const key of previousLoadingKeys) {
      if (!nextKeys.has(key)) {
        delete draft[key]
      }
    }
    previousLoadingKeys = nextKeys
  }, {})

  let disposed = false
  const pendingExpandKeys = new Set<string>()
  onSettled(() => () => {
    disposed = true
    pendingExpandKeys.clear()
  })

  function load(node: TreeNode<T> | undefined): Promise<boolean> {
    const loadChildren = options.loadChildren
    if (!node || !loadChildren) {
      return Promise.resolve(false)
    }
    if (!node.needsLoad) {
      return Promise.resolve(true)
    }
    const existing = inFlight.get(node.key)
    if (existing) {
      return existing
    }
    const key = node.key
    const item = node.raw
    setLoadingKeys((keys) => [...keys, key])
    let settled = false
    const promise = (async (): Promise<boolean> => {
      let children: ReadonlyArray<T>
      try {
        children = await loadChildren(item)
      } catch (error) {
        if (!disposed) {
          setLoadingKeys((keys) => keys.filter((loadingKey) => loadingKey !== key))
          options.onLoadChildrenError?.({ item, error })
        }
        return false
      } finally {
        settled = true
        inFlight.delete(key)
      }
      if (disposed) {
        return false
      }
      setLoaded((previous) => ({ ...previous, [key]: { raw: item, children } }))
      setLoadingKeys((keys) => keys.filter((loadingKey) => loadingKey !== key))
      options.onLoadChildrenSuccess?.({ item, children })
      return true
    })()
    if (!settled) {
      inFlight.set(key, promise)
    }
    return promise
  }

  // Expansion
  const [expandedKeys, setExpandedKeysRaw] = createControllableValue<
    ReadonlyArray<string>,
    TreeRootChangeEventDetails
  >({
    value: options.expandedValue,
    defaultValue: () => options.defaultExpandedValue() ?? [],
    equals: sameKeys,
    onChange: (keys, details) => {
      if (details) {
        options.onExpandedValueChange?.([...keys], details)
      }
    },
  })

  function updateExpandedKeys(
    updater: (previous: ReadonlyArray<string>) => ReadonlyArray<string>,
    event?: Event,
  ): void {
    const details = createChangeEventDetails(reasonFromEvent(event), event)
    setExpandedKeysRaw(updater, details)
  }

  const expandedSet = createMemo(() => new Set(expandedKeys()))
  let previousExpanded: ReadonlySet<string> = new Set()
  const expandedMap = createProjection<Record<string, boolean>>((draft) => {
    const next = expandedSet()
    for (const key of previousExpanded) {
      if (!next.has(key)) {
        delete draft[key]
      }
    }
    for (const key of next) {
      if (!previousExpanded.has(key)) {
        draft[key] = true
      }
    }
    previousExpanded = next
  }, {})
  const isExpanded = (key: string): boolean => expandedMap[key] === true

  function addExpanded(keys: ReadonlyArray<string>, event?: Event): void {
    updateExpandedKeys((previous) => {
      const existing = new Set(previous)
      const added = keys.filter((key) => !existing.has(key))
      return added.length > 0 ? [...previous, ...added] : previous
    }, event)
  }

  function expand(key: string, event?: Event): void {
    const node = registry().nodes.get(key)
    if (!node?.hasChildren || node.disabled || isExpanded(key)) {
      return
    }
    if (node.needsLoad) {
      pendingExpandKeys.add(key)
      void load(node).then((ok) => {
        const shouldExpand = pendingExpandKeys.delete(key)
        if (!disposed && ok && shouldExpand) {
          const current = state.registry().nodes.get(key)
          if (current?.hasChildren && !current.disabled) {
            addExpanded([key], event)
          }
        }
      })
      return
    }
    addExpanded([key], event)
  }

  function expandMany(keys: ReadonlyArray<string>, event?: Event): void {
    const currentNodes = registry().nodes
    const ready: Array<string> = []
    for (const key of keys) {
      const node = currentNodes.get(key)
      if (!node?.hasChildren || node.disabled || isExpanded(key)) {
        continue
      }
      if (node.needsLoad) {
        pendingExpandKeys.add(key)
        void load(node).then((ok) => {
          const shouldExpand = pendingExpandKeys.delete(key)
          if (!disposed && ok && shouldExpand) {
            const current = state.registry().nodes.get(key)
            if (current?.hasChildren && !current.disabled) {
              addExpanded([key], event)
            }
          }
        })
      } else {
        ready.push(key)
      }
    }
    if (ready.length > 0) {
      addExpanded(ready, event)
    }
  }

  function collapse(key: string, event?: Event): void {
    if (isDisabled(key)) {
      return
    }
    pendingExpandKeys.delete(key)
    if (!isExpanded(key)) {
      return
    }
    updateExpandedKeys((previous) => previous.filter((expandedKey) => expandedKey !== key), event)
  }

  function toggle(key: string, event?: Event): void {
    if (isExpanded(key)) {
      collapse(key, event)
    } else {
      expand(key, event)
    }
  }

  function expandAll(): void {
    const branches: Array<string> = []
    for (const node of registry().nodes.values()) {
      if (node.hasChildren && !node.disabled) {
        branches.push(node.key)
      }
    }
    addExpanded(branches)
  }

  function collapseAll(): void {
    for (const key of pendingExpandKeys) {
      if (!isDisabled(key)) {
        pendingExpandKeys.delete(key)
      }
    }
    if (expandedKeys().some((key) => !isDisabled(key))) {
      updateExpandedKeys((previous) => previous.filter((key) => isDisabled(key)))
    }
  }

  function expandTo(key: string): void {
    addExpanded(getAncestorKeys(registry(), key).filter((ancestorKey) => !isDisabled(ancestorKey)))
  }

  const flattenedKeys = createMemo(
    () => {
      const expanded = expandedSet()
      return flattenKeys(registry(), (key) => expanded.has(key))
    },
    { equals: sameKeys },
  )

  // Selection
  const selectionMode = (): TreeSelectionMode => options.selectionMode()
  const [selectedKeys, setSelectedKeysRaw] = createControllableValue<
    ReadonlyArray<string>,
    TreeRootChangeEventDetails
  >({
    value: () => normalizeSelection(options.value()),
    defaultValue: () => normalizeSelection(options.defaultValue()) ?? [],
    equals: sameKeys,
    onChange: (keys, details) => {
      if (details) {
        const output = selectionMode() === 'multiple' ? [...keys] : (keys[0] ?? null)
        options.onValueChange?.(output, details)
      }
    },
  })

  function updateSelectedKeys(
    updater: (previous: ReadonlyArray<string>) => ReadonlyArray<string>,
    event?: Event,
  ): boolean {
    const details = createChangeEventDetails(reasonFromEvent(event), event)
    setSelectedKeysRaw(updater, details)
    return !details.isCanceled
  }

  const selectedSet = createMemo(() => new Set(selectedKeys()))
  let previousSelected: ReadonlySet<string> = new Set()
  const selectedMap = createProjection<Record<string, boolean>>((draft) => {
    const next = selectedSet()
    for (const key of previousSelected) {
      if (!next.has(key)) {
        delete draft[key]
      }
    }
    for (const key of next) {
      if (!previousSelected.has(key)) {
        draft[key] = true
      }
    }
    previousSelected = next
  }, {})
  const isSelected = (key: string): boolean => selectedMap[key] === true
  let anchorKey: string | undefined
  let rangeSnapshot = new Set<string>()

  const canSelect = (key: string): boolean => {
    const node = registry().nodes.get(key)
    return selectionMode() !== 'none' && !!node && !node.disabled && node.selectable
  }

  function select(key: string, event?: Event): void {
    if (!canSelect(key)) {
      return
    }
    const nextSnapshot = new Set([...selectedKeys(), key])
    const accepted =
      selectionMode() === 'multiple'
        ? updateSelectedKeys(
            (previous) => (previous.includes(key) ? previous : [...previous, key]),
            event,
          )
        : updateSelectedKeys(() => [key], event)
    if (accepted) {
      anchorKey = key
      rangeSnapshot = nextSnapshot
    }
  }

  function selectOnly(key: string, event?: Event): void {
    if (!canSelect(key)) {
      return
    }
    if (updateSelectedKeys(() => [key], event)) {
      anchorKey = key
      rangeSnapshot = new Set()
    }
  }

  function deselect(key: string, event?: Event): void {
    if (isDisabled(key)) {
      return
    }
    if (
      updateSelectedKeys(
        (previous) =>
          previous.includes(key) ? previous.filter((selectedKey) => selectedKey !== key) : previous,
        event,
      )
    ) {
      anchorKey = key
      rangeSnapshot.delete(key)
    }
  }

  function toggleSelect(key: string, event?: Event): void {
    if (selectedSet().has(key)) {
      deselect(key, event)
    } else {
      select(key, event)
    }
  }

  function selectAll(event?: Event): void {
    if (selectionMode() !== 'multiple') {
      return
    }
    const keys: Array<string> = []
    for (const node of registry().nodes.values()) {
      if (!node.disabled && node.selectable) {
        keys.push(node.key)
      }
    }
    if (updateSelectedKeys(() => keys, event)) {
      rangeSnapshot = new Set(keys)
    }
  }

  function clearSelection(): void {
    if (updateSelectedKeys(() => [])) {
      anchorKey = undefined
      rangeSnapshot = new Set()
    }
  }

  function selectRange(key: string, fallbackAnchor?: string, event?: Event): void {
    if (selectionMode() !== 'multiple') {
      return
    }
    const visible = flattenedKeys()
    let anchor = anchorKey ?? fallbackAnchor
    let nextAnchor = anchorKey
    let nextSnapshot = rangeSnapshot
    if (anchor === undefined || !visible.includes(anchor) || isDisabled(anchor)) {
      anchor = visible.includes(key) && !isDisabled(key) ? key : undefined
      if (anchor === undefined) {
        return
      }
      nextAnchor = anchor
      nextSnapshot = new Set(selectedKeys())
    } else if (anchorKey === undefined) {
      nextAnchor = anchor
      nextSnapshot = new Set(selectedKeys())
    }
    const from = visible.indexOf(anchor)
    const to = visible.indexOf(key)
    if (from === -1 || to === -1) {
      return
    }
    const min = Math.min(from, to)
    const max = Math.max(from, to)
    const next = new Set(nextSnapshot)
    for (let i = min; i <= max; i += 1) {
      const candidate = visible[i]
      if (candidate !== undefined && canSelect(candidate)) {
        next.add(candidate)
      }
    }
    if (updateSelectedKeys(() => [...next], event)) {
      anchorKey = nextAnchor
      rangeSnapshot = nextSnapshot
    }
  }

  // Checked
  const [storedCheckedKeys, setStoredCheckedKeysRaw] = createControllableValue<
    ReadonlyArray<string>,
    TreeRootChangeEventDetails
  >({
    value: options.checkedValue,
    defaultValue: () => options.defaultCheckedValue() ?? [],
    equals: sameKeys,
    onChange: (keys, details) => {
      if (details) {
        options.onCheckedValueChange?.([...keys], details)
      }
    },
  })

  function updateCheckedKeys(
    updater: (previous: ReadonlyArray<string>) => ReadonlyArray<string>,
    event?: Event,
  ): void {
    const details = createChangeEventDetails(reasonFromEvent(event), event)
    setStoredCheckedKeysRaw(updater, details)
  }

  const checkedStates = createMemo(() =>
    resolveCheckedStates(registry(), new Set(storedCheckedKeys()), options.checkCascade()),
  )
  let previousCheckedStates = new Map<string, TreeCheckedState>()
  const checkedStatesMap = createProjection<Record<string, TreeCheckedState>>((draft) => {
    const next = checkedStates()
    for (const key of previousCheckedStates.keys()) {
      if (!next.has(key) || next.get(key) === 'unchecked') {
        delete draft[key]
      }
    }
    for (const [key, state] of next) {
      if (state === 'unchecked') {
        continue
      }
      if (previousCheckedStates.get(key) !== state) {
        draft[key] = state
      }
    }
    previousCheckedStates = next
  }, {})
  const unknownCheckedKeys = (): Array<string> => {
    const nodes = registry().nodes
    return storedCheckedKeys().filter((storedKey) => !nodes.has(storedKey))
  }
  const checkedKeys = createMemo(
    () => [...collectCheckedKeys(checkedStates()), ...unknownCheckedKeys()],
    { equals: sameKeys },
  )
  const getCheckedState = (key: string): TreeCheckedState => checkedStatesMap[key] ?? 'unchecked'

  function setChecked(key: string, checked: boolean, event?: Event): void {
    const current = registry()
    const node = current.nodes.get(key)
    if (!node || node.disabled) {
      return
    }
    if (!options.checkCascade()) {
      updateCheckedKeys(
        (previous) =>
          checked
            ? previous.includes(key)
              ? previous
              : [...previous, key]
            : previous.filter((storedKey) => storedKey !== key),
        event,
      )
      return
    }
    const subtree = [
      key,
      ...getDescendantKeys(current, key).filter(
        (childKey) => !current.nodes.get(childKey)?.disabled,
      ),
    ]
    const toRemove = checked ? [] : [...subtree, ...getAncestorKeys(current, key)]
    updateCheckedKeys((previous) => {
      const unknownKeys = previous.filter((storedKey) => !current.nodes.has(storedKey))
      const prevStates = resolveCheckedStates(current, new Set(previous), true)
      const working = new Set(collectCheckedKeys(prevStates))
      if (checked) {
        for (const subtreeKey of subtree) {
          working.add(subtreeKey)
        }
      } else {
        for (const subtreeKey of toRemove) {
          working.delete(subtreeKey)
        }
      }
      const next = resolveCheckedStates(current, working, true)
      return [...collectCheckedKeys(next), ...unknownKeys]
    }, event)
  }

  const getState = (): TreeState<T> => state

  function getItem(key: string): TreeItemHandle<T> | undefined {
    const node = registry().nodes.get(key)
    if (!node) {
      return undefined
    }
    let handle = handles.get(key)
    if (!handle) {
      handle = new TreeItemHandle(getState, node)
      handles.set(key, handle)
    }
    return handle
  }

  const navigation = createTreeNavigation<T, TreeItemInstance<T>>({
    getSelectionMode: selectionMode,
    isCheckable: options.checkable,
    isTypeaheadEnabled: options.typeahead,
    loopFocus: options.loopFocus,
    onAction: (item) => options.onAction?.(item),
    onItemFocused: (item, details) => options.onItemFocused?.(item, details),
    registry,
    flattenedKeys,
    selectedKeys,
    getFocusedKey: focusedKey,
    setFocusedKey,
    isExpanded,
    expand,
    expandMany,
    collapse,
    toggle,
    select,
    selectOnly,
    toggleSelect,
    selectAll,
    selectRange,
    toggleCheck: (key, event) => setChecked(key, getCheckedState(key) !== 'checked', event),
    getItem,
  })

  createEffect(
    () => [flattenedKeys(), registry()] as const,
    ([visible, { nodes }]) => {
      const current = untrack(focusedKey)
      if (current === undefined || (visible.includes(current) && !nodes.get(current)?.disabled)) {
        return
      }
      const fallback = untrack(navigation.tabStopKey)
      if (fallback !== undefined && fallback !== current) {
        untrack(() => {
          navigation.focus(fallback, { dom: navigation.isFocusWithin() })
        })
      }
    },
    { defer: true },
  )

  createEffect(
    () => [registry(), expandedKeys()] as const,
    ([current, keys]) => {
      const nodesToLoad: Array<TreeNode<T>> = []
      for (const key of keys) {
        const node = current.nodes.get(key)
        if (node?.needsLoad) {
          nodesToLoad.push(node)
        }
      }
      if (nodesToLoad.length === 0) {
        return
      }
      let canceled = false
      queueMicrotask(() => {
        if (canceled || disposed) {
          return
        }
        for (const node of nodesToLoad) {
          const key = node.key
          void load(node).then((ok) => {
            if (disposed) {
              return
            }
            const loadedNode = state.registry().nodes.get(key)
            if (!ok || (loadedNode && !loadedNode.hasChildren)) {
              updateExpandedKeys((previous) =>
                previous.filter((expandedKey) => expandedKey !== key),
              )
            }
          })
        }
      })
      return () => {
        canceled = true
      }
    },
  )

  function handleClick(event: MouseEvent, key: string): void {
    const modifier = event.ctrlKey || event.metaKey
    const mode = selectionMode()
    if (mode !== 'none') {
      if (modifier) {
        toggleSelect(key, event)
      } else if (event.shiftKey && mode === 'multiple') {
        selectRange(key, navigation.tabStopKey() ?? key, event)
      } else {
        selectOnly(key, event)
      }
    }
    if (
      !modifier &&
      !event.shiftKey &&
      options.expandOnClick() &&
      registry().nodes.get(key)?.hasChildren
    ) {
      toggle(key, event)
    }
  }

  const rootItems = createMemo(() => registry().rootKeys.flatMap((key) => getItem(key) ?? []), {
    equals: (prev, next) =>
      prev.length === next.length && prev.every((item, index) => item === next[index]),
  })
  const flattenedItems = createMemo(() => flattenedKeys().flatMap((key) => getItem(key) ?? []))

  const state: TreeState<T> = {
    options,
    registry,
    expandedKeys,
    selectedKeys,
    checkedKeys,
    loadingKeys,
    flattenedKeys,
    flattenedItems,
    rootItems,
    selectionMode,
    navigation,
    isExpanded,
    isSelected,
    isLoading: (key) => loadingMap[key] === true,
    getCheckedState,
    setChecked,
    setFocusedKey,
    handleClick,
    expand,
    collapse,
    toggle,
    expandAll,
    collapseAll,
    expandTo,
    select,
    deselect,
    toggleSelect,
    selectAll,
    clearSelection,
    check: (key, event) => setChecked(key, true, event),
    uncheck: (key, event) => setChecked(key, false, event),
    toggleCheck: (key, event) => setChecked(key, getCheckedState(key) !== 'checked', event),
    focus: (key) => {
      const item = getItem(key)
      if (!item || item.disabled) {
        return
      }
      const ancestors = getAncestorKeys(registry(), key)
      const needsExpand = ancestors.some((ancestorKey) => !expandedSet().has(ancestorKey))
      expandTo(key)
      if (ancestors.every((ancestorKey) => !isDisabled(ancestorKey))) {
        if (needsExpand) {
          queueMicrotask(() => {
            if (!disposed) {
              navigation.focus(key)
            }
          })
        } else {
          navigation.focus(key)
        }
      }
    },
    getItem,
  }

  return state
}
