import type { JSX } from '@solidjs/web'
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  flush,
  onCleanup,
  untrack,
} from 'solid-js'
import type { Accessor } from 'solid-js'

import { getFiniteAnimations as getElementFiniteAnimations } from '../transition-status'
import type { Side } from '../types'

interface Dimensions {
  width: number
  height: number
}

function getCssDimensions(element: HTMLElement): Dimensions {
  const win = element.ownerDocument.defaultView
  const css = win ? win.getComputedStyle(element) : undefined
  let width = css ? Number.parseFloat(css.width) || 0 : 0
  let height = css ? Number.parseFloat(css.height) || 0 : 0
  const offsetWidth = element.offsetWidth
  const offsetHeight = element.offsetHeight
  if (Math.round(width) !== offsetWidth || Math.round(height) !== offsetHeight) {
    width = offsetWidth
    height = offsetHeight
  }
  return { width, height }
}

function overrideElementStyle(element: HTMLElement, property: string, value: string): () => void {
  const originalValue = element.style.getPropertyValue(property)
  const originalPriority = element.style.getPropertyPriority(property)
  element.style.setProperty(property, value)
  return () => {
    if (originalValue) {
      element.style.setProperty(property, originalValue, originalPriority)
    } else {
      element.style.removeProperty(property)
    }
  }
}

function applyElementStyles(element: HTMLElement, styles: Record<string, string>): () => void {
  const restorers = Object.entries(styles).map(([key, value]) =>
    overrideElementStyle(element, key, value),
  )
  return () => {
    for (const restore of restorers) {
      restore()
    }
  }
}

function setPopupCssSize(popupElement: HTMLElement, size: Dimensions | 'auto'): void {
  if (size === 'auto') {
    popupElement.style.setProperty('--popup-width', 'auto')
    popupElement.style.setProperty('--popup-height', 'auto')
    return
  }
  popupElement.style.setProperty('--popup-width', `${size.width}px`)
  popupElement.style.setProperty('--popup-height', `${size.height}px`)
}

function setPositionerCssSize(
  positionerElement: HTMLElement,
  size: Dimensions | 'max-content',
): void {
  if (size === 'max-content') {
    positionerElement.style.setProperty('--positioner-width', 'max-content')
    positionerElement.style.setProperty('--positioner-height', 'max-content')
    return
  }
  positionerElement.style.setProperty('--positioner-width', `${size.width}px`)
  positionerElement.style.setProperty('--positioner-height', `${size.height}px`)
}

function getPopupAnchoringStyles(side: Side): Record<string, string> {
  const isPhysicalTop = side === 'top'
  const isPhysicalLeft = side === 'left'

  if (!isPhysicalTop && !isPhysicalLeft) {
    return {}
  }

  return {
    position: 'absolute',
    [isPhysicalTop ? 'bottom' : 'top']: '0',
    [isPhysicalLeft ? 'right' : 'left']: '0',
  }
}

function getFiniteAnimations(elements: Array<HTMLElement | undefined>): Array<Animation> {
  const animations: Array<Animation> = []
  for (const el of elements) {
    for (const animation of getElementFiniteAnimations(el)) {
      animations.push(animation)
    }
  }
  return animations
}

function captureNodeClone(source: HTMLElement): HTMLDivElement {
  const wrapper = source.ownerDocument.createElement('div')
  for (const child of Array.from(source.childNodes)) {
    wrapper.append(child.cloneNode(true))
  }
  return wrapper
}

interface Offset {
  horizontal: number
  vertical: number
}

/**
 * Returns a label describing the value (positive/negative) treating values
 * within a tolerance of 5 as zero.
 */
function getValueWithTolerance(
  value: number,
  positiveLabel: string,
  negativeLabel: string,
): string {
  if (value > 5) {
    return positiveLabel
  }
  if (value < -5) {
    return negativeLabel
  }
  return ''
}

/**
 * Returns a string describing the provided offset.
 * It describes both the horizontal and vertical offset, separated by a space.
 */
export function getActivationDirection(offset: Offset): string {
  return `${getValueWithTolerance(offset.horizontal, 'right', 'left')} ${getValueWithTolerance(offset.vertical, 'down', 'up')}`
}

/**
 * Calculates the relative position between centers of two rects.
 */
type RectLike = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

export function calculateRelativePosition(fromRect: RectLike, toRect: RectLike): Offset {
  // The distance between the centers of the two elements.
  return {
    horizontal: toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2),
    vertical: toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2),
  }
}

export interface CreatePopupViewportOptions {
  open: Accessor<boolean>
  mounted: Accessor<boolean>
  activeTriggerId: Accessor<string | null>
  triggerElement: Accessor<HTMLElement | undefined>
  /**
   * The previous trigger's rect, for roots that track it themselves. Defaults to the rect of the
   * previously active trigger element.
   */
  previousTriggerRect?: Accessor<DOMRect | undefined>
  /**
   * Activation direction tracked by the root. When provided, it replaces the direction derived
   * here, so it survives the viewport remounting.
   */
  activationDirection?: Accessor<string | undefined>
  payload: Accessor<unknown>
  popupElement: Accessor<HTMLElement | undefined>
  positionerElement: Accessor<HTMLElement | undefined>
  side: Accessor<Side>
  children: Accessor<JSX.Element>
}

export interface PopupViewportController {
  activationDirection: Accessor<string | undefined>
  transitioning: Accessor<boolean>
  renderChildren: () => JSX.Element
}

/**
 * Implements morphing viewport transitions and popup auto-resize for multi-trigger popups
 * (mirroring Base UI's `usePopupViewport` + `usePopupAutoResize`).
 */
export function createPopupViewport(options: CreatePopupViewportOptions): PopupViewportController {
  const [previousContentNode, setPreviousContentNode] = createSignal<HTMLDivElement | null>(null)
  const [previousContentDimensions, setPreviousContentDimensions] = createSignal<Dimensions | null>(
    null,
  )
  const [showStartingStyle, setShowStartingStyle] = createSignal(false)
  const [currentContainerEl, setCurrentContainerEl] = createSignal<HTMLDivElement | undefined>(
    undefined,
  )
  const [previousContainerEl, setPreviousContainerEl] = createSignal<HTMLDivElement | undefined>(
    undefined,
  )

  let capturedNode: HTMLDivElement | null = null
  let lastOpenTriggerId: string | null = null
  let committedDimensions: Dimensions | null = null
  let activeRafId: number | undefined
  let transitionToken = 0

  const cancelPendingTransition = (): void => {
    transitionToken += 1
    if (activeRafId !== undefined && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(activeRafId)
      activeRafId = undefined
    }
  }

  onCleanup(cancelPendingTransition)

  // Remount `[data-current]` on trigger switches while open so entering content always
  // starts cleanly from `data-starting-style` (mirroring Base UI's `usePopupContentKey`).
  const contentVersionState = createMemo<{
    lastTriggerId: string | null
    version: number
  }>((prev) => {
    const isOpen = options.open()
    const id = options.activeTriggerId()

    if (!isOpen) {
      return { lastTriggerId: null, version: prev?.version ?? 1 }
    }

    if (prev && prev.lastTriggerId !== null && id !== null && id !== prev.lastTriggerId) {
      return { lastTriggerId: id, version: prev.version + 1 }
    }

    return { lastTriggerId: id, version: prev?.version ?? 1 }
  })

  const contentVersion = (): number => contentVersionState().version

  const activationDirectionState = createMemo<{
    lastTriggerId: string | null
    lastTriggerEl: HTMLElement | undefined
    direction: string | undefined
  }>((prev) => {
    const id = options.activeTriggerId()
    const el = options.triggerElement()
    const isOpen = options.open()

    if (!isOpen) {
      // Keep the last direction through the exit transition; drop it once unmounted so the next
      // open starts without one.
      return {
        lastTriggerId: null,
        lastTriggerEl: undefined,
        direction: options.mounted() ? prev?.direction : undefined,
      }
    }

    const lastTriggerId = prev ? prev.lastTriggerId : id
    let nextDirection = prev?.direction

    if (lastTriggerId !== null && id !== null && id !== lastTriggerId && el) {
      // Calculate the relative position between the previous and new trigger,
      // so it can be used for direction-aware animations.
      const previousRect =
        untrack(() => options.previousTriggerRect?.()) ??
        prev?.lastTriggerEl?.getBoundingClientRect()
      if (previousRect) {
        nextDirection = getActivationDirection(
          calculateRelativePosition(previousRect, el.getBoundingClientRect()),
        )
      }
    }

    return { lastTriggerId: id, lastTriggerEl: el, direction: nextDirection }
  })

  const externalActivationDirection = options.activationDirection
  const activationDirection = (): string | undefined =>
    externalActivationDirection
      ? externalActivationDirection()
      : activationDirectionState().direction
  const transitioning = (): boolean => previousContentNode() !== null

  // Populate the `[data-previous]` container with the cloned previous DOM children.
  createEffect(
    () => [previousContainerEl(), previousContentNode()] as const,
    ([container, node]) => {
      if (!container || !node) {
        return
      }
      container.replaceChildren(...Array.from(node.childNodes))
    },
  )

  const armContentCleanup = (token: number): void => {
    const finishContent = (): void => {
      if (token !== transitionToken) {
        return
      }
      setPreviousContentNode(null)
      setPreviousContentDimensions(null)
    }

    const animations = getFiniteAnimations([
      untrack(currentContainerEl),
      untrack(previousContainerEl),
    ])
    if (animations.length === 0) {
      finishContent()
      return
    }
    void Promise.allSettled(animations.map((a) => a.finished)).then(finishContent)
  }

  const armPopupResizeCleanup = (popupEl: HTMLElement, token: number): void => {
    const finishResize = (): void => {
      if (token !== transitionToken) {
        return
      }
      setPopupCssSize(popupEl, 'auto')
    }

    const animations = getFiniteAnimations([popupEl])
    if (animations.length === 0) {
      finishResize()
      return
    }
    void Promise.allSettled(animations.map((a) => a.finished)).then(finishResize)
  }

  // Handle trigger transitions, snapshot capture, and popup/positioner auto-resize.
  createEffect(
    () =>
      [
        options.mounted(),
        options.open(),
        options.activeTriggerId(),
        options.payload(),
        options.popupElement(),
        options.positionerElement(),
        options.side(),
        currentContainerEl(),
      ] as const,
    ([isMounted, isOpen, triggerId, _payload, popupEl, positionerEl, side, currentEl]) => {
      cancelPendingTransition()

      if (!isMounted || !isOpen) {
        lastOpenTriggerId = null
        capturedNode = null
        if (!isMounted) {
          committedDimensions = null
        }
        setPreviousContentNode(null)
        setPreviousContentDimensions(null)
        setShowStartingStyle(false)
        return
      }

      const isTriggerSwitch =
        lastOpenTriggerId !== null && triggerId !== null && triggerId !== lastOpenTriggerId

      let startedContentTransition = false
      if (isTriggerSwitch && capturedNode) {
        startedContentTransition = true
        setPreviousContentNode(capturedNode)
        setShowStartingStyle(true)
      }

      lastOpenTriggerId = triggerId

      // Capture the newly rendered current content so the next switch has an up-to-date snapshot.
      if (currentEl) {
        capturedNode = captureNodeClone(currentEl)
      }

      if (!popupEl || !positionerEl) {
        if (startedContentTransition) {
          const token = ++transitionToken
          if (typeof requestAnimationFrame === 'function') {
            activeRafId = requestAnimationFrame(() => {
              activeRafId = undefined
              if (token !== transitionToken) {
                return
              }
              setShowStartingStyle(false)
              flush()
              armContentCleanup(token)
            })
          } else {
            setShowStartingStyle(false)
            setPreviousContentNode(null)
            setPreviousContentDimensions(null)
          }
        }
        return
      }

      const restoreAnchoringStyles = applyElementStyles(popupEl, getPopupAnchoringStyles(side))

      // Measure natural dimensions of the new content without scale/transform interference.
      setPopupCssSize(popupEl, 'auto')
      const restorePopupOverrides = applyElementStyles(popupEl, {
        position: 'static',
        transform: 'none',
        scale: '1',
      })
      const restorePositionerAvailable = applyElementStyles(positionerEl, {
        '--available-width': 'max-content',
        '--available-height': 'max-content',
      })

      const prevEl = untrack(previousContainerEl)
      currentEl?.style.setProperty('animation', 'none')
      currentEl?.style.setProperty('transition', 'none')
      prevEl?.style.setProperty('display', 'none')

      if (startedContentTransition && currentEl) {
        // Apply `data-starting-style` immediately while transitions are disabled so `[data-current]`
        // snaps to its starting offset before transitions are re-enabled.
        currentEl.setAttribute('data-starting-style', '')
      }

      setPositionerCssSize(positionerEl, 'max-content')
      const newDimensions = getCssDimensions(popupEl)

      const restoreMeasureHelpers = (): void => {
        restorePopupOverrides()
        restorePositionerAvailable()
        currentEl?.style.removeProperty('animation')
        currentEl?.style.removeProperty('transition')
        untrack(previousContainerEl)?.style.removeProperty('display')
      }

      if (committedDimensions === null) {
        committedDimensions = newDimensions
        setPositionerCssSize(positionerEl, newDimensions)
        restoreMeasureHelpers()
        return restoreAnchoringStyles
      }

      const prevDimensions = committedDimensions
      committedDimensions = newDimensions

      setPopupCssSize(popupEl, prevDimensions)
      restoreMeasureHelpers()
      setPreviousContentDimensions(prevDimensions)
      setPositionerCssSize(positionerEl, newDimensions)

      const token = ++transitionToken

      if (typeof requestAnimationFrame === 'function') {
        activeRafId = requestAnimationFrame(() => {
          activeRafId = undefined
          if (token !== transitionToken) {
            return
          }
          setPopupCssSize(popupEl, newDimensions)
          setShowStartingStyle(false)
          flush()

          // Watch popup resize and content transition independently (mirroring Base UI's
          // `usePopupAutoResize` and `usePopupViewport`) so `[data-previous]` unmounts as soon as
          // content animations complete instead of waiting on unrelated popup size transitions.
          armPopupResizeCleanup(popupEl, token)
          if (startedContentTransition || untrack(previousContentNode) !== null) {
            armContentCleanup(token)
          }
        })
      } else {
        setShowStartingStyle(false)
        setPopupCssSize(popupEl, 'auto')
        setPreviousContentNode(null)
        setPreviousContentDimensions(null)
      }

      return () => {
        cancelPendingTransition()
        restoreAnchoringStyles()
      }
    },
  )

  const previousContainerStyle = (): JSX.CSSProperties => {
    const dims = previousContentDimensions()
    return {
      position: 'absolute',
      ...(dims
        ? {
            '--popup-width': `${dims.width}px`,
            '--popup-height': `${dims.height}px`,
          }
        : undefined),
    }
  }

  return {
    activationDirection,
    transitioning,
    renderChildren: () => (
      <>
        <Show when={previousContentNode()}>
          <div
            data-previous=""
            inert
            ref={setPreviousContainerEl}
            style={previousContainerStyle()}
            data-ending-style={showStartingStyle() ? undefined : ''}
          />
        </Show>
        <For each={[contentVersion()]}>
          {() => (
            <div
              data-current=""
              ref={setCurrentContainerEl}
              data-starting-style={showStartingStyle() ? '' : undefined}
            >
              {options.children()}
            </div>
          )}
        </For>
      </>
    ),
  }
}
