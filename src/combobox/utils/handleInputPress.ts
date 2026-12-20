import { untrack } from 'solid-js'

import { createChangeEventDetails } from '../../internals/event-details'
import { containsComposed, getEventTarget, isElement } from '../../internals/overlay/dom'
import type { ComboboxRootContextValue } from '../root/ComboboxRootContext'

function isInteractiveElement(element: Element | null, boundary: HTMLElement | null): boolean {
  if (!element) {
    return false
  }
  const interactiveSelector =
    'button, [role="button"], input, textarea, select, a[href], [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])'
  const interactive = element.closest(interactiveSelector)
  return Boolean(
    interactive && interactive !== boundary && boundary && containsComposed(boundary, interactive),
  )
}

export function handleInputPress(
  event: MouseEvent & { baseUIHandlerPrevented?: boolean | undefined },
  ctx: ComboboxRootContextValue,
  disabled: boolean,
  shouldIgnoreTarget?: ((target: Element | null) => boolean) | undefined,
): void {
  if (event.baseUIHandlerPrevented) {
    return
  }

  const currentTarget = event.currentTarget as HTMLElement | null
  const rawTarget = getEventTarget(event)
  const target = isElement(rawTarget) ? rawTarget : null

  if (target && currentTarget && !containsComposed(currentTarget, target)) {
    return
  }

  if (
    target !== currentTarget &&
    (shouldIgnoreTarget?.(target) || isInteractiveElement(target, currentTarget))
  ) {
    return
  }

  event.preventDefault()

  if (disabled) {
    return
  }

  untrack(ctx.inputElement)?.focus()

  if (untrack(ctx.openOnInputClick)) {
    ctx.setOpen(true, createChangeEventDetails('input-press', event))
  }
}
