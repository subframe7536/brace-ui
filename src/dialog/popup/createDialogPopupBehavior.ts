import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { COMPOSITE_KEYS } from '../../internals/composite'
import { createElementSetterRef } from '../../internals/element-ref'
import { attachEventListener } from '../../internals/event-listener'
import {
  createImeEscapeGuard,
  createOverlayChangeEventDetails,
} from '../../internals/overlay/dismissal'
import { getActiveElement, isHTMLElement } from '../../internals/overlay/dom'
import {
  containFocusInContainer,
  focusContent,
  focusTrigger,
  focusWithoutScrolling,
  getLastInteractionType,
  resolveOverlayFocusTarget,
} from '../../internals/overlay/focus'
import { createOutsidePressHandlers } from '../../internals/overlay/outside-press'
import type { OutsidePressMode } from '../../internals/overlay/outside-press'
import { isInsideOverlayLayer, isTopOverlay } from '../../internals/overlay/overlay-stack'
import { REASONS } from '../../internals/reasons'
import { useMenuPositionerContext } from '../../menu/positioner/MenuPositionerContext'
import type { DialogContextValue } from '../root/DialogRootContext'

import type { FocusTarget } from './DialogPopup'

export interface CreateDialogPopupBehaviorOptions {
  ctx: DialogContextValue<any>
  id: Accessor<string | JSX.RemoveAttribute>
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
  handleKeyDown: (event: KeyboardEvent) => void
}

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
    }
    setElSignal(node)
  }

  createEffect(options.id, (id) => {
    if (typeof id === 'string' && id) {
      ctx.setPopupId(id)
    }
  })

  // Focus management: focus target on open and restore trigger / previously focused element on close.
  let previouslyFocused: HTMLElement | undefined
  let dismissedByPointerDownOutside = false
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
      dismissedByEscape = false
      const doc = node.ownerDocument
      const activeEl = getActiveElement(doc)
      previouslyFocused = isHTMLElement(activeEl) ? activeEl : undefined

      const openReason = ctx.openReason ? untrack(ctx.openReason) : undefined
      const openEvent = ctx.openEvent ? untrack(ctx.openEvent) : undefined
      const openInteraction = getLastInteractionType(doc, openReason ?? null, openEvent)
      const initAction = resolveOverlayFocusTarget(untrack(options.initialFocus), openInteraction)
      if (initAction.type === 'element') {
        focusWithoutScrolling(initAction.element)
      } else if (initAction.type === 'default') {
        if (openInteraction === 'touch' || options.defaultInitialFocus === 'popup') {
          focusWithoutScrolling(node)
        } else {
          focusContent(node)
        }
      }

      return () => {
        clearOutsidePressFocusTimer()
        const wasPointerDownOutside = dismissedByPointerDownOutside
        const wasEscape = dismissedByEscape
        const wasFocusOut = dismissedByFocusOut
        dismissedByPointerDownOutside = false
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
        const closeInteraction = getLastInteractionType(doc, closeReason ?? null, closeEvent)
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

  const [outsideDismissTick, setOutsideDismissTick] = createSignal(0)
  createEffect(outsideDismissTick, (tick) => {
    if (tick > 0 && untrack(ctx.open)) {
      dismissedByPointerDownOutside = false
    }
  })

  // Escape key & outside-press dismissal
  createEffect(
    () => ({ isOpen: ctx.open(), node: el() }),
    ({ isOpen, node }) => {
      if (!isOpen || !node) {
        return
      }
      const doc = node.ownerDocument

      const imeGuard = createImeEscapeGuard(doc)
      const releaseKeyDown = attachEventListener(doc, 'keydown', (event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || imeGuard.isImeEscape(event)) {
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
        }
        if (!details.isCanceled && !details.isPropagationAllowed) {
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
          const details = createOverlayChangeEventDetails(
            REASONS.outsidePress,
            event,
            untrack(ctx.triggerElement),
          )
          ctx.setOpen(false, details)
          if (details.isCanceled) {
            dismissedByPointerDownOutside = false
            return
          }
          if (dismissedByPointerDownOutside) {
            setOutsideDismissTick((n) => n + 1)
          }
        },
      })

      let outsidePointerGestureActive = false
      let outsidePointerGestureTimer: number | undefined
      const clearOutsidePointerGesture = () => {
        outsidePointerGestureActive = false
        if (outsidePointerGestureTimer !== undefined) {
          clearTimeout(outsidePointerGestureTimer)
          outsidePointerGestureTimer = undefined
        }
      }

      const releasePointerDown = attachEventListener(
        doc,
        'pointerdown',
        (event) => {
          const target = event.target
          const isInsideTarget =
            target instanceof Node &&
            (options.isInside
              ? options.isInside(target)
              : isInsideOverlayLayer(ctx.layerEntry, target))
          if (!isInsideTarget) {
            outsidePointerGestureActive = true
            if (outsidePointerGestureTimer !== undefined) {
              clearTimeout(outsidePointerGestureTimer)
            }
            const win = doc.defaultView ?? window
            outsidePointerGestureTimer = win.setTimeout(() => {
              outsidePointerGestureActive = false
              outsidePointerGestureTimer = undefined
            }, 0)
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
          clearOutsidePointerGesture()
        },
        true,
      )
      const releasePointerCancel = attachEventListener(
        doc,
        'pointercancel',
        (event) => {
          outsidePress.pointercancel(event)
          clearOutsidePointerGesture()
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
            outsidePointerGestureActive ||
            untrack(ctx.nestedOpenDialogCount) > 0 ||
            !isTopOverlay(ctx.layerEntry)
          ) {
            return
          }
          if (options.isOutsidePressEnabled && !options.isOutsidePressEnabled()) {
            return
          }
          const target = event.target
          if (!(target instanceof Node)) {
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
    handleKeyDown,
  }
}
