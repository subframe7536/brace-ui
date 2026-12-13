import type { JSX } from '@solidjs/web'
import { createEffect, createSignal } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createChangeEventDetails } from '../../internals/event-details'
import { attachEventListener } from '../../internals/event-listener'
import { REASONS } from '../../internals/reasons'
import { VISUALLY_HIDDEN_INPUT_STYLE } from '../../internals/utils'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import type { ComboboxRootContextValue } from '../root/ComboboxRootContext'

function createDismissBehavior(ctx: ComboboxRootContextValue) {
  const button = createButtonBehavior({
    nativeButton: () => false,
    disabled: () => false,
  })

  function dismiss(event: MouseEvent | KeyboardEvent): void {
    ctx.setOpen(
      false,
      createChangeEventDetails(REASONS.closePress, event, event.currentTarget as Element),
    )
  }

  return {
    role: button.role() ?? 'button',
    onClick: (event: MouseEvent) => button.handleClick(event, dismiss),
    onKeyDown: (event: KeyboardEvent) => button.handleKeyDown(event),
    onKeyUp: (event: KeyboardEvent) => button.handleKeyUp(event),
  }
}

/**
 * Inserts an internal dismiss button immediately before `anchorNode` without moving `anchorNode`
 * in the DOM (preserving `<input>` focus in WebKit/Safari when opening).
 * @internal
 */
export function attachComboboxDismissElement(
  anchorNode: HTMLElement,
  ctx: ComboboxRootContextValue,
): () => void {
  const parent = anchorNode.parentNode
  if (!parent) {
    return () => {}
  }

  const behavior = createDismissBehavior(ctx)
  const span = anchorNode.ownerDocument.createElement('span')
  span.setAttribute('role', behavior.role)
  span.setAttribute('aria-label', 'Dismiss')
  Object.assign(span.style, VISUALLY_HIDDEN_INPUT_STYLE)

  const releaseClick = attachEventListener(span, 'click', behavior.onClick)
  const releaseKeyDown = attachEventListener(span, 'keydown', behavior.onKeyDown)
  const releaseKeyUp = attachEventListener(span, 'keyup', behavior.onKeyUp)
  const unregister = ctx.registerDismissElement(span)

  parent.insertBefore(span, anchorNode)

  return () => {
    unregister()
    releaseClick()
    releaseKeyDown()
    releaseKeyUp()
    span.remove()
  }
}

/**
 * A visually hidden button that lets screen reader users dismiss the popup.
 * Rendered before the input and after the popup while the popup traps focus.
 * @internal
 */
export function ComboboxInternalDismissButton(): JSX.Element {
  const ctx = useComboboxRootContext()
  const behavior = createDismissBehavior(ctx)

  const [el, setEl] = createSignal<HTMLElement>()
  createEffect(el, (node) => (node ? ctx.registerDismissElement(node) : undefined))

  return (
    <span
      ref={(node) => setEl(node)}
      role={behavior.role}
      aria-label="Dismiss"
      style={VISUALLY_HIDDEN_INPUT_STYLE}
      onClick={behavior.onClick}
      onKeyDown={behavior.onKeyDown}
      onKeyUp={behavior.onKeyUp}
    />
  )
}
