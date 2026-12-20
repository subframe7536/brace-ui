import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createControllableValue } from '../../internals/controllable-value'
import { createContextProvider } from '../../internals/create-context-provider'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { REASONS } from '../../internals/reasons'
import { createTransitionStatus } from '../../internals/transition-status'
import type { TransitionStatus } from '../../internals/transition-status'
import { createId } from '../../internals/utils'

export type CollapsibleRootChangeEventReason = typeof REASONS.triggerPress | typeof REASONS.none

export type CollapsibleRootChangeEventDetails =
  BaseUIChangeEventDetails<CollapsibleRootChangeEventReason>

export interface CollapsibleRootState extends Record<string, unknown> {
  /**
   * Whether the collapsible panel is currently open.
   */
  open: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface CreateCollapsibleRootOptions {
  open: Accessor<boolean | undefined>
  defaultOpen: Accessor<boolean>
  disabled: Accessor<boolean>
  onOpenChange?: (open: boolean, eventDetails: CollapsibleRootChangeEventDetails) => void
}

export interface CollapsibleRootContextValue {
  /**
   * Default generated ID for the collapsible panel.
   */
  defaultPanelId: Accessor<string>
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: Accessor<boolean>
  /**
   * Handles trigger click/activation to toggle open state.
   */
  handleTrigger: (event: MouseEvent | KeyboardEvent) => void
  /**
   * Whether the collapsible panel is mounted for transition and hidden-state purposes.
   */
  mounted: Accessor<boolean>
  /**
   * Whether the collapsible panel element is currently retained in the DOM (e.g. open, transitioning, `keepMounted`, or `hiddenUntilFound`).
   */
  panelMounted: Accessor<boolean>
  /**
   * Updates whether the collapsible panel element is currently rendered in the DOM.
   */
  setPanelMounted: (mounted: boolean) => void
  /**
   * Whether the collapsible panel is currently open.
   */
  open: Accessor<boolean>
  /**
   * The resolved ID of the collapsible panel.
   */
  panelId: Accessor<string | undefined>
  /**
   * Creates a `ref` callback that registers the panel DOM element for exit animation detection.
   */
  createPanelElementRef: () => (element: HTMLElement) => void
  /**
   * Updates the open state with cancelable event details.
   */
  setOpen: (nextOpen: boolean, eventDetails: CollapsibleRootChangeEventDetails) => boolean
  /**
   * Registers or unregisters a manual panel ID.
   */
  setPanelId: (updater: (prev: string | null | undefined) => string | null | undefined) => void
  /**
   * Returns the current component state.
   */
  state: CollapsibleRootState
  /**
   * The transition status of the component.
   */
  transitionStatus: Accessor<TransitionStatus>
}

export function createCollapsibleRoot(
  options: CreateCollapsibleRootOptions,
): CollapsibleRootContextValue {
  const [open, setOpenState] = createControllableValue<boolean, CollapsibleRootChangeEventDetails>({
    value: options.open,
    defaultValue: options.defaultOpen,
    onChange: (nextOpen, eventDetails) => {
      options.onOpenChange?.(nextOpen, eventDetails)
    },
  })

  const transition = createTransitionStatus({ open })
  const [panelKeepMounted, setPanelKeepMounted] = createSignal(false)
  const panelMounted = (): boolean => panelKeepMounted() || open() || transition.mounted()

  const {
    defaultId: defaultPanelId,
    id: panelId,
    setId: setPanelId,
  } = createManagedId('collapsible-panel')

  const setOpen = (nextOpen: boolean, eventDetails: CollapsibleRootChangeEventDetails): boolean =>
    setOpenState(nextOpen, eventDetails)

  const handleTrigger = (event: MouseEvent | KeyboardEvent): void => {
    if (untrack(options.disabled)) {
      return
    }
    const nextOpen = !untrack(open)
    const trigger = event.currentTarget instanceof Element ? event.currentTarget : undefined
    const eventDetails = createChangeEventDetails(REASONS.triggerPress, event, trigger)
    setOpen(nextOpen, eventDetails)
  }

  const state: CollapsibleRootState = {
    get open() {
      return open()
    },
    get disabled() {
      return options.disabled()
    },
    get transitionStatus() {
      return transition.transitionStatus()
    },
  }

  return {
    defaultPanelId,
    disabled: options.disabled,
    handleTrigger,
    mounted: transition.mounted,
    panelMounted,
    setPanelMounted: setPanelKeepMounted,
    open,
    panelId,
    createPanelElementRef: transition.createElementRef,
    setOpen,
    setPanelId,
    state,
    transitionStatus: transition.transitionStatus,
  }
}

/**
 * Shared managed-ID pair used by `Collapsible` (panel ID) and `Accordion.Item` (trigger ID).
 * @internal
 */
export function createManagedId(prefix: string): {
  defaultId: Accessor<string>
  id: Accessor<string | undefined>
  setId: (updater: (prev: string | null | undefined) => string | null | undefined) => void
} {
  const defaultId = createId(undefined, prefix)
  const [registeredId, setRegisteredId] = createSignal<string | null | undefined>(undefined)

  const id = (): string | undefined => {
    const reg = registeredId()
    return reg === null ? undefined : (reg ?? defaultId())
  }

  const setId = (updater: (prev: string | null | undefined) => string | null | undefined): void => {
    setRegisteredId((prev) => updater(prev))
  }

  return { defaultId, id, setId }
}

/**
 * Registers an optional user/component DOM ID against a parent `createManagedId` owner.
 * @internal
 */
export function useManagedIdRegistration(
  idProp: Accessor<string | JSX.RemoveAttribute>,
  defaultId: Accessor<string>,
  setId: (updater: (prev: string | null | undefined) => string | null | undefined) => void,
  element?: Accessor<HTMLElement | null | undefined>,
  render?: Accessor<unknown>,
): Accessor<string> {
  const registeredId = (): string | undefined => idProp() || undefined

  createEffect(
    () => ({
      regId: registeredId(),
      node: element?.(),
      renderFn: render?.(),
    }),
    ({ regId, node }) => {
      if (element) {
        if (!node) {
          return
        }
        let lastDomId: string | null = null
        const sync = () => {
          const domId = node.getAttribute('id') || null
          lastDomId = domId
          setId(() => domId)
        }
        sync()
        const MutationObserverCtor =
          node.ownerDocument?.defaultView?.MutationObserver ??
          (typeof MutationObserver !== 'undefined' ? MutationObserver : undefined)
        const observer = MutationObserverCtor ? new MutationObserverCtor(sync) : undefined
        observer?.observe(node, { attributes: true, attributeFilter: ['id'] })
        return () => {
          observer?.disconnect()
          setId((currentId) => (currentId === lastDomId ? null : currentId))
        }
      }
      setId((currentId) => regId ?? (currentId === null ? undefined : currentId))
      return () => {
        setId((currentId) => (currentId === regId ? null : currentId))
      }
    },
  )

  return () => registeredId() ?? defaultId()
}

/**
 * @internal
 */
export const [CollapsibleRootProvider, useCollapsibleRootContext] =
  createContextProvider<CollapsibleRootContextValue>('CollapsibleRoot')
