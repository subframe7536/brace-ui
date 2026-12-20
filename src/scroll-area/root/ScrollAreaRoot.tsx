import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit, onCleanup } from 'solid-js'

import { useCSPContext } from '../../internals/csp-context'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { DISABLE_SCROLLBAR_CSS, SCROLL_AREA_CONTENT_CSS, SCROLL_TIMEOUT } from '../constants'
import * as ScrollAreaScrollbarDataAttributes from '../scrollbar/ScrollAreaScrollbarDataAttributes'
import { containsElement, getOffset } from '../utils/getOffset'

import { ScrollAreaRootContextProvider } from './ScrollAreaRootContext'
import type {
  ScrollAreaOverflowEdgeThreshold,
  ScrollAreaRootContextValue,
} from './ScrollAreaRootContext'
import * as ScrollAreaRootCssVars from './ScrollAreaRootCssVars'

interface ScrollAreaStyleOwnerEntry {
  owner: symbol
  waiters: Array<{ id: symbol; setIsOwner: (value: boolean) => void }>
}

const scrollAreaStyleOwners = new WeakMap<Node, Map<string, ScrollAreaStyleOwnerEntry>>()

function claimScrollAreaStyleOwnership(
  rootNode: Node,
  nonceKey: string,
  id: symbol,
  setIsOwner: (value: boolean) => void,
): () => void {
  let byNonce = scrollAreaStyleOwners.get(rootNode)
  if (!byNonce) {
    byNonce = new Map()
    scrollAreaStyleOwners.set(rootNode, byNonce)
  }

  const existing = byNonce.get(nonceKey)
  if (!existing) {
    byNonce.set(nonceKey, { owner: id, waiters: [] })
    setIsOwner(true)
  } else {
    existing.waiters.push({ id, setIsOwner })
    setIsOwner(false)
  }

  return () => {
    const map = scrollAreaStyleOwners.get(rootNode)
    const entry = map?.get(nonceKey)
    if (!map || !entry) {
      return
    }
    if (entry.owner === id) {
      const next = entry.waiters.shift()
      if (next) {
        entry.owner = next.id
        next.setIsOwner(true)
      } else {
        map.delete(nonceKey)
        if (map.size === 0) {
          scrollAreaStyleOwners.delete(rootNode)
        }
      }
    } else {
      const idx = entry.waiters.findIndex((w) => w.id === id)
      if (idx !== -1) {
        entry.waiters.splice(idx, 1)
      }
    }
  }
}

const DEFAULT_COORDS = { x: 0, y: 0 }
const DEFAULT_SIZE = { width: 0, height: 0 }
const DEFAULT_OVERFLOW_EDGES = { xStart: false, xEnd: false, yStart: false, yEnd: false }
const DEFAULT_HIDDEN_STATE = { x: true, y: true, corner: true }

export type HiddenState = typeof DEFAULT_HIDDEN_STATE
export type OverflowEdges = typeof DEFAULT_OVERFLOW_EDGES
export type Size = typeof DEFAULT_SIZE
export type Coords = typeof DEFAULT_COORDS
export type ScrollAreaScrollbarMode = 'custom' | 'native'

export interface ScrollAreaOverflowDetails {
  hasOverflowX: boolean
  hasOverflowY: boolean
  overflowXStart: boolean
  overflowXEnd: boolean
  overflowYStart: boolean
  overflowYEnd: boolean
}

export interface ScrollAreaRootState extends Record<string, unknown> {
  /**
   * Whether the scroll area is being scrolled.
   */
  scrolling: boolean
  /**
   * Whether a custom scrollbar thumb is currently being dragged.
   */
  dragging: boolean
  /**
   * Whether horizontal overflow is present.
   */
  hasOverflowX: boolean
  /**
   * Whether vertical overflow is present.
   */
  hasOverflowY: boolean
  /**
   * Whether there is overflow on the inline start side for the horizontal axis.
   */
  overflowXStart: boolean
  /**
   * Whether there is overflow on the inline end side for the horizontal axis.
   */
  overflowXEnd: boolean
  /**
   * Whether there is overflow on the block start side.
   */
  overflowYStart: boolean
  /**
   * Whether there is overflow on the block end side.
   */
  overflowYEnd: boolean
  /**
   * Whether the scrollbar corner is hidden.
   */
  cornerHidden: boolean
}

export interface ScrollAreaRootProps extends BaseUIComponentProps<'div', ScrollAreaRootState> {
  /**
   * The threshold in pixels that must be passed before the overflow edge attributes are applied.
   * Accepts a single number for all edges or an object to configure them individually.
   * @default 0
   */
  overflowEdgeThreshold?:
    | number
    | Partial<{
        xStart: number
        xEnd: number
        yStart: number
        yEnd: number
      }>
    | undefined
  /**
   * Controls whether custom scrollbars hide native scrollbars (`'custom'`) or leave native browser scrollbars enabled (`'native'`).
   * @default 'custom'
   */
  scrollbarMode?: ScrollAreaScrollbarMode | undefined
  /**
   * Delay in milliseconds after scrolling stops before `data-scrolling` is cleared.
   * @default 1000
   */
  scrollHideDelay?: number | undefined
  /**
   * Callback invoked whenever overflow presence or overflow edge states change.
   */
  onOverflowChange?: ((details: ScrollAreaOverflowDetails) => void) | undefined
}

function normalizeOverflowEdgeThreshold(
  threshold: ScrollAreaRootProps['overflowEdgeThreshold'],
): ScrollAreaOverflowEdgeThreshold {
  const thresholds =
    typeof threshold === 'number'
      ? { xStart: threshold, xEnd: threshold, yStart: threshold, yEnd: threshold }
      : threshold

  return {
    xStart: Math.max(0, thresholds?.xStart || 0),
    xEnd: Math.max(0, thresholds?.xEnd || 0),
    yStart: Math.max(0, thresholds?.yStart || 0),
    yEnd: Math.max(0, thresholds?.yEnd || 0),
  }
}

/**
 * Groups all parts of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaRoot(props: ScrollAreaRootProps): JSX.Element {
  const overflowEdgeThreshold = createMemo(() =>
    normalizeOverflowEdgeThreshold(props.overflowEdgeThreshold),
  )
  const scrollbarMode = (): ScrollAreaScrollbarMode => props.scrollbarMode ?? 'custom'
  const scrollHideDelay = (): number => props.scrollHideDelay ?? SCROLL_TIMEOUT

  const rootId = createId()
  const scrollYTimeout = createTimeout()
  const scrollXTimeout = createTimeout()
  const csp = useCSPContext()

  const [hovering, setHovering] = createSignal(false)
  const [scrollingX, setScrollingX] = createSignal(false, { ownedWrite: true })
  const [scrollingY, setScrollingY] = createSignal(false, { ownedWrite: true })
  const [dragging, setDragging] = createSignal(false)
  const [touchModality, setTouchModality] = createSignal(false)
  const [hasMeasuredScrollbar, setHasMeasuredScrollbar] = createSignal(false)
  const [cornerSize, setCornerSize] = createSignal<Size>(DEFAULT_SIZE)
  const [thumbSize, setThumbSize] = createSignal<Size>(DEFAULT_SIZE)
  const [overflowEdges, setOverflowEdges] = createSignal<OverflowEdges>(DEFAULT_OVERFLOW_EDGES)
  const [hiddenState, setHiddenState] = createSignal<HiddenState>(DEFAULT_HIDDEN_STATE)

  let rootEl: HTMLDivElement | null = null
  const [rootElement, setRootElement] = createSignal<HTMLDivElement | null>(null)
  // Start as true on both server and client so SSR and hydration DOM match before post-mount deduplication.
  const [isStyleOwner, setIsStyleOwner] = createSignal(true)
  const styleOwnerId = Symbol('scroll-area-style')

  createEffect(
    () => [csp.disableStyleElements(), csp.nonce() ?? '', rootElement()] as const,
    ([disabled, nonceKey, el]) => {
      if (isServer) {
        return
      }
      if (disabled) {
        setIsStyleOwner(false)
        return
      }
      if (!el) {
        return
      }
      const rootNode = el.getRootNode()
      // Only share ownership once attached to an actual Document or ShadowRoot.
      if (rootNode.nodeType !== 9 && rootNode.nodeType !== 11) {
        setIsStyleOwner(true)
        return
      }
      return claimScrollAreaStyleOwnership(rootNode, nonceKey, styleOwnerId, setIsStyleOwner)
    },
  )
  let viewportNode: HTMLDivElement | null = null
  let scrollbarYNode: HTMLDivElement | null = null
  let scrollbarXNode: HTMLDivElement | null = null
  let thumbYNode: HTMLDivElement | null = null
  let thumbXNode: HTMLDivElement | null = null
  let cornerNode: HTMLDivElement | null = null

  let activePointerId: number | null = null
  let activeDragScrollbar: HTMLDivElement | null = null
  let activeDragThumb: HTMLDivElement | null = null
  let startY = 0
  let startX = 0
  let startScrollTop = 0
  let startScrollLeft = 0
  let currentOrientation: 'vertical' | 'horizontal' = 'vertical'
  let scrollPosition: Coords = DEFAULT_COORDS
  let savedSnapType: string | null = null

  function startScrolling(vertical: boolean): void {
    const setScrolling = vertical ? setScrollingY : setScrollingX
    const timeout = vertical ? scrollYTimeout : scrollXTimeout

    setScrolling(true)
    timeout.start(scrollHideDelay(), () => {
      setScrolling(false)
    })
  }

  function handleScroll(nextScrollPosition: Coords): void {
    const offsetX = nextScrollPosition.x - scrollPosition.x
    const offsetY = nextScrollPosition.y - scrollPosition.y

    scrollPosition = nextScrollPosition

    if (offsetY !== 0) {
      startScrolling(true)
    }

    if (offsetX !== 0) {
      startScrolling(false)
    }
  }

  function disableViewportSnap(): void {
    const viewportEl = viewportNode
    if (viewportEl && savedSnapType === null) {
      savedSnapType = viewportEl.style.scrollSnapType
      viewportEl.style.scrollSnapType = 'none'
    }
  }

  function handlePointerDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return
    }

    if (activePointerId !== null) {
      const activeThumb = currentOrientation === 'vertical' ? thumbYNode : thumbXNode
      if (activeThumb?.hasPointerCapture?.(activePointerId)) {
        return
      }
    }

    activePointerId = event.pointerId
    setDragging(true)
    startY = event.clientY
    startX = event.clientX
    const currentTarget = event.currentTarget as Element | null
    const attrOrientation = currentTarget?.getAttribute(
      ScrollAreaScrollbarDataAttributes.orientation,
    )
    currentOrientation = attrOrientation === 'horizontal' ? 'horizontal' : 'vertical'

    const viewportEl = viewportNode
    if (viewportEl) {
      startScrollTop = viewportEl.scrollTop
      startScrollLeft = viewportEl.scrollLeft
      disableViewportSnap()
    }

    const thumb = currentOrientation === 'vertical' ? thumbYNode : thumbXNode
    activeDragScrollbar = currentOrientation === 'vertical' ? scrollbarYNode : scrollbarXNode
    activeDragThumb = thumb
    thumb?.setPointerCapture?.(event.pointerId)
  }

  function cleanupPointerDrag(updateSignals: boolean): void {
    const pointerId = activePointerId
    const thumb = activeDragThumb ?? (currentOrientation === 'vertical' ? thumbYNode : thumbXNode)
    activePointerId = null
    activeDragScrollbar = null
    activeDragThumb = null
    if (updateSignals) {
      setDragging(false)
    }
    if (pointerId !== null) {
      if (updateSignals) {
        ;(currentOrientation === 'vertical' ? setScrollingY : setScrollingX)(false)
      }
      if (thumb?.hasPointerCapture?.(pointerId)) {
        thumb.releasePointerCapture?.(pointerId)
      }
    }
    if (savedSnapType !== null) {
      if (viewportNode) {
        viewportNode.style.scrollSnapType = savedSnapType
      }
      savedSnapType = null
    }
  }

  function resetPointerDrag(scrollbarEl?: HTMLDivElement | null): void {
    if (scrollbarEl !== undefined) {
      if (activePointerId === null || activeDragScrollbar !== scrollbarEl) {
        return
      }
    }
    cleanupPointerDrag(true)
  }

  onCleanup(() => cleanupPointerDrag(false))

  function handlePointerUp(event: PointerEvent): void {
    if (event.pointerId !== activePointerId) {
      return
    }
    resetPointerDrag()
  }

  function handlePointerMove(event: PointerEvent): void {
    if (event.pointerId !== activePointerId) {
      return
    }

    if (event.buttons % 2 === 0) {
      handlePointerUp(event)
      return
    }

    const viewportEl = viewportNode
    if (!viewportEl) {
      return
    }

    const vertical = currentOrientation === 'vertical'
    const thumbEl = vertical ? thumbYNode : thumbXNode
    const scrollbarEl = vertical ? scrollbarYNode : scrollbarXNode
    if (!thumbEl || !scrollbarEl) {
      return
    }

    const axis = vertical ? 'y' : 'x'
    const scrollbarOffset = getOffset(scrollbarEl, 'padding', axis)
    const thumbOffset = getOffset(thumbEl, 'margin', axis)
    const thumbSizePx = vertical ? thumbEl.offsetHeight : thumbEl.offsetWidth
    const trackSize = vertical ? scrollbarEl.offsetHeight : scrollbarEl.offsetWidth
    const maxThumbOffset = trackSize - thumbSizePx - scrollbarOffset - thumbOffset
    const delta = vertical ? event.clientY - startY : event.clientX - startX
    const scrollRatio = maxThumbOffset <= 0 ? 0 : delta / maxThumbOffset

    const scrollableSize = vertical ? viewportEl.scrollHeight : viewportEl.scrollWidth
    const viewportSize = vertical ? viewportEl.clientHeight : viewportEl.clientWidth
    const startScroll = vertical ? startScrollTop : startScrollLeft
    const nextScroll = startScroll + scrollRatio * (scrollableSize - viewportSize)

    if (vertical) {
      viewportEl.scrollTop = nextScroll
    } else {
      viewportEl.scrollLeft = nextScroll
    }
    event.preventDefault()

    startScrolling(vertical)
  }

  function handleTouchModalityChange(event: PointerEvent): void {
    setTouchModality(event.pointerType === 'touch')
  }

  function handlePointerEnterOrMove(event: PointerEvent): void {
    handleTouchModalityChange(event)

    if (event.pointerType !== 'touch') {
      const isTargetRootChild = containsElement(rootEl, event.target as Element | null)
      setHovering(isTargetRootChild)
    }
  }

  const scrolling = (): boolean => scrollingX() || scrollingY()

  createEffect(
    () => ({
      measured: hasMeasuredScrollbar(),
      hasOverflowX: !hiddenState().x,
      hasOverflowY: !hiddenState().y,
      overflowXStart: overflowEdges().xStart,
      overflowXEnd: overflowEdges().xEnd,
      overflowYStart: overflowEdges().yStart,
      overflowYEnd: overflowEdges().yEnd,
    }),
    (details) => {
      if (!details.measured) {
        return
      }
      props.onOverflowChange?.({
        hasOverflowX: details.hasOverflowX,
        hasOverflowY: details.hasOverflowY,
        overflowXStart: details.overflowXStart,
        overflowXEnd: details.overflowXEnd,
        overflowYStart: details.overflowYStart,
        overflowYEnd: details.overflowYEnd,
      })
    },
  )

  const state: ScrollAreaRootState = {
    get scrolling() {
      return scrolling()
    },
    get dragging() {
      return dragging()
    },
    get hasOverflowX() {
      return !hiddenState().x
    },
    get hasOverflowY() {
      return !hiddenState().y
    },
    get overflowXStart() {
      return overflowEdges().xStart
    },
    get overflowXEnd() {
      return overflowEdges().xEnd
    },
    get overflowYStart() {
      return overflowEdges().yStart
    },
    get overflowYEnd() {
      return overflowEdges().yEnd
    },
    get cornerHidden() {
      return hiddenState().corner
    },
  }

  const contextValue: ScrollAreaRootContextValue = {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    resetPointerDrag,
    handleScroll,
    disableViewportSnap,
    cornerSize,
    setCornerSize,
    thumbSize,
    setThumbSize,
    hasMeasuredScrollbar,
    setHasMeasuredScrollbar,
    touchModality,
    getCornerElement: () => cornerNode,
    setCornerElement: (el) => {
      cornerNode = el
    },
    scrollingX,
    scrollingY,
    dragging,
    scrollbarMode,
    hovering,
    setHovering,
    getViewportElement: () => viewportNode,
    setViewportElement: (el) => {
      viewportNode = el
    },
    getScrollbarYElement: () => scrollbarYNode,
    setScrollbarYElement: (el) => {
      scrollbarYNode = el
    },
    getScrollbarXElement: () => scrollbarXNode,
    setScrollbarXElement: (el) => {
      scrollbarXNode = el
    },
    getThumbYElement: () => thumbYNode,
    setThumbYElement: (el) => {
      thumbYNode = el
    },
    getThumbXElement: () => thumbXNode,
    setThumbXElement: (el) => {
      thumbXNode = el
    },
    rootId,
    hiddenState,
    setHiddenState,
    overflowEdges,
    setOverflowEdges,
    viewportState: state,
    overflowEdgeThreshold,
  }

  const baseStyle = (): JSX.CSSProperties | undefined => {
    const corner = cornerSize()
    const baseStyle: JSX.CSSProperties = {
      position: 'relative',
      [ScrollAreaRootCssVars.scrollAreaCornerHeight]: `${corner.height}px`,
      [ScrollAreaRootCssVars.scrollAreaCornerWidth]: `${corner.width}px`,
    }
    return baseStyle
  }

  const rest = omit(
    props,
    'ref',
    'overflowEdgeThreshold',
    'scrollbarMode',
    'scrollHideDelay',
    'onOverflowChange',
    'onPointerEnter',
    'onPointerMove',
    'onPointerDown',
    'onPointerLeave',
  )

  return (
    <ScrollAreaRootContextProvider value={contextValue}>
      <Show when={!csp.disableStyleElements() && isStyleOwner()}>
        <style nonce={csp.nonce()}>{DISABLE_SCROLLBAR_CSS + SCROLL_AREA_CONTENT_CSS}</style>
      </Show>
      <Render
        defaultTag="div"
        state={state}
        role="presentation"
        data-hovering={hovering()}
        data-scrolling={scrolling()}
        data-dragging={dragging()}
        data-scrollbar-mode={scrollbarMode()}
        data-has-overflow-x={!hiddenState().x}
        data-has-overflow-y={!hiddenState().y}
        data-overflow-x-start={overflowEdges().xStart}
        data-overflow-x-end={overflowEdges().xEnd}
        data-overflow-y-start={overflowEdges().yStart}
        data-overflow-y-end={overflowEdges().yEnd}
        {...rest}
        ref={[
          props.ref,
          (el) => {
            const node = (el as HTMLDivElement | null) ?? null
            rootEl = node
            setRootElement(node)
          },
        ]}
        onPointerEnter={composeHandlers(props.onPointerEnter, handlePointerEnterOrMove)}
        onPointerMove={composeHandlers(props.onPointerMove, handlePointerEnterOrMove)}
        onPointerDown={composeHandlers(props.onPointerDown, handleTouchModalityChange)}
        onPointerLeave={composeHandlers(props.onPointerLeave, () => {
          setHovering(false)
        })}
        baseStyle={baseStyle()}
      />
    </ScrollAreaRootContextProvider>
  )
}

export namespace ScrollAreaRoot {
  export type State = ScrollAreaRootState
  export type Props = ScrollAreaRootProps
}
