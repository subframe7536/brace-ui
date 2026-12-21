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
import { getActiveElement, getEventTarget, isNode } from '../../internals/overlay/dom'
import {
  focusTrigger,
  focusWithoutScrolling,
  getClosestFocusableElement,
  getLastInteractionType,
  resolveOverlayFocusTarget,
} from '../../internals/overlay/focus'
import type { InteractionType, OverlayFocusTarget } from '../../internals/overlay/focus'
import { isInsideOverlayLayer, pushOverlayLayer } from '../../internals/overlay/overlay-stack'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { TransitionStatus } from '../../internals/transition-status'
import type { Align, BaseUIComponentProps, Side } from '../../internals/types'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import { getComboboxPopupId } from '../root/utils'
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

  const fallbackId = () => {
    if (props.id !== undefined) {
      return props.id
    }
    const rootId = ctx.id()
    return getComboboxPopupId(rootId) ?? `${rootId}-popup`
  }

  registerRenderedId({
    element: el,
    fallbackId,
    render: () => props.render,
    getCurrentId: ctx.popupId,
    setCurrentId: ctx.setPopupId,
  })

  const transitionRef = ctx.transition.createElementRef()
  const popupRef = createElementSetterRef(ctx.setPopupElement, ctx.popupElement)

  // Register on the overlay stack before focus management runs so nested
  // comboboxes inside a non-modal parent dialog are already on top when focus moves.
  createEffect(
    () => {
      if (!ctx.open() || ctx.inline()) {
        return null
      }
      const node = el()
      const ownerDocProp = ctx.layerEntry.ownerDocument
      const entryDoc = typeof ownerDocProp === 'function' ? ownerDocProp() : ownerDocProp
      if (!node) {
        return null
      }
      return entryDoc ?? node.ownerDocument
    },
    (ownerDoc) => {
      if (!ownerDoc) {
        return
      }
      return untrack(() => pushOverlayLayer(ctx.layerEntry))
    },
  )

  // Single focus owner for open/close and deferred/remounted nested inputs.
  let pendingNestedInputInteraction: InteractionType | undefined
  let lastNestedInput: HTMLInputElement | undefined
  let nestedInputHadFocus = false
  let dismissedToOutsideFocusable = false
  let lastDismissReason: string | undefined

  const onPopupFocusIn = (event: FocusEvent) => {
    const target = getEventTarget(event)
    if (lastNestedInput && target === lastNestedInput) {
      nestedInputHadFocus = true
    } else {
      nestedInputHadFocus = false
    }
  }

  createEffect(
    () => ({ isOpen: ctx.open(), node: el() }),
    ({ isOpen, node }) => {
      if (!isOpen || !node) {
        return
      }
      node.addEventListener('focusin', onPopupFocusIn, true)
      return () => {
        node.removeEventListener('focusin', onPopupFocusIn, true)
      }
    },
  )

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
        const triggerEl = untrack(ctx.triggerElement)
        const getRootActive = (target: Element | null | undefined): Element | null => {
          if (!target) {
            return activeEl
          }
          const root = target.getRootNode()
          if (root && 'activeElement' in root) {
            return (root as { activeElement?: Element | null }).activeElement ?? null
          }
          return activeEl
        }
        const nodeActive = getRootActive(node)
        const triggerActive = getRootActive(triggerEl)
        const focusIsInsideOrFallback =
          !activeEl ||
          activeEl === ownerDoc.body ||
          activeEl === ownerDoc.documentElement ||
          node.contains(activeEl) ||
          Boolean(nodeActive && node.contains(nodeActive))
        const focusIsInsideOrTrigger =
          focusIsInsideOrFallback ||
          Boolean(activeEl && triggerEl && triggerEl.contains(activeEl)) ||
          Boolean(triggerActive && triggerEl && triggerEl.contains(triggerActive))
        if (pendingNestedInputInteraction !== undefined) {
          const interaction = pendingNestedInputInteraction
          pendingNestedInputInteraction = undefined
          lastNestedInput = inputEl
          if (focusIsInsideOrTrigger) {
            if (interaction === 'touch') {
              nestedInputHadFocus = false
              focusWithoutScrolling(node)
            } else {
              nestedInputHadFocus = true
              focusWithoutScrolling(inputEl)
            }
          }
        } else if (lastNestedInput && lastNestedInput !== inputEl) {
          const retiringHadFocus =
            activeEl === lastNestedInput ||
            nodeActive === lastNestedInput ||
            (nestedInputHadFocus &&
              (!activeEl || activeEl === ownerDoc.body || activeEl === ownerDoc.documentElement))
          lastNestedInput = inputEl
          if (
            retiringHadFocus &&
            focusIsInsideOrFallback &&
            activeEl !== node &&
            nodeActive !== node
          ) {
            nestedInputHadFocus = true
            focusWithoutScrolling(inputEl)
          } else {
            nestedInputHadFocus = activeEl === inputEl || nodeActive === inputEl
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
        pendingNestedInputInteraction = undefined
        lastNestedInput = undefined
        nestedInputHadFocus = false
        return
      }
      pendingNestedInputInteraction = undefined
      lastNestedInput = undefined
      nestedInputHadFocus = false
      dismissedToOutsideFocusable = false
      lastDismissReason = undefined

      const doc = node.ownerDocument
      const openInteraction = ctx.resolveInteractionType
        ? ctx.resolveInteractionType(true)
        : getLastInteractionType(doc)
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
            if (inputEl && node.contains(inputEl)) {
              lastNestedInput = inputEl
            }
            nestedInputHadFocus = false
            focusWithoutScrolling(node)
          } else if (inputEl && node.contains(inputEl)) {
            lastNestedInput = inputEl
            nestedInputHadFocus = true
            if (getActiveElement(doc) !== inputEl) {
              focusWithoutScrolling(inputEl)
            }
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
        nestedInputHadFocus = false
        const skipRestoreForOutsideTarget = dismissedToOutsideFocusable
        const closeReason = lastDismissReason
        dismissedToOutsideFocusable = false
        lastDismissReason = undefined

        const closeInteraction = ctx.resolveInteractionType
          ? ctx.resolveInteractionType(false)
          : getLastInteractionType(doc, closeReason ?? null)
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
      Boolean(isNode(target) && untrack(ctx.clearElement)?.contains(target)) ||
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
      return ctx.instantType()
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
        id={fallbackId()}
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
