import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { invokeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { useRatingRootContext } from '../root/RatingRootContext'

import { RatingItemContextProvider } from './RatingItemContext'

export interface RatingItemState extends Record<string, unknown> {
  /**
   * The 1-based index of this rating item.
   */
  index: number
  /**
   * Whether the rating item is fully filled according to the active display value.
   */
  filled: boolean
  /**
   * Whether the rating item is half-filled according to the active display value.
   */
  half: boolean
  /**
   * Whether the rating item is part of an active hover preview.
   */
  highlighted: boolean
  /**
   * Whether the committed rating value lands on this item.
   */
  checked: boolean
  /**
   * Whether the rating item is disabled.
   */
  disabled: boolean
  /**
   * Whether the rating item is read-only.
   */
  readOnly: boolean
  /**
   * Whether a non-zero rating is required before submitting a form.
   */
  required: boolean
  /**
   * The orientation of the rating control.
   */
  orientation: Orientation
}

export interface RatingItemProps extends BaseUIComponentProps<'span', RatingItemState> {
  /**
   * The 1-based index of this rating item (from `1` to `count`).
   */
  index: number
  /**
   * Whether this rating item should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * An individual interactive rating unit (such as a star).
 * Renders a `<span>` element with `role="radio"`.
 */
export function RatingItem(props: RatingItemProps): JSX.Element {
  const {
    value,
    hoverValue,
    displayValue,
    count,
    allowHalf,
    orientation,
    disabled: rootDisabled,
    readOnly,
    required,
    activeTabIndex,
    setFocusedIndex,
    setHoverValue,
    selectValue,
    registerItem,
    getItemAriaLabel,
  } = useRatingRootContext()
  const direction = useDirection()

  const [itemEl, setItemEl] = createSignal<HTMLElement | undefined>(undefined)
  let cachedRect: DOMRect | null = null

  const index = (): number => props.index
  const disabled = createMemo((): boolean => Boolean(rootDisabled() || props.disabled))

  const filled = createMemo((): boolean => displayValue() >= index())
  const half = createMemo((): boolean => {
    if (!allowHalf()) {
      return false
    }
    const current = displayValue()
    return current >= index() - 0.5 && current < index()
  })
  const highlighted = createMemo((): boolean => {
    const hovered = hoverValue()
    if (hovered === null) {
      return false
    }
    return hovered >= index() || (allowHalf() && hovered >= index() - 0.5)
  })
  const checked = createMemo((): boolean => {
    const committed = value()
    return committed > index() - 1 && committed <= index()
  })

  createEffect(
    () => itemEl(),
    (el) => {
      if (!el) {
        return
      }
      return registerItem({
        index,
        element: () => el,
        disabled,
      })
    },
  )

  const resolvePointerValue = (
    event: { clientX: number; clientY: number },
    el: HTMLElement,
  ): number => {
    const itemIndex = untrack(index)
    if (!untrack(allowHalf)) {
      return itemIndex
    }

    const rect = cachedRect ?? el.getBoundingClientRect()
    if (untrack(orientation) === 'vertical') {
      if (rect.height <= 0) {
        return itemIndex
      }
      const offset = event.clientY - rect.top
      return offset < rect.height / 2 ? itemIndex - 0.5 : itemIndex
    }

    if (rect.width <= 0) {
      return itemIndex
    }
    const isRtl = untrack(direction) === 'rtl'
    const offset = isRtl ? rect.right - event.clientX : event.clientX - rect.left
    return offset < rect.width / 2 ? itemIndex - 0.5 : itemIndex
  }

  const handlePointerEnter = (
    event: PointerEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): void => {
    if (untrack(disabled) || untrack(readOnly)) {
      return
    }
    if (untrack(allowHalf)) {
      cachedRect = event.currentTarget.getBoundingClientRect()
    }
    setHoverValue(resolvePointerValue(event, event.currentTarget))
  }

  const handlePointerMove = (
    event: PointerEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): void => {
    if (!untrack(allowHalf) || untrack(disabled) || untrack(readOnly)) {
      return
    }
    setHoverValue(resolvePointerValue(event, event.currentTarget))
  }

  const handlePointerLeave = (): void => {
    cachedRect = null
  }

  const handleClick = (
    event: MouseEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): void => {
    if (event.defaultPrevented || untrack(disabled) || untrack(readOnly)) {
      return
    }
    const nextValue = resolvePointerValue(event, event.currentTarget)
    selectValue(nextValue, REASONS.itemPress, event, event.currentTarget)
    if (untrack(hoverValue) !== null) {
      setHoverValue(untrack(value) === 0 ? null : nextValue)
    }
    event.currentTarget.focus()
  }

  const handleFocus = (): void => {
    if (!untrack(disabled)) {
      setFocusedIndex(untrack(index))
    }
  }

  const handleKeyDown = (
    event: KeyboardEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): void => {
    if (event.defaultPrevented || untrack(disabled) || untrack(readOnly)) {
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      selectValue(untrack(index), REASONS.keyboard, event, event.currentTarget)
    }
  }

  const onPointerEnter = (
    event: PointerEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onPointerEnter as any, handlePointerEnter)
  }

  const onPointerMove = (
    event: PointerEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onPointerMove as any, handlePointerMove)
  }

  const onPointerLeave = (
    event: PointerEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onPointerLeave as any, handlePointerLeave)
  }

  const onClick = (
    event: MouseEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onClick as any, handleClick)
  }

  const onFocus = (
    event: FocusEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onFocus as any, handleFocus)
  }

  const onKeyDown = (
    event: KeyboardEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): void => {
    invokeHandlers(event, props.onKeyDown as any, handleKeyDown)
  }

  const setItemRef = (el: HTMLElement): void => {
    setItemEl(el)
  }

  const computedTabIndex = createMemo((): number | undefined => {
    if (disabled()) {
      return undefined
    }
    if (props.tabindex !== undefined) {
      return props.tabindex as number
    }
    return index() === activeTabIndex() ? 0 : -1
  })

  const computedAriaLabel = createMemo((): string | undefined => {
    if (props['aria-label'] !== undefined || props['aria-labelledby'] !== undefined) {
      return props['aria-label'] as string | undefined
    }
    const committed = value()
    const isCommittedHalf = allowHalf() && checked() && committed === index() - 0.5
    return getItemAriaLabel(isCommittedHalf ? committed : index())
  })

  const state: RatingItemState = {
    get index() {
      return index()
    },
    get filled() {
      return filled()
    },
    get half() {
      return half()
    },
    get highlighted() {
      return highlighted()
    },
    get checked() {
      return checked()
    },
    get disabled() {
      return disabled()
    },
    get readOnly() {
      return readOnly()
    },
    get required() {
      return required()
    },
    get orientation() {
      return orientation()
    },
  }

  const rest = omit(
    props,
    'ref',
    'index',
    'disabled',
    'tabindex',
    'aria-label',
    'onPointerEnter',
    'onPointerMove',
    'onPointerLeave',
    'onClick',
    'onFocus',
    'onKeyDown',
  )

  return (
    <RatingItemContextProvider value={{ state }}>
      <Render
        defaultTag="span"
        state={state}
        role="radio"
        tabindex={computedTabIndex()}
        aria-checked={checked() ? 'true' : 'false'}
        aria-disabled={disabled() ? 'true' : undefined}
        aria-readonly={readOnly() ? 'true' : undefined}
        aria-setsize={count()}
        aria-posinset={index()}
        aria-label={computedAriaLabel()}
        data-filled={filled()}
        data-half={half()}
        data-highlighted={highlighted()}
        data-checked={checked()}
        data-disabled={disabled()}
        data-readonly={readOnly()}
        data-required={required()}
        data-orientation={orientation()}
        {...rest}
        ref={[props.ref, setItemRef]}
        onPointerEnter={onPointerEnter}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onClick={onClick}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
      />
    </RatingItemContextProvider>
  )
}

export namespace RatingItem {
  export type State = RatingItemState
  export type Props = RatingItemProps
}
