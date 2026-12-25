import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import {
  createEffect,
  createMemo,
  createSignal,
  getNextChildId,
  getOwner,
  omit,
  onSettled,
  untrack,
} from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { createChangeEventDetails } from '../../internals/event-details'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import {
  collapsePanel as collapsePanelSizes,
  expandPanel as expandPanelSizes,
  isPanelCollapsed,
  RESIZE_FLAG_BOTH,
  RESIZE_FLAG_FOLLOWING,
  RESIZE_FLAG_PRECEDING,
  resizeFromHandle,
  resizePanelToSize,
  toggleHandleNearestPanel,
} from '../utils/resize'
import { clamp, fixToPrecision, normalizePanelSizes } from '../utils/size'
import { EPSILON } from '../utils/types'
import type { ResizableResolvedPanel } from '../utils/types'

import { ResizableRootProvider } from './ResizableRootContext'
import type {
  ResizableItem,
  ResizableLayout,
  ResizablePanelRegistration,
  ResizablePanelResizeStrategy,
  ResizableRootChangeEventDetails,
  ResizableRootChangeEventReason,
  ResizableRootContextValue,
  ResizableRootState,
} from './ResizableRootContext'

export type {
  ResizableLayout,
  ResizableRootChangeEventDetails,
  ResizableRootChangeEventReason,
  ResizableRootState,
}

const DEFAULT_STEP = 10

interface DragState {
  panelIndex: number
  altKey: boolean
  /** True once the session produced a layout change; survives re-basing. */
  started: boolean
  /** Layout before the session's first change; survives re-basing. */
  commitBaseline: Array<number>
  deltaPx: number
  panelSpacePx: number
  initialSizes: Array<number>
  lastSizes: Array<number>
  lastAcceptedSizes: Array<number>
  specs: Array<ResizableResolvedPanel>
  floorSpecs: Array<ResizableResolvedPanel>
  hasCollapsible: boolean
}

function hasSizeChange(previous: Array<number>, next: Array<number>): boolean {
  if (previous.length !== next.length) {
    return true
  }

  return next.some((size, index) => Math.abs(size - (previous[index] ?? 0)) > EPSILON)
}

function collapsedSizeFraction(panel: ResizablePanelRegistration): number {
  return panel.collapsedSize() / 100
}

// Panels register progressively while the group renders, so a server memo
// would cache an incomplete `items()` snapshot. The server keeps plain
// accessors but reserves the same hydration id slot the client memo owns so
// server and client owner trees stay aligned.
function createResizableMemo<T>(fn: () => T): () => T {
  if (isServer) {
    const owner = getOwner()
    if (owner?.id !== undefined) {
      getNextChildId(owner)
    }
    return fn
  }
  return createMemo(fn)
}

function isElementRtl(
  element: Element | null | undefined,
  contextDirection: 'ltr' | 'rtl',
): boolean {
  if (contextDirection === 'rtl') {
    return true
  }
  const dirHost = element?.closest?.('[dir]')
  if (dirHost) {
    return dirHost.getAttribute('dir')?.toLowerCase() === 'rtl'
  }
  return false
}

/** Minimum bound used for normalization: collapsed panels floor at collapsedSize. */
function normalizedMinFraction(
  panel: ResizablePanelRegistration,
  layout: ResizableLayout | undefined,
): number {
  const collapsedSize = collapsedSizeFraction(panel)
  const entry = layout?.[panel.id()]
  if (panel.collapsible() && entry !== undefined && entry / 100 <= collapsedSize + EPSILON) {
    return collapsedSize
  }
  return panel.min() / 100
}

function resolveLayoutFractions(
  panels: Array<ResizablePanelRegistration>,
  layout: ResizableLayout | undefined,
): Array<number> {
  const panelCount = panels.length
  if (panelCount === 0) {
    return []
  }

  const controlled: Array<number | undefined> = []
  let knownSum = 0
  let missingCount = 0

  for (const panel of panels) {
    const entry = layout?.[panel.id()]
    if (entry === undefined) {
      controlled.push(undefined)
      missingCount += 1
    } else {
      const fraction = entry / 100
      controlled.push(fraction)
      knownSum += fraction
    }
  }

  const remainder = 1 - knownSum
  const missingShare = missingCount === 0 ? 0 : Math.max(0, remainder) / missingCount

  return normalizePanelSizes({
    panelCount,
    panelInitialSizes: controlled.map((entry) => (entry === undefined ? missingShare : undefined)),
    panelMinSizes: panels.map((panel) => normalizedMinFraction(panel, layout)),
    panelMaxSizes: panels.map((panel) => Math.max(panel.min(), panel.max()) / 100),
    controlledSizes: controlled,
  })
}

/**
 * Applies the live collapse threshold: a collapsible panel collapses to
 * `collapsedSize` once the candidate drops below `(min + collapsedSize) / 2`,
 * and a collapsed panel expands back to `min` past the same midpoint.
 */
function resolveThresholdedSizes(
  candidate: Array<number>,
  previousSizes: Array<number>,
  specs: Array<ResizableResolvedPanel>,
): Array<number> {
  let sizes = candidate

  for (let guard = 0; guard < 4; guard += 1) {
    const pins = new Map<number, number>()

    specs.forEach((panel, index) => {
      if (!panel.collapsible || panel.min <= panel.collapsedSize + EPSILON) {
        return
      }

      const midpoint = (panel.min + panel.collapsedSize) / 2
      const wasCollapsed = (previousSizes[index] ?? 0) <= panel.collapsedSize + EPSILON
      const value = sizes[index] ?? 0

      if (wasCollapsed) {
        if (value <= midpoint + EPSILON) {
          pins.set(index, panel.collapsedSize)
        } else if (value < panel.min - EPSILON) {
          pins.set(index, panel.min)
        }
      } else if (value < midpoint - EPSILON) {
        pins.set(index, panel.collapsedSize)
      } else if (value < panel.min - EPSILON) {
        pins.set(index, panel.min)
      }
    })

    if (pins.size === 0) {
      return sizes
    }

    const floorSpecs = specs.map((panel) => ({
      ...panel,
      min: panel.collapsible ? panel.collapsedSize : panel.min,
    }))
    const pinned = floorSpecs.map((panel, index) => {
      const pin = pins.get(index)
      if (pin !== undefined) {
        panel.min = pin
        panel.max = pin
      }
      return panel
    })

    let next = sizes
    for (const [index, pin] of pins) {
      next = resizePanelToSize({
        panelIndex: index,
        size: pin,
        strategy: RESIZE_FLAG_FOLLOWING,
        initialSizes: next,
        panels: pinned,
      })
    }

    if (!hasSizeChange(sizes, next)) {
      return next
    }
    sizes = next
  }

  return sizes
}

export interface ResizableRootProps extends BaseUIComponentProps<'div', ResizableRoot.State> {
  /**
   * Controlled layout keyed by panel id (percent 0-100).
   * When provided, the component is controlled: user resizing calls `onValueChange`
   * and panels follow whatever `value` is passed back.
   */
  value?: ResizableLayout | undefined
  /**
   * Initial layout keyed by panel id (percent 0-100) for uncontrolled usage.
   * Panels without an entry share the remaining space.
   */
  defaultValue?: ResizableLayout | undefined
  /**
   * Event handler called on every layout change, including each step while a drag
   * is in progress. Call `eventDetails.cancel()` to prevent uncontrolled state updates.
   */
  onValueChange?:
    | ((layout: ResizableLayout, eventDetails: ResizableRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called once per completed interaction with the final layout record:
   * at drag end (only when the layout changed), on keyboard steps, on collapse toggles,
   * and on imperative panel calls.
   */
  onValueCommitted?:
    | ((layout: ResizableLayout, eventDetails: ResizableRootChangeEventDetails) => void)
    | undefined
  /**
   * The layout axis of the resizable group.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
  /**
   * Percent of the group a handle moves per `Arrow` key press. `Shift` + `Arrow`,
   * `Home`, and `End` move the handle as far as panel constraints allow.
   * @default 10
   */
  step?: number | undefined
  /**
   * Whether pointer and keyboard resizing are disabled for every handle in the group.
   * Panel sizes can still change through `value` or imperative panel methods.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * Groups all parts of the resizable split layout.
 * Renders a `<div>` element.
 */
function resolveResizeStrategy(strategy?: ResizablePanelResizeStrategy) {
  if (strategy === 'preceding') {
    return RESIZE_FLAG_PRECEDING
  }
  if (strategy === 'both') {
    return RESIZE_FLAG_BOTH
  }
  return RESIZE_FLAG_FOLLOWING
}

export function ResizableRoot(props: ResizableRootProps): JSX.Element {
  const direction = useDirection()

  const orientation = (): Orientation => props.orientation ?? 'horizontal'
  const disabled = (): boolean => Boolean(props.disabled)
  const step = (): number => props.step ?? DEFAULT_STEP

  const [settled, setSettled] = createSignal(false)
  const [resizing, setResizing] = createSignal(false)
  const [transitionTokens, setTransitionTokens] = createSignal<Record<string, number>>({})
  let nextTransitionToken = 0
  const [clientItems, setClientItems] = createSignal<Array<ResizableItem>>([])
  const serverItems: Array<ResizableItem> = []
  const items = isServer ? () => serverItems : clientItems
  const [uncontrolledLayout, setUncontrolledLayout] = createSignal<ResizableLayout | undefined>(
    untrack(() => (props.defaultValue ? { ...props.defaultValue } : undefined)),
  )

  let seq = 0
  let drag: DragState | null = null
  const lastExpandedSizes = new Map<string, number>()
  const previousCollapsed = new Map<string, boolean>()

  onSettled(() => {
    setSettled(true)
  })

  const rawOrderedItems = (): Array<ResizableItem> => {
    const list = items()
    if (!settled() || list.length < 2) {
      return list
    }

    return [...list].sort((a, b) => {
      const elementA = a.kind === 'panel' ? a.panel.element() : a.handle.element()
      const elementB = b.kind === 'panel' ? b.panel.element() : b.handle.element()
      if (elementA && elementB && elementA !== elementB) {
        return elementA.compareDocumentPosition(elementB) & Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1
      }
      return a.seq - b.seq
    })
  }

  const rawOrderedPanels = (): Array<ResizablePanelRegistration> =>
    orderedItems().flatMap((item) => (item.kind === 'panel' ? [item.panel] : []))

  const orderedItems = createResizableMemo(rawOrderedItems)
  const orderedPanels = createResizableMemo(rawOrderedPanels)

  const sourceLayout = (): ResizableLayout | undefined => props.value ?? uncontrolledLayout()

  const rawResolved = (): Array<number> => {
    return resolveLayoutFractions(orderedPanels(), sourceLayout())
  }
  const resolved = createResizableMemo(rawResolved)

  function panelSpecs(collapsedFloor = false): Array<ResizableResolvedPanel> {
    return orderedPanels().map((panel) => {
      const min = panel.min() / 100
      const collapsedSize = collapsedSizeFraction(panel)
      return {
        panelId: panel.id(),
        min: collapsedFloor && panel.collapsible() ? collapsedSize : min,
        max: Math.max(min, panel.max() / 100),
        resizable: panel.resizable(),
        collapsible: panel.collapsible(),
        collapsedSize,
      }
    })
  }

  function toLayoutRecord(fractions: Array<number>): ResizableLayout {
    const record: ResizableLayout = {}
    orderedPanels().forEach((panel, index) => {
      record[panel.id()] = fixToPrecision((fractions[index] ?? 0) * 100)
    })
    return record
  }

  function applyLayout(
    next: Array<number>,
    reason: ResizableRootChangeEventReason,
    event?: Event,
  ): boolean {
    if (!hasSizeChange(resolved(), next)) {
      return false
    }

    const record = toLayoutRecord(next)
    const details = createChangeEventDetails(reason, event)
    props.onValueChange?.(record, details)
    if (details.isCanceled) {
      return false
    }

    if (props.value === undefined) {
      setUncontrolledLayout(record)
    }
    return true
  }

  function commitLayout(
    next: Array<number>,
    reason: ResizableRootChangeEventReason,
    event?: Event,
  ): void {
    const details = createChangeEventDetails(reason, event)
    props.onValueCommitted?.(toLayoutRecord(next), details)
  }

  function markTransitioning(id: string): void {
    nextTransitionToken += 1
    const token = nextTransitionToken
    setTransitionTokens((previous) => ({ ...previous, [id]: token }))
  }

  function clearPanelTransition(id: string, expectedToken?: number): void {
    setTransitionTokens((previous) => {
      const current = previous[id]
      if (current === undefined) {
        return previous
      }
      if (expectedToken !== undefined && current !== expectedToken) {
        return previous
      }
      const next = { ...previous }
      delete next[id]
      return next
    })
  }

  function panelIndexOf(panel: ResizablePanelRegistration): number {
    return orderedPanels().indexOf(panel)
  }

  function panelIndexById(id: string): number {
    return orderedPanels().findIndex((panel) => panel.id() === id)
  }

  function measurePanelSpacePx(): number {
    let total = 0
    for (const panel of orderedPanels()) {
      const element = panel.element()
      if (!element) {
        continue
      }
      const rect = element.getBoundingClientRect()
      total += orientation() === 'horizontal' ? rect.width : rect.height
    }
    return total
  }

  function dragHandle(
    precedingIndex: number,
    deltaPx: number,
    altKey: boolean,
    event: Event,
  ): void {
    const panels = orderedPanels()
    if (panels.length <= 1 || precedingIndex < 0 || precedingIndex >= panels.length) {
      return
    }

    if (!drag || drag.panelIndex !== precedingIndex || drag.altKey !== altKey) {
      const sizes = resolved().slice()
      const specs = panelSpecs()
      const floorSpecs = panelSpecs(true)
      drag = {
        panelIndex: precedingIndex,
        altKey,
        started: drag?.started ?? false,
        commitBaseline: drag?.started === true ? drag.commitBaseline : sizes,
        deltaPx: 0,
        panelSpacePx: Math.max(measurePanelSpacePx(), 1),
        initialSizes: sizes,
        lastSizes: sizes,
        lastAcceptedSizes: drag?.started === true ? drag.lastAcceptedSizes : sizes,
        specs,
        floorSpecs,
        hasCollapsible: specs.some((spec) => spec.collapsible),
      }
    }

    drag.deltaPx += deltaPx
    const candidate = resizeFromHandle({
      handleIndex: precedingIndex,
      deltaPercentage: drag.deltaPx / drag.panelSpacePx,
      altKey,
      initialSizes: drag.initialSizes,
      panels: drag.floorSpecs,
    })
    const next = drag.hasCollapsible
      ? resolveThresholdedSizes(candidate, drag.lastSizes, drag.specs)
      : candidate
    if (!hasSizeChange(drag.lastSizes, next)) {
      return
    }
    drag.lastSizes = next

    if (applyLayout(next, REASONS.pointer, event)) {
      drag.lastAcceptedSizes = next
      if (!drag.started) {
        drag.started = true
        setResizing(true)
      }
    }
  }

  function endHandleDrag(event: Event): void {
    const session = drag
    drag = null
    setResizing(false)

    if (session?.started && hasSizeChange(session.commitBaseline, session.lastAcceptedSizes)) {
      commitLayout(session.lastAcceptedSizes, REASONS.pointer, event)
    }
  }

  function resizeHandleByPercentage(
    precedingIndex: number,
    deltaPercentage: number,
    altKey: boolean,
    event: KeyboardEvent,
  ): void {
    const specs = panelSpecs()
    if (specs.length <= 1 || precedingIndex < 0 || precedingIndex >= specs.length) {
      return
    }

    const current = resolved()
    const hasCollapsible = specs.some((spec) => spec.collapsible)
    const floorSpecs = hasCollapsible ? panelSpecs(true) : specs
    const candidate = resizeFromHandle({
      handleIndex: precedingIndex,
      deltaPercentage,
      altKey,
      initialSizes: current,
      panels: floorSpecs,
    })
    const next = hasCollapsible ? resolveThresholdedSizes(candidate, current, specs) : candidate
    // Always consume the key so reaching a min/max boundary does not scroll the page.
    event.preventDefault()
    if (!hasSizeChange(current, next)) {
      return
    }

    if (applyLayout(next, REASONS.keyboard, event)) {
      commitLayout(next, REASONS.keyboard, event)
    }
  }

  function toggleHandleCollapse(precedingIndex: number, event: KeyboardEvent): boolean {
    const specs = panelSpecs()
    if (specs.length <= 1 || precedingIndex < 0 || precedingIndex >= specs.length) {
      return false
    }

    const current = resolved()
    const next = toggleHandleNearestPanel({
      handleIndex: precedingIndex,
      initialSizes: current,
      panels: specs,
      expandedSizes: specs.map(
        (spec, index) => lastExpandedSizes.get(spec.panelId) ?? current[index] ?? 0,
      ),
    })
    if (!applyLayout(next, REASONS.keyboard, event)) {
      return false
    }

    const toggled = specs.findIndex(
      (spec, index) =>
        isPanelCollapsed(current[index] ?? 0, spec) !== isPanelCollapsed(next[index] ?? 0, spec),
    )
    const toggledSpec = toggled >= 0 ? specs[toggled] : undefined
    if (toggledSpec) {
      markTransitioning(toggledSpec.panelId)
    }
    commitLayout(next, REASONS.keyboard, event)
    return true
  }

  function handleKeyDown(precedingIndex: number, event: KeyboardEvent): void {
    if (precedingIndex < 0 || event.ctrlKey || event.metaKey) {
      return
    }

    const horizontal = orientation() === 'horizontal'
    const rtl =
      horizontal &&
      isElementRtl(event.currentTarget instanceof Element ? event.currentTarget : null, direction())

    const decreaseKey = horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp'
    const increaseKey = horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown'

    if (event.key === 'Enter') {
      if (toggleHandleCollapse(precedingIndex, event)) {
        event.preventDefault()
      }
      return
    }

    if (event.key === decreaseKey) {
      resizeHandleByPercentage(
        precedingIndex,
        event.shiftKey ? -1 : -(step() / 100),
        event.altKey,
        event,
      )
      return
    }

    if (event.key === increaseKey) {
      resizeHandleByPercentage(
        precedingIndex,
        event.shiftKey ? 1 : step() / 100,
        event.altKey,
        event,
      )
      return
    }

    if (event.key === 'Home') {
      resizeHandleByPercentage(precedingIndex, -1, event.altKey, event)
      return
    }

    if (event.key === 'End') {
      resizeHandleByPercentage(precedingIndex, 1, event.altKey, event)
    }
  }

  function collapsePanel(id: string, strategy?: ResizablePanelResizeStrategy): void {
    const index = panelIndexById(id)
    if (index < 0) {
      return
    }

    const next = collapsePanelSizes({
      panelIndex: index,
      strategy: resolveResizeStrategy(strategy),
      initialSizes: resolved(),
      panels: panelSpecs(),
    })
    if (!applyLayout(next, REASONS.imperativeAction)) {
      return
    }
    markTransitioning(id)
    commitLayout(next, REASONS.imperativeAction)
  }

  function expandPanel(id: string, strategy?: ResizablePanelResizeStrategy): void {
    const index = panelIndexById(id)
    if (index < 0) {
      return
    }

    const specs = panelSpecs()
    const spec = specs[index]
    if (!spec) {
      return
    }
    const next = expandPanelSizes({
      panelIndex: index,
      strategy: resolveResizeStrategy(strategy),
      initialSizes: resolved(),
      panels: specs,
      expandedSize: lastExpandedSizes.get(id) ?? spec.min,
    })
    if (!applyLayout(next, REASONS.imperativeAction)) {
      return
    }
    markTransitioning(id)
    commitLayout(next, REASONS.imperativeAction)
  }

  function resizePanel(id: string, size: number, strategy?: ResizablePanelResizeStrategy): void {
    const index = panelIndexById(id)
    if (index < 0) {
      return
    }

    const next = resizePanelToSize({
      panelIndex: index,
      size: size / 100,
      strategy: resolveResizeStrategy(strategy),
      initialSizes: resolved(),
      panels: panelSpecs(),
    })
    if (!applyLayout(next, REASONS.imperativeAction)) {
      return
    }
    commitLayout(next, REASONS.imperativeAction)
  }

  createEffect(
    () => {
      const panels = orderedPanels()
      if (!panels.some((panel) => panel.collapsible())) {
        return []
      }
      const sizes = resolved()
      return panels.map((panel, index) => ({
        panel,
        id: panel.id(),
        size: sizes[index] ?? 0,
        collapsedSize: collapsedSizeFraction(panel),
        collapsible: panel.collapsible(),
      }))
    },
    (entries) => {
      entries.forEach(({ panel, id, size, collapsedSize, collapsible }) => {
        const collapsed = isPanelCollapsed(size, { collapsible, collapsedSize })
        const previous = previousCollapsed.get(id)

        if (previous !== undefined && previous !== collapsed) {
          if (collapsed) {
            panel.onCollapse()
          } else {
            panel.onExpand()
          }
        }
        if (!collapsed && size > collapsedSize + EPSILON) {
          lastExpandedSizes.set(id, size)
        }
        previousCollapsed.set(id, collapsed)
      })
    },
  )

  function registerItem(item: ResizableItem): () => void {
    item.seq = seq
    seq += 1
    const stored = item
    let registered = false
    let disposed = false
    // Call `onSettled` on both server and client so SolidJS reserves the same
    // child hydration id slot in `ResizablePanel` / `ResizableHandle` owners.
    onSettled(() => {
      if (disposed) {
        return
      }
      registered = true
      setClientItems((previous) => [...previous, stored])
      return () => {
        registered = false
        setClientItems((previous) => previous.filter((entry) => entry !== stored))
        if (stored.kind === 'panel') {
          const panelId = stored.panel.id()
          previousCollapsed.delete(panelId)
          lastExpandedSizes.delete(panelId)
          clearPanelTransition(panelId)
        }
      }
    })
    if (isServer) {
      serverItems.push(stored)
      return () => {
        const index = serverItems.indexOf(stored)
        if (index >= 0) {
          serverItems.splice(index, 1)
        }
      }
    }
    return () => {
      disposed = true
      if (registered) {
        registered = false
        setClientItems((previous) => previous.filter((entry) => entry !== stored))
        if (stored.kind === 'panel') {
          const panelId = stored.panel.id()
          previousCollapsed.delete(panelId)
          lastExpandedSizes.delete(panelId)
          clearPanelTransition(panelId)
        }
      }
    }
  }

  function panelPreSettleBasis(panel: ResizablePanelRegistration): number | undefined {
    const entry = sourceLayout()?.[panel.id()]
    if (entry === undefined) {
      return undefined
    }
    if (panel.collapsible() && entry <= panel.collapsedSize() + EPSILON) {
      return panel.collapsedSize()
    }
    return fixToPrecision(clamp(entry, panel.min(), panel.max()))
  }

  function panelSize(panel: ResizablePanelRegistration): number | undefined {
    if (!settled()) {
      return panelPreSettleBasis(panel)
    }
    const index = panelIndexOf(panel)
    if (index < 0) {
      return undefined
    }
    return fixToPrecision((resolved()[index] ?? 0) * 100)
  }

  function panelCollapsed(panel: ResizablePanelRegistration): boolean {
    if (!settled()) {
      const basis = panelPreSettleBasis(panel)
      return (
        basis !== undefined &&
        isPanelCollapsed(basis / 100, {
          collapsible: panel.collapsible(),
          collapsedSize: collapsedSizeFraction(panel),
        })
      )
    }
    const index = panelIndexOf(panel)
    if (index < 0) {
      return false
    }
    return isPanelCollapsed(resolved()[index] ?? 0, {
      collapsible: panel.collapsible(),
      collapsedSize: collapsedSizeFraction(panel),
    })
  }

  const contextValue: ResizableRootContextValue = {
    orientation,
    disabled,
    settled,
    resizing,
    registerItem,
    orderedItems,
    orderedPanels,
    panelIndex: panelIndexOf,
    panelSize,
    panelPreSettleBasis,
    panelCollapsed,
    panelTransitioning: (panel) => (transitionTokens()[panel.id()] ?? 0) > 0,
    panelTransitionToken: (panel) => transitionTokens()[panel.id()] ?? 0,
    clearPanelTransition,
    dragHandle,
    endHandleDrag,
    handleKeyDown,
    collapsePanel,
    expandPanel,
    resizePanel,
  }

  const state: ResizableRootState = {
    get orientation() {
      return orientation()
    },
    get disabled() {
      return disabled()
    },
    get resizing() {
      return resizing()
    },
  }

  const elementProps = omit(
    props,
    'value',
    'defaultValue',
    'onValueChange',
    'onValueCommitted',
    'orientation',
    'step',
    'disabled',
    'children',
  )

  return (
    <ResizableRootProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        {...elementProps}
        baseStyle={{
          display: 'flex',
          'flex-direction': orientation() === 'horizontal' ? 'row' : 'column',
        }}
        data-resizable-root
        data-orientation={orientation()}
        data-disabled={disabled() ? '' : undefined}
        data-resizing={resizing() ? '' : undefined}
      >
        {props.children}
      </Render>
    </ResizableRootProvider>
  )
}

export namespace ResizableRoot {
  export type Props = ResizableRootProps
  export type State = ResizableRootState
  export type Layout = ResizableLayout
  export type ChangeEventReason = ResizableRootChangeEventReason
  export type ChangeEventDetails = ResizableRootChangeEventDetails
}
