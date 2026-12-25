import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { createOverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import { containsComposed } from '../../internals/overlay/dom'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useOptionalPreviewCardRootContext } from '../root/PreviewCardRootContext'
import type { PreviewCardContextValue } from '../root/PreviewCardRootContext'
import type { PreviewCardHandle } from '../store/PreviewCardHandle'
import { CLOSE_DELAY, OPEN_DELAY } from '../utils/constants'

export interface PreviewCardTriggerState extends Record<string, unknown> {
  /**
   * Whether the preview card is currently open and was opened by this trigger.
   */
  open: boolean
  /**
   * Whether the trigger or its preview card is currently disabled.
   */
  disabled: boolean
}

export interface PreviewCardTriggerProps<Payload = unknown> extends BaseUIComponentProps<
  'a',
  PreviewCardTriggerState
> {
  /**
   * A handle to associate the trigger with a preview card.
   */
  handle?: PreviewCardHandle<Payload> | undefined
  /**
   * A payload to pass to the preview card when it is opened.
   */
  payload?: Payload | undefined
  /**
   * How long to wait before the preview card opens. Specified in milliseconds.
   * @default 600
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the preview card. Specified in milliseconds.
   * @default 300
   */
  closeDelay?: number | undefined
  /**
   * Whether the trigger should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * A link that opens the preview card.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardTrigger<Payload = unknown>(
  props: PreviewCardTriggerProps<Payload>,
): JSX.Element {
  const rootCtx = useOptionalPreviewCardRootContext()

  const resolvedCtx = createMemo<PreviewCardContextValue<Payload> | undefined>(() => {
    if (props.handle) {
      return props.handle.activeRoot()?.context
    }
    return rootCtx as unknown as PreviewCardContextValue<Payload> | undefined
  })

  // oxlint-disable-next-line subf/solid-reactivity -- one-time read during setup; the prop is not expected to change
  if (!props.handle && !rootCtx) {
    throw new Error(
      'Base UI: <PreviewCard.Trigger> must be either used within a <PreviewCard.Root> component or provided with a handle.',
    )
  }

  const triggerId = createId(() => props.id, 'preview-card-trigger')
  const [triggerEl, setTriggerEl] = createSignal<HTMLElement | undefined>(undefined)

  let lastPointerType: string | undefined
  let windowBlurredWhileActive = false

  const disabled = createMemo(() => Boolean(props.disabled || resolvedCtx()?.disabled()))
  const resolvedDelay = createMemo(() => props.delay ?? OPEN_DELAY)
  const resolvedCloseDelay = createMemo(() => props.closeDelay ?? CLOSE_DELAY)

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
    return ctx.triggerElement() === triggerEl() || ctx.triggerElement() === undefined
  })

  const onDocumentKeyDown = () => {
    lastPointerType = undefined
  }

  // Track window blur while this trigger is activeElement so returning to the window does not
  // unexpectedly reopen a dismissed preview card, and clear touch pointer state on keyboard input.
  createEffect(triggerEl, (node) => {
    if (!node) {
      return
    }
    const doc = node.ownerDocument
    const win = doc.defaultView
    if (!win) {
      return
    }
    const onWindowBlur = () => {
      if (doc.activeElement === node) {
        windowBlurredWhileActive = true
      }
    }
    win.addEventListener('blur', onWindowBlur)
    doc.addEventListener('keydown', onDocumentKeyDown, true)
    return () => {
      win.removeEventListener('blur', onWindowBlur)
      doc.removeEventListener('keydown', onDocumentKeyDown, true)
    }
  })

  // Register trigger with handle or root context.
  // Do NOT track `resolvedCtx()` when using `handle`, otherwise attaching the Root later
  // would trigger a spurious cleanup and close a defaultOpen card.
  createEffect(
    () => ({ id: triggerId(), handle: props.handle }),
    ({ id, handle }) => {
      const entry = {
        id,
        element: triggerEl,
        payload: () => props.payload,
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
      const ctx = rootCtx as unknown as PreviewCardContextValue<Payload> | undefined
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

  createEffect(disabled, (isDisabled) => {
    if (isDisabled) {
      untrack(resolvedCtx)?.cancelPendingOpen(untrack(triggerId))
    }
  })

  onCleanup(() => {
    untrack(resolvedCtx)?.cancelPendingOpen(untrack(triggerId))
  })

  function isTouchPointer(): boolean {
    return lastPointerType === 'touch'
  }

  function activateAndOpen(
    reason: typeof REASONS.triggerHover | typeof REASONS.triggerFocus,
    event: MouseEvent | FocusEvent,
  ) {
    const ctx = untrack(resolvedCtx)
    const el = untrack(triggerEl)
    if (!ctx || !el || !el.isConnected || untrack(disabled)) {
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
    if (reason === REASONS.triggerFocus) {
      ctx.setInlineRectCoords(undefined)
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
  }

  const handleMouseEnter = (event: MouseEvent) => {
    if (untrack(disabled) || isTouchPointer()) {
      return
    }
    const ctx = untrack(resolvedCtx)
    if (!ctx) {
      return
    }
    ctx.setIsPointerInTrigger(true)
    ctx.cancelPendingClose()
    ctx.stopSafePolygonTracking()

    if (untrack(isOpenedByThisTrigger)) {
      return
    }

    ctx.setInlineRectCoords({ x: event.clientX, y: event.clientY })

    // If another trigger of the same root is already open (or popup is still mounted during a
    // close transition), open/switch immediately without waiting for delay.
    if (untrack(ctx.open) || untrack(ctx.mounted)) {
      activateAndOpen(REASONS.triggerHover, event)
      return
    }

    const openDelay = untrack(resolvedDelay)
    if (openDelay <= 0) {
      activateAndOpen(REASONS.triggerHover, event)
    } else {
      ctx.scheduleOpen(
        openDelay,
        () => {
          activateAndOpen(REASONS.triggerHover, event)
        },
        untrack(triggerId),
      )
    }
  }

  const handleMouseMove = (event: MouseEvent) => {
    const ctx = untrack(resolvedCtx)
    if (!ctx) {
      return
    }
    if (!untrack(isOpenedByThisTrigger)) {
      ctx.setInlineRectCoords({ x: event.clientX, y: event.clientY })
    }
  }

  const handleMouseLeave = (event: MouseEvent) => {
    lastPointerType = undefined
    const ctx = untrack(resolvedCtx)
    if (!ctx) {
      return
    }
    ctx.setIsPointerInTrigger(false)
    ctx.cancelPendingOpen(untrack(triggerId))

    if (!untrack(isOpenedByThisTrigger)) {
      return
    }

    const related = event.relatedTarget as Node | null
    if (ctx.isNodeInPopupSubtree(related)) {
      return
    }

    const delayMs = untrack(resolvedCloseDelay)
    const popup = untrack(ctx.popupElement)
    const origin: readonly [number, number] = [event.clientX, event.clientY]

    // Allow diagonal pointer travel from trigger to popup via safe polygon when layout rects exist.
    if (popup) {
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
    if (untrack(disabled)) {
      return
    }
    if (windowBlurredWhileActive) {
      windowBlurredWhileActive = false
      return
    }
    if (isTouchPointer()) {
      return
    }
    if (lastPointerType === 'mouse' || lastPointerType === 'pen') {
      const el = untrack(triggerEl)
      let isFocusVisible = false
      if (el) {
        try {
          isFocusVisible = el.matches(':focus-visible')
        } catch {
          isFocusVisible = false
        }
      }
      if (!isFocusVisible) {
        return
      }
    }
    const ctx = untrack(resolvedCtx)
    if (!ctx) {
      return
    }
    ctx.cancelPendingClose()

    if (untrack(isOpenedByThisTrigger)) {
      return
    }

    if (untrack(ctx.open)) {
      activateAndOpen(REASONS.triggerFocus, event)
      return
    }

    const openDelay = untrack(resolvedDelay)
    if (openDelay <= 0) {
      activateAndOpen(REASONS.triggerFocus, event)
    } else {
      ctx.scheduleOpen(openDelay, () => {
        if (untrack(triggerEl)?.isConnected) {
          activateAndOpen(REASONS.triggerFocus, event)
        }
      })
    }
  }

  const handleBlur = (event: FocusEvent) => {
    lastPointerType = undefined
    const ctx = untrack(resolvedCtx)
    if (!ctx) {
      return
    }
    ctx.cancelPendingOpen()
    if (!untrack(isOpenedByThisTrigger)) {
      return
    }
    const related = event.relatedTarget as Node | null
    const popup = untrack(ctx.popupElement)
    if (popup && related && containsComposed(popup, related)) {
      return
    }
    const delayMs = untrack(resolvedCloseDelay)
    if (delayMs > 0) {
      ctx.scheduleClose(delayMs, () => {
        ctx.setOpen(false, createOverlayChangeEventDetails(REASONS.triggerFocus, event))
      })
    } else {
      ctx.setOpen(false, createOverlayChangeEventDetails(REASONS.triggerFocus, event))
    }
  }

  const rest = omit(
    props,
    'ref',
    'handle',
    'payload',
    'delay',
    'closeDelay',
    'disabled',
    'id',
    'onPointerEnter',
    'onPointerDown',
    'onMouseEnter',
    'onMouseMove',
    'onMouseLeave',
    'onFocus',
    'onBlur',
  )

  const state: PreviewCardTriggerState = {
    get open() {
      return isOpenedByThisTrigger()
    },
    get disabled() {
      return disabled()
    },
  }

  return (
    <Render
      defaultTag="a"
      id={triggerId()}
      aria-disabled={disabled() ? 'true' : undefined}
      data-disabled={disabled()}
      data-popup-open={isOpenedByThisTrigger()}
      {...rest}
      state={state}
      ref={[props.ref, (node) => setTriggerEl(node)]}
      onPointerEnter={composeHandlers(props.onPointerEnter, handlePointerEnter)}
      onPointerDown={composeHandlers(props.onPointerDown, handlePointerDown)}
      onMouseEnter={composeHandlers(props.onMouseEnter, handleMouseEnter)}
      onMouseMove={composeHandlers(props.onMouseMove, handleMouseMove)}
      onMouseLeave={composeHandlers(props.onMouseLeave, handleMouseLeave)}
      onFocus={composeHandlers(props.onFocus, handleFocus)}
      onBlur={composeHandlers(props.onBlur, handleBlur)}
    />
  )
}

export namespace PreviewCardTrigger {
  export type State = PreviewCardTriggerState
  export type Props<Payload = unknown> = PreviewCardTriggerProps<Payload>
}
