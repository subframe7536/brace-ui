import type { Accessor } from 'solid-js'

import type { CompositeItem } from '../../internals/composite'
import { createContextProvider } from '../../internals/create-context-provider'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import type { Orientation } from '../../internals/types'

export type CarouselAlign = 'start' | 'center' | 'end'

export type CarouselRootChangeEventReason =
  | 'trigger-press'
  | 'indicator-press'
  | 'keyboard'
  | 'pointer'
  | 'scroll'
  | 'autoplay'
  | 'imperative-action'
  | 'none'

export type CarouselRootChangeEventDetails = BaseUIChangeEventDetails<CarouselRootChangeEventReason>

export interface CarouselSlideRegistration extends CompositeItem {}

export interface CarouselScrollOptions {
  instant?: boolean | undefined
}

export type CarouselScrollDirection = 1 | -1

export interface CarouselRootContextValue {
  hasVisibility: Accessor<boolean>
  setPageHeight: (value: number) => void
  setTrackId: (id: string | undefined) => void
  trackId: Accessor<string>
  pages: Accessor<Array<number>>
  page: Accessor<number>
  indicatorPage: Accessor<number>
  setPreviewPage: (page: number | null) => void
  slidesPerPage: Accessor<number | 'auto' | undefined>
  setMeasuredPages: (pages: Array<number>) => void
  dragFree: Accessor<boolean>
  skipSnaps: Accessor<boolean>
  scrolling: Accessor<boolean>
  paused: Accessor<boolean>
  setScrolling: (value: boolean) => void
  complete: (index: number) => void
  index: Accessor<number>
  count: Accessor<number>
  orientation: Accessor<Orientation>
  loop: Accessor<boolean>
  align: Accessor<CarouselAlign>
  step: Accessor<number>
  draggable: Accessor<boolean>
  disabled: Accessor<boolean>
  playing: Accessor<boolean>
  dragging: Accessor<boolean>
  setDragging: (value: boolean) => void
  canScrollPrev: Accessor<boolean>
  canScrollNext: Accessor<boolean>
  progress: Accessor<number>
  prefersReducedMotion: Accessor<boolean>
  slides: Accessor<ReadonlyArray<CarouselSlideRegistration>>
  registeredSlides: Accessor<ReadonlyArray<CarouselSlideRegistration>>
  setHiddenSlides: (slides: ReadonlySet<CarouselSlideRegistration>) => void
  registerSlide: (slide: CarouselSlideRegistration) => () => void
  getSlideIndex: (slide: CarouselSlideRegistration) => number
  isSlideInView: (index: number) => boolean
  getItemAriaLabel: (index: number, count: number) => string
  setInViewIndices: (indices: ReadonlySet<number>) => void
  setScrollMetrics: (metrics: {
    progress: number
    canScrollPrev: boolean
    canScrollNext: boolean
  }) => void
  registerScrollToSlide: (
    fn:
      | ((
          index: number,
          options?: CarouselScrollOptions,
          direction?: CarouselScrollDirection,
        ) => void)
      | undefined,
  ) => void
  scrollTo: (
    index: number,
    reason?: CarouselRootChangeEventReason,
    event?: Event,
    trigger?: Element,
    options?: CarouselScrollOptions,
  ) => boolean
  scrollNext: (
    reason?: CarouselRootChangeEventReason,
    event?: Event,
    trigger?: Element,
    options?: CarouselScrollOptions,
  ) => boolean
  scrollPrev: (
    reason?: CarouselRootChangeEventReason,
    event?: Event,
    trigger?: Element,
    options?: CarouselScrollOptions,
  ) => boolean
  syncIndexFromScroll: (
    index: number,
    reason: 'scroll' | 'pointer',
    event?: Event,
    direction?: CarouselScrollDirection,
  ) => boolean
  play: () => void
  pause: () => void
  toggleAutoplay: (event?: MouseEvent) => void
}

export const [CarouselRootProvider, useCarouselRootContext] =
  createContextProvider<CarouselRootContextValue>('CarouselRoot')
