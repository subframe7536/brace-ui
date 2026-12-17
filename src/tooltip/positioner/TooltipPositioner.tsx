import type { ReferenceElement } from '@floating-ui/dom'
import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, omit, untrack } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { useOverlayPositioner } from '../../internals/overlay/positioner'
import { Render } from '../../internals/render'
import type {
  Align,
  BaseUIComponentProps,
  CollisionAvoidance,
  CollisionBoundary,
  CollisionPadding,
  PositionMethod,
  PositionerOffset,
  Side,
} from '../../internals/types'
import { useTooltipPortalContext } from '../portal/TooltipPortalContext'
import { useTooltipRootContext } from '../root/TooltipRootContext'

import { TooltipPositionerProvider } from './TooltipPositionerContext'

export interface TooltipPositionerState extends Record<string, unknown> {
  /**
   * Whether the tooltip is currently open.
   */
  open: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether CSS transitions should be disabled.
   */
  instant: string | undefined
}

export interface TooltipPositionerProps extends BaseUIComponentProps<
  'div',
  TooltipPositionerState
> {
  /**
   * Which side of the anchor element to align the popup against.
   * May automatically change to avoid collisions.
   * @default 'top'
   */
  side?: Side | undefined
  /**
   * How to align the popup relative to the specified side.
   * @default 'center'
   */
  align?: Align | undefined
  /**
   * Distance between the anchor and the popup in pixels.
   * @default 0
   */
  sideOffset?: PositionerOffset | undefined
  /**
   * Additional offset along the alignment axis in pixels.
   * @default 0
   */
  alignOffset?: PositionerOffset | undefined
  /**
   * Additional space to maintain from the edge of the collision boundary.
   * @default 5
   */
  collisionPadding?: CollisionPadding | undefined
  /**
   * An element or a rectangle that delimits the area that the popup is confined to.
   * @default 'clipping-ancestors'
   */
  collisionBoundary?: CollisionBoundary | undefined
  /**
   * Whether to maintain the popup in the viewport after the anchor element was scrolled out of view.
   * @default false
   */
  sticky?: boolean | undefined
  /**
   * Minimum distance to maintain between the arrow and the edges of the popup.
   * @default 5
   */
  arrowPadding?: number | undefined
  /**
   * Determines whether the popup should be hidden when the anchor is scrolled out of view.
   * @default false
   */
  hideWhenDetached?: boolean | undefined
  /**
   * An element to position the popup against.
   */
  anchor?: ReferenceElement | (() => ReferenceElement | undefined) | undefined
  /**
   * Determines which CSS `position` property to use.
   * @default 'absolute'
   */
  positionMethod?: PositionMethod | undefined
  /**
   * Whether to disable the popup tracking any layout shift of its positioning anchor.
   * @default false
   */
  disableAnchorTracking?: boolean | undefined
  /**
   * Determines how to handle collisions when positioning the popup.
   */
  collisionAvoidance?: CollisionAvoidance | undefined
}

export function TooltipPositioner(props: TooltipPositionerProps): JSX.Element {
  const ctx = useTooltipRootContext()
  const portalCtx = useTooltipPortalContext()
  const [el, setEl] = createSignal<HTMLElement | undefined>(undefined)
  const [positionedWhileMounted, setPositionedWhileMounted] = createSignal(false)
  const hasPositioned = (): boolean => ctx.mounted() && positionedWhileMounted()

  const positionerRef = createElementSetterRef(ctx.setPositionerElement)

  const getReferenceElement = (): ReferenceElement | undefined => {
    const baseAnchor =
      typeof props.anchor === 'function' ? props.anchor() : (props.anchor ?? ctx.triggerElement())
    const axis = ctx.trackCursorAxis()
    const coords = ctx.cursorCoords()
    if (axis !== 'none' && coords && baseAnchor) {
      const rect = baseAnchor.getBoundingClientRect()
      const x = axis === 'x' || axis === 'both' ? coords.x : rect.x
      const y = axis === 'y' || axis === 'both' ? coords.y : rect.y
      const width = axis === 'x' || axis === 'both' ? 0 : rect.width
      const height = axis === 'y' || axis === 'both' ? 0 : rect.height
      return {
        getBoundingClientRect: () => new DOMRect(x, y, width, height),
        contextElement: baseAnchor instanceof Element ? baseAnchor : undefined,
      }
    }
    return baseAnchor
  }

  const positioner = useOverlayPositioner({
    mounted: ctx.mounted,
    floatingElement: el,
    contentElement: ctx.popupElement,
    getReferenceElement,
    side: () => props.side,
    defaultSide: 'top',
    align: () => props.align,
    sideOffset: () => props.sideOffset,
    alignOffset: () => props.alignOffset,
    collisionPadding: () => props.collisionPadding,
    arrowPadding: () => props.arrowPadding,
    positionMethod: () => props.positionMethod,
    collisionBoundary: () => props.collisionBoundary,
    collisionAvoidance: () => props.collisionAvoidance,
    disableAnchorTracking: () => props.disableAnchorTracking,
    sticky: () => props.sticky,
    hideWhenDetached: () => props.hideWhenDetached,
    onPlacementChange(s, a) {
      ctx.setSide(s)
      ctx.setAlign(a)
    },
    onPositionedChange(isPositioned) {
      if (isPositioned) {
        setPositionedWhileMounted(true)
      } else if (!untrack(ctx.mounted)) {
        setPositionedWhileMounted(false)
      }
    },
  })

  const instant = createMemo<string | undefined>(() =>
    ctx.trackCursorAxis() !== 'none' ? 'tracking-cursor' : ctx.instantType(),
  )

  const isInert = createMemo(
    () => !ctx.open() || ctx.trackCursorAxis() === 'both' || ctx.disableHoverablePopup(),
  )

  const baseStyle = (): JSX.CSSProperties => {
    const pos = props.positionMethod ?? 'absolute'
    const pointerEvents = isInert() ? 'none' : undefined
    const positioned = hasPositioned()
    const disableTransition = !positioned || ctx.transitionStatus() === 'starting'
    return {
      position: pos,
      top: '0',
      left: '0',
      ...(pointerEvents ? { 'pointer-events': pointerEvents } : undefined),
      ...(!positioned ? { opacity: '0' } : undefined),
      ...(disableTransition ? { transition: 'none' } : undefined),
    }
  }

  const rest = omit(
    props,
    'side',
    'align',
    'sideOffset',
    'alignOffset',
    'collisionPadding',
    'collisionBoundary',
    'sticky',
    'arrowPadding',
    'hideWhenDetached',
    'anchor',
    'ref',
    'positionMethod',
    'disableAnchorTracking',
    'collisionAvoidance',
  )

  const state: TooltipPositionerState = {
    get open() {
      return ctx.open()
    },
    get side() {
      return positioner.side()
    },
    get align() {
      return positioner.align()
    },
    get anchorHidden() {
      return positioner.anchorHidden()
    },
    get instant() {
      return instant()
    },
  }

  return (
    <TooltipPositionerProvider value={positioner.positionerContextValue}>
      <Render
        defaultTag="div"
        state={state}
        role="presentation"
        hidden={portalCtx.keepMounted() && !ctx.mounted() ? true : undefined}
        data-open={ctx.open()}
        data-closed={!ctx.open()}
        data-side={positioner.side()}
        data-align={positioner.align()}
        data-anchor-hidden={positioner.anchorHidden()}
        data-instant={instant()}
        {...rest}
        ref={[props.ref, positionerRef, (node) => setEl(node)]}
        baseStyle={baseStyle()}
      />
    </TooltipPositionerProvider>
  )
}

export namespace TooltipPositioner {
  export type State = TooltipPositionerState
  export type Props = TooltipPositionerProps
}
