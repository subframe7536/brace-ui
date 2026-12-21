import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  flush,
  untrack,
} from 'solid-js'
import type { Accessor } from 'solid-js'

import { createControllableValue } from '../../internals/controllable-value'
import { createOverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import { containsComposed } from '../../internals/overlay/dom'
import {
  acquireInteractionTypeTracker,
  getLastInteractionType,
} from '../../internals/overlay/focus'
import type { InteractionType } from '../../internals/overlay/focus'
import { useOverlayHandle } from '../../internals/overlay/handle'
import { beginNestedInitialFocus } from '../../internals/overlay/initial-focus'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import { createOverlayModalEffects, resolveOverlayPolicy } from '../../internals/overlay/policy'
import {
  hasDirectFunctionChildren,
  renderOverlayChildren,
} from '../../internals/overlay/root-state'
import { REASONS } from '../../internals/reasons'
import { createTransitionStatus } from '../../internals/transition-status'
import { createId } from '../../internals/utils'
import type { DialogHandle } from '../store/DialogHandle'

import { DialogProvider, useOptionalDialogContext } from './DialogRootContext'
import type {
  DialogContextValue,
  DialogRootActions,
  DialogRootChangeEventDetails,
  DialogRootChangeEventReason,
  DialogTriggerRegistration,
} from './DialogRootContext'

export type { DialogRootActions, DialogRootChangeEventDetails, DialogRootChangeEventReason }

export interface DialogRootState {}

export interface DialogRootProps<Payload = unknown> {
  /**
   * Whether the dialog is currently open.
   */
  open?: boolean | undefined
  /**
   * Whether the dialog is initially open.
   *
   * To render a controlled dialog, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the dialog is opened or closed.
   */
  onOpenChange?: ((open: boolean, eventDetails: DialogRootChangeEventDetails) => void) | undefined
  /**
   * Event handler called after any animations complete when the dialog is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Determines if the dialog enters a modal state when open.
   * - `true`: user interaction is limited to just the dialog: document page scroll is locked, and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the dialog, but document page scroll is not locked and pointer interactions outside of it remain enabled.
   * @default true
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Determines whether the dialog should close on outside clicks.
   * @default false
   */
  disablePointerDismissal?: boolean | undefined
  /**
   * Explicit scroll-lock override. Defaults to `modal === true` when omitted.
   */
  preventScroll?: boolean | undefined
  /**
   * Explicit focus-trap override. Defaults to `modal !== false` when omitted.
   */
  trapFocus?: boolean | undefined
  /**
   * The ARIA role of the dialog popup.
   * @default 'dialog'
   */
  role?: 'dialog' | 'alertdialog' | undefined
  /**
   * A handle to associate the dialog with detached triggers and control it imperatively.
   */
  handle?: DialogHandle<Payload> | undefined
  /**
   * ID of the trigger that is paired with the dialog.
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that is initially paired with the dialog.
   */
  defaultTriggerId?: string | null | undefined
  /**
   * A callback ref to imperative actions.
   * When specified, the dialog can be closed imperatively.
   */
  actionsRef?: ((actions: DialogRootActions) => void) | undefined
  /**
   * Dialog content, or a render function receiving `{ payload }`.
   */
  children?: JSX.Element | ((props: { payload: Payload | undefined }) => JSX.Element)
}

/**
 * Groups all parts of the dialog.
 * Doesn't render its own HTML element.
 */
export function DialogRoot<Payload = unknown>(props: DialogRootProps<Payload>): JSX.Element {
  const parentDialog = useOptionalDialogContext()
  // Interaction tracker is acquired below once element signals are declared.
  const modal = createMemo(() => props.modal ?? true)
  const disablePointerDismissal = createMemo(() => props.disablePointerDismissal ?? false)
  const role = createMemo(() => props.role ?? 'dialog')

  const [unmountPrevented, setUnmountPreventedSignal] = createSignal(false)
  let unmountPreventedSync = false
  let exitCompletedWhilePrevented = false
  function setUnmountPrevented(next: boolean): void {
    unmountPreventedSync = next
    setUnmountPreventedSignal(next)
  }

  const [openReason, setOpenReason] = createSignal<string | undefined>(undefined)
  const [openEvent, setOpenEvent] = createSignal<Event | undefined>(undefined)
  const [portalDocumentAccessor, setPortalDocumentAccessor] = createSignal<
    Accessor<Document | undefined> | undefined
  >(undefined)
  const portalDocument = createMemo(() => portalDocumentAccessor()?.())
  let pendingTransitionReason: {
    target: boolean
    reason: string
    event: Event | undefined
    interactionType: InteractionType
  } | null = null
  let committedOpenTarget = untrack(() => props.open ?? props.defaultOpen ?? false)
  let committedInteractionType: InteractionType = ''

  const [open, setOpenState] = createControllableValue<boolean, DialogRootChangeEventDetails>({
    value: () => props.open,
    defaultValue: () => props.defaultOpen ?? false,
    onChange(nextOpen, eventDetails) {
      if (nextOpen) {
        setUnmountPrevented(false)
        exitCompletedWhilePrevented = false
        if (parentDialog && eventDetails.event) {
          parentDialog.notifyDescendantOpenEvent(eventDetails.event)
        }
      }
      props.onOpenChange?.(nextOpen, eventDetails)
      if (!eventDetails.isCanceled) {
        const doc =
          (untrack(popupElement) ?? untrack(viewportElement) ?? untrack(triggerElement))
            ?.ownerDocument ??
          untrack(portalDocument) ??
          (typeof document !== 'undefined' ? document : undefined)
        const interactionType = getLastInteractionType(doc, eventDetails.reason, eventDetails.event)
        pendingTransitionReason = {
          target: nextOpen,
          reason: eventDetails.reason,
          event: eventDetails.event,
          interactionType,
        }
        setOpenReason(eventDetails.reason)
        setOpenEvent(eventDetails.event)
      }
      if (!nextOpen && !eventDetails.isCanceled && eventDetails.isUnmountPrevented?.()) {
        setUnmountPrevented(true)
      }
    },
  })

  function resolveInteractionType(targetOpen: boolean): InteractionType {
    if (pendingTransitionReason && pendingTransitionReason.target === targetOpen) {
      return pendingTransitionReason.interactionType
    }
    if (committedOpenTarget === targetOpen) {
      return committedInteractionType
    }
    return ''
  }

  createEffect(open, (isOpen) => {
    const pending = pendingTransitionReason
    pendingTransitionReason = null
    committedOpenTarget = isOpen
    if (pending && pending.target === isOpen) {
      committedInteractionType = pending.interactionType
      setOpenReason(pending.reason)
      setOpenEvent(pending.event)
    } else {
      committedInteractionType = ''
      setOpenReason(REASONS.none)
      setOpenEvent(undefined)
    }
  })

  const transition = createTransitionStatus({
    open,
    onOpenChangeComplete(nextOpen) {
      if (nextOpen) {
        exitCompletedWhilePrevented = false
      } else if (unmountPreventedSync || untrack(unmountPrevented)) {
        exitCompletedWhilePrevented = true
        return
      }
      props.onOpenChangeComplete?.(nextOpen)
    },
  })

  const mounted = createMemo(() => transition.mounted() || unmountPrevented())

  const defaultPopupId = createId(undefined, 'dialog-popup')
  const [popupId, setPopupId] = createSignal<string | undefined>(untrack(defaultPopupId))
  const [titleId, setTitleId] = createSignal<string | undefined>(undefined)
  const [descriptionId, setDescriptionId] = createSignal<string | undefined>(undefined)
  const [activeTriggerId, setActiveTriggerIdState] = createSignal<string | null>(
    untrack(() => props.triggerId ?? props.defaultTriggerId ?? null),
  )
  const [popupElement, setPopupElement] = createSignal<HTMLElement | undefined>(undefined)
  const [backdropElement, setBackdropElement] = createSignal<HTMLElement | undefined>(undefined)
  const [viewportElement, setViewportElement] = createSignal<HTMLElement | undefined>(undefined)
  const [nestedOpenDialogCount, setNestedOpenDialogCount] = createSignal(0)

  const localTriggers = new Map<string, DialogTriggerRegistration<Payload>>()
  const [localTriggersVersion, setLocalTriggersVersion] = createSignal(0)

  const resolvedActiveTriggerId = createMemo<string | null>(() =>
    props.triggerId !== undefined ? props.triggerId : activeTriggerId(),
  )

  // The active trigger registration, re-resolved when the id or the registered triggers change.
  const activeTriggerEntry = createMemo<DialogTriggerRegistration<Payload> | undefined>(() => {
    const id = resolvedActiveTriggerId()
    props.handle?.triggersVersion()
    localTriggersVersion()
    if (id) {
      return findTrigger(id)
    }
    if (localTriggers.size === 1) {
      return localTriggers.values().next().value
    }
    return undefined
  })

  // Follow the active trigger, while still accepting manual writes between changes.
  const [triggerElement, setTriggerElement] = createSignal<HTMLElement | undefined>(
    () => activeTriggerEntry()?.element() ?? undefined,
  )
  const [payload, setPayload] = createSignal<Payload | undefined>(
    () => activeTriggerEntry()?.payload() as Payload | undefined,
  )

  function setActiveTriggerId(id: string | null) {
    setActiveTriggerIdState(id)
  }

  function findTrigger(triggerId: string): DialogTriggerRegistration<Payload> | undefined {
    const local = localTriggers.get(triggerId)
    if (local) {
      return local
    }
    return untrack(() => props.handle)?.getTrigger(triggerId)
  }

  const suppressedOutsideClickEvents = new WeakSet<Event>()

  function notifyDescendantOpenEvent(event: Event): void {
    suppressedOutsideClickEvents.add(event)
    parentDialog?.notifyDescendantOpenEvent(event)
  }

  function isSuppressedOutsideClick(event: Event): boolean {
    return suppressedOutsideClickEvents.has(event)
  }

  function hasMatchingTrigger(target: Node): boolean {
    for (const entry of localTriggers.values()) {
      const el = entry.element()
      if (el && containsComposed(el, target)) {
        return true
      }
    }
    return (
      untrack(() => props.handle)?.hasMatchingTrigger((el) => containsComposed(el, target)) ?? false
    )
  }

  function registerTrigger(entry: DialogTriggerRegistration<Payload>): () => void {
    localTriggers.set(entry.id, entry)
    setLocalTriggersVersion((v) => v + 1)
    return () => {
      if (localTriggers.get(entry.id) === entry) {
        localTriggers.delete(entry.id)
        setLocalTriggersVersion((v) => v + 1)
      }
    }
  }

  const nested = createMemo(() => parentDialog !== undefined)

  const [ownerDocTick, setOwnerDocTick] = createSignal(0)
  const syncOwnerDocument = (): void => {
    setOwnerDocTick((n) => n + 1)
  }
  const registerPortalDocument = (getter: Accessor<Document | undefined>): (() => void) => {
    setPortalDocumentAccessor(() => getter)
    return () => {
      setPortalDocumentAccessor((current) => (current === getter ? undefined : current))
    }
  }

  let lastObservedOwnerDoc: Document | undefined
  const resolvedOwnerDocument = createMemo(() => {
    ownerDocTick()
    const portalDoc = portalDocument()
    const popup = popupElement()
    const next =
      popup && popup.isConnected ? popup.ownerDocument : (portalDoc ?? popup?.ownerDocument)
    lastObservedOwnerDoc = next
    return next
  })

  createEffect(portalDocument, (doc) => {
    if (!doc) {
      return
    }
    queueMicrotask(() => {
      const popup = untrack(popupElement)
      if (popup?.isConnected && popup.ownerDocument === doc && lastObservedOwnerDoc !== doc) {
        syncOwnerDocument()
      }
    })
  })

  const layerEntry: OverlayStackEntry = {
    contentElement: popupElement,
    triggerElement,
    ownerDocument: resolvedOwnerDocument,
    parent: parentDialog?.layerEntry,
  }

  function registerNestedOpen(): () => void {
    setNestedOpenDialogCount((count) => count + 1)
    return () => {
      setNestedOpenDialogCount((count) => Math.max(0, count - 1))
    }
  }

  if (parentDialog) {
    if (!isServer) {
      createRenderEffect(open, (isOpen) => {
        if (isOpen) {
          beginNestedInitialFocus(layerEntry)
        }
      })
    }
    createEffect(open, (isOpen) => {
      if (!isOpen) {
        return
      }
      return parentDialog.registerNestedOpen()
    })
  }

  createEffect(
    () =>
      resolvedOwnerDocument() ??
      triggerElement()?.ownerDocument ??
      (typeof document !== 'undefined' ? document : undefined),
    (doc) => acquireInteractionTypeTracker(doc),
  )

  const overlayPolicy = resolveOverlayPolicy({
    modal,
    preventScroll: () => props.preventScroll,
    trapFocus: () => props.trapFocus,
  })
  createOverlayModalEffects({
    active: open,
    popupElement,
    shouldLockScroll: overlayPolicy.shouldLockScroll,
    shouldAriaHide: overlayPolicy.shouldAriaHide,
    ownerDocument: resolvedOwnerDocument,
    exemptScrollElement: viewportElement,
  })

  function setOpen(nextOpen: boolean, eventDetails: DialogRootChangeEventDetails) {
    setOpenState(nextOpen, eventDetails)
  }

  function openByTrigger(triggerId: string | null) {
    if (triggerId === null) {
      setActiveTriggerId(null)
      setTriggerElement(undefined)
      setOpen(true, createOverlayChangeEventDetails(REASONS.imperativeAction))
      return
    }
    const entry = findTrigger(triggerId)
    setActiveTriggerId(triggerId)
    if (entry) {
      setTriggerElement(untrack(entry.element))
      const triggerPayload = untrack(entry.payload)
      setPayload(() => triggerPayload)
    } else {
      setTriggerElement(undefined)
    }
    setOpen(
      true,
      createOverlayChangeEventDetails(
        REASONS.imperativeAction,
        undefined,
        entry ? untrack(entry.element) : undefined,
      ),
    )
  }

  function openWithPayload(nextPayload: Payload) {
    // Land the cleared trigger first so the derivations reset before the explicit payload write.
    setActiveTriggerId(null)
    flush()
    setTriggerElement(undefined)
    setPayload(() => nextPayload)
    setOpen(true, createOverlayChangeEventDetails(REASONS.imperativeAction))
  }

  function closeImperatively() {
    setOpen(false, createOverlayChangeEventDetails(REASONS.imperativeAction))
  }

  function unmountImperatively() {
    const wasPrevented = unmountPreventedSync
    if (wasPrevented) {
      setUnmountPrevented(false)
    }
    if (untrack(open)) {
      closeImperatively()
    } else if (wasPrevented && exitCompletedWhilePrevented) {
      exitCompletedWhilePrevented = false
      props.onOpenChangeComplete?.(false)
    }
  }

  const actions: DialogRootActions = {
    close: closeImperatively,
    unmount: unmountImperatively,
  }

  createEffect(
    () => props.actionsRef,
    (refFn) => {
      if (refFn) {
        untrack(() => refFn(actions))
      }
    },
  )

  const contextValue: DialogContextValue<Payload> = {
    open,
    openReason,
    openEvent,
    resolveInteractionType,
    ownerDocument: resolvedOwnerDocument,
    syncOwnerDocument,
    portalDocument,
    registerPortalDocument,
    mounted,
    transitionStatus: transition.transitionStatus,
    transition,
    modal,
    disablePointerDismissal,
    shouldTrapFocus: overlayPolicy.shouldTrapFocus,
    role,
    nested,
    nestedOpenDialogCount,
    popupId,
    setPopupId,
    titleId,
    setTitleId,
    descriptionId,
    setDescriptionId,
    triggerElement,
    setTriggerElement,
    activeTriggerId: resolvedActiveTriggerId,
    setActiveTriggerId,
    payload,
    setPayload: (nextPayload: Payload | undefined) => setPayload(() => nextPayload),
    registerTrigger,
    popupElement,
    setPopupElement,
    backdropElement,
    setBackdropElement,
    viewportElement,
    setViewportElement,
    setOpen,
    registerNestedOpen,
    hasMatchingTrigger,
    isSuppressedOutsideClick,
    notifyDescendantOpenEvent,
    layerEntry,
  }

  const rootAdapter = {
    context: contextValue,
    openByTrigger,
    openWithPayload,
    close: closeImperatively,
  }

  useOverlayHandle(() => props.handle, rootAdapter)

  return (
    <DialogProvider value={contextValue}>
      {renderOverlayChildren(props.children, payload, true, hasDirectFunctionChildren(props))}
    </DialogProvider>
  )
}

export namespace DialogRoot {
  export type State = DialogRootState
  export type Props<Payload = unknown> = DialogRootProps<Payload>
  export type Actions = DialogRootActions
  export type ChangeEventReason = DialogRootChangeEventReason
  export type ChangeEventDetails = DialogRootChangeEventDetails
}
