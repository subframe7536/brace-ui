import type { ReferenceElement } from '@floating-ui/dom'
import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { composeHandlers } from '../../internals/events'
import type { FloatingPositionMetrics } from '../../internals/overlay/floating'
import { useOverlayPositioner } from '../../internals/overlay/positioner'
import { Render } from '../../internals/render'
import type { Align, BaseUIComponentProps, CollisionAvoidance, Side } from '../../internals/types'
import { usePreviewCardPortalContext } from '../portal/PreviewCardPortalContext'
import { usePreviewCardRootContext } from '../root/PreviewCardRootContext'
import type { PreviewCardInstantType } from '../root/PreviewCardRootContext'

import { PreviewCardPositionerProvider } from './PreviewCardPositionerContext'

export type PreviewCardCollisionBoundary =
  | 'clipping-ancestors'
  | Element
  | Array<Element>
  | { x: number; y: number; width: number; height: number }

export interface PreviewCardPositionerState extends Record<string, unknown> {
  /**
   * Whether the preview card is currently open.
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
   * Whether transitions should be skipped.
   */
  instant: PreviewCardInstantType
}

export interface PreviewCardPositionerProps extends BaseUIComponentProps<
  'div',
  PreviewCardPositionerState
> {
  /**
   * An element to position the popup against.
   * By default, the popup will be positioned against the trigger.
   */
  anchor?: ReferenceElement | (() => ReferenceElement | undefined) | null | undefined
  /**
   * Determines which CSS `position` property to use.
   * @default 'absolute'
   */
  positionMethod?: 'absolute' | 'fixed' | undefined
  /**
   * Which side of the anchor element to align the popup against.
   * May automatically change to avoid collisions.
   * @default 'bottom'
   */
  side?: Side | undefined
  /**
   * Distance between the anchor and the popup in pixels.
   * @default 0
   */
  sideOffset?: number | undefined
  /**
   * How to align the popup relative to the specified side.
   * @default 'center'
   */
  align?: Align | undefined
  /**
   * Additional offset along the alignment axis in pixels.
   * @default 0
   */
  alignOffset?: number | undefined
  /**
   * An element or a rectangle that delimits the area that the popup is confined to.
   * @default 'clipping-ancestors'
   */
  collisionBoundary?: PreviewCardCollisionBoundary | undefined
  /**
   * Additional space to maintain from the edge of the collision boundary.
   * @default 5
   */
  collisionPadding?:
    | number
    | { top?: number; right?: number; bottom?: number; left?: number }
    | undefined
  /**
   * Minimum distance to maintain between the arrow and the edges of the popup.
   * @default 5
   */
  arrowPadding?: number | undefined
  /**
   * Whether to maintain the popup in the viewport after the anchor element was scrolled out of view.
   * @default false
   */
  sticky?: boolean | undefined
  /**
   * Determines whether the popup should be hidden when the anchor is scrolled out of view.
   * @default false
   */
  hideWhenDetached?: boolean | undefined
  /**
   * Whether to disable the popup tracking any layout shift of its positioning anchor.
   * @default false
   */
  disableAnchorTracking?: boolean | undefined
  /**
   * Determines how to handle collisions when positioning the popup.
   */
  collisionAvoidance?: CollisionAvoidance | undefined
  /**
   * Callback invoked whenever floating position metrics are computed.
   */
  onPositionChange?: ((metrics: FloatingPositionMetrics) => void) | undefined
}

export function PreviewCardPositioner(props: PreviewCardPositionerProps): JSX.Element {
  const ctx = usePreviewCardRootContext()
  const portalCtx = usePreviewCardPortalContext()
  const [el, setEl] = createSignal<HTMLElement | undefined>(undefined)

  const positionerRef = createElementSetterRef(ctx.setPositionerElement)

  const positioner = useOverlayPositioner({
    mounted: ctx.mounted,
    floatingElement: el,
    anchor: () => props.anchor,
    fallbackReferenceElement: ctx.triggerElement,
    side: () => props.side,
    defaultSide: 'bottom',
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
    inline: ctx.inlineRectCoords,
    syncPositionerSizeVars: true,
    onPositionChange: (metrics) => props.onPositionChange?.(metrics),
    onPlacementChange(s, a) {
      ctx.setSide(s)
      ctx.setAlign(a)
    },
  })

  const handleMouseEnter = () => {
    ctx.setIsPointerInPopup(true)
    ctx.cancelPendingClose()
    ctx.stopSafePolygonTracking()
    ctx.notifyAncestorPointerEnter()
  }

  const handleMouseLeave = (event: MouseEvent) => {
    ctx.setIsPointerInPopup(false)
    ctx.handleSubtreeMouseLeave(event)
  }

  const baseStyle = (): JSX.CSSProperties => {
    const pos = props.positionMethod ?? 'absolute'
    const pointerEvents = !ctx.open() ? 'none' : undefined
    return {
      position: pos,
      top: '0',
      left: '0',
      ...(pointerEvents ? { 'pointer-events': pointerEvents } : {}),
    }
  }

  const rest = omit(
    props,
    'anchor',
    'positionMethod',
    'side',
    'sideOffset',
    'align',
    'alignOffset',
    'collisionBoundary',
    'collisionPadding',
    'arrowPadding',
    'sticky',
    'hideWhenDetached',
    'disableAnchorTracking',
    'ref',
    'onMouseEnter',
    'onMouseLeave',
    'collisionAvoidance',
    'onPositionChange',
  )

  const state: PreviewCardPositionerState = {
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
      return ctx.instantType()
    },
  }

  return (
    <PreviewCardPositionerProvider value={positioner.positionerContextValue}>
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
        data-instant={ctx.instantType()}
        {...rest}
        ref={[props.ref, positionerRef, (node) => setEl(node)]}
        baseStyle={baseStyle()}
        onMouseEnter={composeHandlers(props.onMouseEnter, handleMouseEnter)}
        onMouseLeave={composeHandlers(props.onMouseLeave, handleMouseLeave)}
      />
    </PreviewCardPositionerProvider>
  )
}

export namespace PreviewCardPositioner {
  export type State = PreviewCardPositionerState
  export type Props = PreviewCardPositionerProps
}
