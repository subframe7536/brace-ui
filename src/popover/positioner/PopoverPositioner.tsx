import type { ReferenceElement } from '@floating-ui/dom'
import type { JSX } from '@solidjs/web'
import { Show, createSignal, omit } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import type { FloatingPositionMetrics } from '../../internals/overlay/floating'
import { InternalBackdrop } from '../../internals/overlay/internal-backdrop'
import { useOverlayPositioner } from '../../internals/overlay/positioner'
import { createTriggerSwitchTransition } from '../../internals/overlay/trigger-switch-transition'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { Align, BaseUIComponentProps, CollisionAvoidance, Side } from '../../internals/types'
import { usePopoverPortalContext } from '../portal/PopoverPortalContext'
import { usePopoverContext } from '../root/PopoverRootContext'
import type { PopoverInstantType } from '../root/PopoverRootContext'

import { PopoverPositionerProvider } from './PopoverPositionerContext'

export type PopoverCollisionBoundary =
  | 'clipping-ancestors'
  | Element
  | Array<Element>
  | { x: number; y: number; width: number; height: number }

export interface PopoverPositionerState extends Record<string, unknown> {
  /**
   * Whether the popover is currently open.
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
  instant: PopoverInstantType
}

export interface PopoverPositionerProps extends BaseUIComponentProps<
  'div',
  PopoverPositionerState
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
  collisionBoundary?: PopoverCollisionBoundary | undefined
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

export function PopoverPositioner(props: PopoverPositionerProps): JSX.Element {
  const ctx = usePopoverContext()
  const portalCtx = usePopoverPortalContext(true)
  const [el, setEl] = createSignal<HTMLElement>()

  const positionerRef = createElementSetterRef(ctx.setPositionerElement)

  const positioner = useOverlayPositioner({
    mounted: ctx.mounted,
    floatingElement: el,
    contentElement: ctx.popupElement,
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
    syncPositionerSizeVars: true,
    onPositionChange: (metrics) => props.onPositionChange?.(metrics),
    onPlacementChange(s, a) {
      ctx.setSide(s)
      ctx.setAlign(a)
    },
  })

  createTriggerSwitchTransition({
    open: ctx.open,
    instantType: ctx.rawInstantType,
    setInstantType: ctx.setInstantType,
    triggerElement: ctx.triggerElement,
    positionerElement: el,
  })

  const state: PopoverPositionerState = {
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

  const baseStyle = (): JSX.CSSProperties => {
    const pos = props.positionMethod ?? 'absolute'
    return {
      position: pos,
      top: '0',
      left: '0',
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
    'disableAnchorTracking',
    'ref',
    'collisionAvoidance',
    'onPositionChange',
  )

  const isHidden = () => (!ctx.mounted() && portalCtx?.keepMounted() ? true : undefined)

  return (
    <PopoverPositionerProvider value={positioner.positionerContextValue}>
      <Show
        when={ctx.mounted() && ctx.modal() === true && ctx.openReason() !== REASONS.triggerHover}
      >
        <InternalBackdrop inert={!ctx.open()} cutout={ctx.triggerElement()} />
      </Show>
      <Render
        defaultTag="div"
        state={state}
        role="presentation"
        hidden={isHidden()}
        data-open={ctx.open()}
        data-closed={!ctx.open()}
        data-side={positioner.side()}
        data-align={positioner.align()}
        data-anchor-hidden={positioner.anchorHidden()}
        data-instant={ctx.instantType()}
        {...rest}
        ref={[props.ref, positionerRef, (node) => setEl(node)]}
        baseStyle={baseStyle()}
      />
    </PopoverPositionerProvider>
  )
}

export namespace PopoverPositioner {
  export type Props = PopoverPositionerProps
  export type State = PopoverPositionerState
}
