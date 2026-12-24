import type { JSX } from '@solidjs/web'
import { Show, createEffect, createSignal, omit, onSettled, untrack } from 'solid-js'

import { attachEventListener } from '../../internals/event-listener'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import { createTransitionStatus } from '../../internals/transition-status'
import type { TransitionStatus } from '../../internals/transition-status'
import type { Align, BaseUIComponentProps, Side } from '../../internals/types'
import { useSelectContext } from '../root/SelectRootContext'

export interface SelectScrollArrowState extends Record<string, unknown> {
  /**
   * The direction of the element.
   */
  direction: 'up' | 'down'
  /**
   * Whether the element is visible.
   */
  visible: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  align: Align
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface SelectScrollArrowProps extends BaseUIComponentProps<
  'div',
  SelectScrollArrowState
> {
  /**
   * Whether to keep the HTML element in the DOM while the arrow is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}

interface InternalSelectScrollArrowProps extends SelectScrollArrowProps {
  direction: 'up' | 'down'
}

const SCROLL_STEP_PX = 8
const SCROLL_INTERVAL_MS = 40

/**
 * Shared scroll arrow implementation for `Select.ScrollUpArrow` and `Select.ScrollDownArrow`.
 */
export function SelectScrollArrow(props: InternalSelectScrollArrowProps): JSX.Element {
  const ctx = useSelectContext()
  onSettled(() => {
    ctx.setHasScrollArrows(true)
    return () => {
      ctx.setHasScrollArrows(false)
    }
  })
  const [scrollable, setScrollable] = createSignal(false)
  const [arrowEl, setArrowEl] = createSignal<HTMLElement>()
  // Scroll arrows are hover-only, so they stay hidden when the popup was opened by touch.
  const visible = (): boolean => ctx.open() && scrollable() && ctx.openMethod() !== 'touch'
  const transition = createTransitionStatus({ open: visible, element: arrowEl })

  const scrollTimeout = createTimeout()
  let lastPointerX: number | undefined
  let lastPointerY: number | undefined

  function getScrollContainer(): HTMLElement | undefined {
    return untrack(ctx.listElement) ?? untrack(ctx.popupElement)
  }

  function computeVisible(container: HTMLElement | undefined): boolean {
    if (!container) {
      return false
    }
    const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight)
    if (maxScrollTop <= 0) {
      return false
    }
    if (props.direction === 'up') {
      return container.scrollTop > 0.5
    }
    return container.scrollTop < maxScrollTop - 0.5
  }

  function syncVisibility() {
    const container = getScrollContainer()
    setScrollable(computeVisible(container))
  }

  function stepScroll() {
    const container = getScrollContainer()
    if (!container) {
      setScrollable(false)
      return
    }
    const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight)
    if (maxScrollTop <= 0) {
      setScrollable(false)
      return
    }

    if (props.direction === 'up') {
      const next = container.scrollTop - SCROLL_STEP_PX
      if (next <= 1) {
        container.scrollTop = 0
        setScrollable(false)
        return
      }
      container.scrollTop = next
    } else {
      const next = container.scrollTop + SCROLL_STEP_PX
      if (next >= maxScrollTop - 1) {
        container.scrollTop = maxScrollTop
        setScrollable(false)
        return
      }
      container.scrollTop = next
    }

    const nextVisible = computeVisible(container)
    setScrollable(nextVisible)
    if (nextVisible) {
      scrollTimeout.start(SCROLL_INTERVAL_MS, stepScroll)
    }
  }

  function startAutoScroll() {
    if (scrollTimeout.isStarted()) {
      return
    }
    const container = getScrollContainer()
    if (!container || container.scrollHeight <= container.clientHeight) {
      return
    }
    scrollTimeout.start(SCROLL_INTERVAL_MS, stepScroll)
  }

  createEffect(
    () => ({
      isOpen: ctx.open(),
      container: ctx.listElement() ?? ctx.popupElement(),
    }),
    ({ isOpen, container }) => {
      if (!isOpen || !container) {
        scrollTimeout.clear()
        return
      }
      syncVisibility()
      const releaseScroll = attachEventListener(container, 'scroll', syncVisibility)
      let resizeObserver: ResizeObserver | undefined
      if (typeof ResizeObserver === 'function') {
        resizeObserver = new ResizeObserver(syncVisibility)
        resizeObserver.observe(container)
      }
      return () => {
        releaseScroll()
        resizeObserver?.disconnect()
        scrollTimeout.clear()
      }
    },
  )

  const shouldRender = () => Boolean(props.keepMounted) || transition.mounted()

  const state: SelectScrollArrowState = {
    get transitionStatus() {
      return transition.transitionStatus()
    },
    get direction() {
      return props.direction
    },
    get visible() {
      return visible()
    },
    get side() {
      return ctx.side()
    },
    get align() {
      return ctx.align()
    },
  }

  const rest = omit(
    props,
    'ref',
    'direction',
    'keepMounted',
    'children',
    'onMouseMove',
    'onPointerLeave',
  )

  return (
    <Show when={shouldRender()}>
      <Render
        defaultTag="div"
        state={state}
        aria-hidden="true"
        data-direction={props.direction}
        data-visible={visible()}
        data-side={ctx.side()}
        data-align={ctx.align()}
        data-starting-style={transition.transitionStatus() === 'starting'}
        data-ending-style={transition.transitionStatus() === 'ending'}
        {...rest}
        ref={[props.ref, (node: HTMLElement) => setArrowEl(node)]}
        baseStyle={{
          position: 'absolute',
        }}
        onMouseMove={composeHandlers(props.onMouseMove, (event) => {
          if (
            event.movementX === 0 &&
            event.movementY === 0 &&
            lastPointerX === event.clientX &&
            lastPointerY === event.clientY
          ) {
            return
          }
          lastPointerX = event.clientX
          lastPointerY = event.clientY
          startAutoScroll()
        })}
        onPointerLeave={composeHandlers(props.onPointerLeave, () => {
          scrollTimeout.clear()
          lastPointerX = undefined
          lastPointerY = undefined
        })}
      >
        {props.children ?? (props.direction === 'up' ? '▲' : '▼')}
      </Render>
    </Show>
  )
}
