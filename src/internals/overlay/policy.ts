import { createEffect, createSignal } from 'solid-js'
import type { Accessor } from 'solid-js'

import { acquireAriaHideOutside } from './aria-hide'
import { acquireBodyScrollLock } from './scroll-lock'

export type OverlayModalMode = boolean | 'trap-focus'

export interface OverlayPolicyInput {
  /** Modal behavior mode (`true`, `false`, or `'trap-focus'`). @default false */
  modal?: Accessor<OverlayModalMode | undefined>
  /** Explicit scroll-lock override. Defaults to `modal === true` when omitted. */
  preventScroll?: Accessor<boolean | undefined>
  /** Explicit `aria-hidden` outside-subtree override. Defaults to `modal === true` when omitted. */
  ariaHideOutside?: Accessor<boolean | undefined>
  /** Explicit focus-trap override. Defaults to `modal === true || modal === 'trap-focus'` when omitted. */
  trapFocus?: Accessor<boolean | undefined>
  /** Temporarily suspends modal side effects (e.g. hover-opened popovers/menus). */
  suspendModal?: Accessor<boolean>
}

export interface ResolvedOverlayPolicy {
  modal: Accessor<OverlayModalMode>
  isFullModal: Accessor<boolean>
  shouldTrapFocus: Accessor<boolean>
  shouldLockScroll: Accessor<boolean>
  shouldAriaHide: Accessor<boolean>
}

/**
 * Resolves composable overlay modal, scroll-lock, aria-hide, and focus-trap policies
 * with backward-compatible defaults.
 */
export function resolveOverlayPolicy(input: OverlayPolicyInput = {}): ResolvedOverlayPolicy {
  const modal = (): OverlayModalMode => input.modal?.() ?? false
  const isSuspended = (): boolean => Boolean(input.suspendModal?.())
  const isFullModal = (): boolean => modal() === true && !isSuspended()

  const shouldTrapFocus = (): boolean => {
    const explicit = input.trapFocus?.()
    if (explicit !== undefined) {
      return explicit && !isSuspended()
    }
    const mode = modal()
    return (mode === true || mode === 'trap-focus') && !isSuspended()
  }

  const shouldLockScroll = (): boolean => {
    const explicit = input.preventScroll?.()
    if (explicit !== undefined) {
      return explicit && !isSuspended()
    }
    return isFullModal()
  }

  const shouldAriaHide = (): boolean => {
    const explicit = input.ariaHideOutside?.()
    if (explicit !== undefined) {
      return explicit && !isSuspended()
    }
    return isFullModal()
  }

  return {
    modal,
    isFullModal,
    shouldTrapFocus,
    shouldLockScroll,
    shouldAriaHide,
  }
}

export interface CreateOverlayModalEffectsOptions {
  active: Accessor<boolean>
  popupElement: Accessor<HTMLElement | undefined>
  shouldLockScroll: Accessor<boolean>
  shouldAriaHide: Accessor<boolean>
  /** Optional settled owner document accessor for portals that migrate across documents. */
  ownerDocument?: Accessor<Document | undefined>
  /** Optional fallback element for scroll-lock document resolution when popup is not yet mounted. */
  scrollLockTarget?: Accessor<HTMLElement | undefined>
  /** Optional overlay-owned scroll container (e.g. Dialog/Drawer viewport) exempt from locking. */
  exemptScrollElement?: Accessor<HTMLElement | undefined>
}

/**
 * Applies independent body scroll lock and outside-subtree `aria-hidden` effects
 * driven by a `ResolvedOverlayPolicy`.
 */
export function createOverlayModalEffects(options: CreateOverlayModalEffectsOptions): void {
  createEffect(
    () => {
      if (!options.active() || !options.shouldLockScroll()) {
        return null
      }
      const target = options.popupElement() ?? options.scrollLockTarget?.() ?? null
      if (!target) {
        return null
      }
      return { target, exemptElement: options.exemptScrollElement?.() ?? null }
    },
    (resolved) => {
      if (!resolved) {
        return
      }
      return acquireBodyScrollLock(resolved.target, { exemptElement: resolved.exemptElement })
    },
  )

  const [connectionTick, setConnectionTick] = createSignal(0)
  let pendingPopupCheck: HTMLElement | null = null
  let prevAriaHideTarget: { popup: HTMLElement; doc: Document } | null = null

  createEffect(
    () => {
      connectionTick()
      if (!options.active() || !options.shouldAriaHide()) {
        pendingPopupCheck = null
        prevAriaHideTarget = null
        return null
      }
      const popup = options.popupElement()
      if (!popup) {
        pendingPopupCheck = null
        prevAriaHideTarget = null
        return null
      }
      const resolvedDoc = options.ownerDocument?.()
      if (!popup.isConnected) {
        prevAriaHideTarget = null
        if (pendingPopupCheck !== popup) {
          pendingPopupCheck = popup
          queueMicrotask(() => {
            if (pendingPopupCheck === popup) {
              pendingPopupCheck = null
              if (popup.isConnected) {
                setConnectionTick((n) => n + 1)
              }
            }
          })
        }
        return null
      }
      pendingPopupCheck = null
      const physicalDoc = popup.ownerDocument
      if (resolvedDoc && resolvedDoc !== physicalDoc) {
        prevAriaHideTarget = null
        return null
      }
      if (
        prevAriaHideTarget &&
        prevAriaHideTarget.popup === popup &&
        prevAriaHideTarget.doc === physicalDoc
      ) {
        return prevAriaHideTarget
      }
      prevAriaHideTarget = { popup, doc: physicalDoc }
      return prevAriaHideTarget
    },
    (resolved) => {
      if (!resolved) {
        return
      }
      const body = resolved.doc.body
      if (!body) {
        return
      }
      return acquireAriaHideOutside(resolved.popup, body)
    },
  )
}
