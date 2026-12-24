import { platform } from '@floating-ui/dom'
import type { ClientRectObject, ReferenceElement } from '@floating-ui/dom'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { useOptionalDirectionContext } from '../../internals/direction-context'
import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { attachEventListener } from '../../internals/event-listener'
import { isWebKitEngine } from '../../internals/overlay/dom'
import { useFloatingPosition } from '../../internals/overlay/floating'
import { InternalBackdrop } from '../../internals/overlay/internal-backdrop'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import type {
  Align,
  BaseUIComponentProps,
  CollisionAvoidance,
  CollisionBoundary,
  CollisionPadding,
  PositionMethod,
  PositionerOffset,
  Side,
} from '../../internals/types'
import { clamp } from '../../internals/utils'
import { useSelectContext } from '../root/SelectRootContext'

export interface SelectPositionerState extends Record<string, unknown> {
  open: boolean
  side: Side | 'none'
  align: Align
  anchorHidden: boolean
  instant: 'click' | 'dismiss' | undefined
  transitionStatus: TransitionStatus
}

export interface SelectPositionerProps extends BaseUIComponentProps<'div', SelectPositionerState> {
  /**
   * An element to position the popup against.
   */
  anchor?: ReferenceElement | (() => ReferenceElement | undefined) | null | undefined
  /**
   * Determines which CSS `position` property to use.
   * @default 'absolute'
   */
  positionMethod?: PositionMethod | undefined
  /**
   * Which side of the anchor element to align the popup against.
   * @default 'bottom'
   */
  side?: Side | undefined
  /**
   * How to align the popup relative to the specified side.
   * @default 'center'
   */
  align?: Align | undefined
  /**
   * Distance between the anchor and the popup in pixels.
   * @default 0
   */
  sideOffset?: PositionerOffset | undefined
  /**
   * Additional offset along the alignment axis in pixels.
   * @default 0
   */
  alignOffset?: PositionerOffset | undefined
  /**
   * An element or a rectangle that delimits the area that the popup is confined to.
   * @default 'clipping-ancestors'
   */
  collisionBoundary?: CollisionBoundary | undefined
  /**
   * Additional space to maintain from the edge of the collision boundary.
   * @default 5
   */
  collisionPadding?: CollisionPadding | undefined
  /**
   * Minimum distance to maintain between the arrow and the edges of the popup.
   * @default 5
   */
  arrowPadding?: number | undefined
  /**
   * Whether to maintain the popup in the viewport after the anchor element was scrolled out of view.
   * @default false
   */
  sticky?: boolean | undefined
  /**
   * Whether to disable the popup tracking any layout shift of its positioning anchor.
   * @default false
   */
  disableAnchorTracking?: boolean | undefined
  /**
   * Determines how to handle collisions when positioning the popup.
   */
  collisionAvoidance?: CollisionAvoidance | undefined
  /**
   * Whether the positioner overlaps the trigger so the selected item's text is aligned with the trigger's value text.
   * Ignored in a filterable select.
   * @default true
   */
  alignItemWithTrigger?: boolean | undefined
}

const SCROLL_EDGE_TOLERANCE_PX = 1
const TRIGGER_COLLISION_THRESHOLD_PX = 20

const TRANSFORM_STYLE_RESETS = [
  ['transform', 'none'],
  ['scale', '1'],
  ['translate', '0 0'],
] as const

type TransformStyleProperty = (typeof TRANSFORM_STYLE_RESETS)[number][0]

function unsetTransformStyles(popupElement: HTMLElement) {
  const { style } = popupElement
  const originalStyles = {} as Record<TransformStyleProperty, string>

  for (const [property, value] of TRANSFORM_STYLE_RESETS) {
    originalStyles[property] = style.getPropertyValue(property)
    style.setProperty(property, value, 'important')
  }

  return () => {
    for (const [property] of TRANSFORM_STYLE_RESETS) {
      const originalValue = originalStyles[property]
      if (originalValue) {
        style.setProperty(property, originalValue)
      } else {
        style.removeProperty(property)
      }
    }
  }
}

function normalizeRect(
  rect: DOMRect | DOMRectReadOnly,
  scale: { x: number; y: number },
): ClientRectObject {
  const x = rect.left / scale.x
  const y = rect.top / scale.y
  const width = rect.width / scale.x
  const height = rect.height / scale.y
  return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height }
}

function getMaxPopupHeight(popupStyles: CSSStyleDeclaration): number {
  const maxHeightStyle = popupStyles.maxHeight
  return maxHeightStyle.endsWith('px') ? Number.parseFloat(maxHeightStyle) || Infinity : Infinity
}

function getMaxScrollTop(scroller: HTMLElement): number {
  return Math.max(0, scroller.scrollHeight - scroller.clientHeight)
}

/**
 * Grows an item-aligned popup as its list scrolls, consuming scroll distance in height until the
 * popup fills the viewport (or its `max-height`). Returns whether the maximum height was reached.
 */
function growAlignedPopupOnScroll(
  positioner: HTMLElement,
  popup: HTMLElement,
  scroller: HTMLElement,
): boolean {
  const isTopPositioned = positioner.style.top === '0px'
  const isBottomPositioned = positioner.style.bottom === '0px'
  if (!isTopPositioned && !isBottomPositioned) {
    return false
  }

  const scale = platform.getScale(positioner) as { x: number; y: number }
  const currentHeight = positioner.getBoundingClientRect().height / scale.y
  const doc = positioner.ownerDocument
  const win = doc.defaultView ?? window
  const positionerStyles = win.getComputedStyle(positioner)
  const marginTop = Number.parseFloat(positionerStyles.marginTop)
  const marginBottom = Number.parseFloat(positionerStyles.marginBottom)
  const maxPopupHeight = getMaxPopupHeight(win.getComputedStyle(popup))
  const maxAvailableHeight = Math.min(
    doc.documentElement.clientHeight - marginTop - marginBottom,
    maxPopupHeight,
  )

  const scrollTop = scroller.scrollTop
  const maxScrollTop = getMaxScrollTop(scroller)
  const diff = isTopPositioned ? maxScrollTop - scrollTop : scrollTop
  const nextHeight = Math.min(currentHeight + diff, maxAvailableHeight)

  if (diff <= SCROLL_EDGE_TOLERANCE_PX) {
    const heightDelta = clamp(diff, 0, maxAvailableHeight - currentHeight)
    if (heightDelta > 0) {
      // Consume the remaining scroll in height.
      positioner.style.height = `${currentHeight + heightDelta}px`
    }
    scroller.scrollTop = isTopPositioned ? maxScrollTop : 0
    return maxAvailableHeight - (currentHeight + heightDelta) <= SCROLL_EDGE_TOLERANCE_PX
  }

  // `Infinity` requests a scroll to the recomputed maximum offset.
  let nextScrollTop: number | null = null
  if (maxAvailableHeight - nextHeight > SCROLL_EDGE_TOLERANCE_PX) {
    nextScrollTop = isTopPositioned ? Infinity : 0
  } else if (isBottomPositioned && scrollTop < maxScrollTop) {
    const overshoot = currentHeight + diff - maxAvailableHeight
    nextScrollTop = scrollTop - (diff - overshoot)
  }

  const nextPositionerHeight = Math.ceil(nextHeight)
  if (nextPositionerHeight !== 0) {
    positioner.style.height = `${nextPositionerHeight}px`
  }

  if (nextScrollTop !== null) {
    // Recompute bounds after resizing (clientHeight likely changed).
    const target = clamp(nextScrollTop, 0, getMaxScrollTop(scroller))
    // Avoid adjustments that re-trigger scroll events forever.
    if (Math.abs(scroller.scrollTop - target) > SCROLL_EDGE_TOLERANCE_PX) {
      scroller.scrollTop = target
    }
  }

  return nextPositionerHeight >= maxAvailableHeight - SCROLL_EDGE_TOLERANCE_PX
}

function clearAlignStyles(positioner: HTMLElement | undefined, popup: HTMLElement | undefined) {
  if (positioner) {
    positioner.style.transform = ''
    positioner.style.top = '0'
    positioner.style.left = '0'
    positioner.style.bottom = ''
    positioner.style.height = ''
    positioner.style.maxHeight = ''
    positioner.style.marginTop = ''
    positioner.style.marginBottom = ''
  }
  if (popup) {
    popup.style.height = ''
  }
}

/**
 * Positions the select popup against the trigger.
 * Renders a `<div>` element.
 */
export function SelectPositioner(props: SelectPositionerProps): JSX.Element {
  const ctx = useSelectContext()
  const filterCtx = ctx.filter
  const directionCtx = useOptionalDirectionContext()
  const [el, setEl] = createSignal<HTMLElement>()
  const [positioned, setPositioned] = createSignal(false)

  const positionerRef = createElementSetterRef(ctx.setPositionerElement)

  const requestedSide = createMemo<Side>(() => props.side ?? 'bottom')
  const requestedAlign = createMemo<Align>(() => props.align ?? 'center')
  const alignItemWithTriggerProp = createMemo(
    () => !filterCtx && (props.alignItemWithTrigger ?? true),
  )
  const [controlledAlign, setControlledAlign] = createSignal<boolean>((prev) => {
    const desired = alignItemWithTriggerProp()
    if (!ctx.mounted() || prev === undefined) {
      return desired
    }
    return prev
  })

  createEffect(ctx.mounted, (mounted) => {
    if (!mounted) {
      clearAlignStyles(untrack(el), untrack(ctx.popupElement))
    }
  })

  // Touch opens use regular anchored positioning: a finger covers the aligned item text.
  const alignItemWithTriggerActive = createMemo(
    () => ctx.mounted() && controlledAlign() && ctx.openMethod() !== 'touch',
  )

  createEffect(alignItemWithTriggerActive, (active) => {
    ctx.setAlignItemWithTriggerActive(active)
  })

  createEffect(
    () => ({ s: requestedSide(), a: requestedAlign() }),
    ({ s, a }) => {
      ctx.setSide(s)
      ctx.setAlign(a)
    },
  )

  useFloatingPosition({
    open: ctx.mounted,
    floatingElement: el,
    contentElement: ctx.popupElement,
    getReferenceElement: () => {
      if (typeof props.anchor === 'function') {
        return props.anchor()
      }
      return props.anchor ?? ctx.triggerElement()
    },
    side: requestedSide,
    align: requestedAlign,
    positionMethod: () => (alignItemWithTriggerActive() ? 'fixed' : props.positionMethod),
    gutter: () => props.sideOffset ?? 0,
    shift: () => props.alignOffset ?? 0,
    overflowPadding: () => props.collisionPadding,
    collisionBoundary: () => props.collisionBoundary,
    collisionAvoidance: () => props.collisionAvoidance,
    disableAnchorTracking: () =>
      Boolean(props.disableAnchorTracking) || alignItemWithTriggerActive(),
    sticky: () => Boolean(props.sticky),
    skipTransform: alignItemWithTriggerActive,
    flip: () => true,
    slide: () => true,
    sameWidth: () => false,
    onPlacementChange(nextSide, nextAlign) {
      ctx.setSide(nextSide)
      ctx.setAlign(nextAlign)
    },
    onPositionedChange(nextPositioned) {
      setPositioned(nextPositioned)
    },
  })

  // Align the selected item's text directly over the trigger's value text when alignItemWithTrigger is active.
  createEffect(
    () => {
      const open = ctx.open()
      const active = alignItemWithTriggerActive()
      const isPositioned = positioned()
      const positioner = el()
      const popup = ctx.popupElement()
      const trigger = ctx.triggerElement()
      if (!open || !active || !isPositioned || !positioner || !popup || !trigger) {
        return null
      }
      const items = ctx.items()
      const selectedItem = items.find((item) => ctx.isValueSelected(item.value)) ?? items[0]
      return {
        positioner,
        popup,
        trigger,
        list: ctx.listElement(),
        valueEl: ctx.valueElement(),
        textElement: selectedItem?.textElement?.() ?? selectedItem?.element(),
        dir: directionCtx?.direction() ?? 'ltr',
      }
    },
    (state) => {
      if (!state) {
        return
      }
      const { positioner, popup, trigger, list, valueEl, textElement, dir } = state
      if (untrack(ctx.transitionStatus) === 'ending') {
        return
      }

      const doc = positioner.ownerDocument
      const win = doc.defaultView ?? window
      const scroller = list ?? popup

      // Temporarily unset any CSS transforms (e.g. data-[starting-style]:scale-95) so measurements are accurate.
      const restoreTransformStyles = unsetTransformStyles(popup)
      let reachedMaxHeight = false
      let aligned = false

      try {
        // Clear any residual positioning/size styles and scroll offset before measuring natural geometry.
        positioner.style.transform = 'none'
        positioner.style.top = '0px'
        positioner.style.left = '0px'
        positioner.style.bottom = ''
        positioner.style.height = ''
        positioner.style.maxHeight = ''
        positioner.style.marginTop = ''
        positioner.style.marginBottom = ''
        popup.style.height = ''
        scroller.scrollTop = 0

        // Measure in the trigger's untransformed coordinate space so a CSS `scale` on an ancestor
        // does not skew the alignment.
        const scale = platform.getScale(trigger) as { x: number; y: number }
        const triggerRect = normalizeRect(trigger.getBoundingClientRect(), scale)
        const positionerRect = normalizeRect(positioner.getBoundingClientRect(), scale)
        const positionerStyles = win.getComputedStyle(positioner)
        const popupStyles = win.getComputedStyle(popup)

        const borderBottom = Number.parseFloat(popupStyles.borderBottomWidth) || 0
        const marginTop = Number.parseFloat(positionerStyles.marginTop) || 10
        const marginBottom = Number.parseFloat(positionerStyles.marginBottom) || 10
        const minHeight = Number.parseFloat(positionerStyles.minHeight) || 100
        const paddingLeft = 5
        const paddingRight = 5

        const clientHeight = doc.documentElement.clientHeight
        const clientWidth = doc.documentElement.clientWidth
        const viewportHeight = clientHeight > 0 ? clientHeight - marginTop - marginBottom : 0
        const viewportWidth = clientWidth

        let alignedLeft =
          dir === 'rtl' ? triggerRect.right - positionerRect.width : triggerRect.left
        let offsetY = 0
        let textRect: ClientRectObject | undefined

        if (textElement && valueEl) {
          const valueRect = normalizeRect(valueEl.getBoundingClientRect(), scale)
          textRect = normalizeRect(textElement.getBoundingClientRect(), scale)
          alignedLeft =
            positionerRect.left +
            (dir === 'rtl' ? valueRect.right - textRect.right : valueRect.left - textRect.left)
          const valueCenterFromTriggerTop = valueRect.top - triggerRect.top + valueRect.height / 2
          const textCenterFromPositionerTop =
            textRect.top - positionerRect.top + textRect.height / 2
          offsetY = textCenterFromPositionerTop - valueCenterFromTriggerTop
        } else if (textElement) {
          textRect = normalizeRect(textElement.getBoundingClientRect(), scale)
          const textCenterFromPositionerTop =
            textRect.top - positionerRect.top + textRect.height / 2
          offsetY = textCenterFromPositionerTop - triggerRect.height / 2
        }

        const maxRight = viewportWidth > 0 ? viewportWidth - paddingRight : Number.POSITIVE_INFINITY
        const clampedLeft =
          viewportWidth > 0
            ? clamp(alignedLeft, paddingLeft, maxRight - positionerRect.width)
            : alignedLeft

        if (viewportHeight > 0 && triggerRect.height > 0) {
          const availableSpaceBeneathTrigger =
            viewportHeight - triggerRect.bottom + triggerRect.height
          const idealHeight = availableSpaceBeneathTrigger + offsetY + marginBottom + borderBottom
          let height = Math.min(viewportHeight, idealHeight)
          const maxHeight = viewportHeight - marginTop - marginBottom
          const scrollTop = Math.max(0, idealHeight - height)
          const scrollHeight = scroller.scrollHeight

          positioner.style.left = `${clampedLeft}px`
          positioner.style.height = `${height}px`
          positioner.style.maxHeight = 'none'
          positioner.style.marginTop = `${marginTop}px`
          positioner.style.marginBottom = `${marginBottom}px`
          popup.style.height = '100%'

          const maxScrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
          const isTopPositioned = scrollTop >= maxScrollTop - SCROLL_EDGE_TOLERANCE_PX

          if (isTopPositioned && positionerRect.height > 0) {
            height = Math.min(viewportHeight, positionerRect.height) - (scrollTop - maxScrollTop)
          }

          const fallbackToAnchor =
            triggerRect.top < TRIGGER_COLLISION_THRESHOLD_PX ||
            triggerRect.bottom > viewportHeight - TRIGGER_COLLISION_THRESHOLD_PX ||
            (scrollHeight > 0 &&
              Math.ceil(height) + SCROLL_EDGE_TOLERANCE_PX < Math.min(scrollHeight, minHeight))

          // Safari doesn't position the popup correctly when pinch-zoomed.
          const isPinchZoomed = (win.visualViewport?.scale ?? 1) !== 1 && isWebKitEngine()

          if (fallbackToAnchor || isPinchZoomed) {
            clearAlignStyles(positioner, popup)
            setControlledAlign(false)
            return
          }

          if (isTopPositioned) {
            const topOffset = Math.max(0, viewportHeight - idealHeight)
            positioner.style.top = positionerRect.height >= maxHeight ? '0px' : `${topOffset}px`
            positioner.style.bottom = ''
            positioner.style.height = `${height}px`
            scroller.scrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
          } else {
            positioner.style.top = ''
            positioner.style.bottom = '0px'
            scroller.scrollTop = scrollTop
          }
        } else {
          // Fallback for non-layout environments (e.g. jsdom where clientHeight === 0).
          positioner.style.left = `${clampedLeft}px`
          positioner.style.top = `${triggerRect.top - offsetY}px`
        }

        if (textRect && positionerRect.height > 0) {
          const textCenterY = textRect.top + textRect.height / 2
          const clampedY = clamp(
            ((textCenterY - positionerRect.top) / positionerRect.height) * 100,
            0,
            100,
          )
          popup.style.setProperty('--transform-origin', `50% ${clampedY}%`)
        }

        if (viewportHeight > 0 && triggerRect.height > 0) {
          const initialHeight = Math.max(minHeight, Number.parseFloat(positioner.style.height))
          const maxPopupHeight = getMaxPopupHeight(popupStyles)
          reachedMaxHeight =
            initialHeight === viewportHeight ||
            Number.parseFloat(positioner.style.height) >= maxPopupHeight
          aligned = true
        }
      } finally {
        restoreTransformStyles()
      }

      if (!aligned) {
        return
      }
      // Grow the popup as the list scrolls, like Base UI.
      return attachEventListener(scroller, 'scroll', () => {
        if (reachedMaxHeight) {
          return
        }
        reachedMaxHeight = growAlignedPopupOnScroll(positioner, popup, scroller)
      })
    },
  )

  // Close aligned select on window resize, matching Base UI behavior.
  createEffect(
    () => ({ open: ctx.open(), active: alignItemWithTriggerActive(), node: el() }),
    ({ open, active, node }) => {
      if (!open || !active || !node) {
        return
      }
      const win = node.ownerDocument.defaultView ?? window
      return attachEventListener(win, 'resize', (event) => {
        ctx.setOpen(false, createChangeEventDetails(REASONS.windowResize, event))
      })
    },
  )

  const renderedSide = (): Side | 'none' => (alignItemWithTriggerActive() ? 'none' : ctx.side())

  const state: SelectPositionerState = {
    get open() {
      return ctx.open()
    },
    get side() {
      return renderedSide()
    },
    get align() {
      return ctx.align()
    },
    get anchorHidden() {
      return false
    },
    get instant() {
      return ctx.instant()
    },
    get transitionStatus() {
      return ctx.transitionStatus()
    },
  }

  const baseStyle = (): JSX.CSSProperties => {
    const alignActive = alignItemWithTriggerActive()
    const position = alignActive ? 'fixed' : (props.positionMethod ?? 'absolute')
    if (alignActive) {
      return {
        position: 'fixed',
      }
    }
    return {
      position,
      top: '0',
      left: '0',
    }
  }

  const rest = omit(
    props,
    'side',
    'align',
    'sideOffset',
    'alignOffset',
    'collisionBoundary',
    'collisionPadding',
    'arrowPadding',
    'sticky',
    'disableAnchorTracking',
    'collisionAvoidance',
    'alignItemWithTrigger',
    'positionMethod',
    'anchor',
    'ref',
  )

  return (
    <>
      <Show when={ctx.mounted() && ctx.modal()}>
        <InternalBackdrop inert={!ctx.open()} cutout={ctx.triggerElement()} />
      </Show>
      <Render
        defaultTag="div"
        state={state}
        role="presentation"
        hidden={!ctx.mounted() ? true : undefined}
        {...ctx.transition.dataAttrs}
        data-side={renderedSide()}
        data-align={ctx.align()}
        data-instant={ctx.instant()}
        {...rest}
        ref={[props.ref, positionerRef, (node) => setEl(node)]}
        baseStyle={baseStyle()}
      />
    </>
  )
}

export namespace SelectPositioner {
  export type Props = SelectPositionerProps
  export type State = SelectPositionerState
}
