import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import {
  findBoundaryEnabledIndex,
  findNextEnabledIndex,
  highlightListItemByIndex,
} from '../../internals/composite'
import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { createOverlayDismissal } from '../../internals/overlay/dismissal'
import { focusTrigger, focusWithoutScrolling } from '../../internals/overlay/focus'
import { scrollIntoViewWithin } from '../../internals/overlay/scroll-into-view'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import { createTypeahead } from '../../internals/typeahead'
import type { Align, BaseUIComponentProps, Side } from '../../internals/types'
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
  finalFocus?: boolean | HTMLElement | (() => HTMLElement | null | undefined) | undefined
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
  const filterCtx = ctx.filter
  const [el, setEl] = createSignal<HTMLElement>()

  createEffect(
    () => ({ id: props.id, hasExplicitList: ctx.hasExplicitList() }),
    ({ id, hasExplicitList }) => {
      if (typeof id === 'string' && id && !hasExplicitList) {
        ctx.setListId(id)
      }
    },
  )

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
      // Keyboard navigation reaches disabled options; they just can't be selected.
      allowDisabled: true,
    })
  }

  const isLogicalMode = (): boolean => ctx.virtualized() && ctx.logicalCollection.count() > 0

  function highlightLogical(
    nextIdx: number,
    reason: 'keyboard' | 'pointer' | 'none' = REASONS.none,
    event?: Event,
  ) {
    if (nextIdx < 0) {
      return
    }
    ctx.setHighlightedIndex(nextIdx, reason, event)
    const mountedEl = ctx.logicalCollection.getMountedElementAt(nextIdx)
    const scrollContainer = untrack(ctx.listElement) ?? untrack(el)
    if (mountedEl && scrollContainer) {
      scrollIntoViewWithin(mountedEl, scrollContainer)
    }
  }

  let focusedInputForOpen = false
  let focusedVirtualPopupForOpen = false
  let focusedVirtualTarget: HTMLElement | undefined
  createEffect(
    () => {
      const isOpen = ctx.open()
      const node = el()
      const logical = isLogicalMode()
      const list = logical ? [] : ctx.items()
      const logicalCount = logical ? ctx.logicalCollection.count() : 0
      const listEl = logical && !filterCtx ? ctx.listElement() : undefined
      const input = filterCtx?.inputElement()
      let initialIndex = -1
      if (isOpen && node && !filterCtx) {
        if (logical) {
          if (untrack(ctx.highlightedIndex) === null && logicalCount > 0) {
            const selectedIdx = ctx.logicalCollection.findIndex(
              (entry, idx) =>
                !ctx.logicalCollection.isIndexDisabled(idx) && ctx.isValueSelected(entry.value),
            )
            initialIndex =
              selectedIdx >= 0 ? selectedIdx : ctx.logicalCollection.getFirstEnabledIndex()
          }
        } else if (list.length > 0 && !untrack(ctx.highlightedId)) {
          const selectedIdx = list.findIndex(
            (item) => !item.disabled() && ctx.isValueSelected(item.value),
          )
          initialIndex =
            selectedIdx >= 0 ? selectedIdx : findBoundaryEnabledIndex(list, false, false)
        }
      }
      return {
        isOpen,
        node,
        listEl,
        logical,
        count: logical ? logicalCount : list.length,
        input,
        initialIndex,
      }
    },
    ({ isOpen, node, listEl, logical, count, input, initialIndex }) => {
      if (!isOpen) {
        focusedInputForOpen = false
        focusedVirtualPopupForOpen = false
        focusedVirtualTarget = undefined
        return
      }
      if (!node) {
        return
      }
      if (filterCtx) {
        if (input && !focusedInputForOpen) {
          focusedInputForOpen = true
          focusWithoutScrolling(input)
        } else if (!input && !focusedInputForOpen) {
          focusWithoutScrolling(node)
        }
        return
      }
      if (logical) {
        // In virtualized mode the actual listbox element (explicit Select.List when present,
        // otherwise Select.Popup) owns stable DOM focus and exposes `aria-activedescendant`
        // so unmounting scrolled items never drops focus.
        const target = listEl ?? node
        if (!focusedVirtualPopupForOpen) {
          focusedVirtualPopupForOpen = true
          focusedVirtualTarget = target
          focusWithoutScrolling(target)
        } else if (
          listEl &&
          focusedVirtualTarget === node &&
          node.ownerDocument.activeElement === node
        ) {
          // Transfer focus once when an explicit Select.List registers after the initial popup
          // focus, without stealing focus if the user has already moved focus elsewhere.
          focusedVirtualTarget = listEl
          focusWithoutScrolling(listEl)
        }
        if (count > 0 && untrack(ctx.highlightedIndex) === null && initialIndex >= 0) {
          untrack(() => highlightLogical(initialIndex))
        }
        return
      }
      if (count > 0 && !untrack(ctx.highlightedId)) {
        if (initialIndex >= 0) {
          untrack(() => highlightByIndex(initialIndex))
        } else {
          focusWithoutScrolling(node)
        }
      } else if (count === 0) {
        focusWithoutScrolling(node)
      }
    },
  )

  createEffect(ctx.open, (isOpen) => {
    if (!isOpen) {
      return
    }
    return () => {
      const finalFocus = untrack(() => props.finalFocus)
      if (finalFocus === false) {
        return
      }
      const target =
        typeof finalFocus === 'function'
          ? finalFocus()
          : finalFocus instanceof HTMLElement
            ? finalFocus
            : untrack(ctx.triggerElement)
      if (target) {
        focusTrigger(target)
      }
    }
  })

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
    isEscapeEnabled: () => untrack(ctx.closeOnEscape),
    isOutsidePressEnabled: () => untrack(ctx.closeOnOutsidePress),
    createDetails: (reason, event) =>
      createChangeEventDetails(
        reason,
        event as KeyboardEvent | PointerEvent,
        untrack(ctx.triggerElement),
      ),
    onDismiss(_reason, _event, details) {
      ctx.setOpen(false, details)
    },
  })

  const openTypeahead = createTypeahead({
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

  const logicalTypeahead = createTypeahead({
    items: () => [...ctx.logicalItems()],
    getText: (item) => item.label,
    isDisabled: (item) => item.disabled || ctx.isItemDisabled(item.value),
    getActiveIndex: () => untrack(ctx.highlightedIndex) ?? -1,
    onMatch(_item, index) {
      highlightLogical(index, REASONS.keyboard)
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

  const rest = omit(props, 'finalFocus', 'ref', 'onKeyDown')

  return (
    <Render
      defaultTag="div"
      state={state}
      id={filterCtx || ctx.hasExplicitList() ? props.id : (props.id ?? ctx.listId())}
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
      aria-activedescendant={
        !filterCtx && !ctx.hasExplicitList() && ctx.virtualized() ? ctx.highlightedId() : undefined
      }
      tabindex={-1}
      {...ctx.transition.dataAttrs}
      data-side={renderedSide()}
      data-align={ctx.align()}
      {...rest}
      ref={[props.ref, transitionRef, popupRef, (node) => setEl(node)]}
      baseStyle={baseStyle()}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        if (event.key === 'Tab') {
          ctx.setOpen(
            false,
            createChangeEventDetails(REASONS.focusOut, event, untrack(ctx.triggerElement)),
          )
          return
        }

        const shouldLoop = untrack(ctx.loopFocus)
        const isLogical = untrack(isLogicalMode)

        if (isLogical) {
          const currentLogical = untrack(ctx.highlightedIndex)

          if (event.key === 'ArrowDown' || event.key === 'PageDown') {
            event.preventDefault()
            const next = ctx.logicalCollection.getNextEnabledIndex(currentLogical, 'next', {
              loop: event.key === 'ArrowDown' ? shouldLoop : false,
              step: event.key === 'PageDown' ? 10 : 1,
            })
            highlightLogical(next, REASONS.keyboard, event)
            return
          }

          if (event.key === 'ArrowUp' || event.key === 'PageUp') {
            event.preventDefault()
            const next = ctx.logicalCollection.getNextEnabledIndex(currentLogical, 'prev', {
              loop: event.key === 'ArrowUp' ? shouldLoop : false,
              step: event.key === 'PageUp' ? 10 : 1,
            })
            highlightLogical(next, REASONS.keyboard, event)
            return
          }

          if (event.key === 'Home') {
            event.preventDefault()
            highlightLogical(ctx.logicalCollection.getFirstEnabledIndex(), REASONS.keyboard, event)
            return
          }

          if (event.key === 'End') {
            event.preventDefault()
            highlightLogical(ctx.logicalCollection.getLastEnabledIndex(), REASONS.keyboard, event)
            return
          }

          if (event.key === 'Enter' || (event.key === ' ' && !logicalTypeahead.isTyping)) {
            event.preventDefault()
            if (
              currentLogical !== null &&
              currentLogical >= 0 &&
              !ctx.logicalCollection.isIndexDisabled(currentLogical)
            ) {
              const logical = ctx.logicalCollection.getItemAt(currentLogical)
              if (logical) {
                const mountedEl =
                  ctx.logicalCollection.getMountedElementAt(currentLogical) ?? undefined
                const details = createChangeEventDetails(REASONS.itemPress, event, mountedEl)
                ctx.selectValue(logical.value, details)
                if (!details.isCanceled && untrack(ctx.closeOnSelect)) {
                  ctx.setOpen(false, createChangeEventDetails(REASONS.itemPress, event, mountedEl))
                }
              }
            }
            return
          }

          if (!filterCtx) {
            logicalTypeahead.handleKeyDown(event)
          }
          return
        }

        const list = untrack(ctx.items)
        const currentId = untrack(ctx.highlightedId)
        const currentIndex = list.findIndex((item) => item.id === currentId)

        if (event.key === 'ArrowDown') {
          event.preventDefault()
          const next = findNextEnabledIndex(list, currentIndex, 1, shouldLoop, false)
          if (next >= 0) {
            highlightByIndex(next, REASONS.keyboard, event)
          }
          return
        }

        if (event.key === 'ArrowUp') {
          event.preventDefault()
          const next = findNextEnabledIndex(list, currentIndex, -1, shouldLoop, false)
          if (next >= 0) {
            highlightByIndex(next, REASONS.keyboard, event)
          }
          return
        }

        if (event.key === 'PageDown' || event.key === 'PageUp') {
          event.preventDefault()
          if (list.length > 0) {
            const delta = event.key === 'PageDown' ? 10 : -10
            const base =
              currentIndex >= 0 ? currentIndex : event.key === 'PageDown' ? 0 : list.length - 1
            const target = Math.max(0, Math.min(list.length - 1, base + delta))
            highlightByIndex(target, REASONS.keyboard, event)
          }
          return
        }

        if (event.key === 'Home') {
          event.preventDefault()
          const first = findBoundaryEnabledIndex(list, false, false)
          if (first >= 0) {
            highlightByIndex(first, REASONS.keyboard, event)
          }
          return
        }

        if (event.key === 'End') {
          event.preventDefault()
          const last = findBoundaryEnabledIndex(list, true, false)
          if (last >= 0) {
            highlightByIndex(last, REASONS.keyboard, event)
          }
          return
        }

        if (event.key === 'Enter' || (event.key === ' ' && !openTypeahead.isTyping)) {
          event.preventDefault()
          const active = list[currentIndex]
          if (active && !active.disabled()) {
            const details = createChangeEventDetails(REASONS.itemPress, event, active.element())
            ctx.selectValue(active.value, details)
            if (!details.isCanceled && untrack(ctx.closeOnSelect)) {
              ctx.setOpen(
                false,
                createChangeEventDetails(REASONS.itemPress, event, active.element()),
              )
            }
          }
          return
        }

        if (!filterCtx && openTypeahead.handleKeyDown(event)) {
          event.preventDefault()
        }
      })}
    />
  )
}

export namespace SelectPopup {
  export type Props = SelectPopupProps
  export type State = SelectPopupState
}
