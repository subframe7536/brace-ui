import type { JSX } from '@solidjs/web'
import {
  Show,
  createContext,
  createEffect,
  createMemo,
  createSignal,
  omit,
  untrack,
  useContext,
} from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { createOverlayDismissal } from '../../internals/overlay/dismissal'
import { getActiveElement, getEventTarget } from '../../internals/overlay/dom'
import {
  focusTrigger,
  focusWithoutScrolling,
  getClosestFocusableElement,
  getLastInteractionType,
  resolveOverlayFocusTarget,
} from '../../internals/overlay/focus'
import type { InteractionType, OverlayFocusTarget } from '../../internals/overlay/focus'
import { isInsideOverlayLayer } from '../../internals/overlay/overlay-stack'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import type { Align, BaseUIComponentProps, Side } from '../../internals/types'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import { ComboboxInternalDismissButton } from '../utils/ComboboxInternalDismissButton'
import { useListEmpty } from '../utils/parts'

export interface ComboboxPopupState extends Record<string, unknown> {
  /**
   * Whether the popup is currently open.
   */
  open: boolean
  /**
   * Indicates which side the popup is positioned relative to the trigger.
   */
  side: Side
  /**
   * Indicates how the popup is aligned relative to the specified side.
   */
  align: Align
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether the items list is empty.
   */
  empty: boolean
  /**
   * Whether CSS transitions should be disabled.
   */
  instant: 'click' | 'dismiss' | undefined
}

export interface ComboboxPopupProps extends BaseUIComponentProps<'div', ComboboxPopupState> {
  /**
   * Determines the element to focus when the popup is opened.
   */
  initialFocus?: OverlayFocusTarget
  /**
   * Determines the element to focus when the popup is closed.
   */
  finalFocus?: OverlayFocusTarget
}

/**
 * A container for the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */

const ComboboxPopupPresenceContext = createContext(false)

export function useComboboxPopupPresence(): boolean {
  return useContext(ComboboxPopupPresenceContext)
}

export function ComboboxPopup(props: ComboboxPopupProps): JSX.Element {
  const ctx = useComboboxRootContext()
  const [el, setEl] = createSignal<HTMLElement>()
  const empty = createMemo(() => useListEmpty())

  createEffect(
    () => props.id,
    (id) => {
      if (typeof id === 'string' && id) {
        ctx.setPopupId(id)
      }
    },
  )

  const transitionRef = ctx.transition.createElementRef()
  const popupRef = createElementSetterRef(ctx.setPopupElement, ctx.popupElement)

  // Single focus owner for open/close and deferred/remounted nested inputs.
  let pendingNestedInputInteraction: InteractionType | undefined
  let lastNestedInput: HTMLInputElement | undefined
  let dismissedToOutsideFocusable = false
  let lastDismissReason: string | undefined

  createEffect(
    () => ({ isOpen: ctx.open(), node: el(), inputEl: ctx.inputElement() }),
    ({ isOpen, node, inputEl }) => {
      if (node && inputEl && node.contains(inputEl)) {
        ctx.setInputInsidePopup(true)
        if (!isOpen) {
          return
        }
        const ownerDoc = node.ownerDocument
        const activeEl = getActiveElement(ownerDoc)
        const focusIsInsideOrFallback =
          !activeEl || activeEl === ownerDoc.body || node.contains(activeEl)
        if (pendingNestedInputInteraction !== undefined) {
          const interaction = pendingNestedInputInteraction
          pendingNestedInputInteraction = undefined
          lastNestedInput = inputEl
          if (focusIsInsideOrFallback) {
            if (interaction === 'touch') {
              focusWithoutScrolling(node)
            } else {
              focusWithoutScrolling(inputEl)
            }
          }
        } else if (lastNestedInput && lastNestedInput !== inputEl) {
          const retiringHadFocus =
            !lastNestedInput.isConnected ||
            activeEl === lastNestedInput ||
            activeEl === node ||
            activeEl === ownerDoc.body
          lastNestedInput = inputEl
          if (retiringHadFocus && focusIsInsideOrFallback) {
            focusWithoutScrolling(inputEl)
          }
        }
      }
    },
  )

  // Focus input/initialFocus once when opened and restore finalFocus once when closed.
  createEffect(
    () => ({ isOpen: ctx.open(), node: el() }),
    ({ isOpen, node }) => {
      if (!isOpen || !node) {
        return
      }
      pendingNestedInputInteraction = undefined
      lastNestedInput = undefined
      dismissedToOutsideFocusable = false
      lastDismissReason = undefined

      const doc = node.ownerDocument
      const openInteraction = getLastInteractionType(doc)
      const inputEl = untrack(ctx.inputElement)
      const isNestedInput = Boolean(
        untrack(ctx.inputInsidePopup) || (inputEl && node.contains(inputEl)),
      )
      const initAction = resolveOverlayFocusTarget(
        untrack(() => props.initialFocus),
        openInteraction,
      )
      if (initAction.type === 'element') {
        focusWithoutScrolling(initAction.element)
      } else if (initAction.type === 'default') {
        if (isNestedInput) {
          if (openInteraction === 'touch') {
            focusWithoutScrolling(node)
          } else if (inputEl && node.contains(inputEl)) {
            lastNestedInput = inputEl
            focusWithoutScrolling(inputEl)
          } else {
            pendingNestedInputInteraction = openInteraction
            focusWithoutScrolling(node)
          }
        } else if (!inputEl) {
          // A nested input may mount asynchronously right after the popup.
          pendingNestedInputInteraction = openInteraction
        }
      }

      return () => {
        pendingNestedInputInteraction = undefined
        lastNestedInput = undefined
        const skipRestoreForOutsideTarget = dismissedToOutsideFocusable
        const closeReason = lastDismissReason
        dismissedToOutsideFocusable = false
        lastDismissReason = undefined

        const closeInteraction = getLastInteractionType(doc, closeReason)
        const finalAction = resolveOverlayFocusTarget(
          untrack(() => props.finalFocus),
          closeInteraction,
        )
        if (finalAction.type === 'none') {
          return
        }
        if (finalAction.type === 'element') {
          focusWithoutScrolling(finalAction.element)
          return
        }
        if (skipRestoreForOutsideTarget) {
          return
        }
        const trigger = untrack(ctx.triggerElement)
        const currentInput = untrack(ctx.inputElement)
        const ownsFocus = untrack(ctx.inputInsidePopup) || !currentInput
        if (trigger && ownsFocus) {
          focusTrigger(trigger)
        }
      }
    },
  )

  // Escape key and outside-press dismissal
  createOverlayDismissal({
    open: () => ctx.open() && !ctx.inline(),
    enabled: () => Boolean(el()),
    layerEntry: ctx.layerEntry,
    isInside: (target) =>
      isInsideOverlayLayer(ctx.layerEntry, target) ||
      Boolean(target instanceof Node && untrack(ctx.clearElement)?.contains(target)) ||
      ctx.isDismissElement(target),
    createDetails: (reason, event) =>
      createChangeEventDetails(
        reason,
        event as KeyboardEvent | PointerEvent,
        untrack(ctx.triggerElement) ?? untrack(ctx.inputElement),
      ),
    onDismiss(reason, event, details) {
      lastDismissReason = reason
      dismissedToOutsideFocusable =
        reason === REASONS.outsidePress
          ? Boolean(getClosestFocusableElement(getEventTarget(event)))
          : false
      ctx.setOpen(false, details)
      if (details.isCanceled) {
        dismissedToOutsideFocusable = false
        lastDismissReason = undefined
      }
    },
  })

  const state: ComboboxPopupState = {
    get open() {
      return ctx.open()
    },
    get side() {
      return ctx.side()
    },
    get align() {
      return ctx.align()
    },
    get transitionStatus() {
      return ctx.transitionStatus()
    },
    get anchorHidden() {
      return ctx.anchorHidden()
    },
    get empty() {
      return empty()
    },
    get instant() {
      return undefined
    },
  }

  const rest = omit(props, 'id', 'initialFocus', 'finalFocus', 'ref')

  // Mirrors upstream's focus-trapping condition: an input outside the popup, or a modal combobox.
  const showDismissButtons = (): boolean => !ctx.inputInsidePopup() || ctx.modal()

  return (
    <ComboboxPopupPresenceContext value={true}>
      <Render
        defaultTag="div"
        state={state}
        id={props.id ?? ctx.popupId()}
        role={ctx.inputInsidePopup() ? 'dialog' : undefined}
        tabindex={props.tabindex ?? -1}
        {...ctx.transition.dataAttrs}
        data-side={ctx.side()}
        data-align={ctx.align()}
        data-anchor-hidden={ctx.anchorHidden()}
        data-empty={empty()}
        data-instant={ctx.instantType()}
        {...rest}
        ref={[props.ref, transitionRef, popupRef, (node) => setEl(node)]}
      />
      <Show when={showDismissButtons()}>
        <ComboboxInternalDismissButton />
      </Show>
    </ComboboxPopupPresenceContext>
  )
}

export namespace ComboboxPopup {
  export type State = ComboboxPopupState
  export type Props = ComboboxPopupProps
}
