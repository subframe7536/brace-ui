import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, flush, omit, onCleanup, untrack } from 'solid-js'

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
const LONG_PRESS_MOVE_THRESHOLD = 10
const SUPPRESS_CONTEXT_MENU_DELAY = 1000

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

  let pressPosition: { x: number; y: number } | null = null
  let activePointerId: number | null = null
  let suppressNextContextMenu = false
  const longPressTimeout = createTimeout()
  const allowMouseUpTimeout = createTimeout()
  const suppressContextMenuTimeout = createTimeout()
  let allowMouseUp = false
  let removeMouseUpListener: (() => void) | null = null

  onCleanup(() => {
    removeMouseUpListener?.()
    removeMouseUpListener = null
    suppressContextMenuTimeout.clear()
  })

  function markLongPressOpened() {
    suppressNextContextMenu = true
    suppressContextMenuTimeout.start(SUPPRESS_CONTEXT_MENU_DELAY, () => {
      suppressNextContextMenu = false
    })
  }

  function clearSuppressedContextMenu() {
    suppressNextContextMenu = false
    suppressContextMenuTimeout.clear()
  }

  function handleLongPress(
    x: number,
    y: number,
    event: MouseEvent | TouchEvent | PointerEvent | KeyboardEvent,
  ) {
    const isOffsetEvent =
      event.type.startsWith('touch') ||
      ('pointerType' in event && (event.pointerType === 'touch' || event.pointerType === 'pen'))
    ctxMenu.setInitialCursorPoint({ x, y })
    ctxMenu.setAnchor(createVirtualAnchor(x, y, isOffsetEvent ? 10 : 0))

    allowMouseUp = false
    menuCtx.setOpen(true, REASONS.triggerPress, event)

    allowMouseUpTimeout.start(LONG_PRESS_DELAY, () => {
      allowMouseUp = true
    })
  }

  function highlightFirstItem(event: KeyboardEvent) {
    menuCtx.sortItems()
    const items = untrack(menuCtx.items)
    const firstIndex = items.findIndex((item) => {
      const visible = item.visible ? untrack(item.visible) : true
      return visible && !untrack(item.disabled)
    })
    if (firstIndex >= 0) {
      menuCtx.setHighlightedIndex(firstIndex, REASONS.keyboard, event, true)
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      untrack(menuCtx.disabled) ||
      (event.key !== 'ContextMenu' && (!event.shiftKey || event.key !== 'F10'))
    ) {
      return
    }
    const targetEl = (event.currentTarget as HTMLElement | null) ?? untrack(el)
    if (!targetEl) {
      return
    }
    event.preventDefault()
    event.stopPropagation()

    const rect = targetEl.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2

    ctxMenu.setInitialCursorPoint({ x, y })
    ctxMenu.setAnchor(createVirtualAnchor(x, y, 0))
    allowMouseUp = false
    menuCtx.setOpen(true, REASONS.triggerPress, event, targetEl)
    flush()

    if (untrack(menuCtx.open)) {
      highlightFirstItem(event)
      if (untrack(menuCtx.items).length === 0) {
        queueMicrotask(() => {
          if (untrack(menuCtx.open)) {
            highlightFirstItem(event)
          }
        })
      }
    }
  }

  function handleContextMenu(event: MouseEvent) {
    if (untrack(menuCtx.disabled)) {
      return
    }
    // Android/pen long press already opened the menu; ignore the paired native contextmenu event.
    if (suppressNextContextMenu) {
      clearSuppressedContextMenu()
      event.preventDefault()
      event.stopPropagation()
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
    pressPosition = null
    activePointerId = null
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') {
      clearSuppressedContextMenu()
      return
    }
    if (untrack(menuCtx.disabled)) {
      cancelLongPress()
      return
    }
    if (!event.isPrimary) {
      cancelLongPress()
      return
    }
    clearSuppressedContextMenu()
    menuCtx.allowMouseUpTriggerState.allow = false
    event.stopPropagation()
    activePointerId = event.pointerId
    pressPosition = { x: event.clientX, y: event.clientY }
    longPressTimeout.start(LONG_PRESS_DELAY, () => {
      if (pressPosition) {
        markLongPressOpened()
        handleLongPress(pressPosition.x, pressPosition.y, event)
      }
    })
  }

  function handlePointerMove(event: PointerEvent) {
    if (activePointerId === null || event.pointerId !== activePointerId) {
      return
    }
    if (longPressTimeout.isStarted() && pressPosition) {
      const deltaX = Math.abs(event.clientX - pressPosition.x)
      const deltaY = Math.abs(event.clientY - pressPosition.y)
      if (deltaX > LONG_PRESS_MOVE_THRESHOLD || deltaY > LONG_PRESS_MOVE_THRESHOLD) {
        cancelLongPress()
      }
    }
  }

  function handlePointerEnd(event: PointerEvent) {
    if (activePointerId !== null && event.pointerId === activePointerId) {
      cancelLongPress()
    }
  }

  function handleTouchStart(event: TouchEvent) {
    if (activePointerId !== null) {
      return
    }
    if (untrack(menuCtx.disabled)) {
      cancelLongPress()
      return
    }
    clearSuppressedContextMenu()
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
    pressPosition = { x: touch.clientX, y: touch.clientY }
    longPressTimeout.start(LONG_PRESS_DELAY, () => {
      if (pressPosition) {
        markLongPressOpened()
        handleLongPress(pressPosition.x, pressPosition.y, event)
      }
    })
  }

  function handleTouchMove(event: TouchEvent) {
    if (activePointerId !== null) {
      return
    }
    if (event.touches.length !== 1) {
      cancelLongPress()
      return
    }
    if (longPressTimeout.isStarted() && pressPosition) {
      const touch = event.touches[0]
      if (!touch) {
        return
      }
      const deltaX = Math.abs(touch.clientX - pressPosition.x)
      const deltaY = Math.abs(touch.clientY - pressPosition.y)
      if (deltaX > LONG_PRESS_MOVE_THRESHOLD || deltaY > LONG_PRESS_MOVE_THRESHOLD) {
        cancelLongPress()
      }
    }
  }

  function handleTouchEnd() {
    if (activePointerId !== null) {
      return
    }
    cancelLongPress()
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
    'onKeyDown',
    'onContextMenu',
    'onPointerDown',
    'onPointerMove',
    'onPointerUp',
    'onPointerCancel',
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
      onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
      onContextMenu={composeHandlers(props.onContextMenu, handleContextMenu)}
      onPointerDown={composeHandlers(props.onPointerDown, handlePointerDown)}
      onPointerMove={composeHandlers(props.onPointerMove, handlePointerMove)}
      onPointerUp={composeHandlers(props.onPointerUp, handlePointerEnd)}
      onPointerCancel={composeHandlers(props.onPointerCancel, handlePointerEnd)}
      onTouchStart={composeHandlers(props.onTouchStart, handleTouchStart)}
      onTouchMove={composeHandlers(props.onTouchMove, handleTouchMove)}
      onTouchEnd={composeHandlers(props.onTouchEnd, handleTouchEnd)}
      onTouchCancel={composeHandlers(props.onTouchCancel, handleTouchEnd)}
    />
  )
}

export namespace ContextMenuTrigger {
  export type State = ContextMenuTriggerState
  export type Props = ContextMenuTriggerProps
}
