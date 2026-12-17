import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import type { REASONS } from '../../internals/reasons'
import type { Orientation } from '../../internals/types'

/**
 * Panel layout record: panel id -> size as a percentage of the group (0-100).
 */
export type ResizableLayout = Record<string, number>

/**
 * Redistribution strategy for imperative panel resize, collapse, and expand operations.
 * @default 'following'
 */
export type ResizablePanelResizeStrategy = 'following' | 'preceding' | 'both'

export type ResizableRootChangeEventReason =
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type ResizableRootChangeEventDetails =
  BaseUIChangeEventDetails<ResizableRootChangeEventReason>

export interface ResizableRootState extends Record<string, unknown> {
  /**
   * The layout axis of the resizable group.
   */
  orientation: Orientation
  /**
   * Whether the resizable group ignores user handle interaction.
   */
  disabled: boolean
  /**
   * Whether a pointer drag is actively resizing panels in the group.
   */
  resizing: boolean
}

/**
 * Registered panel. All accessors are read reactively by the root so prop
 * changes flow into layout resolution.
 */
export interface ResizablePanelRegistration {
  /** Panel id — layout record key and DOM id. */
  id: Accessor<string>
  element: Accessor<HTMLElement | undefined>
  /** Bounds as percentages (0-100). */
  min: Accessor<number>
  max: Accessor<number>
  resizable: Accessor<boolean>
  collapsible: Accessor<boolean>
  /** Collapsed size as a percentage (0-100). */
  collapsedSize: Accessor<number>
  onCollapse: () => void
  onExpand: () => void
}

export interface ResizableHandleRegistration {
  element: Accessor<HTMLElement | undefined>
}

export type ResizableItem =
  | { kind: 'panel'; seq: number; panel: ResizablePanelRegistration }
  | { kind: 'handle'; seq: number; handle: ResizableHandleRegistration }

export interface ResizableRootContextValue {
  orientation: Accessor<Orientation>
  disabled: Accessor<boolean>
  /** True after mount, once every initially rendered child has registered. */
  settled: Accessor<boolean>
  /** True while an interaction is actively changing panel sizes. */
  resizing: Accessor<boolean>
  /**
   * Registers a panel or handle with this root. Call during setup (registration
   * order is render order) and pass the returned cleanup to `onCleanup`.
   */
  registerItem: (item: ResizableItem) => () => void
  /** Panels and handles in DOM order. */
  orderedItems: () => Array<ResizableItem>
  /** Panels only, in DOM order. */
  orderedPanels: () => Array<ResizablePanelRegistration>
  /** Index of the panel in `orderedPanels()`, or -1. */
  panelIndex: (panel: ResizablePanelRegistration) => number
  /** Resolved size of the panel in percent (0-100). */
  panelSize: (panel: ResizablePanelRegistration) => number | undefined
  /**
   * Pre-settle flex-basis in percent: the layout-record entry clamped to
   * min/max, or `undefined` when the record has no entry for the panel.
   */
  panelPreSettleBasis: (panel: ResizablePanelRegistration) => number | undefined
  panelCollapsed: (panel: ResizablePanelRegistration) => boolean
  panelTransitioning: (panel: ResizablePanelRegistration) => boolean
  panelTransitionToken: (panel: ResizablePanelRegistration) => number
  clearPanelTransition: (id: string, expectedToken?: number) => void
  /** Drag a handle by a pixel delta; `precedingIndex` is the index of the panel before the handle. */
  dragHandle: (precedingIndex: number, deltaPx: number, altKey: boolean, event: Event) => void
  endHandleDrag: (event: Event) => void
  handleKeyDown: (precedingIndex: number, event: KeyboardEvent) => void
  collapsePanel: (id: string, strategy?: ResizablePanelResizeStrategy) => void
  expandPanel: (id: string, strategy?: ResizablePanelResizeStrategy) => void
  resizePanel: (id: string, size: number, strategy?: ResizablePanelResizeStrategy) => void
}

export const [ResizableRootProvider, useResizableRootContext] =
  createContextProvider<ResizableRootContextValue>('Resizable.Root')
