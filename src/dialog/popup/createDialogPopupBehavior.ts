import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { COMPOSITE_KEYS } from '../../internals/composite'
import { createElementSetterRef } from '../../internals/element-ref'
import { attachEventListener } from '../../internals/event-listener'
import {
  createImeEscapeGuard,
  createOverlayChangeEventDetails,
  isOverlayEscapeHandled,
  markOverlayEscapeHandled,
} from '../../internals/overlay/dismissal'
import {
  getActiveElement,
  getEventTarget,
  isHTMLElement,
  isNode,
} from '../../internals/overlay/dom'
import {
  attachPopupFocusRestoration,
  containFocusInContainer,
  focusContent,
  focusTrigger,
  focusWithoutScrolling,
  getClosestFocusableElement,
  getLastInteractionType,
  resolveOverlayFocusTarget,
} from '../../internals/overlay/focus'
import type { ResolvedFocusAction } from '../../internals/overlay/focus'
import { queueNestedInitialFocus } from '../../internals/overlay/initial-focus'
import { createOutsidePressHandlers } from '../../internals/overlay/outside-press'
import type { OutsidePressMode } from '../../internals/overlay/outside-press'
import {
  isInsideOverlayLayer,
  isTopOverlay,
  pushOverlayLayer,
} from '../../internals/overlay/overlay-stack'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import { REASONS } from '../../internals/reasons'
import { registerRenderedId } from '../../internals/rendered-id'
import { createId } from '../../internals/utils'
import { useMenuPositionerContext } from '../../menu/positioner/MenuPositionerContext'
import type { DialogContextValue } from '../root/DialogRootContext'

import type { FocusTarget } from './DialogPopup'

export interface CreateDialogPopupBehaviorOptions {
  ctx: DialogContextValue<any>
  id: Accessor<string | JSX.RemoveAttribute>
  render?: Accessor<unknown>
  initialFocus: Accessor<FocusTarget>
  finalFocus: Accessor<FocusTarget>
  /**
   * `'content'` focuses the first tabbable descendant (fallback: popup) matching `Dialog.Popup`.
   * `'popup'` focuses the popup element itself matching `Drawer.Popup`.
   */
  defaultInitialFocus: 'content' | 'popup'
  /**
   * Additional gate evaluated before dismissing on outside press.
   */
  isOutsidePressEnabled?: () => boolean
  /**
   * Custom press-event mode passed to `createOutsidePressHandlers`.
   */
  outsidePressEvent?: () => OutsidePressMode
  /**
   * Custom inside-check predicate (defaults to `isInsideOverlayLayer`).
   */
  isInside?: (target: Node) => boolean
  /**
   * Optional predicate that suppresses outside press dismissal for an event.
   */
  isSuppressedOutsidePress?: (event: Event) => boolean
  /**
   * Whether to attach a bubble-phase `click` listener alongside pointer outside-press listeners.
   */
  attachOutsideClickListener?: boolean
}

export interface DialogPopupBehavior {
  el: Accessor<HTMLElement | undefined>
  setEl: (node: HTMLElement | undefined) => void
  fallbackId: Accessor<string | undefined>
  handleKeyDown: (event: KeyboardEvent) => void
}

interface PopupLayerClaim {
  doc: Document
  owners: number
  release: () => void
}

const popupLayerClaims = new WeakMap<OverlayStackEntry, PopupLayerClaim>()

/**
 * Shared lifecycle, focus management, Escape/outside-press dismissal, and Tab containment
 * for `<Dialog.Popup>` and `<Drawer.Popup>`.
 * @internal
 */
export function createDialogPopupBehavior(
  options: CreateDialogPopupBehaviorOptions,
): DialogPopupBehavior {
  const { ctx } = options
  const [el, setElSignal] = createSignal<HTMLElement>()
  const transitionRef = ctx.transition.createElementRef()
  const popupRef = createElementSetterRef(ctx.setPopupElement)
  const setEl = (node: HTMLElement | undefined): void => {
    if (node) {
      transitionRef(node)
      popupRef(node)
      if (!node.isConnected) {
        queueMicrotask(() => {
          if (untrack(el) === node && node.isConnected) {
            ctx.syncOwnerDocument?.()
          }
        })
      }
    }
    setElSignal(node)
  }
  const resolvePopupDocument = (node: HTMLElement): Document =>
    ctx.ownerDocument?.() ??
    (node.isConnected ? node.ownerDocument : undefined) ??
    ctx.portalDocument?.() ??
    node.ownerDocument

  const generatedId = createId(undefined, 'dialog-popup')
  const defaultPopupId = untrack(ctx.popupId) ?? untrack(generatedId)
  const fallbackId = () => {
    const id = options.id()
    return typeof id === 'string' ? id : defaultPopupId
  }

  registerRenderedId({
    element: el,
    fallbackId,
    render: options.render,
    getCurrentId: ctx.popupId,
    setCurrentId: ctx.setPopupId,
  })

  // Register overlay layer before focus management so opening a nested or sibling dialog
  // updates the top-layer stack before focus moves into the new popup.
  let registeredDoc: Document | null = null
  // Keyed by owner document only: remounting the popup element inside the same document must not
  // re-push the layer, which would move it above overlays that opened later.
  createEffect(
    () => {
      const node = ctx.open() ? el() : undefined
      return node ? resolvePopupDocument(node) : null
    },
    (doc) => {
      if (!doc) {
        if (!untrack(ctx.open)) {
          registeredDoc = null
        }
        return
      }
      const isDocumentMigration = registeredDoc !== null && registeredDoc !== doc
      registeredDoc = doc
      const entry = ctx.layerEntry
      let claim = popupLayerClaims.get(entry)
      if (claim && claim.doc === doc) {
        // A remounted popup takes over the layer of the instance it replaces so the dialog keeps
        // its position in the stack instead of moving above overlays that opened later.
        claim.owners++
      } else {
        claim?.release()
        claim = {
          doc,
          owners: 1,
          release: untrack(() =>
            pushOverlayLayer(entry, { insertBeforeDescendants: isDocumentMigration }),
          ),
        }
        popupLayerClaims.set(entry, claim)
      }
      const current = claim
      return () => {
        current.owners--
        if (current.owners > 0) {
          return
        }
        const release = () => {
          if (current.owners === 0 && popupLayerClaims.get(entry) === current) {
            popupLayerClaims.delete(entry)
            current.release()
          }
        }
        if (untrack(ctx.open)) {
          // Still open: give a replacement popup instance a chance to claim the layer first.
          queueMicrotask(release)
        } else {
          release()
        }
      }
    },
  )

  // Keep focus in the popup when the focused element inside it is removed.
  createEffect(
    () => (ctx.open() ? el() : undefined),
    (node) => {
      if (!node) {
        return
      }
      return attachPopupFocusRestoration(node, () => untrack(ctx.open))
    },
  )

  // Focus management: focus target on open and restore trigger / previously focused element on close.
  let previouslyFocused: HTMLElement | undefined
  let lastInitialFocusDoc: Document | undefined
  let reapplyInitialFocus: (() => void) | undefined
  let dismissedByPointerDownOutside = false
  let dismissedToOutsideFocusable = false
  let dismissedByEscape = false
  let dismissedByFocusOut = false
  let outsidePressFocusTimer: number | undefined
  const clearOutsidePressFocusTimer = (): void => {
    if (outsidePressFocusTimer !== undefined) {
      clearTimeout(outsidePressFocusTimer)
      outsidePressFocusTimer = undefined
    }
  }
  createEffect(
    () => ({ isOpen: ctx.open(), node: el() }),
    ({ isOpen, node }) => {
      if (!isOpen || !node) {
        return
      }
      clearOutsidePressFocusTimer()
      dismissedByPointerDownOutside = false
      dismissedToOutsideFocusable = false
      dismissedByEscape = false
      const doc = untrack(() => resolvePopupDocument(node))
      const activeEl = getActiveElement(doc)
      previouslyFocused = isHTMLElement(activeEl) ? activeEl : undefined

      const openReason = ctx.openReason ? untrack(ctx.openReason) : undefined
      const openEvent = ctx.openEvent ? untrack(ctx.openEvent) : undefined
      const openInteraction = ctx.resolveInteractionType
        ? ctx.resolveInteractionType(true)
        : getLastInteractionType(doc, openReason ?? null, openEvent)
      let initialFocusCurrent = true
      let resolvedInitAction: ResolvedFocusAction | undefined
      const isInitialFocusCurrent = (): boolean =>
        initialFocusCurrent && untrack(ctx.open) && untrack(el) === node && node.isConnected
      const readInitialFocus = (): (() => boolean) | undefined => {
        if (!isInitialFocusCurrent()) {
          return
        }
        lastInitialFocusDoc = node.ownerDocument
        const action = (resolvedInitAction ??= resolveOverlayFocusTarget(
          untrack(options.initialFocus),
          openInteraction,
        ))
        if (action.type === 'none') {
          return
        }
        return () => {
          if (!isInitialFocusCurrent()) {
            return false
          }
          if (action.type === 'element') {
            focusWithoutScrolling(action.element)
          } else if (openInteraction === 'touch' || options.defaultInitialFocus === 'popup') {
            focusWithoutScrolling(node)
          } else {
            focusContent(node)
          }
          return true
        }
      }
      const applyInitialFocus = (): void => {
        if (!queueNestedInitialFocus(ctx.layerEntry, readInitialFocus)) {
          readInitialFocus()?.()
        }
      }
      reapplyInitialFocus = applyInitialFocus
      if (node.isConnected) {
        lastInitialFocusDoc = node.ownerDocument
        applyInitialFocus()
      } else if (!queueNestedInitialFocus(ctx.layerEntry, readInitialFocus)) {
        lastInitialFocusDoc = undefined
        queueMicrotask(() => {
          if (
            untrack(ctx.open) &&
            untrack(el) === node &&
            node.isConnected &&
            lastInitialFocusDoc !== node.ownerDocument
          ) {
            lastInitialFocusDoc = node.ownerDocument
            applyInitialFocus()
          }
        })
      }

      return () => {
        initialFocusCurrent = false
        lastInitialFocusDoc = undefined
        reapplyInitialFocus = undefined
        clearOutsidePressFocusTimer()
        const wasPointerDownOutside = dismissedByPointerDownOutside
        const skipRestoreForOutsideTarget = dismissedToOutsideFocusable
        const wasEscape = dismissedByEscape
        const wasFocusOut = dismissedByFocusOut
        dismissedByPointerDownOutside = false
        dismissedToOutsideFocusable = false
        dismissedByEscape = false
        dismissedByFocusOut = false
        if (wasFocusOut) {
          return
        }
        const closeReason = wasEscape
          ? REASONS.escapeKey
          : ctx.openReason
            ? untrack(ctx.openReason)
            : undefined
        const closeEvent = ctx.openEvent ? untrack(ctx.openEvent) : undefined
        const closeInteraction = wasEscape
          ? 'keyboard'
          : ctx.resolveInteractionType
            ? ctx.resolveInteractionType(false)
            : getLastInteractionType(doc, closeReason ?? null, closeEvent)
        const finalAction = resolveOverlayFocusTarget(untrack(options.finalFocus), closeInteraction)
        if (finalAction.type === 'none') {
          return
        }
        const schedulePostPointerFocus = (restore: () => void): void => {
          if (!wasPointerDownOutside) {
            return
          }
          const win = doc.defaultView ?? window
          outsidePressFocusTimer = win.setTimeout(() => {
            outsidePressFocusTimer = undefined
            if (untrack(ctx.open)) {
              return
            }
            const cur = getActiveElement(doc)
            if (!cur || cur === doc.body) {
              restore()
            }
          }, 0)
        }
        if (finalAction.type === 'element') {
          const customFinal = finalAction.element
          focusWithoutScrolling(customFinal)
          schedulePostPointerFocus(() => {
            if (customFinal.isConnected) {
              focusWithoutScrolling(customFinal)
            }
          })
          return
        }
        if (skipRestoreForOutsideTarget) {
          return
        }
        const trigger = untrack(ctx.triggerElement)
        if (trigger && focusTrigger(trigger)) {
          schedulePostPointerFocus(() => {
            if (trigger.isConnected) {
              focusTrigger(trigger)
            }
          })
          return
        }
        if (previouslyFocused && previouslyFocused.isConnected) {
          const fallback = previouslyFocused
          focusWithoutScrolling(fallback)
          schedulePostPointerFocus(() => {
            if (fallback.isConnected) {
              focusWithoutScrolling(fallback)
            }
          })
        }
      }
    },
  )

  const [dismissTick, setDismissTick] = createSignal(0)
  createEffect(dismissTick, (tick) => {
    if (tick > 0 && untrack(ctx.open)) {
      dismissedByPointerDownOutside = false
      dismissedToOutsideFocusable = false
      dismissedByEscape = false
    }
  })

  // Escape key & outside-press dismissal
  createEffect(
    () => {
      const isOpen = ctx.open()
      const node = el()
      return {
        isOpen,
        node,
        doc: node ? resolvePopupDocument(node) : undefined,
      }
    },
    ({ isOpen, node, doc }) => {
      if (!isOpen || !node || !doc) {
        return
      }
      if (node.isConnected && reapplyInitialFocus && lastInitialFocusDoc !== node.ownerDocument) {
        lastInitialFocusDoc = node.ownerDocument
        reapplyInitialFocus()
      }

      const imeGuard = createImeEscapeGuard(doc)
      const releaseKeyDown = attachEventListener(doc, 'keydown', (event) => {
        if (
          event.key !== 'Escape' ||
          event.defaultPrevented ||
          isOverlayEscapeHandled(event) ||
          imeGuard.isImeEscape(event)
        ) {
          return
        }
        if (!isTopOverlay(ctx.layerEntry)) {
          return
        }
        dismissedByPointerDownOutside = false
        dismissedByEscape = true
        const details = createOverlayChangeEventDetails(
          REASONS.escapeKey,
          event,
          untrack(ctx.triggerElement),
        )
        ctx.setOpen(false, details)
        if (details.isCanceled) {
          dismissedByEscape = false
          return
        }
        setDismissTick((n) => n + 1)
        if (!details.isPropagationAllowed) {
          markOverlayEscapeHandled(event)
          event.stopPropagation()
        }
      })

      const outsidePress = createOutsidePressHandlers({
        isEnabled: () =>
          (options.isOutsidePressEnabled ? options.isOutsidePressEnabled() : true) &&
          !untrack(ctx.disablePointerDismissal) &&
          isTopOverlay(ctx.layerEntry),
        isInside: (target) =>
          options.isInside
            ? options.isInside(target)
            : isInsideOverlayLayer(ctx.layerEntry, target),
        ...(options.outsidePressEvent ? { pressEvent: options.outsidePressEvent } : {}),
        onPress: (event) => {
          if (options.isSuppressedOutsidePress?.(event)) {
            return
          }
          dismissedByPointerDownOutside = event.type === 'pointerdown' && !event.defaultPrevented
          dismissedToOutsideFocusable =
            untrack(ctx.modal) === false &&
            Boolean(getClosestFocusableElement(getEventTarget(event)))
          const details = createOverlayChangeEventDetails(
            REASONS.outsidePress,
            event,
            untrack(ctx.triggerElement),
          )
          ctx.setOpen(false, details)
          if (details.isCanceled) {
            dismissedByPointerDownOutside = false
            dismissedToOutsideFocusable = false
            return
          }
          if (dismissedByPointerDownOutside || dismissedToOutsideFocusable) {
            setDismissTick((n) => n + 1)
          }
        },
      })

      let outsidePointerGestureActive = false
      let outsidePointerSuppressUntil = 0
      let outsidePointerType = ''
      let outsidePointerFocusable: HTMLElement | null = null
      const clearOutsidePointerGesture = () => {
        outsidePointerGestureActive = false
        outsidePointerSuppressUntil = 0
        outsidePointerType = ''
        outsidePointerFocusable = null
      }

      const releasePointerDown = attachEventListener(
        doc,
        'pointerdown',
        (event) => {
          const target = getEventTarget(event)
          const isInsideTarget =
            isNode(target) &&
            (options.isInside
              ? options.isInside(target)
              : isInsideOverlayLayer(ctx.layerEntry, target))
          if (!isInsideTarget) {
            outsidePointerGestureActive = true
            outsidePointerType = event.pointerType
            outsidePointerFocusable = getClosestFocusableElement(target)
            outsidePointerSuppressUntil =
              Date.now() +
              (event.pointerType === 'touch' || event.pointerType === 'pen' ? 500 : 150)
          } else {
            clearOutsidePointerGesture()
          }
          outsidePress.pointerdown(event)
        },
        true,
      )
      const releasePointerMove = attachEventListener(
        doc,
        'pointermove',
        outsidePress.pointermove,
        true,
      )
      const releasePointerUp = attachEventListener(
        doc,
        'pointerup',
        (event) => {
          outsidePress.pointerup(event)
          if (outsidePointerGestureActive) {
            const pt = event.pointerType || outsidePointerType
            outsidePointerGestureActive = false
            outsidePointerSuppressUntil = Date.now() + (pt === 'touch' || pt === 'pen' ? 450 : 100)
          }
        },
        true,
      )
      const releasePointerCancel = attachEventListener(
        doc,
        'pointercancel',
        (event) => {
          outsidePress.pointercancel(event)
          if (outsidePointerGestureActive) {
            const pt = event.pointerType || outsidePointerType
            outsidePointerGestureActive = false
            outsidePointerSuppressUntil = Date.now() + (pt === 'touch' || pt === 'pen' ? 450 : 100)
          }
        },
        true,
      )
      const releaseGestureKeyDown = attachEventListener(
        doc,
        'keydown',
        () => {
          clearOutsidePointerGesture()
        },
        true,
      )
      const releaseClickCapture = options.attachOutsideClickListener
        ? attachEventListener(doc, 'click', outsidePress.clickCapture, true)
        : undefined
      const releaseClick = options.attachOutsideClickListener
        ? attachEventListener(doc, 'click', outsidePress.click, false)
        : undefined

      const releaseFocusIn = attachEventListener(
        doc,
        'focusin',
        (event) => {
          if (
            untrack(ctx.modal) !== false ||
            untrack(ctx.disablePointerDismissal) ||
            !untrack(ctx.open) ||
            dismissedByPointerDownOutside ||
            untrack(ctx.nestedOpenDialogCount) > 0 ||
            !isTopOverlay(ctx.layerEntry)
          ) {
            return
          }
          if (options.isOutsidePressEnabled && !options.isOutsidePressEnabled()) {
            return
          }
          const target = getEventTarget(event)
          if (!isNode(target)) {
            return
          }
          const isPointerCompatTarget =
            outsidePointerFocusable !== null &&
            (target === outsidePointerFocusable || outsidePointerFocusable.contains(target))
          if (
            outsidePointerGestureActive
              ? isPointerCompatTarget || outsidePointerFocusable === null
              : Date.now() < outsidePointerSuppressUntil && isPointerCompatTarget
          ) {
            return
          }
          const isInsideTarget = options.isInside
            ? options.isInside(target)
            : isInsideOverlayLayer(ctx.layerEntry, target)
          if (isInsideTarget) {
            return
          }
          const triggerEl = untrack(ctx.triggerElement)
          if (triggerEl && triggerEl.contains(target)) {
            return
          }
          dismissedByFocusOut = true
          const details = createOverlayChangeEventDetails(REASONS.focusOut, event, triggerEl)
          ctx.setOpen(false, details)
          if (details.isCanceled) {
            dismissedByFocusOut = false
          }
        },
        true,
      )

      return () => {
        clearOutsidePointerGesture()
        imeGuard.dispose()
        releaseKeyDown()
        releaseGestureKeyDown()
        releasePointerDown()
        releasePointerMove()
        releasePointerUp()
        releasePointerCancel()
        releaseClickCapture?.()
        releaseClick?.()
        releaseFocusIn()
        outsidePress.dispose()
      }
    },
  )

  const insideMenu = Boolean(useMenuPositionerContext(true))
  const handleKeyDown = (event: KeyboardEvent): void => {
    if (
      COMPOSITE_KEYS.has(event.key) &&
      (insideMenu || untrack(el)?.closest('[data-base-ui-composite-root]'))
    ) {
      event.stopPropagation()
    }
    if (event.key === 'Tab' && untrack(ctx.shouldTrapFocus)) {
      const node = untrack(el)
      if (node) {
        containFocusInContainer(event, node)
      }
    }
  }

  return {
    el,
    setEl,
    fallbackId,
    handleKeyDown,
  }
}
