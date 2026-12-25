import type { JSX } from '@solidjs/web'
import {
  createEffect,
  createMemo,
  createSignal,
  latest,
  omit,
  onCleanup,
  onSettled,
  untrack,
} from 'solid-js'

import { createDomCollection } from '../../internals/composite'
import { createControllableValue } from '../../internals/controllable-value'
import { useDirection } from '../../internals/direction-context'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { createId } from '../../internals/utils'

import { CarouselRootProvider } from './CarouselRootContext'
import type {
  CarouselAlign,
  CarouselRootChangeEventDetails,
  CarouselRootChangeEventReason,
  CarouselRootContextValue,
  CarouselScrollDirection,
  CarouselScrollOptions,
  CarouselSlideRegistration,
} from './CarouselRootContext'
import * as CarouselRootCssVars from './CarouselRootCssVars'

export type { CarouselAlign, CarouselRootChangeEventDetails, CarouselRootChangeEventReason }

export type CarouselRootPlayingChangeEventDetails = CarouselRootChangeEventDetails

export interface CarouselRootActions {
  /** Read the active slide. */
  getIndex: () => number
  /** Read the number of navigable slides. */
  getCount: () => number
  /** Read normalized scroll progress. */
  getProgress: () => number
  /** Whether forward navigation is available. */
  canScrollNext: () => boolean
  /** Whether backward navigation is available. */
  canScrollPrev: () => boolean
  /** Whether autoplay is enabled, including temporary pauses. */
  isPlaying: () => boolean
  /**
   * Scrolls the carousel to the slide at the given zero-based index.
   */
  scrollTo: (index: number, options?: CarouselScrollOptions) => void
  /**
   * Advances the carousel forward by `step`.
   */
  scrollNext: (options?: CarouselScrollOptions) => void
  /**
   * Moves the carousel backward by `step`.
   */
  scrollPrev: (options?: CarouselScrollOptions) => void
  /**
   * Starts autoplay.
   */
  play: () => void
  /**
   * Pauses autoplay.
   */
  pause: () => void
}

export interface CarouselRootState extends Record<string, unknown> {
  /**
   * The zero-based index of the currently active slide.
   */
  index: number
  /** Current zero-based page. */
  page: number
  /** Number of navigation pages. */
  pageCount: number
  /** Whether the viewport is moving. */
  scrolling: boolean
  /** Whether autoplay is temporarily suspended. */
  paused: boolean
  /**
   * The total number of slides participating in navigation.
   */
  count: number
  /**
   * The number of pages moved per navigation step.
   */
  step: number
  /**
   * The layout and scrolling orientation of the carousel.
   */
  orientation: Orientation
  /**
   * Whether the carousel is disabled.
   */
  disabled: boolean
  /**
   * Whether the carousel can scroll to a previous slide.
   */
  canScrollPrev: boolean
  /**
   * Whether the carousel can scroll to a next slide.
   */
  canScrollNext: boolean
  /**
   * Whether the user is currently dragging the carousel viewport.
   */
  dragging: boolean
  /**
   * Whether autoplay is currently active.
   */
  playing: boolean
  /**
   * The normalized scroll progress between `0` and `1`.
   */
  progress: number
}

export interface CarouselRootProps extends Omit<
  BaseUIComponentProps<'div', CarouselRootState>,
  'draggable'
> {
  /** Group slides into pages of a fixed size or as many as fit. */
  slidesPerPage?: number | 'auto' | undefined
  /** Let released drags coast without snapping to a slide. */
  dragFree?: boolean | undefined
  /** Allow fast gestures to pass intermediate snap points. */
  skipSnaps?: boolean | undefined
  /** Controlled autoplay state. */
  playing?: boolean | undefined
  /** Initial autoplay state. Takes precedence over autoplay. */
  defaultPlaying?: boolean | undefined
  /** Called when a playback change is requested. Cancel to reject it. */
  onPlayingChange?:
    | ((playing: boolean, details: CarouselRootPlayingChangeEventDetails) => void)
    | undefined
  /** Called once a changed slide reaches its resting position. */
  onIndexChangeComplete?: ((index: number) => void) | undefined
  /**
   * The controlled zero-based index of the active slide.
   */
  index?: number | undefined
  /**
   * The uncontrolled initial zero-based index of the active slide.
   * @default 0
   */
  defaultIndex?: number | undefined
  /**
   * Event handler called when the active slide index changes.
   */
  onIndexChange?:
    | ((index: number, eventDetails: CarouselRootChangeEventDetails) => void)
    | undefined
  /**
   * The layout and scrolling orientation of the carousel.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
  /**
   * Whether navigation wraps around at the start and end of the carousel.
   * @default false
   */
  loop?: boolean | undefined
  /**
   * How slides align within the viewport when snapped.
   * @default 'start'
   */
  align?: CarouselAlign | undefined
  /**
   * The number of pages to advance or retreat. Each page contains one slide by default.
   * @default 1
   */
  step?: number | undefined
  /**
   * Whether pointer dragging on the viewport scrolls the carousel.
   * @default true
   */
  draggable?: boolean | undefined
  /**
   * Whether the carousel should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the carousel automatically advances slides on an interval.
   * Disabled by default when `prefers-reduced-motion: reduce` is active.
   * @default false
   */
  autoplay?: boolean | undefined
  /**
   * Time in milliseconds between automatic slide advances when `autoplay` is active.
   * @default 4000
   */
  autoplayInterval?: number | undefined
  /**
   * Whether hovering over the carousel pauses autoplay.
   * @default true
   */
  pauseOnHover?: boolean | undefined
  /**
   * Whether keyboard focus inside the carousel pauses autoplay.
   * @default true
   */
  pauseOnFocus?: boolean | undefined
  /**
   * A ref to imperative actions for controlling the carousel programmatically.
   */
  actionsRef?: ((actions: CarouselRootActions) => void) | undefined
  /**
   * Accepts a function which returns a string value that provides a user-friendly name for
   * each slide, such as a localized "Slide 2 of 5". Receives the 0-based slide index and the
   * slide count. An `aria-label` on an individual `Carousel.Item` takes precedence.
   * @default (index, count) => `${index + 1} of ${count}`
   */
  getItemAriaLabel?: ((index: number, count: number) => string) | undefined
}

function defaultGetItemAriaLabel(index: number, count: number): string {
  return `${index + 1} of ${count}`
}

function normalizeSlideIndex(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback
  }
  return Math.max(0, Math.trunc(value))
}

function normalizePositiveInt(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) {
    return fallback
  }
  return Math.trunc(value)
}

function sameNumberArray(a: Array<number>, b: Array<number>): boolean {
  return a.length === b.length && a.every((n, i) => n === b[i])
}

const navigationOwners = [
  'input',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="slider"]',
  '[role="spinbutton"]',
  '[role="listbox"]',
  '[role="grid"]',
  '[role="tablist"]',
  '[role="menu"]',
  '[role="menubar"]',
  '[role="radiogroup"]',
  '[role="tree"]',
  '[role="toolbar"]',
].join(',')

/**
 * Groups all parts of the carousel and manages slide navigation, scroll state,
 * keyboard interaction, and optional autoplay.
 * Renders a `<div>` element with `role="region"` and `aria-roledescription="carousel"`.
 */
export function CarouselRoot(props: CarouselRootProps): JSX.Element {
  const direction = useDirection()

  const orientation = (): Orientation => props.orientation ?? 'horizontal'
  const loop = (): boolean => Boolean(props.loop)
  const align = (): CarouselAlign => props.align ?? 'start'
  const step = createMemo(() => normalizePositiveInt(props.step, 1))
  const draggable = (): boolean => props.draggable ?? true
  const disabled = (): boolean => Boolean(props.disabled)
  const autoplayInterval = createMemo(() => normalizePositiveInt(props.autoplayInterval, 4000))
  const pauseOnHover = (): boolean => props.pauseOnHover ?? true

  const slidesCollection = createDomCollection<CarouselSlideRegistration>()
  const [hiddenSlides, setHiddenSlides] = createSignal<ReadonlySet<CarouselSlideRegistration>>(
    new Set(),
  )
  const slides = createMemo(() => {
    const hidden = hiddenSlides()
    const items = slidesCollection.items()
    return hidden.size ? items.filter((item) => !hidden.has(item)) : items
  })
  const count = createMemo(() => slides().length)

  const [prefersReducedMotion, setPrefersReducedMotion] = createSignal(false)

  onSettled(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mediaQuery.matches)
    const handleMotionChange = (event: MediaQueryListEvent): void => {
      setPrefersReducedMotion(event.matches)
    }
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleMotionChange)
      return () => mediaQuery.removeEventListener('change', handleMotionChange)
    }
    if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleMotionChange)
      return () => mediaQuery.removeListener(handleMotionChange)
    }
  })

  const [rawIndex, setRawIndex] = createControllableValue<number, CarouselRootChangeEventDetails>({
    value: () => (props.index !== undefined ? normalizeSlideIndex(props.index, 0) : undefined),
    defaultValue: () => normalizeSlideIndex(props.defaultIndex, 0),
    onChange: (nextIndex, eventDetails) => {
      props.onIndexChange?.(nextIndex, eventDetails)
    },
  })

  const index = createMemo(() => {
    const total = count()
    if (total <= 0) {
      return rawIndex()
    }
    return Math.min(Math.max(0, rawIndex()), total - 1)
  })

  const [pageHeight, setPageHeight] = createSignal(0)
  const fallbackId = createId(undefined, 'carousel-track')
  const [customId, setTrackId] = createSignal<string | undefined>(undefined)
  const trackId = () => customId() ?? fallbackId()
  const [scrolling, setScrolling] = createSignal(false)
  const [measuredPages, setMeasuredPages] = createSignal<Array<number>>([], {
    equals: sameNumberArray,
  })
  const slidesPerPage = () => props.slidesPerPage
  const pages = createMemo(
    () => {
      const size = slidesPerPage()
      const measured = measuredPages()
      if (size !== undefined && measured.length && measured.at(-1)! < count()) {
        return measured
      }
      const stride = typeof size === 'number' ? normalizePositiveInt(size, 1) : 1
      return Array.from({ length: Math.ceil(count() / stride) }, (_, i) => i * stride)
    },
    { equals: sameNumberArray },
  )
  const pageOf = (n: number) =>
    Math.max(
      0,
      pages().findLastIndex((start) => start <= n),
    )
  const page = createMemo(() => pageOf(index()))
  const [previewPage, setPreviewPage] = createSignal<number | null>(null)
  const advance = (current: number, by: number) => {
    const starts = pages()
    const n = pageOf(current) + by
    return (
      starts[
        loop()
          ? ((n % starts.length) + starts.length) % starts.length
          : Math.min(starts.length - 1, Math.max(0, n))
      ] ?? current
    )
  }
  let completed = untrack(index)
  const complete = (next: number) => {
    queueMicrotask(() => {
      if (!disposed && next === untrack(index) && next !== completed && !untrack(scrolling)) {
        completed = next
        untrack(() => props.onIndexChangeComplete?.(next))
      }
    })
  }
  const [dragging, setDragging] = createSignal(() => {
    disabled()
    draggable()
    return false
  })
  const [isHovered, setIsHovered] = createSignal(false)
  const [isFocused, setIsFocused] = createSignal(false)
  const [requestedPlaying, requestPlaying] = createControllableValue<
    boolean,
    CarouselRootPlayingChangeEventDetails
  >({
    value: () => props.playing,
    defaultValue: () => props.defaultPlaying ?? Boolean(props.autoplay),
    onChange: (value, details) => props.onPlayingChange?.(value, details),
  })
  const [explicit, setExplicit] = createSignal(false)
  const playing = createMemo(
    () =>
      requestedPlaying() && (props.playing !== undefined || explicit() || !prefersReducedMotion()),
  )
  const [away, setAway] = createSignal(false)
  const [background, setBackground] = createSignal(false)
  const paused = createMemo(
    () =>
      playing() &&
      (away() ||
        background() ||
        disabled() ||
        dragging() ||
        scrolling() ||
        (pauseOnHover() && isHovered()) ||
        (props.pauseOnFocus !== false && isFocused())),
  )
  onSettled(() => {
    if (!rootEl) {
      return
    }
    const doc = rootEl.ownerDocument
    const visibility = () => setBackground(doc.visibilityState === 'hidden')
    visibility()
    doc.addEventListener('visibilitychange', visibility)
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? undefined
        : new IntersectionObserver((entries) => {
            const last = entries.at(-1)
            if (last) {
              setAway(!last.isIntersecting)
            }
          })
    observer?.observe(rootEl)
    return () => {
      observer?.disconnect()
      doc.removeEventListener('visibilitychange', visibility)
    }
  })
  const [inViewIndices, setInViewIndices] = createSignal<ReadonlySet<number>>(new Set(), {
    equals: (previous, next) =>
      previous.size === next.size && [...next].every((index) => previous.has(index)),
  })
  const [scrollMetrics, setScrollMetricsState] = createSignal<{
    progress: number
    canScrollPrev: boolean
    canScrollNext: boolean
    hasMeasured: boolean
  }>({
    progress: 0,
    canScrollPrev: false,
    canScrollNext: false,
    hasMeasured: false,
  })

  let rootEl: HTMLDivElement | null = null
  let scrollToSlideImpl:
    | ((
        targetIndex: number,
        options?: CarouselScrollOptions,
        direction?: CarouselScrollDirection,
      ) => void)
    | undefined
  let pointerInteracting = false
  let cleanupPointerUp: (() => void) | undefined

  const autoplayTimeout = createTimeout()

  let disposed = false
  let controlledReconcileToken = 0

  onCleanup(() => {
    disposed = true
    controlledReconcileToken += 1
    cleanupPointerUp?.()
    cleanupPointerUp = undefined
  })

  const canScrollPrev = createMemo(() => {
    const total = count()
    if (total <= 1 || pages().length <= 1) {
      return false
    }
    const metrics = scrollMetrics()
    if (loop()) {
      return (
        step() % pages().length !== 0 &&
        (!metrics.hasMeasured || metrics.canScrollPrev || metrics.canScrollNext)
      )
    }
    if (metrics.hasMeasured) {
      return metrics.canScrollPrev
    }
    return page() > 0
  })

  const canScrollNext = createMemo(() => {
    const total = count()
    if (total <= 1 || pages().length <= 1) {
      return false
    }
    const metrics = scrollMetrics()
    if (loop()) {
      return (
        step() % pages().length !== 0 &&
        (!metrics.hasMeasured || metrics.canScrollPrev || metrics.canScrollNext)
      )
    }
    if (metrics.hasMeasured) {
      return page() < pages().length - 1 && metrics.canScrollNext
    }
    return page() < pages().length - 1
  })

  const progress = createMemo(() => {
    const metrics = scrollMetrics()
    if (metrics.hasMeasured) {
      return metrics.progress
    }
    const total = count()
    if (total <= 1 || pages().length <= 1) {
      return 0
    }
    return Math.min(1, Math.max(0, index() / (total - 1)))
  })

  // Track the last index already synced to the viewport so commitIndex and the
  // controlled-index effect never trigger duplicate scrollToSlide calls.
  let lastSyncedIndex = untrack(index)
  let pendingControlledScroll: {
    target: number
    options?: CarouselScrollOptions | undefined
    direction?: CarouselScrollDirection | undefined
  } | null = null
  let pendingControlledScrollSyncTarget: number | null = null

  const commitIndex = (
    targetOrUpdater: number | ((current: number) => number),
    reason: CarouselRootChangeEventReason,
    event?: Event,
    trigger?: Element,
    scrollOptions?: CarouselScrollOptions,
    shouldScroll = true,
    scrollDirection?: CarouselScrollDirection,
  ): boolean => {
    if (disabled() && reason !== 'imperative-action') {
      return false
    }

    const total = count()
    if (total <= 0) {
      return false
    }

    const canLoop = loop()
    const clampIndex = (raw: number): number => Math.min(Math.max(0, Math.trunc(raw)), total - 1)
    const normalizeTarget = (raw: number): number => {
      const truncated = Math.trunc(raw)
      if (canLoop) {
        return ((truncated % total) + total) % total
      }
      return Math.min(Math.max(0, truncated), total - 1)
    }

    const details = createChangeEventDetails<CarouselRootChangeEventReason>(reason, event, trigger)
    const isControlled = untrack(() => props.index !== undefined)
    let resolvedNext: number | null = null

    const accepted = setRawIndex((prev) => {
      const current = clampIndex(prev)
      const rawTarget =
        typeof targetOrUpdater === 'function' ? targetOrUpdater(current) : targetOrUpdater
      const next = normalizeTarget(rawTarget)
      if (next === current) {
        return prev
      }
      resolvedNext = next
      return next
    }, details)

    if (accepted && resolvedNext !== null) {
      controlledReconcileToken += 1
      if (isControlled) {
        if (shouldScroll) {
          pendingControlledScroll = {
            target: resolvedNext,
            options: scrollOptions,
            direction: scrollDirection,
          }
        }
      } else {
        lastSyncedIndex = resolvedNext
        if (shouldScroll) {
          scrollToSlideImpl?.(resolvedNext, scrollOptions, scrollDirection)
        }
      }
    }
    return accepted
  }

  const scrollTo: CarouselRootContextValue['scrollTo'] = (
    targetIndex,
    reason,
    event,
    trigger,
    options,
  ) => commitIndex(targetIndex, reason ?? 'imperative-action', event, trigger, options, true)

  const scrollNext: CarouselRootContextValue['scrollNext'] = (reason, event, trigger, options) => {
    const total = count()
    if (total <= 1 || pages().length <= 1) {
      return false
    }
    const moveStep = step()
    return commitIndex(
      (current) => untrack(() => advance(current, moveStep)),
      reason ?? 'imperative-action',
      event,
      trigger,
      options,
      true,
      1,
    )
  }

  const scrollPrev: CarouselRootContextValue['scrollPrev'] = (reason, event, trigger, options) => {
    const total = count()
    if (total <= 1 || pages().length <= 1) {
      return false
    }
    const moveStep = step()
    return commitIndex(
      (current) => untrack(() => advance(current, -moveStep)),
      reason ?? 'imperative-action',
      event,
      trigger,
      options,
      true,
      -1,
    )
  }

  const syncIndexFromScroll: CarouselRootContextValue['syncIndexFromScroll'] = (
    targetIndex,
    reason,
    event,
    direction,
  ) => {
    if (disabled()) {
      scrollToSlideImpl?.(index(), { instant: true })
      return false
    }
    const isControlled = untrack(() => props.index !== undefined)
    const accepted = commitIndex(targetIndex, reason, event, undefined, undefined, false)
    const readCommittedIndex = (): number => {
      if (!isControlled) {
        return untrack(index)
      }
      const rawControlled = untrack(() => latest(() => props.index))
      if (rawControlled === undefined) {
        return untrack(index)
      }
      const normalized = normalizeSlideIndex(rawControlled, 0)
      const total = untrack(count)
      return total <= 0 ? normalized : Math.min(Math.max(0, normalized), total - 1)
    }
    const committedIndex = readCommittedIndex()
    if (!accepted && targetIndex !== committedIndex) {
      // Revert scroll position if change was canceled by onIndexChange
      scrollToSlideImpl?.(committedIndex, { instant: false })
      return false
    }
    if (accepted && isControlled) {
      if (committedIndex === targetIndex) {
        // Parent updated controlled index synchronously in onIndexChange.
        lastSyncedIndex = targetIndex
        return true
      }
      // Give the parent one microtask to commit the new controlled index; if it
      // ignores onIndexChange (neither canceling nor updating index), reconcile
      // the viewport back to the committed controlled index.
      // Only suppress the effect scroll for native scrollend, where the viewport
      // is already positioned at targetIndex (not for pointer drag release).
      pendingControlledScrollSyncTarget = reason === 'pointer' ? null : targetIndex
      if (reason === 'pointer' && direction !== undefined) {
        pendingControlledScroll = { target: targetIndex, direction }
      }
      const token = ++controlledReconcileToken
      queueMicrotask(() => {
        if (disposed || token !== controlledReconcileToken) {
          return
        }
        pendingControlledScrollSyncTarget = null
        const committed = readCommittedIndex()
        if (committed !== targetIndex) {
          scrollToSlideImpl?.(committed, { instant: false })
        }
      })
      return false
    }
    return accepted
  }

  function changePlayback(value: boolean, event?: MouseEvent) {
    const details = createChangeEventDetails(
      event ? 'trigger-press' : 'imperative-action',
      event as never,
      event?.currentTarget as Element | undefined,
    ) as CarouselRootPlayingChangeEventDetails
    if (requestPlaying(value, details) || (value && requestedPlaying())) {
      if (value) {
        setIsFocused(false)
        setExplicit(true)
      }
    }
  }
  const play = () => changePlayback(true)
  const pause = () => changePlayback(false)
  const toggleAutoplay = (event?: MouseEvent) => {
    if (!disabled()) {
      changePlayback(!playing(), event)
    }
  }

  // Sync external controlled index changes to the viewport scroll position
  createEffect(
    () => index(),
    (currentIndex) => {
      controlledReconcileToken += 1
      if (currentIndex !== lastSyncedIndex) {
        lastSyncedIndex = currentIndex
        if (pendingControlledScrollSyncTarget === currentIndex) {
          pendingControlledScrollSyncTarget = null
          pendingControlledScroll = null
          return
        }
        pendingControlledScrollSyncTarget = null
        const pending =
          pendingControlledScroll && pendingControlledScroll.target === currentIndex
            ? pendingControlledScroll
            : undefined
        pendingControlledScroll = null
        scrollToSlideImpl?.(currentIndex, pending?.options, pending?.direction)
      }
    },
  )

  function handleAutoplayTick(): void {
    if (untrack(disabled)) {
      return
    }
    const moved = scrollNext('autoplay')
    if (!moved && !untrack(loop)) {
      requestPlaying(
        false,
        createChangeEventDetails('autoplay') as CarouselRootPlayingChangeEventDetails,
      )
    }
  }

  // Preserve the unused interval across temporary pauses. A new page gets a full interval.
  let remaining = 0
  let deadline = 0
  let previousIndex = -1
  let previousInterval = 0
  createEffect(
    () => ({
      running: playing(),
      suspended: paused(),
      interval: autoplayInterval(),
      current: index(),
      available: canScrollNext(),
    }),
    ({ running, suspended, interval, current, available }) => {
      autoplayTimeout.clear()
      if (!running || current !== previousIndex || interval !== previousInterval) {
        remaining = interval
      } else if (deadline) {
        remaining = Math.max(0, deadline - Date.now())
      }
      previousIndex = current
      previousInterval = interval
      deadline = 0
      if (!running || suspended || !available) {
        return
      }
      deadline = Date.now() + remaining
      autoplayTimeout.start(remaining, () => {
        deadline = 0
        remaining = interval
        untrack(handleAutoplayTick)
      })
    },
  )

  const actions: CarouselRootActions = {
    getCount: count,
    getIndex: index,
    getProgress: progress,
    canScrollNext,
    canScrollPrev,
    isPlaying: playing,
    scrollTo(nextIndex, options) {
      scrollTo(nextIndex, 'imperative-action', undefined, undefined, options)
    },
    scrollNext(options) {
      scrollNext('imperative-action', undefined, undefined, options)
    },
    scrollPrev(options) {
      scrollPrev('imperative-action', undefined, undefined, options)
    },
    play,
    pause,
  }

  createEffect(
    () => props.actionsRef,
    (actionsRef) => {
      if (typeof actionsRef === 'function') {
        actionsRef(actions)
      }
    },
  )

  const handleKeyDown = (event: KeyboardEvent): void => {
    pointerInteracting = false
    if (
      disabled() ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      (event.target instanceof Element && event.target.closest(navigationOwners))
    ) {
      return
    }

    const isHorizontal = orientation() === 'horizontal'
    const isRtl = direction() === 'rtl'
    const trigger = event.target instanceof Element ? event.target : undefined
    const source = trigger?.closest('[aria-roledescription="slide"]')
    if (
      source &&
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)
    ) {
      queueMicrotask(() => {
        if (disposed || !source.contains(source.ownerDocument.activeElement)) {
          return
        }
        const target = untrack(() => slides()[index()]?.element())
        if (!target || target === source) {
          return
        }
        target.inert = false
        target.removeAttribute('aria-hidden')
        if (!target.hasAttribute('tabindex')) {
          target.tabIndex = -1
          target.addEventListener(
            'blur',
            () => {
              if (target.getAttribute('tabindex') === '-1') {
                target.removeAttribute('tabindex')
              }
            },
            { once: true },
          )
        }
        target.focus({ preventScroll: true })
      })
    }

    if (isHorizontal) {
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        if (isRtl) {
          scrollPrev('keyboard', event, trigger)
        } else {
          scrollNext('keyboard', event, trigger)
        }
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        if (isRtl) {
          scrollNext('keyboard', event, trigger)
        } else {
          scrollPrev('keyboard', event, trigger)
        }
        return
      }
    } else {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        scrollNext('keyboard', event, trigger)
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        scrollPrev('keyboard', event, trigger)
        return
      }
    }

    if (event.key === 'Home') {
      event.preventDefault()
      scrollTo(0, 'keyboard', event, trigger)
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      scrollTo(pages().at(-1) ?? 0, 'keyboard', event, trigger)
    }
  }

  const handlePointerDown = (): void => {
    if (props.pauseOnFocus === false) {
      return
    }
    pointerInteracting = true
    cleanupPointerUp?.()
    const win = rootEl?.ownerDocument.defaultView
    if (!win) {
      return
    }
    const resetPointer = (): void => {
      pointerInteracting = false
      cleanupPointerUp?.()
      cleanupPointerUp = undefined
    }
    win.addEventListener('pointerup', resetPointer, { once: true })
    win.addEventListener('pointercancel', resetPointer, { once: true })
    cleanupPointerUp = () => {
      win.removeEventListener('pointerup', resetPointer)
      win.removeEventListener('pointercancel', resetPointer)
    }
  }

  const handleEnter = (event: MouseEvent | PointerEvent): void => {
    if ('pointerType' in event && event.pointerType === 'touch') {
      return
    }
    setIsHovered(true)
  }

  const handleLeave = (event: MouseEvent | PointerEvent): void => {
    if ('pointerType' in event && event.pointerType === 'touch') {
      return
    }
    setIsHovered(false)
  }

  const handleFocusIn = (): void => {
    // Pointer clicks on internal triggers (Previous/Next/AutoplayTrigger) focus the
    // button, which shouldn't latch pauseOnFocus after the pointer leaves.
    if (pointerInteracting) {
      return
    }
    setIsFocused(true)
  }

  const handleFocusOut = (event: FocusEvent): void => {
    const nextTarget = event.relatedTarget
    if (rootEl && nextTarget instanceof Node && rootEl.contains(nextTarget)) {
      return
    }
    setIsFocused(false)
  }

  const slideIndexMap = createMemo(() => {
    const map = new Map<CarouselSlideRegistration, number>()
    const items = slides()
    for (let i = 0; i < items.length; i += 1) {
      map.set(items[i]!, i)
    }
    return map
  })

  const contextValue: CarouselRootContextValue = {
    hasVisibility: () => inViewIndices().size > 0,
    setPageHeight,
    trackId,
    setTrackId,
    pages,
    page,
    indicatorPage: () => previewPage() ?? page(),
    setPreviewPage,
    slidesPerPage,
    setMeasuredPages,
    paused,
    scrolling,
    setScrolling,
    complete,
    dragFree: () => Boolean(props.dragFree),
    skipSnaps: () => Boolean(props.skipSnaps),
    index,
    count,
    orientation,
    loop,
    align,
    step,
    draggable,
    disabled,
    playing,
    dragging,
    setDragging,
    canScrollPrev,
    canScrollNext,
    progress,
    prefersReducedMotion,
    slides,
    registeredSlides: slidesCollection.items,
    setHiddenSlides,
    registerSlide: slidesCollection.registerItem,
    getSlideIndex: (slide) => slideIndexMap().get(slide) ?? -1,
    isSlideInView: (slideIdx) => {
      const measured = inViewIndices()
      if (measured.size > 0) {
        return measured.has(slideIdx)
      }
      return slideIdx === index()
    },
    getItemAriaLabel: (slideIdx, total) =>
      (props.getItemAriaLabel ?? defaultGetItemAriaLabel)(slideIdx, total),
    setInViewIndices,
    setScrollMetrics: (metrics) => {
      setScrollMetricsState({
        ...metrics,
        hasMeasured: true,
      })
    },
    registerScrollToSlide: (fn) => {
      scrollToSlideImpl = fn
    },
    scrollTo,
    scrollNext,
    scrollPrev,
    syncIndexFromScroll,
    play,
    pause,
    toggleAutoplay,
  }

  const state: CarouselRootState = {
    get page() {
      return page()
    },
    get pageCount() {
      return pages().length
    },
    get paused() {
      return paused()
    },
    get scrolling() {
      return scrolling()
    },
    get index() {
      return index()
    },
    get count() {
      return count()
    },
    get step() {
      return step()
    },
    get orientation() {
      return orientation()
    },
    get disabled() {
      return disabled()
    },
    get canScrollPrev() {
      return canScrollPrev()
    },
    get canScrollNext() {
      return canScrollNext()
    },
    get dragging() {
      return dragging()
    },
    get playing() {
      return playing()
    },
    get progress() {
      return progress()
    },
  }

  const cssVars = (): JSX.CSSProperties => ({
    [CarouselRootCssVars.carouselPageHeight]: pageHeight() ? `${pageHeight()}px` : undefined,
    [CarouselRootCssVars.carouselPage]: String(page()),
    [CarouselRootCssVars.carouselPageCount]: String(pages().length),
    [CarouselRootCssVars.carouselInterval]: `${autoplayInterval()}ms`,
    [CarouselRootCssVars.carouselIndex]: String(index()),
    [CarouselRootCssVars.carouselCount]: String(count()),
    [CarouselRootCssVars.carouselStep]: String(step()),
    [CarouselRootCssVars.carouselProgress]: String(progress()),
  })

  const rest = omit(
    props,
    'index',
    'defaultIndex',
    'playing',
    'defaultPlaying',
    'slidesPerPage',
    'skipSnaps',
    'dragFree',
    'onIndexChangeComplete',
    'onPlayingChange',
    'onIndexChange',
    'orientation',
    'loop',
    'align',
    'step',
    'draggable',
    'disabled',
    'autoplay',
    'autoplayInterval',
    'pauseOnHover',
    'pauseOnFocus',
    'actionsRef',
    'getItemAriaLabel',
    'ref',
    'onKeyDown',
    'onMouseEnter',
    'onMouseLeave',
    'onPointerDown',
    'onPointerEnter',
    'onPointerLeave',
    'onFocusIn',
    'onFocusOut',
  )

  return (
    <CarouselRootProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        baseStyle={cssVars()}
        role="region"
        aria-roledescription="carousel"
        data-orientation={orientation()}
        data-disabled={disabled() ? '' : undefined}
        data-dragging={dragging() ? '' : undefined}
        data-paused={paused() ? '' : undefined}
        data-loop={loop() ? '' : undefined}
        data-scrolling={scrolling() ? '' : undefined}
        data-playing={playing() ? '' : undefined}
        data-can-scroll-prev={canScrollPrev() ? '' : undefined}
        data-can-scroll-next={canScrollNext() ? '' : undefined}
        ref={[
          props.ref,
          (el: HTMLDivElement) => {
            rootEl = el
          },
        ]}
        onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
        onPointerDown={composeHandlers(props.onPointerDown, handlePointerDown)}
        onMouseEnter={composeHandlers(props.onMouseEnter, handleEnter)}
        onMouseLeave={composeHandlers(props.onMouseLeave, handleLeave)}
        onPointerEnter={composeHandlers(props.onPointerEnter, handleEnter)}
        onPointerLeave={composeHandlers(props.onPointerLeave, handleLeave)}
        onFocusIn={composeHandlers(props.onFocusIn, handleFocusIn)}
        onFocusOut={composeHandlers(props.onFocusOut, handleFocusOut)}
        {...rest}
      />
    </CarouselRootProvider>
  )
}

export namespace CarouselRoot {
  export type State = CarouselRootState
  export type Props = CarouselRootProps
  export type PlayingChangeEventDetails = CarouselRootPlayingChangeEventDetails
  export type Actions = CarouselRootActions
  export type ChangeEventReason = CarouselRootChangeEventReason
  export type ChangeEventDetails = CarouselRootChangeEventDetails
}
