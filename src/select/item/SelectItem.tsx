import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { createChangeEventDetails } from '../../internals/event-details'
import { ensureBaseUIEvent } from '../../internals/events'
import { dispatchClickWithModifiers, isVirtualClick } from '../../internals/pointer-events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf } from '../../internals/types'
import { callHandler, createId } from '../../internals/utils'
import {
  SelectItemProvider,
  useOptionalSelectGroupContext,
  useSelectContext,
} from '../root/SelectRootContext'
import type {
  SelectItemContextValue,
  SelectRootHighlightEventReason,
} from '../root/SelectRootContext'

// Vertical drag distance (squared, 8px) that marks a deliberate drag-to-select.
const DRAG_THRESHOLD_SQUARED = 64

export interface SelectItemState extends Record<string, unknown> {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
}

export interface SelectItemProps<Value = unknown> extends BaseUIComponentProps<
  'div',
  SelectItemState
> {
  /**
   * A unique value that identifies this select item.
   */
  value: Value
  /**
   * Specifies the text label to use when the item is matched during keyboard text navigation.
   */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Optional logical index of the item when rendered inside a virtualized list.
   */
  index?: number | undefined
  /**
   * Whether the component renders a native `<button>` element.
   * @default false
   */
  nativeButton?: boolean | undefined
}

/**
 * An individual option in the select popup.
 * Renders a `<div>` element.
 */
export function SelectItem<Value = unknown>(props: SelectItemProps<Value>): JSX.Element {
  const ctx = useSelectContext()
  const filterCtx = ctx.filter
  const groupCtx = useOptionalSelectGroupContext()
  const id = createId(() => props.id, 'select-item')

  const selected = (): boolean => ctx.isValueSelected(props.value)
  const resolvedIndex = createMemo<number | undefined>(() => {
    if (props.index !== undefined) {
      return props.index
    }
    if (!ctx.virtualized()) {
      return undefined
    }
    const idx = ctx.logicalCollection.findIndex((entry) =>
      ctx.isItemEqualToValue(entry.value, props.value),
    )
    return idx >= 0 ? idx : undefined
  })
  const disabled = (): boolean => {
    if (ctx.disabled() || Boolean(props.disabled)) {
      return true
    }
    const idx = resolvedIndex()
    if (idx !== undefined) {
      const logical = ctx.logicalCollection.getItemAt(idx)
      if (logical && ctx.isItemEqualToValue(logical.value, props.value) && logical.disabled) {
        return true
      }
    }
    return ctx.isItemDisabled(props.value)
  }
  const highlightedById = ctx.useItemHighlighted
    ? ctx.useItemHighlighted(id)
    : () => ctx.highlightedId() === id()
  const highlightedByIndex = ctx.useItemHighlightedByIndex?.(resolvedIndex)
  const highlighted = (): boolean => {
    if (ctx.virtualized()) {
      const idx = resolvedIndex()
      if (idx !== undefined) {
        return highlightedByIndex ? highlightedByIndex() : ctx.highlightedIndex() === idx
      }
    }
    return highlightedById()
  }

  function highlightSelf(reason: SelectRootHighlightEventReason = REASONS.none, event?: Event) {
    if (!ctx.open() || disabled()) {
      return
    }
    if (!untrack(highlighted)) {
      if (untrack(ctx.virtualized)) {
        const idx = untrack(resolvedIndex)
        if (idx !== undefined) {
          ctx.setHighlightedIndex(idx, reason, event)
          return
        }
      }
      ctx.setHighlightedId(id(), reason, event)
    }
  }

  const state: SelectItemState = {
    get selected() {
      return selected()
    },
    get highlighted() {
      return highlighted()
    },
    get disabled() {
      return disabled()
    },
  }

  const rest = omit(
    props,
    'value',
    'label',
    'disabled',
    'index',
    'nativeButton',
    'ref',
    'id',
    'onFocus',
    'onMouseDown',
    'onPointerDown',
    'onPointerMove',
    'onPointerLeave',
    'onPointerEnter',
    'onMouseUp',
    'onClick',
  )

  const handleMouseDown: ElementPropsOf<'div'>['onMouseDown'] = (event) => {
    const baseEvent = ensureBaseUIEvent(event)
    callHandler(baseEvent, props.onMouseDown)
    if (baseEvent.baseUIHandlerPrevented) {
      return
    }
    if (filterCtx || untrack(ctx.virtualized)) {
      // In filterable or virtualized select, the input or listbox container holds stable focus;
      // prevent stealing focus onto an ephemeral item element on click.
      baseEvent.preventDefault()
    }
  }

  const handleFocus: ElementPropsOf<'div'>['onFocus'] = (event) => {
    const baseEvent = ensureBaseUIEvent(event)
    callHandler(baseEvent, props.onFocus)
    if (baseEvent.baseUIHandlerPrevented) {
      return
    }
    highlightSelf(REASONS.none, baseEvent)
  }

  // Pointer type of the last interaction with this item, and whether the current press started on
  // it. A real mouse click only commits when the press began on the item: opening the popup on
  // mousedown can place an item under a cursor that never pressed it.
  let pointerType: string | undefined
  let allowMouseSelection = false

  const handlePointerEnter: ElementPropsOf<'div'>['onPointerEnter'] = (event) => {
    pointerType = event.pointerType
    callHandler(ensureBaseUIEvent(event), props.onPointerEnter)
  }

  const handlePointerDown: ElementPropsOf<'div'>['onPointerDown'] = (event) => {
    pointerType = event.pointerType
    allowMouseSelection = true
    ctx.selection.dragY = 0
    const baseEvent = ensureBaseUIEvent(event)
    callHandler(baseEvent, props.onPointerDown)
    if (baseEvent.baseUIHandlerPrevented) {
      return
    }
    if (filterCtx) {
      filterCtx.setKeyboardModality(false)
    }
    highlightSelf(REASONS.pointer, baseEvent)
  }

  const handlePointerMove: ElementPropsOf<'div'>['onPointerMove'] = (event) => {
    // Dragging with the button held (from a trigger press) counts toward a deliberate drag-select.
    if (event.pointerType === 'mouse' && event.buttons === 1) {
      const selection = ctx.selection
      selection.dragY += event.movementY
      if (selection.dragY ** 2 >= DRAG_THRESHOLD_SQUARED) {
        selection.allowUnselectedMouseUp = true
      }
    }
    const baseEvent = ensureBaseUIEvent(event)
    callHandler(baseEvent, props.onPointerMove)
    if (
      baseEvent.baseUIHandlerPrevented ||
      baseEvent.pointerType === 'touch' ||
      !ctx.highlightItemOnHover()
    ) {
      return
    }
    if (filterCtx) {
      filterCtx.setKeyboardModality(false)
    }
    highlightSelf(REASONS.pointer, baseEvent)
  }

  const handlePointerLeave: ElementPropsOf<'div'>['onPointerLeave'] = (event) => {
    const baseEvent = ensureBaseUIEvent(event)
    callHandler(baseEvent, props.onPointerLeave)
    if (
      baseEvent.baseUIHandlerPrevented ||
      !ctx.open() ||
      !ctx.highlightItemOnHover() ||
      baseEvent.pointerType === 'touch' ||
      !untrack(highlighted) ||
      filterCtx?.autoHighlight() === 'always'
    ) {
      return
    }
    const relatedTarget = baseEvent.relatedTarget
    if (
      relatedTarget instanceof Node &&
      untrack(ctx.items).some((item) => item.element()?.contains(relatedTarget))
    ) {
      return
    }
    ctx.setHighlightedId(undefined, REASONS.pointer, baseEvent)
  }

  const handleMouseUp: ElementPropsOf<'div'>['onMouseUp'] = (event) => {
    callHandler(ensureBaseUIEvent(event), props.onMouseUp)
    const selection = ctx.selection
    selection.dragY = 0

    if (disabled() || pointerType === 'touch') {
      return
    }
    // A press that started on the item commits through the click event.
    if (allowMouseSelection) {
      return
    }
    if (!(selected() ? selection.allowSelectedMouseUp : selection.allowUnselectedMouseUp)) {
      return
    }

    const node = event.currentTarget as HTMLElement
    allowMouseSelection = true
    // Drag selection has no mousedown on the item. Focus it before the synthetic click so arrow
    // navigation continues from the selected item (except in filterable or virtualized mode where
    // the input or listbox container owns stable DOM focus).
    if (!filterCtx && !untrack(ctx.virtualized)) {
      node.focus({ preventScroll: true })
    }
    // `detail: 1` and `pointerType: 'mouse'` mark this as a mouse gesture, not a keyboard press.
    dispatchClickWithModifiers(node, event, { detail: 1, pointerType: 'mouse' })
    allowMouseSelection = false
  }

  const handleClick: ElementPropsOf<'div'>['onClick'] = (event) => {
    const baseEvent = ensureBaseUIEvent(event)
    callHandler(baseEvent, props.onClick)

    const isMouseClick = pointerType !== 'touch'
    const clickPointerType = (event as { pointerType?: string }).pointerType
    // Generic no-pointer `detail === 0` clicks stay tied to highlight state. Virtual clicks that
    // carry browser pointer data, including an empty string from assistive technology, can
    // activate unhighlighted items.
    const isVirtualMouseClick =
      isMouseClick &&
      isVirtualClick(event) &&
      (clickPointerType !== undefined || untrack(highlighted))
    // Real mouse clicks must start on the item. A filterable popup never covers the trigger.
    const isInvalidMouseClick =
      !filterCtx && isMouseClick && !isVirtualMouseClick && !allowMouseSelection
    allowMouseSelection = false

    if (baseEvent.baseUIHandlerPrevented || disabled() || ctx.readOnly() || isInvalidMouseClick) {
      return
    }
    highlightSelf(REASONS.pointer, baseEvent)
    const details = createChangeEventDetails(
      REASONS.itemPress,
      baseEvent,
      baseEvent.currentTarget as Element,
    )
    ctx.selectValue(props.value, details)
    if (!details.isCanceled && untrack(ctx.closeOnSelect)) {
      ctx.setOpen(
        false,
        createChangeEventDetails(REASONS.itemPress, baseEvent, baseEvent.currentTarget as Element),
      )
    }
  }

  // Fast path for standard (non-filterable) Select: avoid per-item signals, mount-time
  // textContent measurements, registration effects, and redundant <Show> scopes.
  let providerValue: SelectItemContextValue
  let bindRef: (node: HTMLElement) => void
  let visible: (() => boolean) | undefined

  if (!filterCtx) {
    let elNode: HTMLElement | undefined
    let registeredId: string | undefined
    let registeredIndex: number | undefined
    let unregisterItem: (() => void) | undefined
    const [textElement, setTextElement] = createSignal<HTMLElement | undefined>(undefined)

    const resolvedLabel = (): string => {
      if (props.label !== undefined) {
        return props.label
      }
      const text = textElement()?.textContent?.trim()
      if (text) {
        return text
      }
      const measured = elNode?.textContent?.trim()
      return measured || String(props.value)
    }

    const registerCurrent = (
      node: HTMLElement,
      itemId: string,
      itemIndex: number | undefined,
    ): void => {
      unregisterItem?.()
      registeredId = itemId
      registeredIndex = itemIndex
      unregisterItem = ctx.registerItem({
        id: itemId,
        get value() {
          return props.value
        },
        label: resolvedLabel,
        disabled,
        element: () => elNode,
        textElement,
        index: itemIndex !== undefined ? () => itemIndex : resolvedIndex,
      })
    }

    bindRef = (node: HTMLElement): void => {
      const currentId = untrack(id)
      const currentIdx = untrack(ctx.virtualized) ? untrack(resolvedIndex) : undefined
      if (
        elNode === node &&
        registeredId === currentId &&
        registeredIndex === currentIdx &&
        unregisterItem
      ) {
        return
      }
      elNode = node
      registerCurrent(node, currentId, currentIdx)
    }

    createEffect(
      () => ({
        itemId: id(),
        itemIndex: ctx.virtualized() ? resolvedIndex() : undefined,
      }),
      ({ itemId, itemIndex }) => {
        if (!elNode || (itemId === registeredId && itemIndex === registeredIndex)) {
          return
        }
        registerCurrent(elNode, itemId, itemIndex)
      },
    )

    onCleanup(() => {
      unregisterItem?.()
      unregisterItem = undefined
      registeredId = undefined
      elNode = undefined
    })

    providerValue = {
      selected,
      highlighted,
      disabled,
      setTextLabel() {},
      setTextElement,
    }
  } else {
    const [el, setEl] = createSignal<HTMLElement>()
    const [textElement, setTextElement] = createSignal<HTMLElement | undefined>(undefined)
    const [textLabel, setTextLabel] = createSignal<string>('')
    const [measuredLabel, setMeasuredLabel] = createSignal<string>('')

    createEffect(el, (node) => {
      if (!node) {
        return
      }
      const text = node.textContent?.trim() ?? ''
      if (text) {
        setMeasuredLabel(text)
      }
    })

    const itemText = (): string | undefined => {
      if (props.label !== undefined) {
        return props.label
      }
      const text = textLabel()
      if (text) {
        return text
      }
      const measured = measuredLabel()
      return measured || undefined
    }

    const itemVisible = createMemo(() => {
      if (filterCtx.isManualFilter()) {
        return true
      }
      const text = itemText()
      if (text === undefined) {
        return true
      }
      return filterCtx.matchesQuery(text)
    })
    visible = itemVisible

    const resolvedLabel = () => itemText() ?? el()?.textContent?.trim() ?? String(props.value)

    createEffect(
      () => ({
        itemId: id(),
        value: props.value,
        node: el(),
        isVisible: itemVisible(),
        itemIndex: ctx.virtualized() ? resolvedIndex() : undefined,
      }),
      ({ itemId, value, node, isVisible, itemIndex }) => {
        if (!node || !isVisible) {
          return
        }
        return ctx.registerItem({
          id: itemId,
          value,
          label: resolvedLabel,
          disabled,
          element: () => el(),
          textElement: () => textElement(),
          index: itemIndex !== undefined ? () => itemIndex : resolvedIndex,
        })
      },
    )

    if (groupCtx) {
      createEffect(itemVisible, (isVisible) => {
        if (!isVisible) {
          return
        }
        return groupCtx.registerVisibleItem()
      })
    }

    bindRef = (node: HTMLElement) => setEl(node)
    providerValue = {
      selected,
      highlighted,
      disabled,
      setTextLabel,
      setTextElement,
    }
  }

  return (
    <SelectItemProvider value={providerValue}>
      <Show when={visible?.() ?? true}>
        <Render
          defaultTag="div"
          state={state}
          role="option"
          aria-selected={selected() ? 'true' : 'false'}
          aria-disabled={disabled() ? 'true' : undefined}
          aria-posinset={
            ctx.virtualized() && resolvedIndex() !== undefined
              ? ctx.logicalCollection.getItemAriaPosition(resolvedIndex()!)?.['aria-posinset']
              : undefined
          }
          aria-setsize={
            ctx.virtualized() && resolvedIndex() !== undefined
              ? ctx.logicalCollection.getItemAriaPosition(resolvedIndex()!)?.['aria-setsize']
              : undefined
          }
          tabindex={filterCtx || ctx.virtualized() ? -1 : highlighted() ? 0 : -1}
          data-selected={selected()}
          data-highlighted={highlighted()}
          data-disabled={disabled()}
          {...rest}
          id={id()}
          ref={[props.ref, bindRef]}
          onMouseDown={handleMouseDown}
          onFocus={handleFocus}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onPointerEnter={handlePointerEnter}
          onMouseUp={handleMouseUp}
          onClick={handleClick}
        />
      </Show>
    </SelectItemProvider>
  )
}

export namespace SelectItem {
  export type Props<Value = unknown> = SelectItemProps<Value>
  export type State = SelectItemState
}
