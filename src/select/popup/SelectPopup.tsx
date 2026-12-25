import type { JSX } from '@solidjs/web'
import { Show, createEffect, createSignal, flush, omit, untrack } from 'solid-js'

import {
  findBoundaryEnabledIndex,
  findNextEnabledIndex,
  highlightListItemByIndex,
} from '../../internals/composite'
import { useCSPContext } from '../../internals/csp-context'
import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { createOverlayDismissal } from '../../internals/overlay/dismissal'
import { getActiveElement, getEventTarget } from '../../internals/overlay/dom'
import {
  focusTrigger,
  focusWithoutScrolling,
  getClosestFocusableElement,
  getLastInteractionType,
  resolveOverlayFocusTarget,
} from '../../internals/overlay/focus'
import type { OverlayFocusTarget } from '../../internals/overlay/focus'
import { pushOverlayLayer } from '../../internals/overlay/overlay-stack'
import { createPopupTypeahead } from '../../internals/popup-typeahead'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import { registerRenderedId } from '../../internals/rendered-id'
import type { TransitionStatus } from '../../internals/transition-status'
import type { Align, BaseUIComponentProps, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import { DISABLE_SCROLLBAR_CLASS_NAME, DISABLE_SCROLLBAR_CSS } from '../../scroll-area/constants'
import { useSelectContext } from '../root/SelectRootContext'

export interface SelectPopupState extends Record<string, unknown> {
  open: boolean
  side: Side | 'none'
  align: Align
  instant: 'click' | 'dismiss' | undefined
  transitionStatus: TransitionStatus
}

export interface SelectPopupProps extends BaseUIComponentProps<'div', SelectPopupState> {
  /**
   * Determines the element to focus when the select popup is closed.
   */
  finalFocus?: OverlayFocusTarget
}

const LIST_FUNCTIONAL_STYLES: JSX.CSSProperties = {
  position: 'relative',
  'max-height': '100%',
  'overflow-x': 'hidden',
  'overflow-y': 'auto',
}

/**
 * A container for the select list.
 * Renders a `<div>` element.
 */
export function SelectPopup(props: SelectPopupProps): JSX.Element {
  const ctx = useSelectContext()
  const csp = useCSPContext()
  const filterCtx = ctx.filter
  const [el, setEl] = createSignal<HTMLElement>()

  const generatedId = createId(undefined, 'select-list')
  const defaultListId = untrack(ctx.listId) ?? untrack(generatedId)
  const fallbackId = () =>
    filterCtx || ctx.hasExplicitList() ? props.id : (props.id ?? defaultListId)

  registerRenderedId({
    element: el,
    fallbackId,
    render: () => props.render,
    getCurrentId: ctx.listId,
    setCurrentId: ctx.setListId,
    active: () => !filterCtx && !ctx.hasExplicitList(),
  })

  const transitionRef = ctx.transition.createElementRef()
  const popupRef = createElementSetterRef(ctx.setPopupElement)

  function highlightByIndex(
    index: number,
    reason: 'keyboard' | 'pointer' | 'none' = REASONS.none,
    event?: Event,
  ) {
    highlightListItemByIndex(untrack(ctx.items), index, {
      onHighlight(item) {
        ctx.setHighlightedId(item.id, reason, event)
      },
      scrollContainer: untrack(ctx.listElement) ?? untrack(el),
      focusItem: !filterCtx,
      // When skipDisabled is false (default), keyboard navigation reaches disabled options.
      allowDisabled: !untrack(ctx.skipDisabled),
    })
  }

  // Register on the overlay stack before focus management runs so nested
  // selects inside a non-modal parent dialog are already on top when focus moves.
  createEffect(
    () => {
      if (!ctx.open()) {
        return null
      }
      const node = el()
      const triggerDoc = ctx.triggerElement()?.ownerDocument
      if (!node) {
        return null
      }
      return node.isConnected ? node.ownerDocument : (triggerDoc ?? node.ownerDocument)
    },
    (ownerDoc) => {
      if (!ownerDoc) {
        return
      }
      return untrack(() => pushOverlayLayer(ctx.layerEntry))
    },
  )

  let focusedInputForOpen = false
  let previousSelectedId: string | undefined
  let lastFocusDoc: Document | undefined
  createEffect(
    () => {
      const isOpen = ctx.open()
      const node = el()
      const list = ctx.items()
      const input = filterCtx?.inputElement()
      const triggerDoc = ctx.triggerElement()?.ownerDocument
      let initialIndex = -1
      let selectedId: string | undefined
      if (isOpen && node && !filterCtx && list.length > 0) {
        const selectedIdx = list.findIndex(
          (item) => !item.disabled() && ctx.isValueSelected(item.value),
        )
        const fromEnd = ctx.selection.openDirection === 'last'
        selectedId = list[selectedIdx]?.id
        ctx.selection.openDirection = undefined
        initialIndex =
          selectedIdx >= 0
            ? selectedIdx
            : findBoundaryEnabledIndex(list, fromEnd, untrack(ctx.skipDisabled))
      }
      return {
        isOpen,
        node,
        count: list.length,
        input,
        initialIndex,
        selectedId,
        triggerDoc,
      }
    },
    ({ isOpen, node, count, input, initialIndex, selectedId }) => {
      const selectionAppeared =
        selectedId !== undefined && previousSelectedId !== selectedId && !untrack(ctx.multiple)
      previousSelectedId = selectedId
      if (!isOpen) {
        focusedInputForOpen = false
        lastFocusDoc = undefined
        return
      }
      if (!node) {
        return
      }
      const focusCurrentTarget = (docMigrated: boolean) => {
        if (filterCtx) {
          if (input && (!focusedInputForOpen || docMigrated)) {
            focusedInputForOpen = true
            focusWithoutScrolling(input)
          } else if (!input && (!focusedInputForOpen || docMigrated)) {
            focusWithoutScrolling(node)
          }
          return
        }
        const highlightedId = untrack(ctx.highlightedId)
        if (count > 0 && (!highlightedId || selectionAppeared)) {
          if (initialIndex >= 0) {
            highlightByIndex(initialIndex)
          } else {
            focusWithoutScrolling(node)
          }
        } else if (docMigrated && highlightedId) {
          const highlightedEl = untrack(ctx.items)
            .find((item) => item.id === highlightedId)
            ?.element()
          if (highlightedEl) {
            focusWithoutScrolling(highlightedEl)
          } else {
            focusWithoutScrolling(node)
          }
        } else if (count === 0) {
          focusWithoutScrolling(node)
        }
      }
      const docMigrated = Boolean(
        node.isConnected && lastFocusDoc && lastFocusDoc !== node.ownerDocument,
      )
      if (node.isConnected) {
        lastFocusDoc = node.ownerDocument
      }
      focusCurrentTarget(docMigrated)
      queueMicrotask(() => {
        if (
          untrack(ctx.open) &&
          untrack(el) === node &&
          node.isConnected &&
          lastFocusDoc !== node.ownerDocument
        ) {
          lastFocusDoc = node.ownerDocument
          focusCurrentTarget(true)
        }
      })
    },
  )

  let dismissedToOutsideFocusable = false
  let dismissedByOutsidePress = false
  let dismissedOutsideTarget: EventTarget | null = null
  let lastDismissReason: string | undefined
  let lastDismissEvent: Event | undefined
  let outsidePressFocusTimer: number | undefined
  const clearOutsidePressFocusTimer = () => {
    if (outsidePressFocusTimer !== undefined) {
      clearTimeout(outsidePressFocusTimer)
      outsidePressFocusTimer = undefined
    }
  }

  createEffect(
    () => ({ isOpen: ctx.open(), node: el() }),
    ({ isOpen, node }) => {
      if (!isOpen || !node) {
        return
      }
      clearOutsidePressFocusTimer()
      dismissedToOutsideFocusable = false
      dismissedByOutsidePress = false
      dismissedOutsideTarget = null
      lastDismissReason = undefined
      lastDismissEvent = undefined

      return () => {
        clearOutsidePressFocusTimer()
        const doc = node.ownerDocument
        const skipRestoreForOutsideTarget = dismissedToOutsideFocusable
        const wasOutsidePress = dismissedByOutsidePress
        const outsideTarget = dismissedOutsideTarget
        const closeReason = lastDismissReason
        const closeEvent = lastDismissEvent
        dismissedToOutsideFocusable = false
        dismissedByOutsidePress = false
        dismissedOutsideTarget = null
        lastDismissReason = undefined
        lastDismissEvent = undefined

        const closeInteraction = getLastInteractionType(doc, closeReason, closeEvent)
        const finalAction = resolveOverlayFocusTarget(
          untrack(() => props.finalFocus),
          closeInteraction,
        )
        if (finalAction.type === 'none') {
          return
        }

        const schedulePostPointerFocus = (restore: () => void, onlyIfBodyFocused: boolean) => {
          if (!wasOutsidePress) {
            return
          }
          const win = doc.defaultView ?? window
          outsidePressFocusTimer = win.setTimeout(() => {
            outsidePressFocusTimer = undefined
            if (untrack(ctx.open)) {
              return
            }
            const current = getActiveElement(doc)
            if (onlyIfBodyFocused && current && current !== doc.body) {
              return
            }
            restore()
          }, 0)
        }

        if (finalAction.type === 'element') {
          const resolvedFinal = finalAction.element
          focusWithoutScrolling(resolvedFinal)
          schedulePostPointerFocus(() => {
            if (!resolvedFinal.isConnected) {
              return
            }
            const current = getActiveElement(doc)
            if (current === resolvedFinal) {
              return
            }
            // Only re-apply explicit finalFocus if focus fell back to body/null or stayed on the
            // resolved outside focusable target pressed to dismiss; do not steal focus from a later
            // interaction (including another element inside a clicked ancestor container).
            const outsideFocusable = getClosestFocusableElement(outsideTarget)
            const isBodyOrNull = !current || current === doc.body
            const isDismissedOutsideFocusable =
              outsideFocusable !== null && current === outsideFocusable
            if (isBodyOrNull || isDismissedOutsideFocusable) {
              focusWithoutScrolling(resolvedFinal)
            }
          }, false)
          return
        }

        if (skipRestoreForOutsideTarget) {
          return
        }

        const trigger = untrack(ctx.triggerElement)
        if (trigger && focusTrigger(trigger)) {
          schedulePostPointerFocus(() => {
            if (trigger.isConnected) {
              focusTrigger(trigger)
            }
          }, true)
        }
      }
    },
  )

  createEffect(ctx.mounted, (isMounted) => {
    if (!isMounted) {
      return
    }
    return () => {
      ctx.setHighlightedId(undefined)
    }
  })

  createOverlayDismissal({
    open: ctx.open,
    enabled: () => Boolean(el()),
    layerEntry: ctx.layerEntry,
    createDetails: (reason, event) =>
      createChangeEventDetails(
        reason,
        event as KeyboardEvent | PointerEvent,
        untrack(ctx.triggerElement),
      ),
    onDismiss(reason, event, details) {
      lastDismissReason = reason
      lastDismissEvent = event
      const isOutsidePress = reason === REASONS.outsidePress && !event.defaultPrevented
      dismissedByOutsidePress = isOutsidePress
      dismissedOutsideTarget = isOutsidePress ? getEventTarget(event) : null
      dismissedToOutsideFocusable =
        isOutsidePress &&
        !untrack(ctx.modal) &&
        getClosestFocusableElement(dismissedOutsideTarget) !== null
      ctx.setOpen(false, details)
      if (details.isCanceled) {
        dismissedByOutsidePress = false
        dismissedToOutsideFocusable = false
        dismissedOutsideTarget = null
        return
      }
      flush()
      if (untrack(ctx.open)) {
        dismissedByOutsidePress = false
        dismissedToOutsideFocusable = false
        dismissedOutsideTarget = null
      }
    },
  })

  const openTypeahead = createPopupTypeahead({
    open: ctx.open,
    enabled: () => !filterCtx,
    anchorElement: ctx.triggerElement,
    popupElement: ctx.popupElement,
    items: ctx.items,
    getText: (item) => item.label(),
    isDisabled: (item) => item.disabled(),
    getActiveIndex: () => {
      const id = untrack(ctx.highlightedId)
      return untrack(ctx.items).findIndex((item) => item.id === id)
    },
    onMatch(_item, index) {
      highlightByIndex(index, REASONS.keyboard)
    },
  })

  const renderedSide = (): Side | 'none' => (ctx.alignItemWithTriggerActive() ? 'none' : ctx.side())

  const state: SelectPopupState = {
    get open() {
      return ctx.open()
    },
    get side() {
      return renderedSide()
    },
    get align() {
      return ctx.align()
    },
    get instant() {
      return ctx.instant()
    },
    get transitionStatus() {
      return ctx.transitionStatus()
    },
  }

  const baseStyle = (): JSX.CSSProperties | undefined => {
    if (!ctx.alignItemWithTriggerActive()) {
      return undefined
    }
    if (ctx.hasExplicitList()) {
      return {
        height: '100%',
      }
    }
    return {
      ...LIST_FUNCTIONAL_STYLES,
    }
  }

  const rest = omit(props, 'id', 'finalFocus', 'ref', 'onKeyDown', 'onBlur')

  return (
    <>
      <Show when={!csp.disableStyleElements()}>
        <style nonce={csp.nonce()}>{DISABLE_SCROLLBAR_CSS}</style>
      </Show>
      <Render
        defaultTag="div"
        state={state}
        id={fallbackId()}
        data-instant={ctx.instant()}
        role={filterCtx ? 'dialog' : ctx.hasExplicitList() ? 'presentation' : 'listbox'}
        aria-multiselectable={
          !filterCtx && !ctx.hasExplicitList() && ctx.multiple() ? 'true' : undefined
        }
        aria-readonly={!filterCtx && !ctx.hasExplicitList() && ctx.readOnly() ? 'true' : undefined}
        aria-labelledby={
          filterCtx
            ? (props['aria-labelledby'] ?? ctx.labelId() ?? ctx.triggerElement()?.id)
            : !ctx.hasExplicitList()
              ? (props['aria-labelledby'] ?? ctx.labelId())
              : undefined
        }
        tabindex={-1}
        {...ctx.transition.dataAttrs}
        data-side={renderedSide()}
        data-align={ctx.align()}
        {...rest}
        ref={[props.ref, transitionRef, popupRef, (node) => setEl(node)]}
        baseClass={
          !ctx.hasExplicitList() && ctx.alignItemWithTriggerActive()
            ? DISABLE_SCROLLBAR_CLASS_NAME
            : undefined
        }
        baseStyle={baseStyle()}
        onBlur={composeHandlers(props.onBlur, openTypeahead.onBlur)}
        onKeyDown={composeHandlers(props.onKeyDown, (event) => {
          if (event.key === 'Tab' && event.shiftKey && !untrack(ctx.open)) {
            const trigger = untrack(ctx.triggerElement)
            if (trigger && focusTrigger(trigger)) {
              event.preventDefault()
            }
            return
          }
          const list = untrack(ctx.items)
          const currentId = untrack(ctx.highlightedId)
          const currentIndex = list.findIndex((item) => item.id === currentId)

          const shouldSkipDisabled = untrack(ctx.skipDisabled)

          if (event.key === 'ArrowDown') {
            event.preventDefault()
            const next = findNextEnabledIndex(list, currentIndex, 1, true, shouldSkipDisabled)
            if (next >= 0) {
              highlightByIndex(next, REASONS.keyboard, event)
            }
            return
          }

          if (event.key === 'ArrowUp') {
            event.preventDefault()
            const next = findNextEnabledIndex(list, currentIndex, -1, true, shouldSkipDisabled)
            if (next >= 0) {
              highlightByIndex(next, REASONS.keyboard, event)
            }
            return
          }

          if (event.key === 'Home') {
            event.preventDefault()
            const first = findBoundaryEnabledIndex(list, false, shouldSkipDisabled)
            if (first >= 0) {
              highlightByIndex(first, REASONS.keyboard, event)
            }
            return
          }

          if (event.key === 'End') {
            event.preventDefault()
            const last = findBoundaryEnabledIndex(list, true, shouldSkipDisabled)
            if (last >= 0) {
              highlightByIndex(last, REASONS.keyboard, event)
            }
            return
          }

          if (event.key === 'Enter' || (event.key === ' ' && !openTypeahead.isTyping)) {
            event.preventDefault()
            if (untrack(ctx.readOnly)) {
              return
            }
            const active = list[currentIndex]
            if (active && !active.disabled()) {
              const details = createChangeEventDetails(REASONS.itemPress, event, active.element())
              ctx.selectValue(active.value, details)
              if (!details.isCanceled && !ctx.multiple()) {
                ctx.setOpen(
                  false,
                  createChangeEventDetails(REASONS.itemPress, event, active.element()),
                )
              }
            }
            return
          }

          if (event.key === 'Tab') {
            ctx.setOpen(
              false,
              createChangeEventDetails(REASONS.focusOut, event, untrack(ctx.triggerElement)),
            )
            return
          }

          if (!filterCtx && openTypeahead.handleKeyDown(event)) {
            event.preventDefault()
          }
        })}
      />
    </>
  )
}

export namespace SelectPopup {
  export type Props = SelectPopupProps
  export type State = SelectPopupState
}
