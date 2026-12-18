import type { Orientation } from '../../internals/types'
import type { CarouselAlign } from '../root/CarouselRootContext'

import type { CarouselSlideBox } from './carouselLoop'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function getScrollPosition(
  viewport: HTMLElement,
  orientation: Orientation,
  isRtl: boolean,
): number {
  if (orientation === 'horizontal') {
    return isRtl ? Math.abs(viewport.scrollLeft) : viewport.scrollLeft
  }
  return viewport.scrollTop
}

export function setScrollPosition(
  viewport: HTMLElement,
  position: number,
  orientation: Orientation,
  isRtl: boolean,
): void {
  if (orientation === 'horizontal') {
    viewport.scrollLeft = isRtl ? -position : position
  } else {
    viewport.scrollTop = position
  }
}

export function readSlideBoxes(
  viewport: HTMLDivElement,
  elements: ReadonlyArray<HTMLElement | undefined>,
  orientation: Orientation,
  isRtl: boolean,
): Array<CarouselSlideBox> | null {
  const vpRect = viewport.getBoundingClientRect()
  if (vpRect.width === 0 && vpRect.height === 0) {
    return null
  }
  const scrollPos = getScrollPosition(viewport, orientation, isRtl)
  const boxes: Array<CarouselSlideBox> = []
  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i]
    if (!el) {
      return null
    }
    const rect = el.getBoundingClientRect()
    if (orientation === 'horizontal') {
      boxes.push({
        start: isRtl ? vpRect.right - rect.right + scrollPos : rect.left - vpRect.left + scrollPos,
        size: rect.width,
      })
    } else {
      boxes.push({
        start: rect.top - vpRect.top + scrollPos,
        size: rect.height,
      })
    }
  }
  return boxes
}

export function getTargetScrollOffset(
  viewport: HTMLElement,
  slide: HTMLElement,
  orientation: Orientation,
  align: CarouselAlign,
  isRtl: boolean,
  allowOverflow = false,
): number {
  const vpRect = viewport.getBoundingClientRect()
  const slideRect = slide.getBoundingClientRect()

  const horizontal = orientation === 'horizontal'
  const maxScroll = horizontal
    ? viewport.scrollWidth - viewport.clientWidth
    : viewport.scrollHeight - viewport.clientHeight
  const delta =
    getSlideAnchorDelta(vpRect, slideRect, orientation, align, isRtl) +
    snapAdjustment(viewport, slide, orientation, align, isRtl)
  const position = getScrollPosition(viewport, orientation, isRtl) + delta
  const target = allowOverflow ? position : clamp(position, 0, Math.max(0, maxScroll))
  return horizontal && isRtl ? -target : target
}

/** Signed distance in logical scroll coordinates, shared by navigation and nearest-slide selection. */
export function getSlideAnchorDelta(
  view: DOMRect,
  slide: DOMRect,
  orientation: Orientation,
  align: CarouselAlign,
  rtl: boolean,
): number {
  const horizontal = orientation === 'horizontal'
  const start = !horizontal
    ? slide.top - view.top
    : rtl
      ? view.right - slide.right
      : slide.left - view.left
  const space = horizontal ? view.width - slide.width : view.height - slide.height
  return start - (align === 'center' ? space / 2 : align === 'end' ? space : 0)
}

/** Align the slide's snap area with the viewport's padded snapport. */
export function snapAdjustment(
  viewport: HTMLElement,
  slide: HTMLElement,
  orientation: Orientation,
  align: CarouselAlign,
  rtl: boolean,
) {
  const view = getComputedStyle(viewport)
  const item = getComputedStyle(slide)
  const horizontal = orientation === 'horizontal'
  const extent = horizontal ? viewport.clientWidth : viewport.clientHeight
  const start = horizontal ? (rtl ? 'right' : 'left') : 'top'
  const end = horizontal ? (rtl ? 'left' : 'right') : 'bottom'
  const inset = (edge: string) => {
    const padding = view.getPropertyValue(`scroll-padding-${edge}`)
    return (
      (Number.parseFloat(padding) || 0) * (padding.endsWith('%') ? extent / 100 : 1) +
      (Number.parseFloat(item.getPropertyValue(`scroll-margin-${edge}`)) || 0)
    )
  }
  return align === 'start'
    ? -inset(start)
    : align === 'end'
      ? inset(end)
      : (inset(end) - inset(start)) / 2
}

/** Group logical slides before CSS order rotates them. Merge duplicate clamped destinations. */
export function groupSlides(
  sizes: Array<number>,
  gap: number,
  extent: number,
  size: number | 'auto',
  max: number,
  loop: boolean,
  align: CarouselAlign,
) {
  const pages: Array<number> = []
  const limit =
    typeof size === 'number' && Number.isFinite(size) ? Math.max(1, Math.trunc(size)) : Infinity
  let used = 0
  let at = 0
  let previous = -Infinity
  let groupStart = 0
  sizes.forEach((span, i) => {
    if (!i || i - groupStart >= limit || (size === 'auto' && used + span > extent + 1)) {
      const extra = extent - span
      const anchor = at - (align === 'center' ? extra / 2 : align === 'end' ? extra : 0)
      const target = loop && max > 0 ? anchor : clamp(anchor, 0, max)
      if (target > previous + 1) {
        pages.push(i)
        previous = target
      }
      used = 0
      groupStart = i
    }
    used += span + gap
    at += span + gap
  })
  return pages
}
