import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, omit, onCleanup, onSettled, untrack } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { containsComposed, isNode } from '../../internals/overlay/dom'
import {
  FocusGuard,
  createTriggerFocusGuards,
  focusEdgeTabbable,
} from '../../internals/overlay/focus-guards'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useOptionalPopoverContext } from '../root/PopoverRootContext'
import type { PopoverHandle } from '../store/PopoverHandle'
import { OPEN_DELAY } from '../utils/constants'

export interface PopoverTriggerState extends Record<string, unknown> {
  /**
   * Whether the trigger is currently disabled.
   */
  disabled: boolean
  /**
   * Whether the popover is currently open and was opened by this trigger.
   */
  open: boolean
}

export interface PopoverTriggerProps<Payload = unknown>
  extends BaseUIComponentProps<'button', PopoverTriggerState>, NativeButtonProps {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (e.g. `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * A handle to associate the trigger with a popover.
   */
  handle?: PopoverHandle<Payload> | undefined
  /**
   * A payload to pass to the popover when it is opened.
   */
  payload?: Payload | undefined
  /**
   * ID of the trigger. In addition to being forwarded to the rendered element,
   * it is also used to specify the active trigger for the popover in controlled mode (with the PopoverRoot `triggerId` prop).
   */
  id?: string | undefined
  /**
   * Whether the popover should also open when the trigger is hovered.
   * @default false
   */
  openOnHover?: boolean | undefined
  /**
   * How long to wait before the popover may be opened on hover. Specified in milliseconds.
   *
   * Requires the `openOnHover` prop.
   * @default 300
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the popover that was opened on hover.
   * Specified in milliseconds.
   *
   * Requires the `openOnHover` prop.
   * @default 0
   */
  closeDelay?: number | undefined
}

/**
 * A button that opens the popover.
 * Renders a `<button>` element.
 */
export function PopoverTrigger<Payload = unknown>(
  props: PopoverTriggerProps<Payload>,
): JSX.Element {
  const rootCtx = useOptionalPopoverContext()
  // oxlint-disable-next-line subf/solid-reactivity -- one-time read during setup; the prop is not expected to change
  if (!rootCtx && !props.handle) {
    throw new Error(
      'Base UI: <Popover.Trigger> must be either used within a <Popover.Root> component or provided with a handle.',
    )
  }

  const triggerId = createId(() => props.id, 'popover-trigger')
  let el: HTMLElement | undefined
  const disabled = () => Boolean(props.disabled || resolvedCtx()?.disabled())
  const openOnHover = () => Boolean(props.openOnHover)
  const delay = () => props.delay ?? OPEN_DELAY
  const closeDelay = () => props.closeDelay ?? 0
  const isNativeButton = () => props.nativeButton ?? true

  const resolvedCtx = createMemo(() => {
    const handle = props.handle
    if (handle) {
      return handle.activeRoot()?.context
    }
    return rootCtx
  })

  createEffect(
    () => ({ id: triggerId(), handle: props.handle }),
    ({ id, handle }) => {
      const entry = {
        id,
        element: () => el,
        payload: () => props.payload,
      }
      if (handle) {
        return handle.registerTrigger(entry)
      }
      if (rootCtx) {
        return rootCtx.registerTrigger(entry)
      }
    },
  )

  // Keep payload reactive if this trigger is currently the active trigger.
  createEffect(
    () => ({ payload: props.payload, ctx: resolvedCtx(), id: triggerId() }),
    ({ payload, ctx, id }) => {
      if (!ctx || !untrack(ctx.open)) {
        return
      }
      if (untrack(ctx.activeTriggerId) === id) {
        ctx.setPayload(payload)
      }
    },
    { defer: true },
  )

  onSettled(() => {
    const ctx = untrack(resolvedCtx)
    if (ctx && el && !untrack(ctx.triggerElement)) {
      const activeId = untrack(ctx.activeTriggerId)
      if (!untrack(ctx.open) || activeId === null || activeId === untrack(triggerId)) {
        ctx.setTriggerElement(el)
      }
    }
  })

  const isTriggerOpen = createMemo(() => {
    const ctx = resolvedCtx()
    if (!ctx || !ctx.open()) {
      return false
    }
    const activeId = ctx.activeTriggerId()
    if (activeId !== null) {
      return activeId === triggerId()
    }
    // When opened without a specific triggerId (e.g. defaultOpen), inline triggers reflect open state.
    return !props.handle
  })

  const isTriggerControlsMounted = createMemo(() => {
    const ctx = resolvedCtx()
    if (!ctx || !ctx.mounted()) {
      return false
    }
    const activeId = ctx.activeTriggerId()
    if (activeId !== null) {
      return activeId === triggerId()
    }
    return !props.handle
  })

  const isPressOpened = createMemo(() => {
    const ctx = resolvedCtx()
    if (!ctx || !isTriggerOpen()) {
      return false
    }
    return ctx.openReason() === REASONS.triggerPress
  })

  // A focus-trapping or hover-opened popover leaves tab order alone, so it needs no guards.
  const hasFocusGuards = createMemo(() => {
    const ctx = resolvedCtx()
    if (!ctx || !isTriggerOpen()) {
      return false
    }
    return !ctx.trapsFocus() && ctx.openReason() !== REASONS.triggerHover
  })

  createEffect(disabled, (isDisabled) => {
    if (isDisabled) {
      untrack(resolvedCtx)?.cancelHoverOpen(untrack(triggerId))
    }
  })

  onCleanup(() => {
    untrack(resolvedCtx)?.cancelHoverOpen(untrack(triggerId))
  })

  const focusGuards = createTriggerFocusGuards({
    triggerElement: () => el,
    positionerElement: () => resolvedCtx()?.positionerElement(),
    close(event, guard) {
      const ctx = untrack(resolvedCtx)
      ctx?.setOpen(false, ctx.createEventDetails(REASONS.focusOut, event, guard))
    },
    focusPopupStart() {
      focusEdgeTabbable(untrack(resolvedCtx)?.popupElement(), 1)
    },
  })

  const state: PopoverTriggerState = {
    get disabled() {
      return disabled()
    },
    get open() {
      return isTriggerOpen()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'handle',
    'payload',
    'openOnHover',
    'delay',
    'closeDelay',
    'ref',
    'id',
    'onClick',
    'onKeyDown',
    'onMouseEnter',
    'onMouseLeave',
  )

  // A touch tap leaves the pointer parked wherever the cursor happens to be, so hover stays
  // disarmed until the popover is reopened by some other means. Otherwise a stray hover over a
  // sibling trigger would swap the content the user just tapped for.
  function isTouchPressOpen(ctx: NonNullable<ReturnType<typeof resolvedCtx>>): boolean {
    return (
      untrack(ctx.open) &&
      untrack(ctx.openReason) === REASONS.triggerPress &&
      ctx.resolveInteractionType?.(true) === 'touch'
    )
  }

  function activate(event: MouseEvent | KeyboardEvent) {
    const ctx = resolvedCtx()
    if (!ctx || disabled()) {
      return
    }
    ctx.cancelHoverTimers()
    const currentOpen = untrack(ctx.open)
    const activeId = untrack(ctx.activeTriggerId)
    const id = untrack(triggerId)
    const target = event.currentTarget as HTMLElement

    // If opened by hover on this trigger and stickIfOpen is active, clicking sticks it open as trigger-press.
    if (currentOpen && activeId === id && untrack(ctx.stickIfOpen)) {
      const details = ctx.createEventDetails(REASONS.triggerPress, event, target)
      ctx.setOpen(true, details)
      if (!details.isCanceled) {
        ctx.setStickIfOpen(false)
      }
      return
    }

    if (currentOpen && (activeId === id || (activeId === null && !props.handle))) {
      ctx.setOpen(false, ctx.createEventDetails(REASONS.triggerPress, event, target))
      return
    }

    const details = ctx.createEventDetails(REASONS.triggerPress, event, target)
    ctx.setOpen(true, details)
    if (details.isCanceled) {
      return
    }
    ctx.setActiveTriggerId(id)
    ctx.setTriggerElement(target)
    ctx.setActiveHoverConfig({ openOnHover: openOnHover(), closeDelay: closeDelay() })
    ctx.setPayload(props.payload)
    ctx.setStickIfOpen(false)
  }

  return (
    <>
      <Show when={hasFocusGuards()}>
        <FocusGuard onFocus={focusGuards.handleBeforeTriggerFocus} />
      </Show>
      <Render
        defaultTag="button"
        state={state}
        id={triggerId()}
        type={isNativeButton() ? (props.type ?? 'button') : undefined}
        role={isNativeButton() ? undefined : 'button'}
        tabindex={isNativeButton() ? undefined : disabled() ? undefined : 0}
        disabled={isNativeButton() ? disabled() : undefined}
        aria-disabled={!isNativeButton() && disabled() ? 'true' : undefined}
        aria-haspopup="dialog"
        aria-expanded={isTriggerOpen() ? 'true' : 'false'}
        aria-controls={isTriggerControlsMounted() ? resolvedCtx()?.popupId() : undefined}
        data-popup-open={isTriggerOpen()}
        data-pressed={isPressOpened()}
        data-disabled={disabled()}
        {...rest}
        ref={[
          props.ref,
          (node) => {
            el = node
          },
        ]}
        onClick={composeHandlers(props.onClick, (event) => {
          if (event.button !== 0) {
            return
          }
          activate(event)
        })}
        onKeyDown={composeHandlers(props.onKeyDown, (event) => {
          if (disabled() || isNativeButton()) {
            return
          }
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            activate(event)
          }
        })}
        onMouseEnter={composeHandlers(props.onMouseEnter, (event) => {
          const ctx = resolvedCtx()
          if (!ctx || disabled() || !openOnHover() || isTouchPressOpen(ctx)) {
            return
          }
          const id = untrack(triggerId)
          const target = event.currentTarget as HTMLElement
          ctx.cancelHoverClose()
          if (untrack(ctx.open) && untrack(ctx.activeTriggerId) === id) {
            return
          }
          ctx.scheduleHoverOpen(
            id,
            target,
            props.payload,
            { openOnHover: true, closeDelay: closeDelay() },
            delay(),
            event,
            () => untrack(disabled),
          )
        })}
        onMouseLeave={composeHandlers(props.onMouseLeave, (event) => {
          const ctx = resolvedCtx()
          if (!ctx) {
            return
          }
          ctx.cancelHoverOpen(untrack(triggerId))
          if (disabled() || !openOnHover()) {
            return
          }
          const popupEl = untrack(ctx.popupElement)
          const related = event.relatedTarget
          if (popupEl && isNode(related) && containsComposed(popupEl, related)) {
            return
          }
          ctx.scheduleHoverClose(closeDelay(), event, [event.clientX, event.clientY])
        })}
      />
      <Show when={hasFocusGuards()}>
        <FocusGuard onFocus={focusGuards.handleAfterTriggerFocus} />
      </Show>
    </>
  )
}

export namespace PopoverTrigger {
  export type Props<Payload = unknown> = PopoverTriggerProps<Payload>
  export type State = PopoverTriggerState
}
