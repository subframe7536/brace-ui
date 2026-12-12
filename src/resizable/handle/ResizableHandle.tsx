import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, onCleanup, Show } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { useResizableRootContext } from '../root/ResizableRootContext'
import type {
  ResizableHandleRegistration,
  ResizableItem,
  ResizablePanelRegistration,
} from '../root/ResizableRootContext'
import { fixToPrecision } from '../utils/size'
import {
  refreshSplitterIntersections,
  registerSplitterHandle,
  scheduleSplitterIntersectionsRefresh,
  SPLITTER_END_TARGET_ATTRIBUTE,
  SPLITTER_ROOT_SELECTOR,
  SPLITTER_START_TARGET_ATTRIBUTE,
  SPLITTER_TARGET_SELECTOR,
  startSplitterDrag,
  updateSplitterIntersectionHover,
} from '../utils/splitter-manager'
import type {
  SplitterHandleRegistration,
  SplitterIntersectionEdge,
  SplitterIntersectionTarget,
} from '../utils/splitter-manager'

const START_TARGET_ATTR = `data-${SPLITTER_START_TARGET_ATTRIBUTE}`
const END_TARGET_ATTR = `data-${SPLITTER_END_TARGET_ATTRIBUTE}`

const HANDLE_BASE_STYLE: JSX.CSSProperties = {
  position: 'relative',
  'flex-shrink': 0,
  'touch-action': 'none',
  'user-select': 'none',
  '-webkit-user-select': 'none',
}

function getIntersectionTargetStyle(
  orientation: Orientation,
  edge: SplitterIntersectionEdge,
): JSX.CSSProperties {
  if (orientation === 'horizontal') {
    return {
      position: 'absolute',
      'aspect-ratio': '1 / 1',
      top: edge === 'start' ? 0 : undefined,
      bottom: edge === 'end' ? 0 : undefined,
      left: '50%',
      width: '100%',
      'min-width': '16px',
      'min-height': '16px',
      transform: edge === 'start' ? 'translate3d(-50%, -50%, 0)' : 'translate3d(-50%, 50%, 0)',
      'touch-action': 'none',
      'z-index': 2,
    }
  }

  return {
    position: 'absolute',
    'aspect-ratio': '1 / 1',
    top: '50%',
    left: edge === 'start' ? 0 : undefined,
    right: edge === 'end' ? 0 : undefined,
    height: '100%',
    'min-width': '16px',
    'min-height': '16px',
    transform: edge === 'start' ? 'translate3d(-50%, -50%, 0)' : 'translate3d(50%, -50%, 0)',
    'touch-action': 'none',
    'z-index': 2,
  }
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

export interface ResizableHandleState extends Record<string, unknown> {
  /**
   * The layout axis of the owning resizable group.
   */
  orientation: Orientation
  /**
   * Whether this handle cannot be used because the group is disabled, the handle
   * itself is disabled, or a neighboring panel has `resizable={false}`.
   */
  disabled: boolean
  /**
   * Whether the handle is hovered, focused, cross-hovered, or being dragged.
   */
  active: boolean
  /**
   * Whether a pointer drag on this handle is in progress.
   */
  dragging: boolean
  /**
   * Whether a nested intersection junction involving this handle is hovered.
   */
  crossHovered: boolean
  /**
   * Whether a neighboring panel is `collapsible`, so `Enter` can toggle it.
   */
  canCollapse: boolean
  /**
   * Whether the collapsible neighbor that `Enter` would toggle is currently collapsed.
   */
  collapsed: boolean
}

export interface ResizableIntersectionRenderProps {
  edge: 'start' | 'end'
  orientation: Orientation
  props: JSX.HTMLAttributes<HTMLDivElement> & {
    'data-resizable-start-target'?: '' | undefined
    'data-resizable-end-target'?: '' | undefined
  }
}

export interface ResizableHandleProps extends Omit<
  BaseUIComponentProps<'div', ResizableHandle.State>,
  'children'
> {
  /**
   * Extends the hit target to crossing handles of nested resizable groups
   * so the junction drags on both axes at once.
   * @default false
   */
  intersection?: boolean | undefined
  /**
   * Custom renderer for the start/end nested intersection hit targets.
   */
  renderIntersection?: ((details: ResizableIntersectionRenderProps) => JSX.Element) | undefined
  /**
   * Whether this handle ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Handle content, or a render function receiving the reactive handle state.
   */
  children?: JSX.Element | ((state: ResizableHandle.State) => JSX.Element) | undefined
}

/**
 * Draggable and keyboard-accessible divider between two `Resizable.Panel` siblings.
 * Renders a `<div>` element with `role="separator"`.
 */
export function ResizableHandle(props: ResizableHandleProps): JSX.Element {
  const ctx = useResizableRootContext()
  const direction = useDirection()

  const [element, setElement] = createSignal<HTMLElement>()

  const registration: ResizableHandleRegistration = { element }
  const item: ResizableItem = { kind: 'handle', seq: 0, handle: registration }
  onCleanup(ctx.registerItem(item))

  const neighbors = createMemo<{
    preceding: ResizablePanelRegistration | undefined
    following: ResizablePanelRegistration | undefined
    precedingIndex: number
  }>(() => {
    const list = ctx.orderedItems()
    const index = list.indexOf(item)
    let preceding: ResizablePanelRegistration | undefined
    let following: ResizablePanelRegistration | undefined

    if (index >= 0) {
      for (let i = index - 1; i >= 0; i -= 1) {
        const entry = list[i]
        if (entry?.kind === 'panel') {
          preceding = entry.panel
          break
        }
      }
      for (let i = index + 1; i < list.length; i += 1) {
        const entry = list[i]
        if (entry?.kind === 'panel') {
          following = entry.panel
          break
        }
      }
    }

    return {
      preceding,
      following,
      precedingIndex: preceding ? ctx.panelIndex(preceding) : -1,
    }
  })

  const preceding = (): ResizablePanelRegistration | undefined => neighbors().preceding
  const following = (): ResizablePanelRegistration | undefined => neighbors().following
  const precedingIndex = (): number => neighbors().precedingIndex

  const handleDisabled = createMemo(() => {
    if (ctx.disabled() || props.disabled === true) {
      return true
    }
    const before = preceding()
    const after = following()
    if (!before || !after) {
      return ctx.settled()
    }
    return !before.resizable() || !after.resizable()
  })

  const resetOnDisabled = (): false => {
    handleDisabled()
    return false
  }
  const resetIntersectionOnDisabled = (): SplitterHandleRegistration | null => {
    handleDisabled()
    return null
  }

  const [hovered, setHovered] = createSignal<boolean>(resetOnDisabled)
  const [focused, setFocused] = createSignal<boolean>(resetOnDisabled)
  const [dragging, setDragging] = createSignal<boolean>(resetOnDisabled)
  const [crossHovered, setCrossHovered] = createSignal<boolean>(resetOnDisabled)
  const [startIntersection, setStartIntersection] = createSignal<SplitterHandleRegistration | null>(
    resetIntersectionOnDisabled,
  )
  const [endIntersection, setEndIntersection] = createSignal<SplitterHandleRegistration | null>(
    resetIntersectionOnDisabled,
  )

  const active = createMemo(() => hovered() || focused() || dragging() || crossHovered())

  const registrationId = Symbol('resizable-handle')
  let splitterRegistration: SplitterHandleRegistration | null = null
  let dragRtl = false

  createEffect(
    () => [element(), handleDisabled()] as const,
    ([currentElement, isDisabled]) => {
      if (!currentElement || isDisabled) {
        return
      }

      splitterRegistration = {
        id: registrationId,
        getElement: () => currentElement,
        getRootElement: () =>
          currentElement.closest<HTMLElement>(SPLITTER_ROOT_SELECTOR) ?? undefined,
        getOrientation: ctx.orientation,
        getStartIntersectionEnabled: () => props.intersection === true,
        getEndIntersectionEnabled: () => props.intersection === true,
        getStartIntersection: startIntersection,
        getEndIntersection: endIntersection,
        setStartIntersection,
        setEndIntersection,
        setDragging: (nextDragging) => {
          if (nextDragging) {
            dragRtl =
              ctx.orientation() === 'horizontal' && isElementRtl(currentElement, direction())
          }
          setDragging(nextDragging)
        },
        setCrossHovered,
        onDrag: (deltaPx, altKey, event) => {
          ctx.dragHandle(precedingIndex(), dragRtl ? -deltaPx : deltaPx, altKey, event)
        },
        onDragEnd: (event) => {
          ctx.endHandleDrag(event)
        },
      }

      const unregister = registerSplitterHandle(splitterRegistration)
      return () => {
        unregister()
        splitterRegistration = null
      }
    },
  )

  createEffect(
    () => [ctx.orientation(), props.intersection] as const,
    () => {
      scheduleSplitterIntersectionsRefresh()
    },
  )

  const collapseTarget = createMemo(() => {
    const before = preceding()
    if (before?.collapsible()) {
      return before
    }
    const after = following()
    return after?.collapsible() ? after : undefined
  })

  const collapsed = (): boolean => {
    const target = collapseTarget()
    return target !== undefined && ctx.panelCollapsed(target)
  }

  const aria = createMemo(() => {
    const panel = preceding()
    if (!panel) {
      return {
        controls: undefined as string | undefined,
        valueNow: undefined as number | undefined,
        valueMin: undefined as number | undefined,
        valueMax: undefined as number | undefined,
      }
    }

    return {
      controls: panel.id(),
      valueNow: fixToPrecision(ctx.panelSize(panel) ?? 0),
      valueMin: fixToPrecision(panel.collapsible() ? panel.collapsedSize() : panel.min()),
      valueMax: fixToPrecision(panel.max()),
    }
  })

  const onInternalMouseEnter = () => {
    if (handleDisabled()) {
      return
    }
    setHovered(true)
    scheduleSplitterIntersectionsRefresh()
  }

  const onInternalMouseLeave = () => {
    if (handleDisabled()) {
      return
    }
    setHovered(false)
  }

  const onInternalFocus = () => {
    if (handleDisabled()) {
      return
    }
    setFocused(true)
  }

  const onInternalBlur = () => {
    if (handleDisabled()) {
      return
    }
    setFocused(false)
  }

  const onInternalKeyDown = (event: KeyboardEvent) => {
    if (handleDisabled() || dragging()) {
      return
    }
    ctx.handleKeyDown(precedingIndex(), event)
  }

  const onInternalPointerDown = (event: PointerEvent) => {
    if (handleDisabled() || !splitterRegistration) {
      return
    }

    const currentTarget = event.currentTarget as HTMLElement | null
    const target = event.target as HTMLElement | null
    const targetElement = target?.closest<HTMLElement>(SPLITTER_TARGET_SELECTOR)
    let targetType: SplitterIntersectionTarget = 'handle'
    if (targetElement?.hasAttribute(START_TARGET_ATTR)) {
      targetType = 'start'
    } else if (targetElement?.hasAttribute(END_TARGET_ATTR)) {
      targetType = 'end'
    }

    refreshSplitterIntersections()
    startSplitterDrag(splitterRegistration, event, targetType, currentTarget)
  }

  function onIntersectionMouseEnter(edge: SplitterIntersectionEdge): void {
    if (handleDisabled() || !splitterRegistration) {
      return
    }
    setHovered(true)
    updateSplitterIntersectionHover(splitterRegistration, edge, true)
  }

  function onIntersectionMouseLeave(event: MouseEvent): void {
    if (handleDisabled()) {
      return
    }

    if (splitterRegistration) {
      const target = event.currentTarget as HTMLElement | null
      const hoverEdge = target?.hasAttribute(START_TARGET_ATTR)
        ? 'start'
        : target?.hasAttribute(END_TARGET_ATTR)
          ? 'end'
          : null

      if (hoverEdge !== null) {
        updateSplitterIntersectionHover(splitterRegistration, hoverEdge, false)
      }
    }

    const currentElement = element()
    const nextTarget = event.relatedTarget as Node | null

    if (currentElement?.contains(nextTarget)) {
      setHovered(true)
      return
    }

    setHovered(false)
  }

  const startIntersectionVisible = (): boolean => !handleDisabled() && startIntersection() !== null
  const endIntersectionVisible = (): boolean => !handleDisabled() && endIntersection() !== null

  const state: ResizableHandleState = {
    get orientation() {
      return ctx.orientation()
    },
    get disabled() {
      return handleDisabled()
    },
    get active() {
      return active()
    },
    get dragging() {
      return dragging()
    },
    get crossHovered() {
      return crossHovered()
    },
    get canCollapse() {
      return collapseTarget() !== undefined
    },
    get collapsed() {
      return collapsed()
    },
  }

  const elementProps = omit(
    props,
    'intersection',
    'renderIntersection',
    'disabled',
    'ref',
    'onMouseEnter',
    'onMouseLeave',
    'onFocus',
    'onBlur',
    'onKeyDown',
    'onPointerDown',
    'children',
  )

  return (
    <Render
      defaultTag="div"
      state={state}
      {...elementProps}
      baseStyle={HANDLE_BASE_STYLE}
      role="separator"
      aria-orientation={ctx.orientation() === 'horizontal' ? 'vertical' : 'horizontal'}
      aria-controls={aria().controls}
      aria-valuenow={aria().valueNow}
      aria-valuemin={aria().valueMin}
      aria-valuemax={aria().valueMax}
      aria-disabled={handleDisabled() ? 'true' : undefined}
      tabindex={handleDisabled() ? -1 : 0}
      ref={[props.ref, setElement]}
      data-orientation={ctx.orientation()}
      data-disabled={handleDisabled() ? '' : undefined}
      data-active={active() ? '' : undefined}
      data-dragging={dragging() ? '' : undefined}
      data-cross={crossHovered() ? '' : undefined}
      data-collapsed={collapsed() ? '' : undefined}
      onMouseEnter={composeHandlers(props.onMouseEnter, onInternalMouseEnter)}
      onMouseLeave={composeHandlers(props.onMouseLeave, onInternalMouseLeave)}
      onFocus={composeHandlers(props.onFocus, onInternalFocus)}
      onBlur={composeHandlers(props.onBlur, onInternalBlur)}
      onKeyDown={composeHandlers(props.onKeyDown, onInternalKeyDown)}
      onPointerDown={composeHandlers(props.onPointerDown, onInternalPointerDown)}
    >
      <Show when={startIntersectionVisible()}>
        {(() => {
          const intersectionProps: ResizableIntersectionRenderProps['props'] = {
            'data-resizable-start-target': '',
            style: getIntersectionTargetStyle(ctx.orientation(), 'start'),
            onMouseEnter: () => onIntersectionMouseEnter('start'),
            onMouseLeave: onIntersectionMouseLeave,
          }
          return (
            <Show when={props.renderIntersection} fallback={<div {...intersectionProps} />}>
              {props.renderIntersection?.({
                edge: 'start',
                orientation: ctx.orientation(),
                props: intersectionProps,
              })}
            </Show>
          )
        })()}
      </Show>
      {typeof props.children === 'function' ? props.children(state) : props.children}
      <Show when={endIntersectionVisible()}>
        {(() => {
          const intersectionProps: ResizableIntersectionRenderProps['props'] = {
            'data-resizable-end-target': '',
            style: getIntersectionTargetStyle(ctx.orientation(), 'end'),
            onMouseEnter: () => onIntersectionMouseEnter('end'),
            onMouseLeave: onIntersectionMouseLeave,
          }
          return (
            <Show when={props.renderIntersection} fallback={<div {...intersectionProps} />}>
              {props.renderIntersection?.({
                edge: 'end',
                orientation: ctx.orientation(),
                props: intersectionProps,
              })}
            </Show>
          )
        })()}
      </Show>
    </Render>
  )
}

export namespace ResizableHandle {
  export type Props = ResizableHandleProps
  export type State = ResizableHandleState
}
