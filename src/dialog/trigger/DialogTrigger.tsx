import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { composeHandlers } from '../../internals/events'
import { createOverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useOptionalDialogContext } from '../root/DialogRootContext'
import type { DialogHandle } from '../store/DialogHandle'

export interface DialogTriggerState extends Record<string, unknown> {
  /**
   * Whether the dialog is currently open.
   */
  open: boolean
  /**
   * Whether the trigger is currently disabled.
   */
  disabled: boolean
}

export interface DialogTriggerProps<Payload = unknown>
  extends BaseUIComponentProps<'button', DialogTriggerState>, NativeButtonProps {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A handle to associate the trigger with a detached `Dialog.Root`.
   */
  handle?: DialogHandle<Payload> | undefined
  /**
   * A payload to pass to the dialog when this trigger opens it.
   */
  payload?: Payload | undefined
}

/**
 * A button that opens the dialog.
 * Renders a `<button>` element.
 */
export function DialogTrigger<Payload = unknown>(props: DialogTriggerProps<Payload>): JSX.Element {
  const rootCtx = useOptionalDialogContext()
  if (!rootCtx && !untrack(() => props.handle)) {
    throw new Error(
      'Base UI: <Dialog.Trigger> must be used within <Dialog.Root> or provided with a handle.',
    )
  }

  const triggerId = createId(() => props.id, 'dialog-trigger')
  const [el, setEl] = createSignal<HTMLElement | undefined>(undefined)
  const disabled = () => Boolean(props.disabled)
  const isNativeButton = () => props.nativeButton ?? true

  const button = createButtonBehavior({
    disabled,
    nativeButton: isNativeButton,
    tabIndex: () => props.tabindex,
    type: () => props.type,
  })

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
        element: el,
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
      if (untrack(ctx.activeTriggerId) === id && payload !== undefined) {
        ctx.setPayload(payload)
      }
    },
    { defer: true },
  )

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

  const state: DialogTriggerState = {
    get open() {
      return isTriggerOpen()
    },
    get disabled() {
      return disabled()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'handle',
    'payload',
    'type',
    'tabindex',
    'ref',
    'id',
    'onClick',
    'onKeyDown',
  )

  createEffect(
    () => [resolvedCtx(), el()] as const,
    ([ctx, node]) => {
      if (!ctx || !node) {
        return
      }
      if (!untrack(ctx.open) && !untrack(ctx.triggerElement)) {
        ctx.setTriggerElement(node)
      }
      return () => {
        if (untrack(ctx.triggerElement) === node) {
          ctx.setTriggerElement(undefined)
        }
      }
    },
  )

  function activate(event: MouseEvent | KeyboardEvent) {
    const ctx = resolvedCtx()
    if (!ctx || disabled()) {
      return
    }
    const currentOpen = untrack(ctx.open)
    const activeId = untrack(ctx.activeTriggerId)
    const id = untrack(triggerId)
    const target = event.currentTarget as HTMLElement

    if (currentOpen && activeId === id) {
      ctx.setOpen(false, createOverlayChangeEventDetails(REASONS.triggerPress, event, target))
      return
    }

    const prevTriggerId = activeId
    const prevTriggerEl = untrack(ctx.triggerElement)
    const prevPayload = untrack(ctx.payload)
    const details = createOverlayChangeEventDetails(REASONS.triggerPress, event, target)

    ctx.setActiveTriggerId(id)
    ctx.setTriggerElement(target)
    if (props.payload !== undefined) {
      ctx.setPayload(props.payload)
    }
    ctx.setOpen(!currentOpen || activeId !== id, details)
    if (details.isCanceled) {
      ctx.setActiveTriggerId(prevTriggerId)
      ctx.setTriggerElement(prevTriggerEl)
      if (props.payload !== undefined) {
        ctx.setPayload(prevPayload)
      }
    }
  }

  return (
    <Render
      defaultTag="button"
      state={state}
      id={props.id}
      type={button.type()}
      role={button.role()}
      tabindex={button.tabIndex()}
      disabled={button.disabled()}
      aria-disabled={button.ariaDisabled()}
      aria-haspopup="dialog"
      aria-expanded={isTriggerOpen() ? 'true' : 'false'}
      aria-controls={isTriggerControlsMounted() ? resolvedCtx()?.popupId() : undefined}
      data-popup-open={isTriggerOpen()}
      data-disabled={button.dataDisabled()}
      {...rest}
      ref={[
        props.ref,
        (node) => {
          setEl(node)
        },
      ]}
      onClick={composeHandlers(props.onClick, (event) => {
        if (event.button !== 0) {
          return
        }
        if (button.handleClick(event)) {
          activate(event)
        }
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
    />
  )
}

export namespace DialogTrigger {
  export type Props<Payload = unknown> = DialogTriggerProps<Payload>
  export type State = DialogTriggerState
}
