import type { JSX } from '@solidjs/web'
import { flush, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { VISUALLY_HIDDEN_STYLE } from '../utils'

import {
  containsComposed,
  getActiveElement,
  getComposedElementDescendants,
  isHTMLElement,
  isNode,
} from './dom'
import { getFocusableElements } from './focus'

export const FOCUS_GUARD_ATTR = 'data-base-ui-focus-guard'

function getTabbableIn(container: HTMLElement, dir: 1 | -1): HTMLElement | undefined {
  const list = getFocusableElements(container)
  const len = list.length
  if (len === 0) {
    return undefined
  }

  const active = getActiveElement(container.ownerDocument) as HTMLElement | null
  const index = active ? list.indexOf(active) : -1
  const nextIndex = index === -1 ? (dir === 1 ? 0 : len - 1) : index + dir
  return list[nextIndex]
}

export function getNextTabbable(referenceElement: Element | null | undefined): HTMLElement | null {
  if (!referenceElement) {
    return null
  }
  return getTabbableIn(referenceElement.ownerDocument.body, 1) ?? (referenceElement as HTMLElement)
}

export function getPreviousTabbable(
  referenceElement: Element | null | undefined,
): HTMLElement | null {
  if (!referenceElement) {
    return null
  }
  return getTabbableIn(referenceElement.ownerDocument.body, -1) ?? (referenceElement as HTMLElement)
}

/**
 * Returns the tabbable element before or after `referenceElement` in document order, skipping
 * everything inside `exclude`. Focus guards are skipped so focus never lands on another guard.
 */
export function getTabbableNearElement(
  referenceElement: Element | null | undefined,
  direction: 1 | -1,
  exclude?: Element | null,
): HTMLElement | null {
  if (!referenceElement) {
    return null
  }

  const list = getFocusableElements(referenceElement.ownerDocument.body).filter(
    (el) =>
      (el === referenceElement || !el.hasAttribute(FOCUS_GUARD_ATTR)) &&
      (!exclude || !containsComposed(exclude, el)),
  )
  const index = list.indexOf(referenceElement as HTMLElement)
  if (index !== -1) {
    return list[(index + direction + list.length) % list.length] ?? null
  }

  if (direction === 1) {
    return (
      list.find(
        (el) =>
          (referenceElement.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      ) ??
      list[0] ??
      null
    )
  }

  for (let i = list.length - 1; i >= 0; i -= 1) {
    const candidate = list[i]
    if (
      candidate &&
      (referenceElement.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_PRECEDING) !== 0
    ) {
      return candidate
    }
  }
  return list.at(-1) ?? null
}

export function isOutsideFocusEvent(event: FocusEvent, container?: Element | null): boolean {
  const containerEl = container ?? (event.currentTarget as Element | null)
  const related = event.relatedTarget
  if (!containerEl || !isNode(related)) {
    return true
  }
  return !containsComposed(containerEl, related)
}

export function disableFocusInside(container: HTMLElement): void {
  const tabbableElements = getFocusableElements(container)
  for (const element of tabbableElements) {
    element.dataset.tabindex = element.getAttribute('tabindex') || ''
    element.setAttribute('tabindex', '-1')
  }
}

export function enableFocusInside(container: HTMLElement): void {
  const elements = getComposedElementDescendants(container).filter(
    (element): element is HTMLElement =>
      isHTMLElement(element) && element.matches('[data-tabindex]'),
  )
  for (const element of elements) {
    const tabindex = element.dataset.tabindex
    delete element.dataset.tabindex
    if (tabindex) {
      element.setAttribute('tabindex', tabindex)
    } else {
      element.removeAttribute('tabindex')
    }
  }
}

export interface FocusGuardProps {
  ref?: ((element: HTMLSpanElement) => void) | undefined
  onFocus: (event: FocusEvent) => void
  /**
   * `'inside'` for the guards a popup renders around its own content.
   */
  type?: 'inside' | undefined
}

/**
 * An invisible, tabbable element that redirects focus when the user tabs onto it.
 * @internal
 */
export function FocusGuard(props: FocusGuardProps): JSX.Element {
  return (
    <span
      ref={props.ref}
      tabindex={0}
      aria-hidden="true"
      style={VISUALLY_HIDDEN_STYLE}
      data-base-ui-focus-guard
      data-type={props.type}
      onFocus={(event) => props.onFocus(event)}
    />
  )
}

export interface TriggerFocusGuardsOptions {
  triggerElement: Accessor<HTMLElement | null | undefined>
  positionerElement: Accessor<HTMLElement | null | undefined>
  /**
   * Closes the popup because focus left it through a guard.
   */
  close: (event: FocusEvent, guard: HTMLElement) => void
  /**
   * Moves focus into the popup when tabbing forward from the trigger.
   */
  focusPopupStart: () => void
}

export interface TriggerFocusGuards {
  /**
   * Focus handler for the guard rendered before the trigger.
   */
  handleBeforeTriggerFocus: (event: FocusEvent) => void
  /**
   * Focus handler for the guard rendered after the trigger.
   */
  handleAfterTriggerFocus: (event: FocusEvent) => void
  /**
   * Closes the popup and moves focus to the tabbable element on the given side of the trigger,
   * excluding the popup itself.
   */
  closeAndFocus: (event: FocusEvent, direction: 1 | -1, anchor?: HTMLElement) => void
}

/**
 * Focus guard handlers for popup triggers (Popover, Menu). While the popup is open, guards placed
 * before and after the trigger keep the tab order of a portaled popup next to its trigger:
 * tabbing forward from the trigger enters the popup, and tabbing out of either side closes it.
 */
export function createTriggerFocusGuards(options: TriggerFocusGuardsOptions): TriggerFocusGuards {
  function closeAndFocus(event: FocusEvent, direction: 1 | -1, anchor?: HTMLElement): void {
    const guard = event.currentTarget as HTMLElement
    const positioner = untrack(options.positionerElement)
    options.close(event, guard)
    // Land the close so guards that depend on `open` are gone before resolving the tab order.
    flush()
    const reference =
      anchor?.isConnected === true
        ? anchor
        : guard.isConnected
          ? guard
          : untrack(options.triggerElement)
    getTabbableNearElement(reference, direction, positioner)?.focus()
  }

  return {
    closeAndFocus,
    handleBeforeTriggerFocus(event) {
      closeAndFocus(event, -1)
    },
    handleAfterTriggerFocus(event) {
      const positioner = untrack(options.positionerElement)
      if (positioner && isOutsideFocusEvent(event, positioner)) {
        // Tabbing forward from the trigger: continue into the portaled popup.
        options.focusPopupStart()
      } else {
        // Tabbing forward out of the popup: continue after the trigger.
        closeAndFocus(event, 1)
      }
    },
  }
}

/**
 * Focuses the first (or last) tabbable element inside `container`, falling back to the container.
 */
export function focusEdgeTabbable(container: HTMLElement | null | undefined, edge: 1 | -1): void {
  if (!container) {
    return
  }
  const list = getFocusableElements(container).filter((el) => !el.hasAttribute(FOCUS_GUARD_ATTR))
  const target = edge === 1 ? list[0] : list.at(-1)
  ;(target ?? container).focus({ preventScroll: true })
}
