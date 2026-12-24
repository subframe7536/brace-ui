import { containsComposed } from '../../internals/overlay/dom'

import { closestComposed } from './swipe-dismiss'

const TYPEABLE_SELECTOR =
  "input:not([type='hidden']):not([disabled])," +
  "[contenteditable]:not([contenteditable='false']),textarea:not([disabled])"

/**
 * Whether `element` is, or sits inside, a natively interactive element. When `boundary` is
 * given, only interactive elements strictly inside it count.
 */
export function isInteractiveElement(element: Element | null, boundary?: Element | null): boolean {
  const interactiveElement = closestComposed(
    element,
    `button,a[href],[role="button"],select,[tabindex]:not([tabindex="-1"]),${TYPEABLE_SELECTOR}`,
  )

  if (!interactiveElement) {
    return false
  }

  if (!boundary) {
    return true
  }

  return interactiveElement !== boundary && containsComposed(boundary, interactiveElement)
}
