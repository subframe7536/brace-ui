import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { attachEventListener } from '../../internals/event-listener'
import { createOverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import {
  containFocusInContainer,
  focusContent,
  focusTrigger,
  focusWithoutScrolling,
} from '../../internals/overlay/focus'
import { createOutsidePressHandlers } from '../../internals/overlay/outside-press'
import type { OutsidePressMode } from '../../internals/overlay/outside-press'
import { isInsideOverlayLayer, isTopOverlay } from '../../internals/overlay/overlay-stack'
import { REASONS } from '../../internals/reasons'
import type { DialogContextValue } from '../root/DialogRootContext'

import type { FocusTarget } from './DialogPopup'

const COMPOSITE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])

function resolveTarget(target: FocusTarget): HTMLElement | undefined {
  if (typeof target === 'function') {
    return target() ?? undefined
  }
  if (target instanceof HTMLElement) {
    return target
  }
  return undefined
}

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
  createEffect(
    () => ({ isOpen: ctx.open(), node: el() }),
    ({ isOpen, node }) => {
      if (!isOpen || !node) {
        return
      }
      const doc = node.ownerDocument
      previouslyFocused = doc.activeElement instanceof HTMLElement ? doc.activeElement : undefined

      const initFocus = untrack(options.initialFocus)
      if (initFocus !== false) {
        const custom = resolveTarget(initFocus)
        if (custom) {
          focusWithoutScrolling(custom)
        } else if (options.defaultInitialFocus === 'content') {
          focusContent(node)
        } else {
          focusWithoutScrolling(node)
        }
      }

      return () => {
        const finFocus = untrack(options.finalFocus)
        if (finFocus === false) {
          return
        }
        const customFinal = resolveTarget(finFocus)
        if (customFinal) {
          focusWithoutScrolling(customFinal)
          return
        }
        const trigger = untrack(ctx.triggerElement)
        if (trigger && focusTrigger(trigger)) {
          return
        }
        if (previouslyFocused && previouslyFocused.isConnected) {
          focusWithoutScrolling(previouslyFocused)
        }
      }
    },
  )

  // Escape key & outside-press dismissal
  createEffect(
    () => ({ isOpen: ctx.open(), node: el() }),
    ({ isOpen, node }) => {
      if (!isOpen || !node) {
        return
      }
      const doc = node.ownerDocument

      const releaseKeyDown = attachEventListener(doc, 'keydown', (event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || !untrack(ctx.closeOnEscape)) {
          return
        }
        if (!isTopOverlay(ctx.layerEntry)) {
          return
        }
        const details = createOverlayChangeEventDetails(
          REASONS.escapeKey,
          event,
          untrack(ctx.triggerElement),
        )
        ctx.setOpen(false, details)
        if (!details.isCanceled && !details.isPropagationAllowed) {
          event.stopPropagation()
        }
      })

      const outsidePress = createOutsidePressHandlers({
        isEnabled: () =>
          (options.isOutsidePressEnabled ? options.isOutsidePressEnabled() : true) &&
          untrack(ctx.closeOnOutsidePress) &&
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
          ctx.setOpen(
            false,
            createOverlayChangeEventDetails(
              REASONS.outsidePress,
              event,
              untrack(ctx.triggerElement),
            ),
          )
        },
      })

      const releasePointerDown = attachEventListener(
        doc,
        'pointerdown',
        outsidePress.pointerdown,
        true,
      )
      const releasePointerMove = attachEventListener(
        doc,
        'pointermove',
        outsidePress.pointermove,
        true,
      )
      const releasePointerUp = attachEventListener(doc, 'pointerup', outsidePress.pointerup, true)
      const releasePointerCancel = attachEventListener(
        doc,
        'pointercancel',
        outsidePress.pointercancel,
        true,
      )
      const releaseClick = options.attachOutsideClickListener
        ? attachEventListener(doc, 'click', outsidePress.click, false)
        : undefined

      return () => {
        releaseKeyDown()
        releasePointerDown()
        releasePointerMove()
        releasePointerUp()
        releasePointerCancel()
        releaseClick?.()
        outsidePress.dispose()
      }
    },
  )

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (COMPOSITE_KEYS.has(event.key)) {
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
