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
): number {
  const vpRect = viewport.getBoundingClientRect()
  const slideRect = slide.getBoundingClientRect()

  const horizontal = orientation === 'horizontal'
  const maxScroll = horizontal
    ? viewport.scrollWidth - viewport.clientWidth
    : viewport.scrollHeight - viewport.clientHeight
  const delta = getSlideAnchorDelta(vpRect, slideRect, orientation, align, isRtl)
  const position = getScrollPosition(viewport, orientation, isRtl) + delta
  const target = clamp(position, 0, Math.max(0, maxScroll))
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
