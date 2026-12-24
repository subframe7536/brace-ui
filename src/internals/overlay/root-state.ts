import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createControllableValue } from '../controllable-value'
import type { BaseUIChangeEventDetails } from '../event-details'
import { REASONS } from '../reasons'
import { createTransitionStatus } from '../transition-status'
import type { TransitionStatus, TransitionStatusController } from '../transition-status'

import { createOverlayChangeEventDetails } from './dismissal'
import type { OverlayChangeEventDetails } from './dismissal'
import { containsComposed } from './dom'
import { getLastInteractionType } from './focus'
import type { InteractionType } from './focus'
import { useOverlayHandle } from './handle'
import type { OverlayHandle, OverlayHandleRootAdapter, OverlayHandleTriggerEntry } from './handle'

export type OverlayChildren<Payload = unknown> =
  | JSX.Element
  | ((props: { payload: Payload | undefined }) => JSX.Element)

/**
 * Detects whether `props.children` was passed directly as a function prop (e.g.
 * `<Root>{(ctx) => ...}</Root>` or `<Root>{({ payload = 'x' } = {}) => ...}</Root>`) rather
 * than produced by a Solid JSX getter (such as `<Show>`, `<For>`, or `<Switch>`).
 */
export function hasDirectFunctionChildren(props: { children?: unknown }): boolean {
  const desc = Object.getOwnPropertyDescriptor(props, 'children')
  return Boolean(desc && !desc.get && typeof desc.value === 'function')
}

/**
 * Renders overlay children with a Solid-native reactivity contract:
 * - Plain JSX and Solid control-flow accessors (`<Show>`, `<For>`, `<Switch>`) pass through
 *   directly so conditional JSX expressions stay reactive.
 * - Supported payload callback shapes: any function passed directly as `<Root>{fn}</Root>`
 *   (including default-parameter callbacks where `fn.length === 0`), or any callback with
 *   `fn.length >= 1` when forwarded through a wrapper/getter. Zero-arity callbacks forwarded
 *   through a JSX getter cannot be distinguished from Solid reactive accessors and are outside
 *   the supported contract.
 * - Payload render callbacks execute inside an isolated `createMemo` child slot with `untrack()`
 *   so arbitrary signal reads during child setup never remount the overlay subtree and the
 *   enclosing Root render boundary is never subscribed to `resolvedPayload()`.
 * - Lazy reactive reads (`ctx.payload` inside JSX) preserve Popup/Positioner DOM identity,
 *   focus, and local component state across trigger/payload switches; eager destructuring
 *   (`({ payload }) => ...`) intentionally re-evaluates the isolated callback slot when
 *   `resolvedPayload()` changes.
 */
export function renderOverlayChildren<Payload>(
  children: OverlayChildren<Payload>,
  resolvedPayload: Accessor<Payload | undefined>,
  untrackSetup = true,
  isDirectFunction = false,
): JSX.Element {
  if (typeof children !== 'function') {
    return children as JSX.Element
  }
  if (!isDirectFunction && children.length === 0) {
    return children as JSX.Element
  }
  const renderFn = children as (props: { payload: Payload | undefined }) => JSX.Element
  if (!untrackSetup) {
    return renderFn({
      get payload() {
        return resolvedPayload()
      },
    })
  }
  return createMemo(() => {
    let invoking = true
    let snapshottedPayload = false
    const payloadProps = {
      get payload() {
        if (invoking) {
          snapshottedPayload = true
        }
        return resolvedPayload()
      },
    }
    let result: JSX.Element
    try {
      result = untrack(() => renderFn(payloadProps))
    } finally {
      invoking = false
    }
    if (snapshottedPayload) {
      resolvedPayload()
    }
    return result
  }) as unknown as JSX.Element
}

export interface DetachedRootActions {
  unmount: () => void
  close: () => void
}

export interface CreateDetachedOverlayRootOptions<
  Payload,
  Reason extends string,
  TriggerEntry extends OverlayHandleTriggerEntry<Payload>,
  Details extends BaseUIChangeEventDetails<Reason, any> = OverlayChangeEventDetails<Reason>,
> {
  open: Accessor<boolean | undefined>
  defaultOpen: Accessor<boolean | undefined>
  triggerId: Accessor<string | null | undefined>
  defaultTriggerId: Accessor<string | null | undefined>
  disabled?: Accessor<boolean>
  handle: Accessor<OverlayHandle<any, Payload, TriggerEntry> | undefined>
  actionsRef: Accessor<((actions: DetachedRootActions) => void) | undefined>
  onOpenChange?: (open: boolean, eventDetails: Details) => void
  onOpenChangeComplete?: (open: boolean) => void
  onOpenWillCommit?: (nextOpen: boolean, eventDetails: Details) => void
  onOpenCommitted?: (nextOpen: boolean, eventDetails: Details, wasOpen: boolean) => void
  onTriggerUnmount?: (entry: TriggerEntry, activeId: string | null, isOpen: boolean) => void
  onBeforeImperativeOpen?: () => void
  onBeforeImperativeClose?: () => void
  onTriggerSync?: (entry: TriggerEntry) => void
  onTriggerElementChange?: (
    prevEl: HTMLElement | undefined,
    nextEl: HTMLElement | undefined,
    isOpen: boolean,
  ) => void
  /** Whether `openWithPayload` clears `activeTriggerId` & `triggerElement` (`true` for Popover, `false` for Tooltip/PreviewCard). @default true */
  resetTriggerOnOpenWithPayload?: boolean
  /** Whether clearing `activeTriggerId` to `null` while open clears `payload` (`true` for Tooltip). @default false */
  clearPayloadOnTriggerNull?: boolean
  /** Whether switching triggers while already open calls `onOpenChange(true, details)` (`true` for Tooltip/PreviewCard, `false` for Popover). @default false */
  notifyOnTriggerSwitchWhileOpen?: boolean
  /** Optional owner document resolver for capturing accepted interaction modality. */
  getOwnerDocument?: () => Document | undefined
  /** Whether function children should execute inside `untrack`. @default true */
  untrackChildren?: boolean
}

export interface DetachedOverlayRootController<
  Payload,
  Reason extends string,
  TriggerEntry extends OverlayHandleTriggerEntry<Payload>,
  Details extends BaseUIChangeEventDetails<Reason, any> = OverlayChangeEventDetails<Reason>,
> {
  /** Whether the popup is open. Always `false` while `disabled` is `true`. */
  open: Accessor<boolean>
  /** The open state regardless of `disabled`; a canceled disabled close keeps it `true`. */
  requestedOpen: Accessor<boolean>
  mounted: Accessor<boolean>
  transitionStatus: Accessor<TransitionStatus>
  transition: TransitionStatusController
  activeTriggerId: Accessor<string | null>
  setActiveTriggerId: (id: string | null) => void
  triggerElement: Accessor<HTMLElement | undefined>
  setTriggerElement: (el: HTMLElement | undefined) => void
  payload: Accessor<Payload | undefined>
  setPayload: (nextPayload: Payload | undefined) => void
  lastOpenChangeReason: Accessor<Reason | undefined>
  resolveInteractionType: (targetOpen: boolean) => InteractionType
  triggersVersion: Accessor<number>
  setOpen: (nextOpen: boolean, eventDetails: Details) => void
  createEventDetails: (reason: Reason, event?: Event, trigger?: Element) => Details
  findTrigger: (triggerId: string) => TriggerEntry | undefined
  /** Whether `target` is inside any trigger registered locally or on the handle. */
  isInsideAnyTrigger: (target: Node) => boolean
  registerTrigger: (entry: TriggerEntry) => () => void
  openByTrigger: (triggerId: string | null) => void
  openWithPayload: (nextPayload: Payload) => void
  closeImperatively: () => void
  unmountImperatively: () => void
  registerHandle: <Context extends { open: Accessor<boolean> }>(contextValue: Context) => void
  renderChildren: (
    children: JSX.Element | ((props: { payload: Payload | undefined }) => JSX.Element),
    resolvedPayload?: Accessor<Payload | undefined>,
    isDirectFunction?: boolean,
  ) => JSX.Element
}

/**
 * Shared state/lifecycle controller for detached-trigger overlays (`Popover`, `Tooltip`,
 * `PreviewCard`): controllable open state, transition status with unmount prevention, trigger
 * registry, two-phase handle attachment, and payload-aware child rendering.
 */
export function createDetachedOverlayRoot<
  Payload,
  Reason extends string,
  TriggerEntry extends OverlayHandleTriggerEntry<Payload> = OverlayHandleTriggerEntry<Payload>,
  Details extends BaseUIChangeEventDetails<Reason, any> = OverlayChangeEventDetails<Reason>,
>(
  options: CreateDetachedOverlayRootOptions<Payload, Reason, TriggerEntry, Details>,
): DetachedOverlayRootController<Payload, Reason, TriggerEntry, Details> {
  const [open, setOpenState] = createControllableValue<boolean, Details>({
    value: options.open,
    defaultValue: () => options.defaultOpen() ?? false,
    onChange(nextOpen, eventDetails) {
      options.onOpenChange?.(nextOpen, eventDetails)
    },
  })

  const [unmountPrevented, setUnmountPreventedSignal] = createSignal(false)
  let unmountPreventedSync = false
  let exitCompletedWhilePrevented = false
  function setUnmountPrevented(next: boolean): void {
    unmountPreventedSync = next
    setUnmountPreventedSignal(next)
  }

  const [activeTriggerIdState, setActiveTriggerIdState] = createSignal<string | null>(
    untrack(() => options.triggerId() ?? options.defaultTriggerId() ?? null),
  )
  const [triggerElement, setTriggerElementState] = createSignal<HTMLElement | undefined>(undefined)
  const setTriggerElement = (nextEl: HTMLElement | undefined): void => {
    options.onTriggerElementChange?.(untrack(triggerElement), nextEl, untrack(open))
    setTriggerElementState(nextEl)
  }
  const [payloadState, setPayloadState] = createSignal<Payload | undefined>(undefined)
  const [reasonState, setReasonState] = createSignal<{
    open: boolean
    reason: Reason | undefined
  }>({
    open: untrack(open),
    reason: undefined,
  })
  const [triggersVersion, setTriggersVersion] = createSignal(0)

  const localTriggers = new Map<string, TriggerEntry>()

  const activeTriggerId = createMemo<string | null>(() => {
    const controlled = options.triggerId()
    return controlled !== undefined ? controlled : activeTriggerIdState()
  })

  function setActiveTriggerId(id: string | null): void {
    setActiveTriggerIdState(id)
  }

  function setPayload(nextPayload: Payload | undefined): void {
    setPayloadState(() => nextPayload)
  }

  function createEventDetails(reason: Reason, event?: Event, trigger?: Element): Details {
    return createOverlayChangeEventDetails(reason, event, trigger) as unknown as Details
  }

  function findTrigger(triggerId: string): TriggerEntry | undefined {
    const local = localTriggers.get(triggerId)
    if (local) {
      return local
    }
    return untrack(options.handle)?.getTrigger(triggerId)
  }

  function isInsideAnyTrigger(target: Node): boolean {
    const matches = (el: HTMLElement): boolean => containsComposed(el, target)
    for (const entry of localTriggers.values()) {
      const el = untrack(entry.element)
      if (el && matches(el)) {
        return true
      }
    }
    return Boolean(untrack(options.handle)?.hasMatchingTrigger(matches))
  }

  function registerTrigger(entry: TriggerEntry): () => void {
    localTriggers.set(entry.id, entry)
    setTriggersVersion((v) => v + 1)
    return () => {
      if (localTriggers.get(entry.id) === entry) {
        localTriggers.delete(entry.id)
        setTriggersVersion((v) => v + 1)
      }
      options.onTriggerUnmount?.(entry, untrack(activeTriggerId), untrack(open))
    }
  }

  let prevObservedOpen = untrack(open)
  let hasPendingUncontrolledCommit = false
  let pendingUncontrolledOpen = false
  let pendingControlledRequest: {
    target: boolean
    details: Details & { readonly isUnmountPrevented?: () => boolean }
    wasOpen: boolean
    allowSameState: boolean
  } | null = null
  let pendingAcceptedInteraction: {
    target: boolean
    interactionType: InteractionType
  } | null = null
  let committedInteractionTarget = prevObservedOpen
  let committedInteractionType: InteractionType = ''
  const [requestVersion, setRequestVersion] = createSignal(0)

  function captureAcceptedInteraction(nextOpen: boolean, details: Details): void {
    const doc =
      options.getOwnerDocument?.() ??
      untrack(triggerElement)?.ownerDocument ??
      (typeof document !== 'undefined' ? document : undefined)
    pendingAcceptedInteraction = {
      target: nextOpen,
      interactionType: getLastInteractionType(doc, details.reason, details.event),
    }
  }

  function resolveInteractionType(targetOpen: boolean): InteractionType {
    if (pendingAcceptedInteraction && pendingAcceptedInteraction.target === targetOpen) {
      return pendingAcceptedInteraction.interactionType
    }
    if (committedInteractionTarget === targetOpen) {
      return committedInteractionType
    }
    return ''
  }

  const lastOpenChangeReason = createMemo<Reason | undefined>(() => {
    const isOpen = open()
    requestVersion()
    if (pendingControlledRequest && pendingControlledRequest.target === isOpen) {
      return pendingControlledRequest.details.reason as Reason
    }
    const current = reasonState()
    return current.open === isOpen ? current.reason : undefined
  })

  function setLastOpenChangeReason(isOpen: boolean, reason: Reason | undefined): void {
    setReasonState((prev) =>
      prev.open === isOpen && prev.reason === reason ? prev : { open: isOpen, reason },
    )
  }

  function commitOpenChange(
    nextOpen: boolean,
    details: Details & { readonly isUnmountPrevented?: () => boolean },
    wasOpen: boolean,
    trackUncontrolled: boolean,
  ): void {
    options.onOpenWillCommit?.(nextOpen, details)
    if (nextOpen) {
      setUnmountPrevented(false)
      exitCompletedWhilePrevented = false
    }
    setLastOpenChangeReason(nextOpen, details.reason as Reason)
    if (!nextOpen && details.isUnmountPrevented?.()) {
      setUnmountPrevented(true)
    }
    if (trackUncontrolled) {
      hasPendingUncontrolledCommit = true
      pendingUncontrolledOpen = nextOpen
    }
    options.onOpenCommitted?.(nextOpen, details, wasOpen)
  }

  // Reconcile controlled requests and externally driven `open` transitions on Solid's
  // transactional flush boundary before `createTransitionStatus` runs its own effect:
  // - Immediate synchronous acceptance commits with its request metadata and establishes
  //   `unmountPrevented` before exit completion can fire synchronously (e.g. without Web Animations).
  // - Refused, canceled, or delayed async acceptances never carry stale request metadata; a later
  //   external `open` flip is intentionally committed as an observed external transition (`REASONS.none`).
  createEffect(
    () => [open(), requestVersion()] as const,
    ([isOpen]) => {
      const pending = pendingControlledRequest
      pendingControlledRequest = null

      if (isOpen === prevObservedOpen) {
        if (hasPendingUncontrolledCommit && pendingUncontrolledOpen === isOpen) {
          hasPendingUncontrolledCommit = false
        }
        if (pending && pending.allowSameState && pending.target === isOpen) {
          commitOpenChange(isOpen, pending.details, pending.wasOpen, false)
        }
        return
      }

      const wasOpen = prevObservedOpen
      prevObservedOpen = isOpen

      const acceptedInteraction = pendingAcceptedInteraction
      if (acceptedInteraction && acceptedInteraction.target === isOpen) {
        committedInteractionTarget = isOpen
        committedInteractionType = acceptedInteraction.interactionType
        pendingAcceptedInteraction = null
      } else {
        committedInteractionTarget = isOpen
        committedInteractionType = ''
        pendingAcceptedInteraction = null
      }

      if (hasPendingUncontrolledCommit && pendingUncontrolledOpen === isOpen) {
        hasPendingUncontrolledCommit = false
        return
      }
      hasPendingUncontrolledCommit = false

      if (pending && pending.target === isOpen) {
        commitOpenChange(isOpen, pending.details, wasOpen, false)
        return
      }

      const externalDetails = createEventDetails(REASONS.none as Reason)
      options.onOpenWillCommit?.(isOpen, externalDetails)
      if (isOpen) {
        setUnmountPrevented(false)
      }
      setLastOpenChangeReason(isOpen, undefined)
      options.onOpenCommitted?.(isOpen, externalDetails, wasOpen)
    },
  )

  // A disabled popup is never presented. When the disabled close is canceled, the requested open
  // state stays `true` so the popup reappears once it is enabled again.
  const disabledOption = options.disabled
  const presentedOpen = disabledOption ? createMemo(() => !disabledOption() && open()) : open

  const transition = createTransitionStatus({
    open: presentedOpen,
    onOpenChangeComplete(nextOpen) {
      if (nextOpen) {
        exitCompletedWhilePrevented = false
      } else if (
        unmountPreventedSync ||
        untrack(unmountPrevented) ||
        (pendingControlledRequest?.target === false &&
          pendingControlledRequest.details.isUnmountPrevented?.())
      ) {
        exitCompletedWhilePrevented = true
        return
      }
      options.onOpenChangeComplete?.(nextOpen)
    },
  })

  const mounted = createMemo(() => transition.mounted() || unmountPrevented())

  function setOpen(nextOpen: boolean, eventDetails: Details): void {
    if (nextOpen && untrack(() => options.disabled?.())) {
      return
    }
    const details = eventDetails as Details & { readonly isUnmountPrevented?: () => boolean }

    const wasOpen = untrack(open)
    const isControlled = untrack(options.open) !== undefined

    if (
      options.notifyOnTriggerSwitchWhileOpen &&
      nextOpen &&
      wasOpen &&
      details.trigger &&
      details.trigger !== untrack(triggerElement)
    ) {
      untrack(() => options.onOpenChange?.(true, details))
      if (details.isCanceled) {
        return
      }
      if (isControlled) {
        pendingControlledRequest = { target: true, details, wasOpen, allowSameState: true }
        setRequestVersion((v) => v + 1)
      } else {
        commitOpenChange(true, details, wasOpen, false)
      }
      return
    }

    const didChange = setOpenState(nextOpen, details)
    if (!didChange && details.isCanceled) {
      return
    }
    if (!didChange && nextOpen && wasOpen && isControlled) {
      untrack(() => options.onOpenChange?.(nextOpen, details))
      if (details.isCanceled) {
        return
      }
      pendingControlledRequest = { target: nextOpen, details, wasOpen, allowSameState: true }
      setRequestVersion((v) => v + 1)
      return
    }

    if (details.isCanceled) {
      return
    }

    if (wasOpen !== nextOpen) {
      captureAcceptedInteraction(nextOpen, details)
    }

    if (isControlled) {
      if (wasOpen !== nextOpen) {
        pendingControlledRequest = { target: nextOpen, details, wasOpen, allowSameState: false }
        setRequestVersion((v) => v + 1)
      }
      return
    }

    if (didChange || (nextOpen && wasOpen)) {
      commitOpenChange(nextOpen, details, wasOpen, didChange)
    }
  }

  // Sync triggerElement and payload when activeTriggerId changes or local/detached triggers register.
  let prevSyncedTriggerId: string | null = untrack(activeTriggerId)
  createEffect(
    () => {
      const handle = options.handle()
      return [
        activeTriggerId(),
        open(),
        handle,
        triggersVersion(),
        handle?.triggersVersion(),
      ] as const
    },
    ([id, isOpen]) => {
      const prevId = prevSyncedTriggerId
      prevSyncedTriggerId = id
      if (id === undefined || id === null) {
        if (options.clearPayloadOnTriggerNull && isOpen && prevId !== null) {
          setPayload(undefined)
        }
        return
      }
      const entry = findTrigger(id)
      if (!entry) {
        return
      }
      const el = untrack(entry.element)
      if (el) {
        setTriggerElement(el)
      }
      const triggerPayload = untrack(entry.payload)
      setPayload(triggerPayload)
      options.onTriggerSync?.(entry)
    },
  )

  function openByTrigger(triggerId: string | null): void {
    options.onBeforeImperativeOpen?.()
    if (triggerId === null) {
      const details = createEventDetails(REASONS.imperativeAction as Reason)
      setOpen(true, details)
      if (!details.isCanceled) {
        setActiveTriggerId(null)
        setTriggerElement(undefined)
      }
      return
    }
    const entry = findTrigger(triggerId)
    const details = createEventDetails(
      REASONS.imperativeAction as Reason,
      undefined,
      entry ? untrack(entry.element) : undefined,
    )
    setOpen(true, details)
    if (details.isCanceled) {
      return
    }
    setActiveTriggerId(triggerId)
    if (entry) {
      setTriggerElement(untrack(entry.element))
      setPayload(untrack(entry.payload))
    } else {
      setTriggerElement(undefined)
    }
  }

  function openWithPayload(nextPayload: Payload): void {
    options.onBeforeImperativeOpen?.()
    if (options.resetTriggerOnOpenWithPayload !== false) {
      prevSyncedTriggerId = null
      setActiveTriggerId(null)
      setTriggerElement(undefined)
    }
    setPayload(nextPayload)
    setOpen(true, createEventDetails(REASONS.imperativeAction as Reason))
  }

  function closeImperatively(): void {
    options.onBeforeImperativeClose?.()
    setOpen(false, createEventDetails(REASONS.imperativeAction as Reason))
  }

  function unmountImperatively(): void {
    const wasPrevented = unmountPreventedSync
    if (wasPrevented) {
      setUnmountPrevented(false)
    }
    if (!untrack(open) && wasPrevented && exitCompletedWhilePrevented) {
      exitCompletedWhilePrevented = false
      options.onOpenChangeComplete?.(false)
    }
  }

  const actions: DetachedRootActions = {
    close: closeImperatively,
    unmount: unmountImperatively,
  }

  createEffect(options.actionsRef, (refFn) => {
    if (refFn) {
      untrack(() => refFn(actions))
    }
  })

  function registerHandle<Context extends { open: Accessor<boolean> }>(
    contextValue: Context,
  ): void {
    const adapter: OverlayHandleRootAdapter<Context, Payload> = {
      context: contextValue,
      openByTrigger,
      openWithPayload,
      close: closeImperatively,
    }
    useOverlayHandle(
      options.handle as Accessor<OverlayHandle<Context, Payload, TriggerEntry> | undefined>,
      adapter,
    )
  }

  function renderChildren(
    children: OverlayChildren<Payload>,
    resolvedPayload: Accessor<Payload | undefined> = payloadState,
    isDirectFunction = false,
  ): JSX.Element {
    return renderOverlayChildren(
      children,
      resolvedPayload,
      options.untrackChildren !== false,
      isDirectFunction,
    )
  }

  return {
    open: presentedOpen,
    requestedOpen: open,
    mounted,
    transitionStatus: transition.transitionStatus,
    transition,
    activeTriggerId,
    setActiveTriggerId,
    triggerElement,
    setTriggerElement,
    payload: payloadState,
    setPayload,
    lastOpenChangeReason,
    resolveInteractionType,
    triggersVersion,
    setOpen,
    createEventDetails,
    findTrigger,
    isInsideAnyTrigger,
    registerTrigger,
    openByTrigger,
    openWithPayload,
    closeImperatively,
    unmountImperatively,
    registerHandle,
    renderChildren,
  }
}
