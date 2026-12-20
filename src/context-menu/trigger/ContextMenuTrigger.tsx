import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { attachEventListener } from '../../internals/event-listener'
import { composeHandlers } from '../../internals/events'
import { containsComposed, getEventTarget, isNode } from '../../internals/overlay/dom'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import type { BaseUIComponentProps } from '../../internals/types'
import { useMenuRootContext } from '../../menu/root/MenuRootContext'
import { findRootOwnerId } from '../../menu/utils/findRootOwnerId'
import { createVirtualAnchor, useContextMenuRootContext } from '../root/ContextMenuRootContext'

const LONG_PRESS_DELAY = 500

export interface ContextMenuTriggerState extends Record<string, unknown> {
  /**
   * Whether the context menu is currently open.
   */
  open: boolean
}

export interface ContextMenuTriggerProps extends BaseUIComponentProps<
  'div',
  ContextMenuTriggerState
> {}

/**
 * An area that opens the menu on right click or long press.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Context Menu](https://base-ui.com/react/components/context-menu)
 */
export function ContextMenuTrigger(props: ContextMenuTriggerProps): JSX.Element {
  const ctxMenu = useContextMenuRootContext()
  const menuCtx = useMenuRootContext()
  const [el, setEl] = createSignal<HTMLElement>()

  let touchPosition: { x: number; y: number } | null = null
  const longPressTimeout = createTimeout()
  const allowMouseUpTimeout = createTimeout()
  let allowMouseUp = false
  let removeMouseUpListener: (() => void) | null = null

  onCleanup(() => {
    removeMouseUpListener?.()
    removeMouseUpListener = null
  })

  function handleLongPress(x: number, y: number, event: MouseEvent | TouchEvent) {
    const isTouchEvent = event.type.startsWith('touch')
    ctxMenu.setInitialCursorPoint({ x, y })
    ctxMenu.setAnchor(createVirtualAnchor(x, y, isTouchEvent ? 10 : 0))

    allowMouseUp = false
    menuCtx.setOpen(true, REASONS.triggerPress, event)

    allowMouseUpTimeout.start(LONG_PRESS_DELAY, () => {
      allowMouseUp = true
    })
  }

  function handleContextMenu(event: MouseEvent) {
    if (untrack(menuCtx.disabled)) {
      return
    }
    menuCtx.allowMouseUpTriggerState.allow = true
    event.preventDefault()
    event.stopPropagation()
    handleLongPress(event.clientX, event.clientY, event)

    removeMouseUpListener?.()
    removeMouseUpListener = null

    const doc =
      untrack(el)?.ownerDocument ??
      (isNode(event.currentTarget) ? event.currentTarget.ownerDocument : null) ??
      document
    const handleMouseUp = (mouseEvent: MouseEvent) => {
      removeMouseUpListener = null
      menuCtx.allowMouseUpTriggerState.allow = false
      if (!allowMouseUp) {
        return
      }
      allowMouseUpTimeout.clear()
      allowMouseUp = false

      const rawTarget = getEventTarget(mouseEvent)
      const target = isNode(rawTarget) ? rawTarget : null
      const posEl = untrack(menuCtx.positionerElement)
      if (posEl && target && containsComposed(posEl, target)) {
        return
      }
      const rootId = untrack(ctxMenu.rootId)
      if (rootId && target && findRootOwnerId(target) === rootId) {
        return
      }

      menuCtx.setOpen(false, REASONS.cancelOpen, mouseEvent)
    }
    doc.addEventListener('mouseup', handleMouseUp, { once: true })
    removeMouseUpListener = () => {
      doc.removeEventListener('mouseup', handleMouseUp)
    }
  }

  function cancelLongPress() {
    longPressTimeout.clear()
    touchPosition = null
  }

  function handleTouchStart(event: TouchEvent) {
    if (untrack(menuCtx.disabled)) {
      cancelLongPress()
      return
    }
    menuCtx.allowMouseUpTriggerState.allow = false
    if (event.touches.length !== 1) {
      cancelLongPress()
      return
    }
    event.stopPropagation()
    const touch = event.touches[0]
    if (!touch) {
      return
    }
    touchPosition = { x: touch.clientX, y: touch.clientY }
    longPressTimeout.start(LONG_PRESS_DELAY, () => {
      if (touchPosition) {
        handleLongPress(touchPosition.x, touchPosition.y, event)
      }
    })
  }

  function handleTouchMove(event: TouchEvent) {
    if (event.touches.length !== 1) {
      cancelLongPress()
      return
    }
    if (longPressTimeout.isStarted() && touchPosition) {
      const touch = event.touches[0]
      if (!touch) {
        return
      }
      const deltaX = Math.abs(touch.clientX - touchPosition.x)
      const deltaY = Math.abs(touch.clientY - touchPosition.y)
      if (deltaX > 10 || deltaY > 10) {
        cancelLongPress()
      }
    }
  }

  createEffect(
    () => [menuCtx.disabled(), el()] as const,
    ([isDisabled, trigEl]) => {
      if (isDisabled) {
        return
      }
      const doc = trigEl?.ownerDocument ?? document
      return attachEventListener(doc, 'contextmenu', (event: MouseEvent) => {
        const rawTarget = getEventTarget(event)
        const target = isNode(rawTarget) ? rawTarget : null
        const currentTrigEl = untrack(el)
        const backdropEl = ctxMenu.getBackdropElement()
        const internalBackdropEl = ctxMenu.getInternalBackdropElement()
        if (
          (currentTrigEl && target && containsComposed(currentTrigEl, target)) ||
          (backdropEl && target && containsComposed(backdropEl, target)) ||
          (internalBackdropEl && target && containsComposed(internalBackdropEl, target))
        ) {
          event.preventDefault()
        }
      })
    },
  )

  const state: ContextMenuTriggerState = {
    get open() {
      return menuCtx.open()
    },
  }

  const rest = omit(
    props,
    'ref',
    'onContextMenu',
    'onTouchStart',
    'onTouchMove',
    'onTouchEnd',
    'onTouchCancel',
  )

  return (
    <Render
      defaultTag="div"
      state={state}
      data-popup-open={menuCtx.open()}
      data-pressed={menuCtx.open()}
      {...rest}
      ref={[props.ref, (node) => setEl(node)]}
      baseStyle={{ '-webkit-touch-callout': 'none' }}
      onContextMenu={composeHandlers(props.onContextMenu, handleContextMenu)}
      onTouchStart={composeHandlers(props.onTouchStart, handleTouchStart)}
      onTouchMove={composeHandlers(props.onTouchMove, handleTouchMove)}
      onTouchEnd={composeHandlers(props.onTouchEnd, cancelLongPress)}
      onTouchCancel={composeHandlers(props.onTouchCancel, cancelLongPress)}
    />
  )
}

export namespace ContextMenuTrigger {
  export type State = ContextMenuTriggerState
  export type Props = ContextMenuTriggerProps
}
