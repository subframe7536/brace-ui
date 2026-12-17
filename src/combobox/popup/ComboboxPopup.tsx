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
import { isInsideOverlayLayer } from '../../internals/overlay/overlay-stack'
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
  initialFocus?:
    | boolean
    | HTMLElement
    | (() => HTMLElement | null | undefined)
    | ((interactionType: string) => HTMLElement | null | boolean | void)
    | undefined
  /**
   * Determines the element to focus when the popup is closed.
   */
  finalFocus?:
    | boolean
    | HTMLElement
    | (() => HTMLElement | null | undefined)
    | ((interactionType: string) => HTMLElement | null | boolean | void)
    | undefined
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

  createEffect(
    () => ({ node: el(), inputEl: ctx.inputElement() }),
    ({ node, inputEl }) => {
      if (node && inputEl && node.contains(inputEl)) {
        ctx.setInputInsidePopup(true)
      }
    },
  )

  const transitionRef = ctx.transition.createElementRef()
  const popupRef = createElementSetterRef(ctx.setPopupElement, ctx.popupElement)

  let canAutoFocusNestedInput = false
  let pendingNestedInputFocus = false
  let lastNestedInput: HTMLInputElement | undefined

  const getNestedInput = (node: HTMLElement): HTMLElement | null => {
    const inputEl = untrack(ctx.inputElement)
    if (inputEl && node.contains(inputEl)) {
      return inputEl
    }
    return node.querySelector<HTMLElement>('[role="combobox"]')
  }

  // Focus input/initialFocus when opened and restore finalFocus when closed
  createEffect(
    () => ({ isOpen: ctx.open(), node: el() }),
    ({ isOpen, node }) => {
      if (!isOpen || !node) {
        canAutoFocusNestedInput = false
        pendingNestedInputFocus = false
        lastNestedInput = undefined
        return
      }
      canAutoFocusNestedInput = false
      pendingNestedInputFocus = false
      lastNestedInput = undefined

      const initialFocus = props.initialFocus
      if (initialFocus !== false) {
        if (typeof initialFocus === 'function') {
          const target = initialFocus('pointer')
          if (target instanceof HTMLElement) {
            target.focus({ preventScroll: true })
          } else if (target === true) {
            canAutoFocusNestedInput = true
            const nested = getNestedInput(node)
            if (nested) {
              nested.focus({ preventScroll: true })
              if (nested instanceof HTMLInputElement) {
                lastNestedInput = nested
              }
            } else {
              pendingNestedInputFocus = true
            }
          }
        } else if (initialFocus instanceof HTMLElement) {
          initialFocus.focus({ preventScroll: true })
        } else {
          canAutoFocusNestedInput = true
          const nested = getNestedInput(node)
          if (nested) {
            nested.focus({ preventScroll: true })
            if (nested instanceof HTMLInputElement) {
              lastNestedInput = nested
            }
          } else {
            pendingNestedInputFocus = true
          }
        }
      }
      return () => {
        canAutoFocusNestedInput = false
        pendingNestedInputFocus = false
        lastNestedInput = undefined
        const finalFocus = props.finalFocus
        if (finalFocus === false) {
          return
        }
        if (typeof finalFocus === 'function') {
          const target = finalFocus('pointer')
          if (target instanceof HTMLElement) {
            target.focus({ preventScroll: true })
          }
        } else if (finalFocus instanceof HTMLElement) {
          finalFocus.focus({ preventScroll: true })
        }
      }
    },
  )

  // Focus nested input when it mounts deferred after open or remounts while open
  createEffect(
    () => ({ isOpen: ctx.open(), node: el(), inputEl: ctx.inputElement() }),
    ({ isOpen, node, inputEl }) => {
      if (!isOpen || !node || !inputEl || !node.contains(inputEl)) {
        return
      }
      const doc = node.ownerDocument
      const docActive = doc?.activeElement
      const triggerEl = untrack(ctx.triggerElement)
      const isFocusedInRoot = (target: HTMLElement | null | undefined): boolean => {
        if (!target) {
          return false
        }
        const root = target.getRootNode()
        const localActive =
          root instanceof Document || root instanceof ShadowRoot ? root.activeElement : docActive
        return localActive === target
      }
      const canStealFocus =
        !docActive ||
        docActive === doc.body ||
        docActive === doc.documentElement ||
        isFocusedInRoot(node) ||
        isFocusedInRoot(triggerEl)

      if (pendingNestedInputFocus) {
        pendingNestedInputFocus = false
        lastNestedInput = inputEl
        if (canStealFocus) {
          inputEl.focus({ preventScroll: true })
        }
        return
      }
      if (canAutoFocusNestedInput && lastNestedInput && lastNestedInput !== inputEl) {
        if (canStealFocus) {
          inputEl.focus({ preventScroll: true })
        }
      }
      lastNestedInput = inputEl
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
    onDismiss(_reason, _event, details) {
      ctx.setOpen(false, details)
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
