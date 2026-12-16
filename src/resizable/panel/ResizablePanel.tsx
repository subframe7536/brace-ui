import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useResizableRootContext } from '../root/ResizableRootContext'
import type {
  ResizableItem,
  ResizablePanelRegistration,
  ResizablePanelResizeStrategy,
} from '../root/ResizableRootContext'
import { clamp, fixToPrecision } from '../utils/size'

import { ResizablePanelProvider } from './ResizablePanelContext'
import type { ResizablePanelContextValue } from './ResizablePanelContext'

function getActiveFlexBasisTransitions(el: HTMLElement): Array<Animation> {
  if (typeof el.getAnimations !== 'function') {
    return []
  }
  return el.getAnimations().filter((animation) => {
    if (animation.playState === 'finished' || animation.playState === 'idle') {
      return false
    }
    if ('transitionProperty' in animation) {
      return (animation as CSSTransition).transitionProperty === 'flex-basis'
    }
    return false
  })
}

export interface ResizablePanelState extends Record<string, unknown> {
  /**
   * The layout axis of the owning resizable group.
   */
  orientation: Orientation
  /**
   * The current size of the panel as a percentage of the group (0-100).
   */
  size: number
  /**
   * Whether the panel is collapsible and currently collapsed.
   */
  collapsed: boolean
  /**
   * Whether the panel is collapsible and currently expanded.
   */
  expanded: boolean
  /**
   * Whether a pointer drag is actively resizing panels in the group.
   */
  resizing: boolean
  /**
   * Whether the panel is transitioning after a collapse or expand toggle.
   */
  transitioning: boolean
}

export type { ResizablePanelResizeStrategy }

export interface ResizablePanelActions {
  /**
   * Collapses the panel to `collapsedSize`.
   */
  collapse: (strategy?: ResizablePanelResizeStrategy) => void
  /**
   * Expands the panel to its last expanded size, or `min`.
   */
  expand: (strategy?: ResizablePanelResizeStrategy) => void
  /**
   * Resizes the panel to a percentage of the group (0-100).
   */
  resize: (size: number, strategy?: ResizablePanelResizeStrategy) => void
  /**
   * Returns the current size of the panel as a percentage of the group (0-100).
   */
  getSize: () => number
  /**
   * Returns whether the panel is currently collapsed.
   */
  isCollapsed: () => boolean
}

export interface ResizablePanelProps extends BaseUIComponentProps<'div', ResizablePanel.State> {
  /**
   * Panel id. Used as the key in layout records and as the DOM id.
   * Generated automatically when omitted.
   */
  id?: string | undefined
  /**
   * Minimum size as a percentage of the group (0-100).
   * @default 0
   */
  min?: number | undefined
  /**
   * Maximum size as a percentage of the group (0-100). Never smaller than `min`.
   * @default 100
   */
  max?: number | undefined
  /**
   * Whether the panel can be resized by handle interactions.
   * When `false`, adjacent handles are disabled.
   * @default true
   */
  resizable?: boolean | undefined
  /**
   * Whether the panel can collapse to `collapsedSize`.
   * @default false
   */
  collapsible?: boolean | undefined
  /**
   * Size in percent applied when the panel is collapsed. Clamped between `0` and `min`.
   * @default 0
   */
  collapsedSize?: number | undefined
  /**
   * Callback fired when the panel transitions to collapsed.
   * Not called for the initial layout.
   */
  onCollapse?: (() => void) | undefined
  /**
   * Callback fired when the panel transitions out of collapsed.
   * Not called for the initial layout.
   */
  onExpand?: (() => void) | undefined
  /**
   * A ref callback receiving imperative panel actions.
   */
  actionsRef?: ((actions: ResizablePanelActions) => void) | undefined
}

/**
 * A resizable content pane inside `Resizable.Root`.
 * Renders a `<div>` element.
 */
export function ResizablePanel(props: ResizablePanelProps): JSX.Element {
  const ctx = useResizableRootContext()

  const [element, setElement] = createSignal<HTMLElement>()
  const panelId = createId(() => props.id, 'resizable-panel')
  const min = (): number => clamp(props.min ?? 0, 0, 100)
  const max = (): number => Math.max(min(), clamp(props.max ?? 100, 0, 100))
  const collapsedSize = (): number => clamp(props.collapsedSize ?? 0, 0, min())

  const registration: ResizablePanelRegistration = {
    id: panelId,
    element,
    min,
    max,
    resizable: () => props.resizable !== false,
    collapsible: () => props.collapsible === true,
    collapsedSize,
    onCollapse: () => untrack(() => props.onCollapse)?.(),
    onExpand: () => untrack(() => props.onExpand)?.(),
  }

  const item: ResizableItem = { kind: 'panel', seq: 0, panel: registration }
  onCleanup(ctx.registerItem(item))

  const size = (): number | undefined => ctx.panelSize(registration)
  const collapsed = (): boolean => ctx.panelCollapsed(registration)
  const expanded = (): boolean => registration.collapsible() && !collapsed()
  const transitionToken = (): number => ctx.panelTransitionToken(registration)
  const transitioning = (): boolean => transitionToken() > 0

  createEffect(
    () => [element(), transitionToken()] as const,
    ([el, token]) => {
      if (!el || token <= 0) {
        return
      }
      let cancelled = false
      const id = untrack(panelId)
      const frame = requestAnimationFrame(() => {
        if (cancelled) {
          return
        }
        const active = getActiveFlexBasisTransitions(el)
        if (active.length === 0) {
          ctx.clearPanelTransition(id, token)
          return
        }
        void Promise.allSettled(active.map((animation) => animation.finished)).then(() => {
          if (cancelled) {
            return
          }
          if (getActiveFlexBasisTransitions(el).length === 0) {
            ctx.clearPanelTransition(id, token)
          }
        })
      })
      return () => {
        cancelled = true
        cancelAnimationFrame(frame)
      }
    },
  )

  const flexStyle = (): JSX.CSSProperties => {
    if (!ctx.settled()) {
      const basis = ctx.panelPreSettleBasis(registration)
      return basis === undefined
        ? { 'flex-grow': 1, 'flex-shrink': 1, 'flex-basis': '0%', 'min-width': 0, 'min-height': 0 }
        : {
            'flex-grow': 0,
            'flex-shrink': 1,
            'flex-basis': `${basis}%`,
            'min-width': 0,
            'min-height': 0,
          }
    }

    return {
      'flex-grow': 0,
      'flex-shrink': 1,
      'flex-basis': `${fixToPrecision(size() ?? 0)}%`,
      'min-width': 0,
      'min-height': 0,
    }
  }

  const actions: ResizablePanelActions = {
    collapse: (strategy) => ctx.collapsePanel(panelId(), strategy),
    expand: (strategy) => ctx.expandPanel(panelId(), strategy),
    resize: (nextSize, strategy) => ctx.resizePanel(panelId(), nextSize, strategy),
    getSize: () => size() ?? 0,
    isCollapsed: collapsed,
  }

  createEffect(
    () => props.actionsRef,
    (actionsRef) => {
      if (typeof actionsRef === 'function') {
        actionsRef(actions)
      }
    },
  )

  const panelContext: ResizablePanelContextValue = {
    get id() {
      return panelId()
    },
    size: () => size() ?? 0,
    collapsed,
    collapse: actions.collapse,
    expand: actions.expand,
    resize: actions.resize,
  }

  const state: ResizablePanelState = {
    get orientation() {
      return ctx.orientation()
    },
    get size() {
      return size() ?? 0
    },
    get collapsed() {
      return collapsed()
    },
    get expanded() {
      return expanded()
    },
    get resizing() {
      return ctx.resizing()
    },
    get transitioning() {
      return transitioning()
    },
  }

  const onInternalTransitionEnd = (event: TransitionEvent) => {
    if (event.propertyName !== 'flex-basis' || event.target !== event.currentTarget) {
      return
    }
    const el = element()
    if (el && getActiveFlexBasisTransitions(el).length > 0) {
      return
    }
    ctx.clearPanelTransition(panelId(), transitionToken())
  }

  const onInternalTransitionCancel = (event: TransitionEvent) => {
    if (event.propertyName !== 'flex-basis' || event.target !== event.currentTarget) {
      return
    }
    const el = element()
    if (el && getActiveFlexBasisTransitions(el).length > 0) {
      return
    }
    ctx.clearPanelTransition(panelId(), transitionToken())
  }

  const elementProps = omit(
    props,
    'id',
    'min',
    'max',
    'resizable',
    'collapsible',
    'collapsedSize',
    'onCollapse',
    'onExpand',
    'actionsRef',
    'ref',
    'onTransitionEnd',
    'onTransitionCancel',
    'children',
  )

  return (
    <Render
      defaultTag="div"
      state={state}
      {...elementProps}
      id={panelId()}
      ref={[props.ref, setElement]}
      baseStyle={flexStyle()}
      data-orientation={ctx.orientation()}
      data-collapsed={collapsed() ? '' : undefined}
      data-expanded={expanded() ? '' : undefined}
      data-resizing={ctx.resizing() ? '' : undefined}
      data-transitioning={transitioning() ? '' : undefined}
      onTransitionEnd={composeHandlers(props.onTransitionEnd, onInternalTransitionEnd)}
      onTransitionCancel={composeHandlers(props.onTransitionCancel, onInternalTransitionCancel)}
    >
      <ResizablePanelProvider value={panelContext}>{props.children}</ResizablePanelProvider>
    </Render>
  )
}

export namespace ResizablePanel {
  export type Props = ResizablePanelProps
  export type State = ResizablePanelState
  export type Actions = ResizablePanelActions
  export type ResizeStrategy = ResizablePanelResizeStrategy
}
