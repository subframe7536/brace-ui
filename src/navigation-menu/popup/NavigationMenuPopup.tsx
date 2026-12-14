import type { JSX } from '@solidjs/web'
import { createEffect, omit, onCleanup, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { createElementSetterRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { attachEventListener } from '../../internals/event-listener'
import { createOverlayDismissal } from '../../internals/overlay/dismissal'
import { containsComposed, isElement } from '../../internals/overlay/dom'
import { isInsideOverlayLayer, isTopOverlay } from '../../internals/overlay/overlay-stack'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import type { Align, BaseUIComponentProps, Side } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useNavigationMenuPositionerContext } from '../positioner/NavigationMenuPositionerContext'
import * as NavigationMenuPositionerCssVars from '../positioner/NavigationMenuPositionerCssVars'
import type {
  NavigationMenuRootChangeEventDetails,
  NavigationMenuRootChangeEventReason,
} from '../root/NavigationMenuRoot'
import { useNavigationMenuRootContext } from '../root/NavigationMenuRootContext'
import { NAVIGATION_MENU_TRIGGER_IDENTIFIER } from '../utils/constants'
import { getCssDimensions } from '../utils/getCssDimensions'
import { setPopupSize, setPositionerSize, setSharedFixedSize } from '../utils/setSharedFixedSize'

import * as NavigationMenuPopupCssVars from './NavigationMenuPopupCssVars'

const DEFAULT_SIZE = { width: 0, height: 0 }

function setAutoSizes(element: HTMLElement): void {
  element.style.setProperty(NavigationMenuPopupCssVars.popupWidth, 'auto')
  element.style.setProperty(NavigationMenuPopupCssVars.popupHeight, 'auto')
}

function measureWithoutFixedSizes(
  popup: HTMLElement,
  positioner: HTMLElement,
): { width: number; height: number } {
  popup.style.removeProperty(NavigationMenuPopupCssVars.popupWidth)
  popup.style.removeProperty(NavigationMenuPopupCssVars.popupHeight)
  positioner.style.removeProperty(NavigationMenuPositionerCssVars.positionerWidth)
  positioner.style.removeProperty(NavigationMenuPositionerCssVars.positionerHeight)
  return getCssDimensions(popup)
}

interface AnimationFrameHandle {
  request: (fn: () => void) => void
  cancel: () => void
}

function createAnimationFrameHandle(): AnimationFrameHandle {
  let frameId: number | undefined
  return {
    request(fn) {
      if (frameId !== undefined && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(frameId)
      }
      if (typeof requestAnimationFrame === 'function') {
        frameId = requestAnimationFrame(() => {
          frameId = undefined
          fn()
        })
      } else {
        fn()
      }
    },
    cancel() {
      if (frameId !== undefined && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(frameId)
        frameId = undefined
      }
    },
  }
}

function runOnceAnimationsFinish(
  element: HTMLElement,
  fnToExecute: () => void,
  signal?: AbortSignal,
): void {
  const onDone = () => {
    if (signal?.aborted) {
      return
    }
    fnToExecute()
  }

  if (typeof element.getAnimations !== 'function') {
    onDone()
    return
  }

  const executeCheck = () => {
    if (signal?.aborted) {
      return
    }
    const animations = element.getAnimations().filter((a) => {
      const t = a.effect?.getComputedTiming()
      return t ? Number.isFinite(t.duration) : true
    })
    if (animations.length === 0) {
      onDone()
      return
    }
    void Promise.allSettled(animations.map((a) => a.finished)).then(() => {
      onDone()
    })
  }

  if (typeof requestAnimationFrame === 'function') {
    const id = requestAnimationFrame(executeCheck)
    signal?.addEventListener(
      'abort',
      () => {
        cancelAnimationFrame(id)
      },
      { once: true },
    )
  } else {
    queueMicrotask(executeCheck)
  }
}

export interface NavigationMenuPopupState extends Record<string, unknown> {
  /**
   * If `true`, the popup is open.
   */
  open: boolean
  /**
   * The transition status of the popup.
   */
  transitionStatus: TransitionStatus
  /**
   * The side of the anchor the popup is positioned on.
   */
  side: Side
  /**
   * The alignment of the popup relative to the anchor.
   */
  align: Align
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
}

export interface NavigationMenuPopupProps extends BaseUIComponentProps<
  'nav',
  NavigationMenuPopupState
> {}

/**
 * A container for the navigation menu contents.
 * Renders a `<nav>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuPopup(props: NavigationMenuPopupProps): JSX.Element {
  const root = useNavigationMenuRootContext()
  const positioning = useNavigationMenuPositionerContext()
  const direction = useDirection()

  const id = createId(() => props.id, 'nav-popup')

  const mutationFrame = createAnimationFrameHandle()
  const resizeFrame = createAnimationFrameHandle()
  const sizeFrame = createAnimationFrameHandle()

  let prevSize = DEFAULT_SIZE
  let previousValue: unknown
  let autoSizeResetAbortController: AbortController | null = null

  const cancelAutoSizeReset = (): void => {
    autoSizeResetAbortController?.abort()
    autoSizeResetAbortController = null
  }

  const scheduleAutoSizeReset = (popup: HTMLElement): void => {
    cancelAutoSizeReset()

    const abortController = new AbortController()
    autoSizeResetAbortController = abortController

    runOnceAnimationsFinish(
      popup,
      () => {
        if (autoSizeResetAbortController === abortController) {
          autoSizeResetAbortController = null
        }
        setAutoSizes(popup)
      },
      abortController.signal,
    )
  }

  const handleValueChange = (
    popup: HTMLElement,
    positioner: HTMLElement,
    currentWidth: number,
    currentHeight: number,
  ): void => {
    cancelAutoSizeReset()

    const { width, height } = measureWithoutFixedSizes(popup, positioner)
    const measuredWidth = width || prevSize.width
    const measuredHeight = height || prevSize.height

    let startWidth = currentWidth
    let startHeight = currentHeight
    if (startHeight === 0 || startWidth === 0) {
      startWidth = measuredWidth
      startHeight = measuredHeight
    }

    prevSize = { width: measuredWidth, height: measuredHeight }
    setPopupSize(popup, startWidth, startHeight)
    setPositionerSize(positioner, measuredWidth, measuredHeight)

    sizeFrame.request(() => {
      if (!untrack(root.open)) {
        return
      }
      setPopupSize(popup, measuredWidth, measuredHeight)
      scheduleAutoSizeReset(popup)
    })
  }

  const handleInterruptedMutationResize = (
    popup: HTMLElement,
    positioner: HTMLElement,
    currentWidth: number,
    currentHeight: number,
  ): void => {
    sizeFrame.cancel()
    mutationFrame.cancel()
    cancelAutoSizeReset()

    if (currentWidth === 0 || currentHeight === 0) {
      return
    }

    setSharedFixedSize(popup, positioner, currentWidth, currentHeight)

    mutationFrame.request(() => {
      mutationFrame.request(() => {
        const { width, height } = measureWithoutFixedSizes(popup, positioner)
        const measuredWidth = width || currentWidth
        const measuredHeight = height || currentHeight

        setSharedFixedSize(popup, positioner, currentWidth, currentHeight)

        sizeFrame.request(() => {
          if (!untrack(root.open)) {
            return
          }
          setSharedFixedSize(popup, positioner, measuredWidth, measuredHeight)
          scheduleAutoSizeReset(popup)
        })
      })
    })
  }

  const syncCurrentSize = (popup: HTMLElement, positioner: HTMLElement): void => {
    sizeFrame.cancel()
    cancelAutoSizeReset()

    const { width, height } = measureWithoutFixedSizes(popup, positioner)

    if (width === 0 || height === 0) {
      return
    }

    prevSize = { width, height }
    setAutoSizes(popup)
    setPositionerSize(positioner, width, height)
  }

  onCleanup(() => {
    mutationFrame.cancel()
    resizeFrame.cancel()
    sizeFrame.cancel()
    cancelAutoSizeReset()
  })

  const popupRef = createElementSetterRef(root.setPopupElement)

  createEffect(root.open, (isOpen) => {
    if (!isOpen) {
      mutationFrame.cancel()
      sizeFrame.cancel()
      cancelAutoSizeReset()
      previousValue = undefined
      const popup = untrack(root.popupElement)
      const positioner = untrack(root.positionerElement)
      // Preserve the fixed size during exit, but never reuse it on reopen.
      if (popup && positioner && prevSize.width && prevSize.height) {
        setSharedFixedSize(popup, positioner, prevSize.width, prevSize.height)
      }
      prevSize = DEFAULT_SIZE
    }
  })

  const transitionRef = root.transition.createElementRef()

  createEffect(root.popupElement, (node) => {
    if (!node) {
      return
    }
    let resizeObserver: ResizeObserver | undefined
    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(() => {
        if (
          untrack(root.open) &&
          node.offsetWidth &&
          node.offsetHeight &&
          node.style.getPropertyValue(NavigationMenuPopupCssVars.popupWidth) === 'auto'
        ) {
          prevSize = getCssDimensions(node)
        }
      })
      resizeObserver.observe(node)
    }
    return () => {
      resizeObserver?.disconnect()
    }
  })

  createEffect(
    () => ({
      isOpen: root.open(),
      popup: root.popupElement(),
      positioner: root.positionerElement(),
    }),
    ({ isOpen, popup, positioner }) => {
      if (!isOpen || !popup || !positioner) {
        return
      }
      const win = positioner.ownerDocument.defaultView ?? window
      const releaseResize = attachEventListener(win, 'resize', () => {
        resizeFrame.request(() => syncCurrentSize(popup, positioner))
      })
      return () => {
        resizeFrame.cancel()
        releaseResize()
      }
    },
  )

  createEffect(
    () => ({
      isOpen: root.open(),
      popup: root.popupElement(),
      positioner: root.positionerElement(),
      contentEl: root.currentContentElement(),
      status: root.transitionStatus(),
    }),
    ({ isOpen, popup, positioner, contentEl, status }) => {
      if (
        !isOpen ||
        !popup ||
        !positioner ||
        !contentEl ||
        typeof MutationObserver !== 'function'
      ) {
        return
      }

      const mutationObserver = new MutationObserver(() => {
        if (status === 'starting' || popup.hasAttribute('data-starting-style')) {
          syncCurrentSize(popup, positioner)
          return
        }

        const popupWidth = popup.style.getPropertyValue(NavigationMenuPopupCssVars.popupWidth)
        const popupHeight = popup.style.getPropertyValue(NavigationMenuPopupCssVars.popupHeight)

        const isResizing =
          popupWidth !== '' && popupWidth !== 'auto' && popupHeight !== '' && popupHeight !== 'auto'

        if (isResizing) {
          handleInterruptedMutationResize(
            popup,
            positioner,
            popup.offsetWidth || prevSize.width,
            popup.offsetHeight || prevSize.height,
          )
        } else {
          handleValueChange(popup, positioner, prevSize.width, prevSize.height)
        }
      })

      mutationObserver.observe(contentEl, {
        childList: true,
        subtree: true,
        characterData: true,
        // `keepMounted` submenu switches update dimensions by toggling hidden
        // content rather than inserting or removing content nodes.
        attributes: true,
        attributeFilter: ['hidden'],
      })

      return () => {
        mutationObserver.disconnect()
      }
    },
  )

  createEffect(
    () => ({
      isOpen: root.open(),
      value: root.value(),
      popup: root.popupElement(),
      positioner: root.positionerElement(),
      status: root.transitionStatus(),
      contentEl: root.currentContentElement(),
    }),
    ({ isOpen, popup, positioner, value }) => {
      if (!isOpen || !popup || !positioner || previousValue === value) {
        return
      }
      // By the time a controlled change is observed the DOM can already contain the next panel.
      previousValue = value
      handleValueChange(popup, positioner, prevSize.width, prevSize.height)
    },
  )

  // Escape key & outside-press dismissal.
  createOverlayDismissal<NavigationMenuRootChangeEventReason, NavigationMenuRootChangeEventDetails>(
    {
      open: root.open,
      enabled: () => Boolean(root.popupElement()),
      layerEntry: root.layerEntry,
      isOutsidePressEnabled: () => isTopOverlay(root.layerEntry),
      isInside: (target) => {
        if (isInsideOverlayLayer(root.layerEntry, target)) {
          return true
        }
        const triggerEl = untrack(root.activeTriggerElement)
        if (triggerEl && containsComposed(triggerEl, target)) {
          return true
        }
        if (root.descendantContains(target)) {
          return true
        }
        if (isElement(target) && target.closest(`[${NAVIGATION_MENU_TRIGGER_IDENTIFIER}]`)) {
          return true
        }
        return false
      },
      createDetails: (reason, event) =>
        createChangeEventDetails(
          reason,
          event as never,
          untrack(root.activeTriggerElement),
        ) as unknown as NavigationMenuRootChangeEventDetails,
      onDismiss(_reason, _event, details) {
        root.setValue(null, details)
      },
    },
  )

  const state: NavigationMenuPopupState = {
    get open() {
      return root.open()
    },
    get transitionStatus() {
      return root.transitionStatus()
    },
    get side() {
      return positioning.side()
    },
    get align() {
      return positioning.align()
    },
    get anchorHidden() {
      return positioning.anchorHidden()
    },
  }

  const baseStyle = (): JSX.CSSProperties => {
    const side: string = positioning.side()
    // Ensure popup size transitions correctly when anchored to `bottom` (side=top) or `right` (side=left).
    const isPhysicalLeft =
      side === 'left' || side === (direction() === 'rtl' ? 'inline-end' : 'inline-start')
    const isOriginSide = side === 'top' || isPhysicalLeft
    const baseStyle: JSX.CSSProperties = isOriginSide
      ? {
          position: 'absolute',
          [side === 'top' ? 'bottom' : 'top']: '0',
          [isPhysicalLeft ? 'right' : 'left']: '0',
        }
      : {}
    const disableTransition =
      root.transitionStatus() === 'starting' ? { transition: 'none' } : undefined
    return {
      ...baseStyle,
      ...disableTransition,
    }
  }

  const rest = omit(props, 'id', 'ref')

  return (
    <Render
      defaultTag="nav"
      state={state}
      id={id()}
      tabindex={-1}
      {...root.transition.dataAttrs}
      data-side={positioning.side()}
      data-align={positioning.align()}
      data-anchor-hidden={positioning.anchorHidden()}
      {...rest}
      ref={[props.ref, transitionRef, popupRef]}
      baseStyle={baseStyle()}
    />
  )
}

export namespace NavigationMenuPopup {
  export type State = NavigationMenuPopupState
  export type Props = NavigationMenuPopupProps
}
