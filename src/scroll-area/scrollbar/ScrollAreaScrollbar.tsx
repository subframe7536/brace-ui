import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import type { ScrollAreaRootState } from '../root/ScrollAreaRoot'
import { useScrollAreaRootContext } from '../root/ScrollAreaRootContext'
import * as ScrollAreaRootCssVars from '../root/ScrollAreaRootCssVars'
import { containsElement, getEventTarget, getOffset } from '../utils/getOffset'

import { ScrollAreaScrollbarContextProvider } from './ScrollAreaScrollbarContext'
import type { ScrollAreaScrollbarOrientation } from './ScrollAreaScrollbarContext'
import * as ScrollAreaScrollbarCssVars from './ScrollAreaScrollbarCssVars'

export interface ScrollAreaScrollbarState extends ScrollAreaRootState {
  /**
   * Whether the scroll area is being hovered.
   */
  hovering: boolean
  /**
   * Whether the scroll area is being scrolled.
   */
  scrolling: boolean
  /**
   * The orientation of the scrollbar.
   */
  orientation: ScrollAreaScrollbarOrientation
}

export interface ScrollAreaScrollbarProps extends BaseUIComponentProps<
  'div',
  ScrollAreaScrollbarState
> {
  /**
   * Whether the scrollbar controls vertical or horizontal scroll.
   * @default 'vertical'
   */
  orientation?: ScrollAreaScrollbarOrientation | undefined
  /**
   * Whether to keep the HTML element in the DOM when the viewport isn't scrollable.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * A vertical or horizontal scrollbar for the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaScrollbar(props: ScrollAreaScrollbarProps): JSX.Element {
  const root = useScrollAreaRootContext()
  const direction = useDirection()

  const orientation = (): ScrollAreaScrollbarOrientation => props.orientation ?? 'vertical'
  const vertical = (): boolean => orientation() === 'vertical'
  const keepMounted = (): boolean => Boolean(props.keepMounted)

  const [scrollbarEl, setScrollbarEl] = createSignal<HTMLDivElement | null>(null)

  const hideTrackUntilMeasured = (): boolean => !root.hasMeasuredScrollbar() && !keepMounted()
  const isHidden = createMemo(
    () =>
      root.scrollbarMode() === 'native' ||
      (vertical() ? root.hiddenState().y : root.hiddenState().x),
  )
  const shouldRender = createMemo(() => keepMounted() || !isHidden())
  const scrolling = (): boolean => (vertical() ? root.scrollingY() : root.scrollingX())

  createEffect(
    () => ({
      el: scrollbarEl(),
      isVertical: vertical(),
      rendered: shouldRender(),
    }),
    ({ el, isVertical, rendered }) => {
      if (!el || !rendered) {
        return
      }

      if (isVertical) {
        root.setScrollbarYElement(el)
      } else {
        root.setScrollbarXElement(el)
      }

      return () => {
        root.resetPointerDrag(el)
        if (isVertical && root.getScrollbarYElement() === el) {
          root.setScrollbarYElement(null)
        } else if (!isVertical && root.getScrollbarXElement() === el) {
          root.setScrollbarXElement(null)
        }
      }
    },
  )

  createEffect(
    () => ({
      el: scrollbarEl(),
      rendered: shouldRender(),
      isVertical: vertical(),
      dir: direction(),
    }),
    ({ el, rendered, isVertical, dir }) => {
      if (!rendered || !el) {
        return
      }

      const handleWheel = (event: WheelEvent): void => {
        const viewportEl = root.getViewportElement()
        if (!viewportEl || event.ctrlKey) {
          return
        }

        const horizontal = !isVertical
        const scrollProperty = horizontal ? 'scrollLeft' : 'scrollTop'
        const rawDelta = horizontal ? event.deltaX : event.deltaY
        if (rawDelta === 0) {
          return
        }

        const effectiveDir =
          dir === 'rtl'
            ? 'rtl'
            : viewportEl.ownerDocument?.defaultView?.getComputedStyle?.(viewportEl)?.direction ===
                'rtl'
              ? 'rtl'
              : 'ltr'
        let delta = rawDelta
        if (event.deltaMode === 1) {
          const fontSize = Number.parseFloat(
            viewportEl.ownerDocument?.defaultView?.getComputedStyle?.(viewportEl)?.fontSize || '16',
          )
          delta = rawDelta * (Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 16)
        } else if (event.deltaMode === 2) {
          delta = rawDelta * (horizontal ? viewportEl.clientWidth : viewportEl.clientHeight)
        }

        const maxScroll = horizontal
          ? viewportEl.scrollWidth - viewportEl.clientWidth
          : viewportEl.scrollHeight - viewportEl.clientHeight
        const minScroll = horizontal && effectiveDir === 'rtl' ? -maxScroll : 0
        const maxScrollValue = horizontal && effectiveDir === 'rtl' ? 0 : maxScroll
        const scrollValue = viewportEl[scrollProperty]

        if (
          (scrollValue <= minScroll && delta < 0) ||
          (scrollValue >= maxScrollValue && delta > 0)
        ) {
          return
        }

        event.preventDefault()

        viewportEl[scrollProperty] = Math.min(
          maxScrollValue,
          Math.max(minScroll, scrollValue + delta),
        )

        root.handleScroll({ x: viewportEl.scrollLeft, y: viewportEl.scrollTop })
      }

      el.addEventListener('wheel', handleWheel, { passive: false })
      return () => {
        el.removeEventListener('wheel', handleWheel)
      }
    },
  )

  function handleTrackPointerDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return
    }

    const isVertical = untrack(vertical)
    const target = getEventTarget(event) as Element | null
    const thumbEl = isVertical ? root.getThumbYElement() : root.getThumbXElement()

    if (thumbEl && containsElement(thumbEl, target)) {
      return
    }

    const viewportEl = root.getViewportElement()
    if (!viewportEl) {
      return
    }

    const trackEl = isVertical ? root.getScrollbarYElement() : root.getScrollbarXElement()
    if (!thumbEl || !trackEl) {
      return
    }

    const axis = isVertical ? 'y' : 'x'
    const thumbOffset = getOffset(thumbEl, 'margin', axis)
    const scrollbarOffset = getOffset(trackEl, 'padding', axis)
    const thumbSizePx = isVertical ? thumbEl.offsetHeight : thumbEl.offsetWidth
    const trackRect = trackEl.getBoundingClientRect()
    const clickPosition = isVertical
      ? event.clientY - trackRect.top - thumbSizePx / 2 - scrollbarOffset + thumbOffset / 2
      : event.clientX - trackRect.left - thumbSizePx / 2 - scrollbarOffset + thumbOffset / 2

    const scrollableSize = isVertical ? viewportEl.scrollHeight : viewportEl.scrollWidth
    const viewportSize = isVertical ? viewportEl.clientHeight : viewportEl.clientWidth
    const trackSize = isVertical ? trackEl.offsetHeight : trackEl.offsetWidth

    const maxThumbOffset = trackSize - thumbSizePx - scrollbarOffset - thumbOffset
    if (maxThumbOffset <= 0) {
      return
    }

    const scrollRatio = clickPosition / maxThumbOffset
    const maxScrollDistance = scrollableSize - viewportSize
    const contextDir = untrack(direction)
    const dir =
      contextDir === 'rtl'
        ? 'rtl'
        : viewportEl.ownerDocument?.defaultView?.getComputedStyle?.(viewportEl)?.direction === 'rtl'
          ? 'rtl'
          : 'ltr'

    root.disableViewportSnap()

    if (isVertical) {
      viewportEl.scrollTop = scrollRatio * maxScrollDistance
    } else if (dir === 'rtl') {
      viewportEl.scrollLeft = -(1 - scrollRatio) * maxScrollDistance
    } else {
      viewportEl.scrollLeft = scrollRatio * maxScrollDistance
    }

    root.handleScroll({ x: viewportEl.scrollLeft, y: viewportEl.scrollTop })
    root.handlePointerDown(event)
  }

  const state: ScrollAreaScrollbarState = mergeGetterState(root.viewportState, {
    get scrolling() {
      return scrolling()
    },
    get hovering() {
      return root.hovering()
    },
    get orientation() {
      return orientation()
    },
  })

  const baseStyle = (): JSX.CSSProperties | undefined => {
    const isVertical = vertical()
    const thumb = root.thumbSize()
    const baseStyle: JSX.CSSProperties = {
      position: 'absolute',
      'touch-action': 'none',
      '-webkit-user-select': 'none',
      'user-select': 'none',
      visibility: hideTrackUntilMeasured() ? 'hidden' : undefined,
      ...(isVertical
        ? {
            top: 0,
            bottom: `var(${ScrollAreaRootCssVars.scrollAreaCornerHeight})`,
            'inset-inline-end': 0,
            [ScrollAreaScrollbarCssVars.scrollAreaThumbHeight]: `${thumb.height}px`,
          }
        : {
            'inset-inline-start': 0,
            'inset-inline-end': `var(${ScrollAreaRootCssVars.scrollAreaCornerWidth})`,
            bottom: 0,
            [ScrollAreaScrollbarCssVars.scrollAreaThumbWidth]: `${thumb.width}px`,
          }),
    }
    return baseStyle
  }

  const rest = omit(
    props,
    'ref',
    'orientation',
    'keepMounted',
    'onPointerDown',
    'onMouseDown',
    'onPointerUp',
    'onPointerCancel',
  )

  return (
    <Show when={shouldRender()}>
      <ScrollAreaScrollbarContextProvider value={{ orientation }}>
        <Render
          defaultTag="div"
          state={state}
          data-id={`${root.rootId()}-scrollbar`}
          aria-hidden="true"
          hidden={root.scrollbarMode() === 'native' ? true : undefined}
          data-orientation={orientation()}
          data-hovering={root.hovering()}
          data-dragging={root.dragging()}
          data-scrolling={scrolling()}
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
              setScrollbarEl(el as HTMLDivElement)
            },
          ]}
          onPointerDown={composeHandlers(props.onPointerDown, handleTrackPointerDown)}
          onMouseDown={composeHandlers(props.onMouseDown, (event) => {
            event.preventDefault()
          })}
          onPointerUp={composeHandlers(props.onPointerUp, root.handlePointerUp)}
          onPointerCancel={composeHandlers(props.onPointerCancel, root.handlePointerUp)}
          baseStyle={baseStyle()}
        />
      </ScrollAreaScrollbarContextProvider>
    </Show>
  )
}

export namespace ScrollAreaScrollbar {
  export type State = ScrollAreaScrollbarState
  export type Props = ScrollAreaScrollbarProps
}
