import { isAndroidPlatform } from './overlay/dom'

// License: https://github.com/adobe/react-spectrum/blob/main/packages/@react-aria/utils/src/isVirtualEvent.ts
/**
 * Whether a click was produced by a keyboard, screen reader or other non-pointer activation.
 */
export function isVirtualClick(event: MouseEvent | PointerEvent): boolean {
  const pointerType = (event as PointerEvent).pointerType
  if (pointerType === '' && event.isTrusted) {
    return true
  }

  if (isAndroidPlatform() && pointerType) {
    return event.type === 'click' && event.buttons === 1
  }

  return event.detail === 0 && !pointerType
}

/**
 * Whether a `pointerdown` was synthesized by a screen reader press (TalkBack, VoiceOver, NVDA)
 * instead of a real pointer. Always `false` in jsdom, like upstream.
 */
export function isVirtualPointerEvent(event: PointerEvent): boolean {
  if (typeof navigator !== 'undefined' && /jsdom|happydom/i.test(navigator.userAgent ?? '')) {
    return false
  }
  const android = isAndroidPlatform()
  return (
    (!android && event.width === 0 && event.height === 0) ||
    // Chrome synthesizes a screen reader press as a 1x1 mouse `pointerdown` with no pressure.
    (event.type === 'pointerdown' &&
      event.width === 1 &&
      event.height === 1 &&
      event.pressure === 0 &&
      event.detail === 0 &&
      event.pointerType === 'mouse' &&
      (android || event.buttons === 0)) ||
    // iOS VoiceOver reports fractional (0.333...) sizes.
    (event.width < 1 &&
      event.height < 1 &&
      event.pressure === 0 &&
      event.detail === 0 &&
      event.pointerType === 'touch')
  )
}

/**
 * Whether `pointerType` comes from a mouse. Some Linux Chromium setups report mice as `pen`.
 * Without `strict`, an unknown (empty) pointer type also counts as mouse-like.
 */
export function isMouseLikePointerType(pointerType: string | undefined, strict?: boolean): boolean {
  if (pointerType === 'mouse' || pointerType === 'pen') {
    return true
  }
  return !strict && (pointerType === '' || pointerType === undefined)
}

// Tolerance around the element bounds so a fast click whose pointer drifts slightly
// during press-release isn't mistaken for a drag-off-and-release cancellation.
// Matches typical OS/browser drag-initiation thresholds.
const BOUNDARY_OFFSET = 5

/**
 * Whether a mouse event happened within an element's bounds, with a small tolerance for drift.
 */
export function isMouseWithinBounds(event: MouseEvent, element: Element): boolean {
  const bounds = element.getBoundingClientRect()
  return (
    event.clientX >= bounds.left - BOUNDARY_OFFSET &&
    event.clientX <= bounds.right + BOUNDARY_OFFSET &&
    event.clientY >= bounds.top - BOUNDARY_OFFSET &&
    event.clientY <= bounds.bottom + BOUNDARY_OFFSET
  )
}

interface ModifierState {
  shiftKey: boolean
  ctrlKey: boolean
  altKey: boolean
  metaKey: boolean
}

/**
 * Dispatches a constructed click on the target so it carries the source event's modifier state.
 * `detail` defaults to `0` and `pointerType` to `''` (the native convention for keyboard
 * clicks). Pass `detail: 1` and `pointerType: 'mouse'` when the click stands for a mouse gesture.
 */
export function dispatchClickWithModifiers(
  target: Element,
  sourceEvent: ModifierState,
  options: { detail?: number | undefined; pointerType?: string | undefined } = {},
): void {
  const win = target.ownerDocument.defaultView
  const init = {
    bubbles: true,
    cancelable: true,
    composed: true,
    detail: options.detail ?? 0,
    shiftKey: sourceEvent.shiftKey,
    ctrlKey: sourceEvent.ctrlKey,
    altKey: sourceEvent.altKey,
    metaKey: sourceEvent.metaKey,
  }
  const PointerEventCtor = win?.PointerEvent
  const event = PointerEventCtor
    ? new PointerEventCtor('click', { ...init, pointerType: options.pointerType ?? '' })
    : new MouseEvent('click', init)
  target.dispatchEvent(event)
}
