import type { JSX } from '@solidjs/web'
import { createSignal, omit, untrack } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { composeHandlers } from '../../internals/events'
import { createOverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import { containsComposed } from '../../internals/overlay/dom'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { TransitionStatus } from '../../internals/transition-status'
import type { Align, BaseUIComponentProps, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useTooltipPortalContext } from '../portal/TooltipPortalContext'
import { useTooltipPositionerContext } from '../positioner/TooltipPositionerContext'
import { useTooltipRootContext } from '../root/TooltipRootContext'
import type { TooltipInstantType } from '../root/TooltipRootContext'

export interface TooltipPopupState extends Record<string, unknown> {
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
   * Whether transitions should be skipped.
   */
  instant: TooltipInstantType
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TooltipPopupProps extends BaseUIComponentProps<'div', TooltipPopupState> {}

/**
 * A container for the tooltip contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipPopup(props: TooltipPopupProps): JSX.Element {
  const ctx = useTooltipRootContext()
  const positioner = useTooltipPositionerContext()
  const portalCtx = useTooltipPortalContext()
  const transitionRef = ctx.transition.createElementRef()
  const [el, setEl] = createSignal<HTMLElement>()
  const popupRef = createElementSetterRef(ctx.setPopupElement)
  const popupId = createId(() => props.id, 'tooltip-popup')

  registerRenderedId({
    element: el,
    fallbackId: popupId,
    render: () => props.render,
    getCurrentId: ctx.popupId,
    setCurrentId: ctx.setPopupId,
    active: ctx.open,
  })

  const handleMouseEnter = () => {
    if (untrack(ctx.disabled) || untrack(ctx.disableHoverablePopup)) {
      return
    }
    ctx.setIsPointerInPopup(true)
    ctx.cancelPendingClose()
    ctx.stopSafePolygonTracking()
  }

  const handleMouseLeave = (event: MouseEvent) => {
    ctx.setIsPointerInPopup(false)
    if (untrack(ctx.disabled) || untrack(ctx.disableHoverablePopup)) {
      return
    }
    const trigger = untrack(ctx.triggerElement)
    const related = event.relatedTarget as Node | null
    if (trigger && related && containsComposed(trigger, related)) {
      return
    }
    const delayMs = untrack(ctx.closeDelay)
    if (delayMs > 0) {
      ctx.scheduleClose(delayMs, () => {
        if (!untrack(ctx.isPointerInPopup) && !untrack(ctx.isPointerInTrigger)) {
          ctx.setOpen(false, createOverlayChangeEventDetails(REASONS.triggerHover, event))
        }
      })
    } else {
      ctx.setOpen(false, createOverlayChangeEventDetails(REASONS.triggerHover, event))
    }
  }

  const rest = omit(props, 'id', 'ref', 'onMouseEnter', 'onMouseLeave')

  const state: TooltipPopupState = {
    get open() {
      return ctx.open()
    },
    get side() {
      return positioner.side()
    },
    get align() {
      return positioner.align()
    },
    get instant() {
      return ctx.instantType()
    },
    get transitionStatus() {
      return ctx.transitionStatus()
    },
  }

  return (
    <Render
      defaultTag="div"
      state={state}
      id={popupId()}
      role="tooltip"
      tabindex={-1}
      hidden={portalCtx.keepMounted() && !ctx.mounted() ? true : undefined}
      {...ctx.transition.dataAttrs}
      data-side={positioner.side()}
      data-align={positioner.align()}
      data-instant={ctx.instantType()}
      {...rest}
      ref={[props.ref, transitionRef, popupRef, (node) => setEl(node)]}
      onMouseEnter={composeHandlers(props.onMouseEnter, handleMouseEnter)}
      onMouseLeave={composeHandlers(props.onMouseLeave, handleMouseLeave)}
    />
  )
}

export namespace TooltipPopup {
  export type State = TooltipPopupState
  export type Props = TooltipPopupProps
}
