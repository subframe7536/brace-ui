import type { JSX } from '@solidjs/web'
import { Show, createEffect, createSignal, flush, omit, untrack } from 'solid-js'

import { stopToolbarNavigation } from '../../internals/composite'
import { createElementSetterRef } from '../../internals/element-ref'
import { composeHandlers } from '../../internals/events'
import { createOverlayDismissal } from '../../internals/overlay/dismissal'
import {
  containsComposed,
  getActiveElement,
  getEventTarget,
  isHTMLElement,
  isNode,
} from '../../internals/overlay/dom'
import {
  containFocusInContainer,
  focusContent,
  attachPopupFocusRestoration,
  focusTrigger,
  focusWithoutScrolling,
  getClosestFocusableElement,
  getLastInteractionType,
  resolveOverlayFocusTarget,
} from '../../internals/overlay/focus'
import type { OverlayFocusTarget, ResolvedFocusAction } from '../../internals/overlay/focus'
import {
  FocusGuard,
  createTriggerFocusGuards,
  focusEdgeTabbable,
  isOutsideFocusEvent,
} from '../../internals/overlay/focus-guards'
import { isInsideOverlayLayer, pushOverlayLayer } from '../../internals/overlay/overlay-stack'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { TransitionStatus } from '../../internals/transition-status'
import type { Align, BaseUIComponentProps, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import { usePopoverPortalContext } from '../portal/PopoverPortalContext'
import { usePopoverPositionerContext } from '../positioner/PopoverPositionerContext'
import { usePopoverContext } from '../root/PopoverRootContext'
import type {
  PopoverInstantType,
  PopoverRootChangeEventDetails,
  PopoverRootChangeEventReason,
} from '../root/PopoverRootContext'

export type PopoverFocusTarget = OverlayFocusTarget

export interface PopoverPopupState extends Record<string, unknown> {
  /**
   * Whether the popover is currently open.
   */
  open: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether transitions should be skipped.
   */
  instant: PopoverInstantType
}

export interface PopoverPopupProps extends BaseUIComponentProps<'div', PopoverPopupState> {
  /**
   * Determines the element to focus when the popover is opened.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (first tabbable element or popup).
   * - `HTMLElement` or getter: Move focus to the specified element.
   */
  initialFocus?: PopoverFocusTarget
  /**
   * Determines the element to focus when the popover is closed.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `HTMLElement` or getter: Move focus to the specified element.
   */
  finalFocus?: PopoverFocusTarget
}

/**
 * A container for the popover contents.
 * Renders a `<div>` element.
 */
export function PopoverPopup(props: PopoverPopupProps): JSX.Element {
  const ctx = usePopoverContext()
  const portalCtx = usePopoverPortalContext(true)
  const positioner = usePopoverPositionerContext()
  const [el, setEl] = createSignal<HTMLElement>()

  const generatedId = createId(undefined, 'popover-popup')
  const defaultPopupId = untrack(ctx.popupId) ?? untrack(generatedId)
  const fallbackId = () => props.id ?? defaultPopupId

  registerRenderedId({
    element: el,
    fallbackId,
    render: () => props.render,
    getCurrentId: ctx.popupId,
    setCurrentId: ctx.setPopupId,
  })

  const transitionRef = ctx.transition.createElementRef()
  const popupRef = createElementSetterRef(ctx.setPopupElement)

  // Expose --popup-width and --popup-height CSS variables when mounted.
  // Use offsetWidth/offsetHeight so CSS transforms (e.g. data-starting-style scale)
  // do not shrink the measured layout dimensions.
  createEffect(
    () => ({ node: el(), mounted: ctx.mounted() }),
    ({ node, mounted }) => {
      if (!node || !mounted) {
        return
      }
      node.style.setProperty('--popup-width', `${node.offsetWidth}px`)
      node.style.setProperty('--popup-height', `${node.offsetHeight}px`)
    },
  )

  // Register on the overlay stack before focus management runs so nested
  // popups inside a non-modal parent dialog are already on top when focus moves.
  createEffect(
    () => {
      if (!ctx.open()) {
        return null
      }
      const node = el()
      const portalDoc = portalCtx?.portalDocument?.()
      const triggerDoc = ctx.triggerElement()?.ownerDocument
      if (!node) {
        return null
      }
      return node.isConnected ? node.ownerDocument : (portalDoc ?? triggerDoc ?? node.ownerDocument)
    },
    (ownerDoc) => {
      if (!ownerDoc) {
        return
      }
      return untrack(() => pushOverlayLayer(ctx.layerEntry))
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

  // Focus management (skipped when opened via hover).
  let previouslyFocused: HTMLElement | undefined
  let lastInitialFocusDoc: Document | undefined
  let reapplyInitialFocus: (() => void) | undefined

  createEffect(
    () => ({
      isOpen: ctx.open(),
      node: el(),
      portalDoc: portalCtx?.portalDocument?.(),
      triggerDoc: ctx.triggerElement()?.ownerDocument,
    }),
    ({ isOpen, node }) => {
      if (!isOpen || !node || !reapplyInitialFocus) {
        return
      }
      const syncFocusDoc = () => {
        if (
          untrack(ctx.open) &&
          untrack(el) === node &&
          node.isConnected &&
          reapplyInitialFocus &&
          lastInitialFocusDoc !== node.ownerDocument
        ) {
          lastInitialFocusDoc = node.ownerDocument
          reapplyInitialFocus()
        }
      }
      syncFocusDoc()
      queueMicrotask(syncFocusDoc)
    },
  )
  let dismissedToOutsideFocusable = false
  let dismissedByOutsidePress = false
  let dismissedOutsideTarget: EventTarget | null = null
  let outsidePressFocusTimer: number | undefined
  const clearOutsidePressFocusTimer = () => {
    if (outsidePressFocusTimer !== undefined) {
      clearTimeout(outsidePressFocusTimer)
      outsidePressFocusTimer = undefined
    }
  }
  createEffect(
    () => ({ isOpen: ctx.open(), node: el(), reason: ctx.openReason() }),
    ({ isOpen, node, reason }) => {
      if (!isOpen || !node || reason === REASONS.triggerHover) {
        return
      }
      clearOutsidePressFocusTimer()
      dismissedToOutsideFocusable = false
      dismissedByOutsidePress = false
      dismissedOutsideTarget = null
      const doc = node.ownerDocument
      const activeEl = getActiveElement(doc)
      previouslyFocused = isHTMLElement(activeEl) ? activeEl : undefined

      const openInteraction = ctx.resolveInteractionType
        ? ctx.resolveInteractionType(true)
        : getLastInteractionType(doc, reason ?? null)
      let resolvedInitAction: ResolvedFocusAction | undefined
      const applyInitialFocus = () => {
        resolvedInitAction ??= resolveOverlayFocusTarget(
          untrack(() => props.initialFocus),
          openInteraction,
        )
        if (resolvedInitAction.type === 'element') {
          focusWithoutScrolling(resolvedInitAction.element)
        } else if (resolvedInitAction.type === 'default') {
          if (openInteraction === 'touch') {
            focusWithoutScrolling(node)
          } else {
            focusContent(node)
          }
        }
      }
      reapplyInitialFocus = applyInitialFocus
      if (node.isConnected) {
        lastInitialFocusDoc = node.ownerDocument
        applyInitialFocus()
      } else {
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
        lastInitialFocusDoc = undefined
        reapplyInitialFocus = undefined
        clearOutsidePressFocusTimer()
        const skipRestoreForOutsideTarget = dismissedToOutsideFocusable
        const wasOutsidePress = dismissedByOutsidePress
        const outsideTarget = dismissedOutsideTarget
        dismissedToOutsideFocusable = false
        dismissedByOutsidePress = false
        dismissedOutsideTarget = null
        const closeInteraction = ctx.resolveInteractionType
          ? ctx.resolveInteractionType(false)
          : getLastInteractionType(doc, untrack(ctx.openReason) ?? null)
        const finalAction = resolveOverlayFocusTarget(props.finalFocus, closeInteraction)
        if (finalAction.type === 'none') {
          return
        }
        const schedulePostPointerFocus = (restore: () => void, onlyIfBodyFocused: boolean) => {
          if (!wasOutsidePress) {
            return
          }
          const win = doc.defaultView ?? window
          outsidePressFocusTimer = win.setTimeout(() => {
            outsidePressFocusTimer = undefined
            if (untrack(ctx.open)) {
              return
            }
            const current = getActiveElement(doc)
            if (onlyIfBodyFocused && current && current !== doc.body) {
              return
            }
            restore()
          }, 0)
        }
        if (finalAction.type === 'element') {
          const resolvedFinal = finalAction.element
          focusWithoutScrolling(resolvedFinal)
          const outsideFocusable = getClosestFocusableElement(outsideTarget)
          schedulePostPointerFocus(() => {
            if (!resolvedFinal.isConnected) {
              return
            }
            const current = getActiveElement(doc)
            if (current === resolvedFinal) {
              return
            }
            // Only re-apply explicit finalFocus if focus fell back to body/null or stayed on the
            // resolved outside focusable target pressed to dismiss; do not steal focus from a later
            // interaction (including another element inside a clicked ancestor container).
            const isBodyOrNull = !current || current === doc.body
            const isDismissedOutsideFocusable =
              outsideFocusable !== null && current === outsideFocusable
            if (isBodyOrNull || isDismissedOutsideFocusable) {
              focusWithoutScrolling(resolvedFinal)
            }
          }, false)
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
          }, true)
          return
        }
        if (previouslyFocused && previouslyFocused.isConnected) {
          const fallback = previouslyFocused
          focusWithoutScrolling(fallback)
          schedulePostPointerFocus(() => {
            if (fallback.isConnected) {
              focusWithoutScrolling(fallback)
            }
          }, true)
        }
      }
    },
  )

  // Escape key & outside-press dismissal.
  createOverlayDismissal<PopoverRootChangeEventReason, PopoverRootChangeEventDetails>({
    open: ctx.open,
    enabled: () => Boolean(el()),
    layerEntry: ctx.layerEntry,
    pressEvent: () => ({
      mouse: ctx.modal() === 'trap-focus' ? 'sloppy' : 'intentional',
      touch: 'sloppy',
    }),
    // If another trigger is pressed, don't close the popup; that trigger switches it instead.
    isInside: (target) =>
      isInsideOverlayLayer(ctx.layerEntry, target) || ctx.isInsideAnyTrigger(target),
    createDetails: (reason, event) =>
      ctx.createEventDetails(reason, event, untrack(ctx.triggerElement)),
    onDismiss: (reason, event, details) => {
      const isOutsidePress = reason === REASONS.outsidePress && !event.defaultPrevented
      dismissedByOutsidePress = isOutsidePress
      dismissedOutsideTarget = isOutsidePress ? getEventTarget(event) : null
      dismissedToOutsideFocusable =
        isOutsidePress && getClosestFocusableElement(dismissedOutsideTarget) !== null
      ctx.setOpen(false, details)
      if (details.isCanceled) {
        dismissedByOutsidePress = false
        dismissedToOutsideFocusable = false
        dismissedOutsideTarget = null
        return
      }
      flush()
      if (untrack(ctx.open)) {
        dismissedByOutsidePress = false
        dismissedToOutsideFocusable = false
        dismissedOutsideTarget = null
      }
    },
  })

  const state: PopoverPopupState = {
    get open() {
      return ctx.open()
    },
    get side() {
      return positioner.side()
    },
    get align() {
      return positioner.align()
    },
    get transitionStatus() {
      return ctx.transitionStatus()
    },
    get instant() {
      return ctx.instantType()
    },
  }

  const rest = omit(
    props,
    'id',
    'initialFocus',
    'finalFocus',
    'ref',
    'onKeyDown',
    'onMouseEnter',
    'onMouseLeave',
  )

  const trapsFocus = ctx.trapsFocus
  // A hover-opened popover leaves focus alone, so it renders no guards.
  const hasFocusGuards = (): boolean => ctx.open() && ctx.openReason() !== REASONS.triggerHover

  // A popover opened without a trigger interaction (e.g. `defaultOpen`) has no `triggerElement`
  // yet; the trigger that reflects the open state points at this popup with `aria-controls`.
  const resolveTrigger = (): HTMLElement | undefined => {
    const fromContext = untrack(ctx.triggerElement)
    if (fromContext) {
      return fromContext
    }
    const popup = untrack(el)
    const id = popup?.id
    if (!popup || !id) {
      return undefined
    }
    const match = popup.ownerDocument.querySelector(`[aria-controls="${CSS.escape(id)}"]`)
    return isHTMLElement(match) ? match : undefined
  }

  const triggerGuards = createTriggerFocusGuards({
    triggerElement: resolveTrigger,
    positionerElement: ctx.positionerElement,
    close(event, guard) {
      ctx.setOpen(false, ctx.createEventDetails(REASONS.focusOut, event, guard))
    },
    focusPopupStart() {
      focusEdgeTabbable(untrack(el), 1)
    },
  })

  function handleStartGuardFocus(event: FocusEvent): void {
    const popup = untrack(el)
    if (untrack(trapsFocus)) {
      focusEdgeTabbable(popup, -1)
    } else if (popup && !isOutsideFocusEvent(event, popup)) {
      // Shift+Tab from the start of the popup returns to the trigger.
      resolveTrigger()?.focus()
    } else {
      focusEdgeTabbable(popup, 1)
    }
  }

  function handleEndGuardFocus(event: FocusEvent): void {
    const popup = untrack(el)
    if (untrack(trapsFocus)) {
      focusEdgeTabbable(popup, 1)
    } else if (popup && !isOutsideFocusEvent(event, popup)) {
      // Tab past the end of the popup continues after the trigger, as if it followed it.
      triggerGuards.closeAndFocus(event, 1, resolveTrigger())
    } else {
      focusEdgeTabbable(popup, -1)
    }
  }

  return (
    <>
      <Show when={hasFocusGuards()}>
        <FocusGuard type="inside" onFocus={handleStartGuardFocus} />
      </Show>
      <Render
        defaultTag="div"
        state={state}
        id={fallbackId()}
        role="dialog"
        hidden={!ctx.mounted() ? true : undefined}
        aria-labelledby={ctx.titleId()}
        aria-describedby={ctx.descriptionId()}
        tabindex={-1}
        {...ctx.transition.dataAttrs}
        data-side={positioner.side()}
        data-align={positioner.align()}
        data-instant={ctx.instantType()}
        {...rest}
        ref={[props.ref, transitionRef, popupRef, (node) => setEl(node)]}
        onKeyDown={composeHandlers(props.onKeyDown, (event) => {
          stopToolbarNavigation(event)
          if (event.key === 'Tab' && untrack(trapsFocus)) {
            const node = el()
            if (node) {
              containFocusInContainer(event, node)
            }
          }
        })}
        onMouseEnter={composeHandlers(props.onMouseEnter, () => {
          ctx.cancelHoverClose()
        })}
        onMouseLeave={composeHandlers(props.onMouseLeave, (event) => {
          const hoverConfig = untrack(ctx.activeHoverConfig)
          if (!hoverConfig.openOnHover) {
            return
          }
          const triggerEl = untrack(ctx.triggerElement)
          const related = event.relatedTarget
          if (triggerEl && isNode(related) && containsComposed(triggerEl, related)) {
            return
          }
          ctx.scheduleHoverClose(hoverConfig.closeDelay, event)
        })}
      />
      <Show when={hasFocusGuards()}>
        <FocusGuard type="inside" onFocus={handleEndGuardFocus} />
      </Show>
    </>
  )
}

export namespace PopoverPopup {
  export type Props = PopoverPopupProps
  export type State = PopoverPopupState
}
