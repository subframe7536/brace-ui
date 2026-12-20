import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { containsComposed, getActiveElement } from '../../internals/overlay/dom'
import type { SwipeDirection } from '../../internals/overlay/swipe-math'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useToastProviderContext } from '../provider/ToastProviderContext'
import type { ToastObject as ToastObjectType } from '../useToastManager'
import { createToastSwipe } from '../utils/createToastSwipe'

import { ToastRootProvider } from './ToastRootContext'
import * as ToastRootCssVars from './ToastRootCssVars'

export type ToastRootToastObject<Data extends object = any> = ToastObjectType<Data>

export interface ToastRootState extends Record<string, unknown> {
  /**
   * The transition status of the component.
   */
  transitionStatus: 'starting' | 'ending' | undefined
  /**
   * Whether the toasts in the viewport are expanded.
   */
  expanded: boolean
  /**
   * Whether the toast was limited because the toast limit was exceeded.
   */
  limited: boolean
  /**
   * The type of the toast.
   */
  type: string | undefined
  /**
   * Whether the toast is being swiped.
   */
  swiping: boolean
  /**
   * The direction the toast is being swiped.
   */
  swipeDirection: SwipeDirection | undefined
}

export interface ToastRootProps extends BaseUIComponentProps<'div', ToastRootState> {
  /**
   * The toast to render.
   */
  toast: ToastRootToastObject<any>
  /**
   * Direction(s) in which the toast can be swiped to dismiss.
   * @default ['down', 'right']
   */
  swipeDirection?: SwipeDirection | Array<SwipeDirection> | undefined
}

/**
 * Groups all parts of an individual toast.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastRoot(props: ToastRootProps): JSX.Element {
  const ctx = useToastProviderContext()

  const toast = () => props.toast
  const isAnchored = () => toast().positionerProps?.anchor !== undefined

  const swipeDirections = createMemo<Array<SwipeDirection>>(() => {
    if (isAnchored()) {
      return []
    }
    const dir = props.swipeDirection ?? ['down', 'right']
    return Array.isArray(dir) ? dir : [dir]
  })

  const [titleId, setTitleId] = createSignal<string | undefined>(undefined)
  const [descriptionId, setDescriptionId] = createSignal<string | undefined>(undefined)
  const [el, setEl] = createSignal<HTMLDivElement | null>(null)

  let lastToastId: string | undefined

  const domIndex = createMemo(() => ctx.getToastIndex(toast().id))
  const visibleIndex = createMemo(() => ctx.getToastVisibleIndex(toast().id))
  const offsetY = createMemo(() => ctx.getToastOffsetY(toast().id))

  const {
    currentSwipeDirection,
    isSwiping,
    dragOffset,
    initialTransform,
    resetSwipe,
    handlePointerDown,
    handlePointerMove,
    handleSwipeEnd,
  } = createToastSwipe({
    element: el,
    swipeDirections,
    onDismiss: () => ctx.closeToast(untrack(() => toast().id)),
    onPauseTimers: ctx.pauseTimers,
    onSetHovering: ctx.setHovering,
  })

  // Sync `inert` DOM property and attribute when toast is limited.
  createEffect(
    () => [el(), Boolean(toast().limited)] as const,
    ([node, limited]) => {
      if (!node) {
        return
      }
      node.inert = limited
      if (limited) {
        node.setAttribute('inert', '')
      } else {
        node.removeAttribute('inert')
      }
    },
  )

  // Handle removal after exit transition completes when `transitionStatus === 'ending'`.
  createEffect(
    () => [toast().id, toast().transitionStatus, el()] as const,
    ([id, status, node]) => {
      if (status !== 'ending') {
        return
      }

      if (!node || typeof node.getAnimations !== 'function') {
        ctx.removeToast(id)
        return
      }

      return ctx.scheduleExitCheck(id, node)
    },
  )

  function recalculateHeight() {
    untrack(() => {
      const element = el()
      if (!element) {
        return
      }

      const currentToast = toast()
      ctx.setToastElement(currentToast.id, element)
      ctx.scheduleMeasureHeight(currentToast.id, element)
    })
  }

  // Initialize the toast on mount and reinitialize when it switches to a new toast ID or element.
  createEffect(
    () => [toast().id, el()] as const,
    ([id, node]) => {
      if (!node) {
        return
      }
      ctx.setToastElement(id, node)
      // Paired teardown: unregister the element when the toast re-initializes or unmounts.
      const clearToastElement = (): void => {
        ctx.setToastElement(id, null)
      }

      const status = untrack(() => toast().transitionStatus)
      if (status !== 'starting' && lastToastId === id) {
        return clearToastElement
      }

      if (lastToastId !== undefined) {
        resetSwipe()
      }

      lastToastId = id
      if (status === 'starting') {
        ctx.registerPendingMeasurement(id, node)
      }
      ctx.flushMeasurements()
      return clearToastElement
    },
  )

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      const node = untrack(el)
      const activeEl = node ? getActiveElement(node.ownerDocument) : null
      if (!node || !activeEl || !containsComposed(node, activeEl)) {
        return
      }

      ctx.closeToast(untrack(() => toast().id))
    }
  }

  const isHighPriority = () => toast().priority === 'high'

  const state: ToastRootState = {
    get transitionStatus() {
      return toast().transitionStatus
    },
    get expanded() {
      return ctx.expanded()
    },
    get limited() {
      return Boolean(toast().limited)
    },
    get type() {
      return toast().type
    },
    get swiping() {
      return isSwiping()
    },
    get swipeDirection() {
      return currentSwipeDirection()
    },
  }

  const baseStyle = (): JSX.CSSProperties => {
    const offset = dragOffset()
    const init = initialTransform()
    const deltaX = offset.x - init.x
    const deltaY = offset.y - init.y
    const swipingNow = isSwiping()
    const currentToast = toast()

    return {
      transition: swipingNow ? 'none' : undefined,
      transform: swipingNow
        ? `translateX(${offset.x}px) translateY(${offset.y}px) scale(${init.scale})`
        : undefined,
      [ToastRootCssVars.swipeMovementX]: `${deltaX}px`,
      [ToastRootCssVars.swipeMovementY]: `${deltaY}px`,
      [ToastRootCssVars.index]:
        currentToast.transitionStatus === 'ending' ? domIndex() : visibleIndex(),
      [ToastRootCssVars.offsetY]: `${offsetY()}px`,
      ...(currentToast.height ? { [ToastRootCssVars.height]: `${currentToast.height}px` } : {}),
    }
  }

  const rest = omit(
    props,
    'toast',
    'swipeDirection',
    'ref',
    'onPointerDown',
    'onPointerMove',
    'onPointerUp',
    'onPointerCancel',
    'onKeyDown',
  )

  return (
    <ToastRootProvider
      value={{
        toast,
        titleId,
        setTitleId,
        descriptionId,
        setDescriptionId,
        visibleIndex,
        expanded: ctx.expanded,
        recalculateHeight,
      }}
    >
      <Render
        defaultTag="div"
        state={state}
        role={isHighPriority() ? 'alertdialog' : 'dialog'}
        tabindex={0}
        aria-modal="false"
        aria-labelledby={titleId()}
        aria-describedby={descriptionId()}
        aria-hidden={isHighPriority() && !ctx.focused() ? 'true' : undefined}
        data-starting-style={toast().transitionStatus === 'starting'}
        data-ending-style={toast().transitionStatus === 'ending'}
        data-expanded={ctx.expanded()}
        data-limited={toast().limited}
        data-type={toast().type}
        data-swiping={isSwiping()}
        data-swipe-direction={currentSwipeDirection()}
        {...rest}
        ref={[
          props.ref,
          (node) => {
            const div = node as HTMLDivElement
            if (div) {
              const currentId = untrack(() => toast().id)
              ctx.setToastElement(currentId, div)
              ctx.registerPendingMeasurement(currentId, div)
            }
            setEl(div)
          },
        ]}
        baseStyle={baseStyle()}
        onPointerDown={composeHandlers(props.onPointerDown, handlePointerDown)}
        onPointerMove={composeHandlers(props.onPointerMove, handlePointerMove)}
        onPointerUp={composeHandlers(props.onPointerUp, handleSwipeEnd)}
        onPointerCancel={composeHandlers(props.onPointerCancel, handleSwipeEnd)}
        onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
      />
    </ToastRootProvider>
  )
}

export namespace ToastRoot {
  export type ToastObject<Data extends object = any> = ToastRootToastObject<Data>
  export type State = ToastRootState
  export type Props = ToastRootProps
}
