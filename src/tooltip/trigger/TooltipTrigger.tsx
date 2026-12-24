import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { createOverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import { containsComposed, getEventTarget, isElement } from '../../internals/overlay/dom'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import {
  documentSessions,
  useOptionalTooltipProviderContext,
} from '../provider/TooltipProviderContext'
import type { TooltipSession } from '../provider/TooltipProviderContext'
import { useOptionalTooltipRootContext } from '../root/TooltipRootContext'
import type { TooltipContextValue } from '../root/TooltipRootContext'
import type { TooltipHandle } from '../store/TooltipHandle'
import { OPEN_DELAY } from '../utils/constants'

const TOOLTIP_TRIGGER_IDENTIFIER = 'data-base-ui-tooltip-trigger'

function matchesFocusVisible(element: Element | null): boolean {
  if (!element) {
    return true
  }
  const ua =
    element.ownerDocument?.defaultView?.navigator?.userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '')
  if (/\bjsdom\b/i.test(ua)) {
    return true
  }
  try {
    return element.matches(':focus-visible')
  } catch {
    return true
  }
}

export interface TooltipTriggerState extends Record<string, unknown> {
  /**
   * Whether the tooltip is currently open and was opened by this trigger.
   */
  open: boolean
}

export interface TooltipTriggerProps<Payload = unknown> extends BaseUIComponentProps<
  'button',
  TooltipTriggerState
> {
  /**
   * A handle to associate the trigger with a tooltip.
   */
  handle?: TooltipHandle<Payload> | undefined
  /**
   * A payload to pass to the tooltip when it is opened.
   */
  payload?: Payload | undefined
  /**
   * How long to wait before opening the tooltip on hover. Specified in milliseconds.
   * @default 600
   */
  delay?: number | undefined
  /**
   * Whether the tooltip should close when this trigger is clicked.
   * @default true
   */
  closeOnClick?: boolean | undefined
  /**
   * How long to wait before closing the tooltip. Specified in milliseconds.
   * @default 0
   */
  closeDelay?: number | undefined
  /**
   * If `true`, the tooltip will not open when interacting with this trigger.
   * Note that this doesn't apply the `disabled` attribute to the trigger element.
   * If you want to disable the trigger element itself, you can pass the `disabled` prop to the trigger element via the `render` prop.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * An element to attach the tooltip to.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipTrigger<Payload = unknown>(
  props: TooltipTriggerProps<Payload>,
): JSX.Element {
  const rootCtx = useOptionalTooltipRootContext()
  const providerCtx = useOptionalTooltipProviderContext()

  const resolvedCtx = createMemo<TooltipContextValue<Payload> | undefined>(() => {
    if (props.handle) {
      return props.handle.activeRoot()?.context
    }
    return rootCtx as unknown as TooltipContextValue<Payload> | undefined
  })

  // oxlint-disable-next-line subf/solid-reactivity -- one-time read during setup; the prop is not expected to change
  if (!props.handle && !rootCtx) {
    throw new Error(
      'Base UI: <Tooltip.Trigger> must be either used within a <Tooltip.Root> component or provided with a handle.',
    )
  }

  const triggerId = createId(() => props.id, 'tooltip-trigger')
  const [triggerEl, setTriggerEl] = createSignal<HTMLElement | undefined>(undefined)

  let lastPointerType: string | undefined
  let isNestedTriggerHovered = false
  let cancelNestedTriggerOpenTimer: (() => void) | undefined

  function clearNestedTriggerOpenTimer(): void {
    cancelNestedTriggerOpenTimer?.()
    cancelNestedTriggerOpenTimer = undefined
  }

  function isEnabledNestedTriggerTarget(target: EventTarget | null): boolean {
    const el = untrack(triggerEl)
    if (!el || !isElement(target)) {
      return false
    }
    const nearestTrigger = target.closest(`[${TOOLTIP_TRIGGER_IDENTIFIER}]`)
    return nearestTrigger !== null && nearestTrigger !== el && containsComposed(el, nearestTrigger)
  }

  const disabled = createMemo(() => Boolean(props.disabled) || Boolean(resolvedCtx()?.disabled()))
  const closeOnClick = createMemo(() => props.closeOnClick ?? true)

  const resolvedCloseDelay = createMemo(() => {
    if (props.closeDelay !== undefined) {
      return props.closeDelay
    }
    if (providerCtx?.closeDelay() !== undefined) {
      return providerCtx.closeDelay()!
    }
    return 0
  })

  const isOpenedByThisTrigger = createMemo(() => {
    const ctx = resolvedCtx()
    if (!ctx || !ctx.open()) {
      return false
    }
    const activeId = ctx.activeTriggerId()
    if (activeId !== null) {
      return activeId === triggerId()
    }
    // Single-trigger fallback when opened via defaultOpen / open={true} without triggerId.
    return (
      ctx.triggerElement() === triggerEl() || (!props.handle && ctx.triggerElement() === undefined)
    )
  })

  // Group membership follows the trigger, including detached and shared roots.
  createEffect(
    () => (isOpenedByThisTrigger() ? { ctx: resolvedCtx(), el: triggerEl() } : undefined),
    (active) => {
      const ctx = active?.ctx
      const doc = active?.el?.ownerDocument
      if (!ctx || !doc) {
        return
      }
      const previous = providerCtx ? providerCtx.current : documentSessions.get(doc)
      const session: TooltipSession = {
        rootId: ctx.rootId,
        closed: false,
        isOpen: () => untrack(ctx.open),
        setInstantPhase: ctx.setIsInstantPhase,
        close() {
          if (untrack(ctx.open)) {
            ctx.setOpen(false, createOverlayChangeEventDetails(REASONS.none))
          }
        },
      }
      // During the timeout, the previous tooltip may already have reopened in another group.
      const reopened = Boolean(previous?.closed && previous.isOpen())
      if (providerCtx) {
        providerCtx.cancelReset()
        providerCtx.current = session
      } else {
        documentSessions.set(doc, session)
      }
      const isWarmSwitch = Boolean(previous && previous.rootId !== ctx.rootId)
      ctx.setIsInstantPhase(Boolean(providerCtx && isWarmSwitch))
      if (isWarmSwitch && !reopened) {
        if (providerCtx) {
          previous!.setInstantPhase(true)
        }
        previous!.close()
      }
      return () => {
        if (!providerCtx) {
          if (documentSessions.get(doc) === session) {
            documentSessions.delete(doc)
          }
          if (!untrack(ctx.open)) {
            ctx.setIsInstantPhase(false)
          }
        } else if (providerCtx.current === session) {
          if (untrack(ctx.open)) {
            // Trigger unmounted or shared root moved to another trigger/provider while open.
            providerCtx.reset()
          } else {
            ctx.setIsInstantPhase(false)
            session.closed = true
            providerCtx.scheduleReset()
          }
        }
      }
    },
  )

  // Register trigger with handle or root context.
  createEffect(
    () => ({
      id: triggerId(),
      handle: props.handle,
      ctx: props.handle ? undefined : resolvedCtx(),
    }),
    ({ id, handle, ctx }) => {
      const entry = {
        id,
        element: triggerEl,
        payload: () => props.payload,
        closeOnClick,
        closeDelay: resolvedCloseDelay,
      }
      if (handle) {
        const unregHandle = handle.registerTrigger(entry)
        return () => {
          unregHandle()
          const currentCtx = untrack(resolvedCtx)
          if (currentCtx && untrack(currentCtx.activeTriggerId) === id) {
            currentCtx.cancelPendingOpen()
            if (untrack(currentCtx.open)) {
              currentCtx.setOpen(false, createOverlayChangeEventDetails(REASONS.none))
            }
          }
        }
      }
      if (ctx) {
        return ctx.registerTrigger(entry)
      }
    },
  )

  // Set default triggerElement when mounted inside Root and no triggerElement is set yet.
  createEffect(
    () => ({ el: triggerEl(), ctx: resolvedCtx() }),
    ({ el, ctx }) => {
      if (!el || !ctx) {
        return
      }
      if (!untrack(ctx.triggerElement)) {
        ctx.setTriggerElement(el)
      }
    },
  )

  onCleanup(() => {
    clearNestedTriggerOpenTimer()
    const ctx = untrack(resolvedCtx)
    if (ctx && untrack(ctx.activeTriggerId) === untrack(triggerId)) {
      ctx.cancelPendingOpen()
    }
  })

  function getOpenDelay(): number {
    if (providerCtx?.current) {
      return 0
    }
    if (props.delay !== undefined) {
      return props.delay
    }
    const provDelay = providerCtx?.delay()
    if (provDelay !== undefined) {
      return provDelay
    }
    return OPEN_DELAY
  }

  function isTouchPointer(): boolean {
    return lastPointerType === 'touch'
  }

  function activateAndOpen(
    reason: typeof REASONS.triggerHover | typeof REASONS.triggerFocus,
    event: MouseEvent | FocusEvent,
  ) {
    const ctx = untrack(resolvedCtx)
    const el = untrack(triggerEl)
    if (!ctx || !el || untrack(disabled)) {
      return
    }
    const details = createOverlayChangeEventDetails(reason, event as never, el)
    ctx.setOpen(true, details)
    if (details.isCanceled) {
      return
    }
    const id = untrack(triggerId)
    if (untrack(ctx.activeTriggerId) !== id) {
      ctx.capturePreviousTriggerRect()
    }
    ctx.setActiveTriggerId(id)
    ctx.setTriggerElement(el)
    ctx.setPayload(untrack(() => props.payload))
    ctx.setCloseDelay(untrack(resolvedCloseDelay))
    ctx.setCloseOnClick(untrack(closeOnClick))
    if (reason === REASONS.triggerFocus) {
      ctx.setInstantType('focus')
    } else {
      ctx.setInstantType(undefined)
    }
  }

  const handlePointerEnter = (event: PointerEvent) => {
    lastPointerType = event.pointerType
  }

  const handlePointerDown = (event: PointerEvent) => {
    lastPointerType = event.pointerType
    const ctx = untrack(resolvedCtx)
    if (!ctx) {
      return
    }
    ctx.setCloseOnClick(untrack(closeOnClick))
    if (untrack(closeOnClick)) {
      clearNestedTriggerOpenTimer()
      ctx.cancelPendingOpen()
      // Active and inactive triggers share the same press dismissal.
      if (untrack(ctx.open)) {
        ctx.setOpen(
          false,
          createOverlayChangeEventDetails(REASONS.triggerPress, event, untrack(triggerEl)),
        )
      }
    }
  }

  const handleClick = (event: MouseEvent) => {
    const ctx = untrack(resolvedCtx)
    if (!ctx) {
      return
    }
    if (untrack(closeOnClick)) {
      clearNestedTriggerOpenTimer()
      ctx.cancelPendingOpen()
      // Active and inactive triggers share the same press dismissal.
      if (untrack(ctx.open)) {
        ctx.setOpen(
          false,
          createOverlayChangeEventDetails(REASONS.triggerPress, event, untrack(triggerEl)),
        )
      }
    }
  }

  const handleMouseOver = (event: MouseEvent) => {
    const wasNestedTriggerHovered = isNestedTriggerHovered
    const rawTarget = getEventTarget(event)
    const target = isElement(rawTarget) ? rawTarget : null
    const nestedTriggerHovered = isEnabledNestedTriggerTarget(target)
    const el = untrack(triggerEl)
    const ctx = untrack(resolvedCtx)

    isNestedTriggerHovered = nestedTriggerHovered
    if (nestedTriggerHovered) {
      ctx?.cancelPendingOpen()
      clearNestedTriggerOpenTimer()
      if (
        ctx &&
        untrack(isOpenedByThisTrigger) &&
        untrack(ctx.lastOpenChangeReason) === REASONS.triggerHover
      ) {
        ctx.setOpen(false, createOverlayChangeEventDetails(REASONS.triggerHover, event))
      }
      return
    }

    if (
      wasNestedTriggerHovered &&
      el &&
      target &&
      containsComposed(el, target) &&
      !untrack(disabled) &&
      ctx &&
      !untrack(ctx.open) &&
      !isTouchPointer()
    ) {
      const open = () => {
        if (
          !isNestedTriggerHovered &&
          !untrack(disabled) &&
          untrack(triggerEl)?.isConnected &&
          !untrack(ctx.open)
        ) {
          activateAndOpen(REASONS.triggerHover, event)
        }
      }
      const openDelay = getOpenDelay()
      if (openDelay <= 0) {
        clearNestedTriggerOpenTimer()
        open()
      } else {
        clearNestedTriggerOpenTimer()
        const win = el.ownerDocument.defaultView ?? window
        const timerId = win.setTimeout(() => {
          cancelNestedTriggerOpenTimer = undefined
          open()
        }, openDelay)
        cancelNestedTriggerOpenTimer = () => {
          win.clearTimeout(timerId)
        }
      }
    }
  }

  const handleMouseEnter = (event: MouseEvent) => {
    if (
      untrack(disabled) ||
      isTouchPointer() ||
      isNestedTriggerHovered ||
      isEnabledNestedTriggerTarget(getEventTarget(event))
    ) {
      return
    }
    const ctx = untrack(resolvedCtx)
    if (!ctx) {
      return
    }
    ctx.setIsPointerInTrigger(true)
    ctx.cancelPendingClose()
    ctx.stopSafePolygonTracking()

    if (untrack(ctx.trackCursorAxis) !== 'none') {
      ctx.setCursorCoords({ x: event.clientX, y: event.clientY })
    }

    if (untrack(isOpenedByThisTrigger)) {
      return
    }

    // If another trigger of the same root is already open, switch immediately.
    if (untrack(ctx.open)) {
      activateAndOpen(REASONS.triggerHover, event)
      return
    }

    const openDelay = getOpenDelay()
    if (openDelay <= 0) {
      activateAndOpen(REASONS.triggerHover, event)
    } else {
      ctx.scheduleOpen(openDelay, () => {
        if (!isNestedTriggerHovered && !untrack(disabled) && untrack(triggerEl)?.isConnected) {
          activateAndOpen(REASONS.triggerHover, event)
        }
      })
    }
  }

  const handleMouseMove = (event: MouseEvent) => {
    const ctx = untrack(resolvedCtx)
    if (!ctx || untrack(disabled)) {
      return
    }
    if (untrack(ctx.trackCursorAxis) !== 'none') {
      ctx.setCursorCoords({ x: event.clientX, y: event.clientY })
    }
  }

  const handleMouseLeave = (event: MouseEvent) => {
    isNestedTriggerHovered = false
    clearNestedTriggerOpenTimer()
    lastPointerType = undefined
    const ctx = untrack(resolvedCtx)
    if (!ctx) {
      return
    }
    ctx.setIsPointerInTrigger(false)
    ctx.cancelPendingOpen()

    if (!untrack(isOpenedByThisTrigger)) {
      return
    }

    const popup = untrack(ctx.popupElement)
    const related = event.relatedTarget as Node | null
    const canHoverPopup =
      !untrack(ctx.disableHoverablePopup) && untrack(ctx.trackCursorAxis) !== 'both'

    if (canHoverPopup && popup && related && containsComposed(popup, related)) {
      return
    }

    const delayMs = untrack(resolvedCloseDelay)
    const origin: readonly [number, number] = [event.clientX, event.clientY]

    // If hoverable popup is enabled and rects have non-zero area, allow diagonal travel via safe polygon.
    if (canHoverPopup && popup) {
      const popupRect = popup.getBoundingClientRect()
      if (popupRect.width > 0 || popupRect.height > 0) {
        ctx.startSafePolygonTracking(origin, delayMs)
        return
      }
    }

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

  const handleFocus = (event: FocusEvent) => {
    const rawTarget = getEventTarget(event)
    if (untrack(disabled) || isEnabledNestedTriggerTarget(rawTarget)) {
      return
    }
    if (isTouchPointer()) {
      return
    }
    const target = isElement(rawTarget) ? rawTarget : (untrack(triggerEl) ?? null)
    if (lastPointerType === 'mouse' || lastPointerType === 'pen') {
      let isFocusVisible = false
      if (target) {
        try {
          isFocusVisible = target.matches(':focus-visible')
        } catch {
          isFocusVisible = false
        }
      }
      if (!isFocusVisible) {
        return
      }
    } else if (!matchesFocusVisible(target)) {
      return
    }
    const ctx = untrack(resolvedCtx)
    if (!ctx) {
      return
    }
    ctx.cancelPendingClose()
    activateAndOpen(REASONS.triggerFocus, event)
  }

  const handleBlur = (event: FocusEvent) => {
    lastPointerType = undefined
    const ctx = untrack(resolvedCtx)
    if (!ctx || !untrack(isOpenedByThisTrigger)) {
      return
    }
    const popup = untrack(ctx.popupElement)
    const related = event.relatedTarget as Node | null
    if (popup && related && containsComposed(popup, related)) {
      return
    }
    ctx.setOpen(false, createOverlayChangeEventDetails(REASONS.triggerFocus, event))
  }

  const rest = omit(
    props,
    'ref',
    'handle',
    'payload',
    'delay',
    'closeOnClick',
    'closeDelay',
    'disabled',
    'id',
    'aria-describedby',
    'onPointerEnter',
    'onPointerDown',
    'onMouseOver',
    'onMouseEnter',
    'onMouseMove',
    'onMouseLeave',
    'onClick',
    'onFocus',
    'onBlur',
  )

  const state: TooltipTriggerState = {
    get open() {
      return isOpenedByThisTrigger()
    },
  }

  const ariaDescribedBy = (): string | undefined => {
    const userDescribedBy = props['aria-describedby'] || undefined
    const ctx = resolvedCtx()
    const tooltipId = isOpenedByThisTrigger() ? ctx?.popupId() : undefined
    if (userDescribedBy && tooltipId) {
      return `${userDescribedBy} ${tooltipId}`
    }
    return userDescribedBy ?? tooltipId
  }

  return (
    <Render
      defaultTag="button"
      state={state}
      type={props.render === undefined ? 'button' : undefined}
      id={triggerId()}
      aria-describedby={ariaDescribedBy()}
      data-popup-open={isOpenedByThisTrigger()}
      data-trigger-disabled={disabled()}
      {...{ [TOOLTIP_TRIGGER_IDENTIFIER]: disabled() ? undefined : '' }}
      {...rest}
      ref={[props.ref, (node) => setTriggerEl(node)]}
      onPointerEnter={composeHandlers(props.onPointerEnter, handlePointerEnter)}
      onPointerDown={composeHandlers(props.onPointerDown, handlePointerDown)}
      onMouseOver={composeHandlers(props.onMouseOver, handleMouseOver)}
      onMouseEnter={composeHandlers(props.onMouseEnter, handleMouseEnter)}
      onMouseMove={composeHandlers(props.onMouseMove, handleMouseMove)}
      onMouseLeave={composeHandlers(props.onMouseLeave, handleMouseLeave)}
      onClick={composeHandlers(props.onClick, handleClick)}
      onFocus={composeHandlers(props.onFocus, handleFocus)}
      onBlur={composeHandlers(props.onBlur, handleBlur)}
    />
  )
}

export namespace TooltipTrigger {
  export type State = TooltipTriggerState
  export type Props<Payload = unknown> = TooltipTriggerProps<Payload>
}
