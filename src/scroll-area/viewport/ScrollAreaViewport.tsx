import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import type { BaseUIComponentProps } from '../../internals/types'
import { DISABLE_SCROLLBAR_CLASS_NAME, MIN_THUMB_SIZE } from '../constants'
import type { HiddenState, ScrollAreaRootState } from '../root/ScrollAreaRoot'
import { useScrollAreaRootContext } from '../root/ScrollAreaRootContext'
import * as ScrollAreaScrollbarCssVars from '../scrollbar/ScrollAreaScrollbarCssVars'
import {
  clamp,
  getFiniteAnimations,
  getOffset,
  isWebKit,
  normalizeScrollOffset,
} from '../utils/getOffset'

import { ScrollAreaViewportContextProvider } from './ScrollAreaViewportContext'
import * as ScrollAreaViewportCssVars from './ScrollAreaViewportCssVars'

const OVERFLOW_EDGE_VARS = [
  ScrollAreaViewportCssVars.scrollAreaOverflowXStart,
  ScrollAreaViewportCssVars.scrollAreaOverflowXEnd,
  ScrollAreaViewportCssVars.scrollAreaOverflowYStart,
  ScrollAreaViewportCssVars.scrollAreaOverflowYEnd,
] as const

const NOOP = (): void => {}

let scrollAreaOverflowVarsRegistered = false

function removeCSSVariableInheritance(): void {
  if (scrollAreaOverflowVarsRegistered || isWebKit()) {
    return
  }

  if (typeof CSS !== 'undefined' && 'registerProperty' in CSS) {
    for (const name of OVERFLOW_EDGE_VARS) {
      try {
        CSS.registerProperty({
          name,
          syntax: '<length>',
          inherits: false,
          initialValue: '0px',
        })
      } catch {
        // Ignore already-registered custom property
      }
    }
  }

  scrollAreaOverflowVarsRegistered = true
}

function getHiddenState(viewport: HTMLElement): HiddenState {
  const y = viewport.clientHeight >= viewport.scrollHeight
  const x = viewport.clientWidth >= viewport.scrollWidth

  return {
    y,
    x,
    corner: y || x,
  }
}

function pickState<T extends object>(prev: T, next: T): T {
  for (const key in next) {
    if (prev[key as keyof T] !== next[key as keyof T]) {
      return next
    }
  }

  return prev
}

function applyOverscrollThumb(
  thumbEl: HTMLElement,
  sizeVar: string,
  scrollFromStart: number,
  maxScroll: number,
  content: number,
  size: number,
  maxThumbOffset: number,
): number {
  const clamped = clamp(scrollFromStart, 0, maxScroll)
  const overscroll = scrollFromStart - clamped
  const nextSize = Math.max(MIN_THUMB_SIZE, (size * content) / (content + Math.abs(overscroll)))

  thumbEl.style.setProperty(sizeVar, overscroll ? `${nextSize}px` : '')

  const offset = maxScroll ? (clamped / maxScroll) * maxThumbOffset : 0
  return offset + (overscroll > 0 ? size - nextSize : 0)
}

export interface ScrollAreaViewportState extends ScrollAreaRootState {}

export interface ScrollAreaViewportProps extends BaseUIComponentProps<
  'div',
  ScrollAreaViewportState
> {}

/**
 * The actual scrollable container of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaViewport(props: ScrollAreaViewportProps): JSX.Element {
  const root = useScrollAreaRootContext()
  const direction = useDirection()

  const [viewportEl, setViewportEl] = createSignal<HTMLDivElement | null>(null)

  let programmaticScroll = true
  const lastMeasuredViewportMetrics: [number, number, number, number] = [
    Number.NaN,
    Number.NaN,
    Number.NaN,
    Number.NaN,
  ]

  const scrollEndTimeout = createTimeout()
  const waitForAnimationsTimeout = createTimeout()

  function computeThumbPosition(): void {
    const viewport = root.getViewportElement()
    const scrollbarYEl = root.getScrollbarYElement()
    const scrollbarXEl = root.getScrollbarXElement()
    const thumbYEl = root.getThumbYElement()
    const thumbXEl = root.getThumbXElement()
    const cornerEl = root.getCornerElement()

    if (!viewport) {
      return
    }

    const isFirstMeasurement = Number.isNaN(lastMeasuredViewportMetrics[0])
    if (isFirstMeasurement && viewport.checkVisibility?.() === false) {
      return
    }
    const scrollableContentHeight = viewport.scrollHeight
    const scrollableContentWidth = viewport.scrollWidth
    const viewportHeight = viewport.clientHeight
    const viewportWidth = viewport.clientWidth
    const scrollTop = viewport.scrollTop
    const scrollLeft = viewport.scrollLeft

    lastMeasuredViewportMetrics[0] = viewportHeight
    lastMeasuredViewportMetrics[1] = scrollableContentHeight
    lastMeasuredViewportMetrics[2] = viewportWidth
    lastMeasuredViewportMetrics[3] = scrollableContentWidth

    if (isFirstMeasurement) {
      root.setHasMeasuredScrollbar(true)
    }

    if (scrollableContentHeight === 0 && scrollableContentWidth === 0) {
      root.setHiddenState((prev) => pickState(prev, { x: true, y: true, corner: true }))
      root.setOverflowEdges((prev) =>
        pickState(prev, { xStart: false, xEnd: false, yStart: false, yEnd: false }),
      )
      return
    }

    const contextDir = untrack(direction)
    const computedDir =
      contextDir === 'rtl'
        ? 'rtl'
        : viewport.ownerDocument?.defaultView?.getComputedStyle?.(viewport)?.direction === 'rtl'
          ? 'rtl'
          : 'ltr'
    const dir = computedDir
    const cornerSize = untrack(root.cornerSize)
    const threshold = untrack(root.overflowEdgeThreshold)

    const nextHiddenState = getHiddenState(viewport)
    const scrollbarYHidden = nextHiddenState.y
    const scrollbarXHidden = nextHiddenState.x
    const ratioX = scrollableContentWidth > 0 ? viewportWidth / scrollableContentWidth : 1
    const ratioY = scrollableContentHeight > 0 ? viewportHeight / scrollableContentHeight : 1
    const maxScrollLeft = Math.max(0, scrollableContentWidth - viewportWidth)
    const maxScrollTop = Math.max(0, scrollableContentHeight - viewportHeight)

    let scrollLeftFromStart = 0
    let scrollLeftFromEnd = 0
    if (!scrollbarXHidden) {
      scrollLeftFromStart = normalizeScrollOffset(
        dir === 'rtl' ? -scrollLeft : scrollLeft,
        maxScrollLeft,
      )
      scrollLeftFromEnd = maxScrollLeft - scrollLeftFromStart
    }

    const scrollTopFromStart = scrollbarYHidden ? 0 : normalizeScrollOffset(scrollTop, maxScrollTop)
    const scrollTopFromEnd = scrollbarYHidden ? 0 : maxScrollTop - scrollTopFromStart
    const nextWidth = scrollbarXHidden ? 0 : viewportWidth
    const nextHeight = scrollbarYHidden ? 0 : viewportHeight

    let nextCornerWidth = 0
    let nextCornerHeight = 0
    if (!scrollbarXHidden && !scrollbarYHidden) {
      nextCornerWidth = scrollbarYEl?.offsetWidth || 0
      nextCornerHeight = scrollbarXEl?.offsetHeight || 0
    }

    const cornerNotYetSized = cornerSize.width === 0 && cornerSize.height === 0
    const cornerWidthOffset = cornerNotYetSized ? nextCornerWidth : 0
    const cornerHeightOffset = cornerNotYetSized ? nextCornerHeight : 0

    const scrollbarXOffset = getOffset(scrollbarXEl, 'padding', 'x')
    const scrollbarYOffset = getOffset(scrollbarYEl, 'padding', 'y')
    const thumbXOffset = getOffset(thumbXEl, 'margin', 'x')
    const thumbYOffset = getOffset(thumbYEl, 'margin', 'y')

    const idealNextWidth = nextWidth - scrollbarXOffset - thumbXOffset
    const idealNextHeight = nextHeight - scrollbarYOffset - thumbYOffset

    const maxNextWidth = scrollbarXEl
      ? Math.min(scrollbarXEl.offsetWidth - cornerWidthOffset, idealNextWidth)
      : idealNextWidth
    const maxNextHeight = scrollbarYEl
      ? Math.min(scrollbarYEl.offsetHeight - cornerHeightOffset, idealNextHeight)
      : idealNextHeight

    const clampedNextWidth = Math.max(MIN_THUMB_SIZE, maxNextWidth * ratioX)
    const clampedNextHeight = Math.max(MIN_THUMB_SIZE, maxNextHeight * ratioY)

    root.setThumbSize((prevSize) =>
      pickState(prevSize, { width: clampedNextWidth, height: clampedNextHeight }),
    )

    if (scrollbarYEl && thumbYEl) {
      const maxThumbOffsetY =
        scrollbarYEl.offsetHeight - clampedNextHeight - scrollbarYOffset - thumbYOffset

      const thumbOffsetY = applyOverscrollThumb(
        thumbYEl,
        ScrollAreaScrollbarCssVars.scrollAreaThumbHeight,
        scrollTop,
        maxScrollTop,
        scrollableContentHeight,
        clampedNextHeight,
        maxThumbOffsetY,
      )
      thumbYEl.style.transform = `translate3d(0,${thumbOffsetY}px,0)`
    }

    if (scrollbarXEl && thumbXEl) {
      const maxThumbOffsetX =
        scrollbarXEl.offsetWidth - clampedNextWidth - scrollbarXOffset - thumbXOffset
      const scrollFromStart = dir === 'rtl' ? -scrollLeft : scrollLeft

      const offsetX = applyOverscrollThumb(
        thumbXEl,
        ScrollAreaScrollbarCssVars.scrollAreaThumbWidth,
        scrollFromStart,
        maxScrollLeft,
        scrollableContentWidth,
        clampedNextWidth,
        maxThumbOffsetX,
      )
      thumbXEl.style.transform = `translate3d(${dir === 'rtl' ? -offsetX : offsetX}px,0,0)`
    }

    const overflowMetricsPx = [
      scrollLeftFromStart,
      scrollLeftFromEnd,
      scrollTopFromStart,
      scrollTopFromEnd,
    ]

    OVERFLOW_EDGE_VARS.forEach((cssVar, index) => {
      viewport.style.setProperty(cssVar, `${overflowMetricsPx[index]}px`)
    })

    if (cornerEl) {
      root.setCornerSize((prevSize) =>
        pickState(prevSize, { width: nextCornerWidth, height: nextCornerHeight }),
      )
    }

    root.setHiddenState((prevState) => pickState(prevState, nextHiddenState))

    const nextOverflowEdges = {
      xStart: !scrollbarXHidden && scrollLeftFromStart > threshold.xStart,
      xEnd: !scrollbarXHidden && scrollLeftFromEnd > threshold.xEnd,
      yStart: !scrollbarYHidden && scrollTopFromStart > threshold.yStart,
      yEnd: !scrollbarYHidden && scrollTopFromEnd > threshold.yEnd,
    }

    root.setOverflowEdges((prev) => pickState(prev, nextOverflowEdges))
  }

  createEffect(
    () => viewportEl(),
    (el) => {
      if (!el) {
        return
      }

      let active = true
      queueMicrotask(() => {
        if (active && el.matches?.(':hover')) {
          root.setHovering(true)
        }
      })
      let resizeObserver: ResizeObserver | undefined

      if (typeof ResizeObserver !== 'undefined') {
        let hasInitialized = false
        resizeObserver = new ResizeObserver(() => {
          if (!hasInitialized && !Number.isNaN(lastMeasuredViewportMetrics[0])) {
            hasInitialized = true
            if (
              lastMeasuredViewportMetrics[0] === el.clientHeight &&
              lastMeasuredViewportMetrics[1] === el.scrollHeight &&
              lastMeasuredViewportMetrics[2] === el.clientWidth &&
              lastMeasuredViewportMetrics[3] === el.scrollWidth
            ) {
              return
            }
          }
          computeThumbPosition()
        })
        resizeObserver.observe(el)
      }

      waitForAnimationsTimeout.start(0, () => {
        if (!active || typeof el.getAnimations !== 'function') {
          return
        }

        const animations = getFiniteAnimations(el, { subtree: true })
        if (animations.length === 0) {
          return
        }

        Promise.allSettled(animations.map((animation) => animation.finished.then(NOOP)))
          .then(() => {
            if (active) {
              computeThumbPosition()
            }
          })
          .catch(() => {})
      })

      return () => {
        active = false
        resizeObserver?.disconnect()
        waitForAnimationsTimeout.clear()
        if (root.getViewportElement() === el) {
          root.setViewportElement(null)
        }
      }
    },
  )

  createEffect(
    () => ({
      el: viewportEl(),
      hidden: root.hiddenState(),
      dir: direction(),
      xStart: root.overflowEdgeThreshold().xStart,
      xEnd: root.overflowEdgeThreshold().xEnd,
      yStart: root.overflowEdgeThreshold().yStart,
      yEnd: root.overflowEdgeThreshold().yEnd,
    }),
    ({ el }) => {
      if (!el) {
        return
      }
      let canceled = false
      queueMicrotask(() => {
        if (!canceled) {
          computeThumbPosition()
        }
      })
      return () => {
        canceled = true
      }
    },
  )

  function handleUserInteraction(): void {
    programmaticScroll = false
  }

  function handleScrollEvent(): void {
    const viewport = root.getViewportElement()
    if (!viewport) {
      return
    }

    computeThumbPosition()

    if (untrack(root.touchModality) || !programmaticScroll) {
      root.handleScroll({
        x: viewport.scrollLeft,
        y: viewport.scrollTop,
      })
    }

    scrollEndTimeout.start(100, () => {
      programmaticScroll = true
    })
  }

  const rest = omit(
    props,
    'ref',
    'onScroll',
    'onWheel',
    'onPointerMove',
    'onPointerEnter',
    'onKeyDown',
  )

  return (
    <ScrollAreaViewportContextProvider value={{ computeThumbPosition }}>
      <Render
        defaultTag="div"
        state={root.viewportState}
        data-id={`${root.rootId()}-viewport`}
        tabindex={root.hiddenState().x && root.hiddenState().y ? -1 : 0}
        data-scrolling={root.scrollingX() || root.scrollingY()}
        data-has-overflow-x={!root.hiddenState().x}
        data-has-overflow-y={!root.hiddenState().y}
        data-overflow-x-start={root.overflowEdges().xStart}
        data-overflow-x-end={root.overflowEdges().xEnd}
        data-overflow-y-start={root.overflowEdges().yStart}
        data-overflow-y-end={root.overflowEdges().yEnd}
        {...rest}
        ref={[
          props.ref,
          (el) => {
            const divEl = el as HTMLDivElement
            // Register before layout effects read styles to avoid a second document restyle.
            removeCSSVariableInheritance()
            root.setViewportElement(divEl)
            setViewportEl(divEl)
          },
        ]}
        onScroll={composeHandlers(props.onScroll, handleScrollEvent)}
        onWheel={composeHandlers(props.onWheel, handleUserInteraction)}
        onPointerMove={composeHandlers(props.onPointerMove, handleUserInteraction)}
        onPointerEnter={composeHandlers(props.onPointerEnter, handleUserInteraction)}
        onKeyDown={composeHandlers(props.onKeyDown, handleUserInteraction)}
        baseClass={root.scrollbarMode() === 'custom' ? DISABLE_SCROLLBAR_CLASS_NAME : undefined}
        baseStyle={{ overflow: root.scrollbarMode() === 'native' ? 'auto' : 'scroll' }}
      />
    </ScrollAreaViewportContextProvider>
  )
}

export namespace ScrollAreaViewport {
  export type Props = ScrollAreaViewportProps
  export type State = ScrollAreaViewportState
}
