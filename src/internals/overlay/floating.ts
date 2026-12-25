import {
  arrow,
  autoUpdate,
  computePosition,
  flip,
  hide,
  inline,
  offset,
  platform,
  shift,
  size,
} from '@floating-ui/dom'
import type { Coords, Middleware, Placement, ReferenceElement } from '@floating-ui/dom'
import {
  createEffect,
  createRoot,
  flush,
  getOwner,
  onCleanup,
  runWithOwner,
  untrack,
} from 'solid-js'
import type { Accessor } from 'solid-js'

import { useOptionalDirectionContext } from '../direction-context'
import type { TextDirection } from '../direction-context'
import type {
  Align,
  CollisionAvoidance,
  CollisionBoundary,
  CollisionPadding,
  PositionMethod,
  PositionerOffset,
  Side,
} from '../types'
import { forceReflow } from '../utils'

import {
  parseFloatingPlacement,
  resolveCollisionPadding,
  resolveFloatingPlacement,
} from './placement'

function resolveDirection(element?: Element, explicit?: TextDirection): TextDirection {
  const ownDirection = element?.getAttribute?.('dir')
  if (ownDirection === 'ltr' || ownDirection === 'rtl') {
    return ownDirection
  }

  if (explicit === 'ltr' || explicit === 'rtl') {
    return explicit
  }

  const ownerDocument = element?.ownerDocument
  if (element) {
    const direction = ownerDocument?.defaultView?.getComputedStyle(element).direction
    if (direction === 'ltr' || direction === 'rtl') {
      return direction
    }
  }

  return (ownerDocument?.dir || ownerDocument?.documentElement?.dir || 'ltr') === 'rtl'
    ? 'rtl'
    : 'ltr'
}

function getTransformOrigin(
  placement: Placement,
  direction: TextDirection,
  options: {
    gutter?: number
    overlap?: boolean
    reference: { height: number; width: number; x: number; y: number }
    shift?: { x?: number; y?: number }
    x: number
    y: number
  },
): string {
  const [basePlacement, alignment] = placement.split('-') as [
    'top' | 'right' | 'bottom' | 'left',
    'start' | 'end' | undefined,
  ]
  const isVertical = basePlacement === 'top' || basePlacement === 'bottom'
  const crossAxisShift = isVertical ? (options.shift?.x ?? 0) : (options.shift?.y ?? 0)
  const mainAxisShift = isVertical ? (options.shift?.y ?? 0) : (options.shift?.x ?? 0)
  const gutter = options.gutter ?? 0
  const crossOrigin =
    alignment && Math.abs(crossAxisShift) <= 1
      ? (alignment === 'start') === (isVertical && direction === 'rtl')
        ? '100%'
        : '0%'
      : `${
          isVertical
            ? options.reference.x + options.reference.width / 2 - options.x
            : options.reference.y + options.reference.height / 2 - options.y
        }px`
  let sideOrigin =
    basePlacement === 'top' || basePlacement === 'left'
      ? `calc(100% + ${gutter}px)`
      : `${-gutter}px`

  if (options.overlap && Math.abs(mainAxisShift) > gutter) {
    sideOrigin = `${
      isVertical
        ? options.reference.y + options.reference.height / 2 - options.y
        : options.reference.x + options.reference.width / 2 - options.x
    }px`
  }

  return isVertical ? `${crossOrigin} ${sideOrigin}` : `${sideOrigin} ${crossOrigin}`
}

function setStyleProperty(element: HTMLElement, property: string, value: string): void {
  if (element.style.getPropertyValue(property) !== value) {
    element.style.setProperty(property, value)
  }
}

export interface FloatingArrowData {
  x?: number | undefined
  y?: number | undefined
  centerOffset: number
}

export function getFloatingArrowStyles(data: FloatingArrowData | undefined): {
  position: 'absolute'
  left?: string
  top?: string
} {
  return {
    position: 'absolute',
    ...(data?.x !== undefined ? { left: `${data.x}px` } : {}),
    ...(data?.y !== undefined ? { top: `${data.y}px` } : {}),
  }
}

export interface FloatingPositionOptions {
  arrowElement?: Accessor<HTMLElement | undefined>
  arrowPadding?: Accessor<number | undefined>
  collisionAvoidance?: Accessor<CollisionAvoidance | undefined>
  collisionBoundary?: Accessor<CollisionBoundary | undefined>
  contentElement?: Accessor<HTMLElement | undefined>
  disableAnchorTracking?: Accessor<boolean>
  floatingElement: Accessor<HTMLElement | undefined>
  flip?: Accessor<boolean | Array<Placement>>
  getReferenceElement: () => ReferenceElement | undefined
  align?: Accessor<Align>
  gutter: Accessor<PositionerOffset>
  hideWhenDetached?: Accessor<boolean>
  inline?: Accessor<Coords | undefined>
  onAnchorHiddenChange?: (hidden: boolean) => void
  onArrowPositionChange?: (data: FloatingArrowData | undefined) => void
  onPlacementChange: (side: Side, align: Align) => void
  onPositionedChange: (positioned: boolean) => void
  positionVersion?: Accessor<unknown>
  open: Accessor<boolean>
  overlap?: Accessor<boolean>
  overflowPadding: Accessor<CollisionPadding | undefined>
  placement?: Accessor<Placement>
  positionMethod?: Accessor<PositionMethod | undefined>
  sameWidth?: Accessor<boolean>
  shift?: Accessor<PositionerOffset>
  side?: Accessor<Side>
  skipTransform?: Accessor<boolean>
  useOffsetPosition?: Accessor<boolean>
  slide?: Accessor<boolean>
  sticky?: Accessor<boolean>
}

export function useFloatingPosition(options: FloatingPositionOptions): void {
  const directionContext = useOptionalDirectionContext()
  const providerDirection = () => directionContext?.direction()
  let positioned: boolean | undefined
  const publishPositioned = (value: boolean): void => {
    if (positioned !== value) {
      positioned = value
      options.onPositionedChange(value)
    }
  }

  const owner = getOwner()
  let positionedFloating: HTMLElement | undefined
  createEffect(
    () =>
      [
        options.open(),
        options.floatingElement(),
        options.getReferenceElement(),
        providerDirection(),
      ] as const,
    ([open, floating, reference, direction]) => {
      // Only a fresh open (or a new floating element) starts a new positioning cycle. Moving an
      // open popup to another reference, such as a detached trigger switch, keeps it positioned so
      // the move can animate.
      if (!open || !floating || floating !== positionedFloating) {
        publishPositioned(false)
      }
      positionedFloating = open ? floating : undefined
      options.onAnchorHiddenChange?.(false)
      if (!open || !floating || !reference) {
        return
      }
      const dispose = runWithOwner(owner, () =>
        createRoot((disposeRoot) => {
          let active = true
          let requestVersion = 0
          let cleanupAutoUpdate: (() => void) | undefined
          let lastTrackingDisabled: boolean | undefined
          let updatePosition: () => Promise<void>
          const ownedStyles = new Map<
            string,
            { element: HTMLElement; value: string; priority: string; applied: string }
          >()
          const restoreStyle = (property: string): void => {
            const saved = ownedStyles.get(property)
            if (!saved) {
              return
            }
            if (
              saved.element.style.getPropertyValue(property) === saved.applied &&
              saved.element.style.getPropertyPriority(property) === ''
            ) {
              saved.element.style.setProperty(property, saved.value, saved.priority)
            }
            ownedStyles.delete(property)
          }
          const writeStyle = (element: HTMLElement, property: string, value: string): void => {
            let entry = ownedStyles.get(property)
            if (!entry) {
              entry = {
                element,
                value: element.style.getPropertyValue(property),
                priority: element.style.getPropertyPriority(property),
                applied: value,
              }
              ownedStyles.set(property, entry)
            }
            if (element.style.getPropertyValue(property) !== value) {
              element.style.setProperty(property, value)
            }
            entry.applied = element.style.getPropertyValue(property)
          }

          if (!untrack(() => options.useOffsetPosition?.())) {
            Object.assign(floating.style, { position: 'absolute', left: '0', top: '0' })
          } else {
            if (!floating.style.position) {
              floating.style.position = 'absolute'
            }
            if (!floating.style.left) {
              floating.style.left = '0'
            }
            if (!floating.style.top) {
              floating.style.top = '0'
            }
          }
          onCleanup(() => {
            active = false
            cleanupAutoUpdate?.()
            for (const property of ownedStyles.keys()) {
              restoreStyle(property)
            }
            if (!untrack(options.open)) {
              floating.style.visibility = 'hidden'
            }
          })

          createEffect(
            () =>
              [
                options.arrowElement?.(),
                options.arrowPadding?.(),
                options.collisionAvoidance?.(),
                options.collisionBoundary?.(),
                options.contentElement?.(),
                options.disableAnchorTracking?.(),
                options.flip?.(),
                options.gutter(),
                options.hideWhenDetached?.(),
                options.inline?.(),
                resolveCollisionPadding(options.overflowPadding()),
                options.overlap?.(),
                options.placement?.(),
                options.positionMethod?.(),
                options.sameWidth?.(),
                options.shift?.(),
                options.side?.(),
                options.align?.(),
                options.skipTransform?.(),
                options.useOffsetPosition?.(),
                options.slide?.(),
                options.sticky?.(),
              ] as const,
            ([
              arrowElement,
              arrowPadding,
              collisionAvoidance,
              collisionBoundary,
              contentElement,
              disableAnchorTracking,
              flipValue,
              gutter,
              hideWhenDetached,
              inlineCoords,
              resolvedPadding,
              overlapValue,
              explicitPlacement,
              positionMethod,
              sameWidth,
              shiftValue,
              requestedSide,
              requestedAlign,
              skipTransform,
              useOffsetPosition,
              slideValue,
              sticky,
            ]) => {
              const avoidSide = collisionAvoidance?.side
              const avoidAlign = collisionAvoidance?.align
              const fallbackAxisSide = collisionAvoidance?.fallbackAxisSide
              const flipMainAxis = avoidSide !== 'none' && avoidSide !== 'shift'
              const flipCrossAxis = avoidAlign === 'flip' ? 'alignment' : avoidAlign !== 'none'
              const flipOption =
                !flipMainAxis && avoidAlign !== 'flip' ? false : (flipValue ?? true)
              const overlap = avoidSide === 'shift' ? true : (sticky ?? overlapValue ?? true)
              const crossAxisOffset = shiftValue ?? 0
              const slide = avoidAlign === 'none' ? false : (slideValue ?? true)
              const strategy = positionMethod ?? 'absolute'
              if (floating.style.position !== strategy) {
                floating.style.position = strategy
              }
              const boundary =
                collisionBoundary === 'clipping-ancestors' ? 'clippingAncestors' : collisionBoundary
              const textDirection = resolveDirection(floating, direction)
              const placement: Placement = requestedSide
                ? resolveFloatingPlacement(requestedSide, requestedAlign ?? 'center', textDirection)
                : (explicitPlacement ?? 'bottom')
              const preferredSide = placement.split('-')[0]
              const explicitFallbackPlacements = collisionAvoidance?.fallbackPlacements
              const fallbackPlacements = explicitFallbackPlacements
                ? flipMainAxis
                  ? [...explicitFallbackPlacements]
                  : explicitFallbackPlacements.filter(
                      (candidate) => candidate.split('-')[0] === preferredSide,
                    )
                : Array.isArray(flipOption)
                  ? flipOption
                  : undefined
              const styleElement = contentElement ?? floating
              const referenceContext =
                'contextElement' in reference ? reference.contextElement : undefined
              const dpr = floating.ownerDocument.defaultView?.devicePixelRatio || 1
              const round = (value: number): number => Math.round(value * dpr) / dpr
              let activeVersion = 0
              const isVersionCurrent = (version: number): boolean =>
                active &&
                version === requestVersion &&
                floating.isConnected &&
                (!('isConnected' in reference) || reference.isConnected) &&
                (!referenceContext || referenceContext.isConnected)

              let resolvedGutter = typeof gutter === 'number' ? gutter : 0
              const evalOffset = (
                value: PositionerOffset,
                state: {
                  placement: Placement
                  rects: {
                    reference: { width: number; height: number }
                    floating: { width: number; height: number }
                  }
                },
              ): number => {
                if (typeof value === 'number') {
                  return value
                }
                const parsed = parseFloatingPlacement(state.placement, requestedSide, textDirection)
                return value({
                  side: parsed.side,
                  align: parsed.align,
                  anchor: {
                    width: state.rects.reference.width,
                    height: state.rects.reference.height,
                  },
                  positioner: {
                    width: state.rects.floating.width,
                    height: state.rects.floating.height,
                  },
                })
              }

              const middleware: Array<Middleware> = []

              if (inlineCoords) {
                middleware.push(inline({ x: inlineCoords.x, y: inlineCoords.y }))
              }

              if (typeof gutter === 'number' && typeof crossAxisOffset === 'number') {
                middleware.push(
                  offset({
                    mainAxis: gutter,
                    crossAxis: crossAxisOffset,
                    alignmentAxis: crossAxisOffset,
                  }),
                )
              } else {
                middleware.push(
                  offset((state) => {
                    const mainAxis = evalOffset(gutter, state)
                    const crossAxis = evalOffset(crossAxisOffset, state)
                    resolvedGutter = mainAxis
                    return {
                      mainAxis,
                      crossAxis,
                      alignmentAxis: crossAxis,
                    }
                  }),
                )
              }

              if (flipOption !== false) {
                middleware.push(
                  flip({
                    boundary,
                    mainAxis: flipMainAxis,
                    crossAxis: flipCrossAxis,
                    fallbackAxisSideDirection:
                      fallbackAxisSide === 'start' || fallbackAxisSide === 'end'
                        ? fallbackAxisSide
                        : fallbackAxisSide === 'none'
                          ? 'none'
                          : undefined,
                    fallbackPlacements,
                    padding: resolvedPadding,
                  }),
                )
              }

              if (slide || overlap) {
                middleware.push(
                  shift({
                    boundary,
                    crossAxis: overlap,
                    mainAxis: slide,
                    padding: resolvedPadding,
                  }),
                )
              }

              middleware.push(
                size({
                  padding: resolvedPadding,
                  apply({ availableHeight, availableWidth, rects }) {
                    if (!isVersionCurrent(activeVersion)) {
                      return
                    }

                    const referenceWidth = round(rects.reference.width)
                    const referenceHeight = round(rects.reference.height)
                    const width = Math.max(0, Math.floor(availableWidth))
                    const height = Math.max(0, Math.floor(availableHeight))

                    setStyleProperty(styleElement, '--anchor-width', `${referenceWidth}px`)
                    setStyleProperty(styleElement, '--anchor-height', `${referenceHeight}px`)
                    setStyleProperty(styleElement, '--available-width', `${width}px`)
                    setStyleProperty(styleElement, '--available-height', `${height}px`)
                    if (styleElement !== floating) {
                      setStyleProperty(floating, '--anchor-width', `${referenceWidth}px`)
                      setStyleProperty(floating, '--anchor-height', `${referenceHeight}px`)
                      setStyleProperty(floating, '--available-width', `${width}px`)
                      setStyleProperty(floating, '--available-height', `${height}px`)
                    }
                    if (sameWidth) {
                      writeStyle(styleElement, 'width', `${referenceWidth}px`)
                    }
                  },
                }),
              )

              if (arrowElement) {
                middleware.push(
                  arrow({
                    element: arrowElement,
                    padding: arrowPadding ?? 5,
                  }),
                )
              }

              if (hideWhenDetached) {
                middleware.push(hide())
              }

              middleware.push({
                name: 'braceTransformOrigin',
                fn(state) {
                  return {
                    data: {
                      value: getTransformOrigin(state.placement, textDirection, {
                        gutter: resolvedGutter,
                        overlap,
                        reference: state.rects.reference,
                        shift: state.middlewareData.shift,
                        x: state.x,
                        y: state.y,
                      }),
                    },
                  }
                },
              })

              const floatingPlatform = {
                ...platform,
                isRTL: () => textDirection === 'rtl',
                // When an arrow is nested inside an animating content/popup element
                // (e.g. NavigationMenu.Popup) whose size transitions while the
                // positioner already holds the target size, use the positioner as
                // the arrow's offsetParent so arrow coordinates target the final
                // layout immediately without bouncing mid-transition.
                getOffsetParent:
                  arrowElement && contentElement && contentElement !== floating
                    ? (element: Element) =>
                        element === arrowElement ? floating : platform.getOffsetParent(element)
                    : platform.getOffsetParent,
              }

              updatePosition = async () => {
                if (!active) {
                  return
                }
                const version = ++requestVersion
                activeVersion = version
                const isCurrent = (): boolean => isVersionCurrent(version)
                for (const [property, saved] of ownedStyles) {
                  if (saved.element !== styleElement || property !== 'width' || !sameWidth) {
                    restoreStyle(property)
                  }
                }

                const position = await computePosition(reference, floating, {
                  middleware,
                  placement,
                  platform: floatingPlatform,
                  strategy,
                })
                if (!isVersionCurrent(version)) {
                  return
                }

                const isAnchorHidden = Boolean(
                  hideWhenDetached && position.middlewareData.hide?.referenceHidden,
                )
                flush(() => {
                  const parsedPlacement = parseFloatingPlacement(
                    position.placement,
                    requestedSide,
                    textDirection,
                  )
                  options.onPlacementChange(parsedPlacement.side, parsedPlacement.align)
                  options.onAnchorHiddenChange?.(isAnchorHidden)
                  if (options.onArrowPositionChange) {
                    const arrowData = position.middlewareData.arrow
                    options.onArrowPositionChange(
                      arrowData
                        ? {
                            x: arrowData.x !== undefined ? round(arrowData.x) : undefined,
                            y: arrowData.y !== undefined ? round(arrowData.y) : undefined,
                            centerOffset: arrowData.centerOffset,
                          }
                        : undefined,
                    )
                  }
                })
                if (!isCurrent()) {
                  return
                }
                setStyleProperty(
                  styleElement,
                  '--transform-origin',
                  position.middlewareData.braceTransformOrigin.value,
                )

                // The first position of an open replaces the `0, 0` placeholder. Like upstream, which
                // computes it before the popup is first shown, it must not animate: a consumer
                // transition on `top`/`left`/`transform` would otherwise fly the popup in from the
                // corner of the page. Later updates, such as a move between triggers, still animate.
                const isFirstPosition = !positioned
                const previousTransition = floating.style.transition
                if (isFirstPosition) {
                  floating.style.transition = 'none'
                }

                if (useOffsetPosition) {
                  const left = `${round(position.x)}px`
                  const top = `${round(position.y)}px`
                  if (floating.style.left !== left) {
                    floating.style.left = left
                  }
                  if (floating.style.top !== top) {
                    floating.style.top = top
                  }
                } else if (!skipTransform) {
                  const transform = `translate3d(${round(position.x)}px, ${round(position.y)}px, 0)`
                  if (floating.style.transform !== transform) {
                    floating.style.transform = transform
                  }
                }
                const targetVisibility =
                  hideWhenDetached && position.middlewareData.hide?.referenceHidden
                    ? 'hidden'
                    : 'visible'
                if (floating.style.visibility !== targetVisibility) {
                  floating.style.visibility = targetVisibility
                }
                if (isFirstPosition) {
                  // Commit the position with transitions off, then hand them back.
                  forceReflow(floating)
                  floating.style.transition = previousTransition
                  publishPositioned(true)
                }
              }

              const trackingDisabled = Boolean(disableAnchorTracking)
              const startAutoUpdate = () => {
                if (!active) {
                  return
                }
                cleanupAutoUpdate?.()
                cleanupAutoUpdate = undefined
                if (
                  floating.isConnected &&
                  (!('isConnected' in reference) || reference.isConnected)
                ) {
                  cleanupAutoUpdate = autoUpdate(
                    reference,
                    floating,
                    () => {
                      void updatePosition()
                    },
                    {
                      ancestorScroll: !trackingDisabled,
                      ancestorResize: true,
                      elementResize: !trackingDisabled && typeof ResizeObserver === 'function',
                      layoutShift: !trackingDisabled && typeof IntersectionObserver === 'function',
                    },
                  )
                  lastTrackingDisabled = trackingDisabled
                }
              }

              if (cleanupAutoUpdate && lastTrackingDisabled === trackingDisabled) {
                void updatePosition()
              } else if (
                floating.isConnected &&
                (!('isConnected' in reference) || reference.isConnected)
              ) {
                startAutoUpdate()
              } else {
                queueMicrotask(startAutoUpdate)
              }
              return () => {
                requestVersion += 1
              }
            },
          )
          if (options.positionVersion) {
            createEffect(options.positionVersion, () => {
              if (updatePosition) {
                void updatePosition()
              }
            })
          }
          return disposeRoot
        }),
      )
      return () => {
        dispose()
      }
    },
  )
}
