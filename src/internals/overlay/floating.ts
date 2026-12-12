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
import type { Coords, Middleware, Padding, Placement, ReferenceElement } from '@floating-ui/dom'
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
import type { CollisionAvoidance, CollisionBoundary, PositionMethod } from '../types'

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

export interface FloatingPositionMetrics {
  x: number
  y: number
  placement: Placement
  strategy: PositionMethod
  referenceWidth: number
  referenceHeight: number
  availableWidth?: number | undefined
  availableHeight?: number | undefined
  transformOrigin: string
  anchorHidden: boolean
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
  gutter: Accessor<number>
  hideWhenDetached?: Accessor<boolean>
  inline?: Accessor<Coords | undefined>
  onAnchorHiddenChange?: (hidden: boolean) => void
  onArrowPositionChange?: (data: FloatingArrowData | undefined) => void
  onPlacementChange: (placement: Placement) => void
  onPositionChange?: ((metrics: FloatingPositionMetrics) => void) | undefined
  onPositionedChange: (positioned: boolean) => void
  positionVersion?: Accessor<unknown>
  open: Accessor<boolean>
  overlap?: Accessor<boolean>
  overflowPadding: Accessor<Padding>
  placement: Accessor<Placement>
  positionMethod?: Accessor<PositionMethod | undefined>
  sameWidth?: Accessor<boolean>
  shift?: Accessor<number>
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
                options.overflowPadding(),
                options.overlap?.(),
                options.placement(),
                options.positionMethod?.(),
                options.sameWidth?.(),
                options.shift?.(),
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
              overflowPadding,
              overlapValue,
              placement,
              positionMethod,
              sameWidth,
              shiftValue,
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
              const fallbackPlacements = Array.isArray(flipOption) ? flipOption : undefined
              const styleElement = contentElement ?? floating
              const textDirection = resolveDirection(floating, direction)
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

              const middleware: Array<Middleware> = [
                offset({
                  mainAxis: gutter,
                  crossAxis: crossAxisOffset,
                  alignmentAxis: crossAxisOffset,
                }),
              ]

              if (inlineCoords) {
                middleware.push(inline({ x: inlineCoords.x, y: inlineCoords.y }))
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
                    padding: overflowPadding,
                  }),
                )
              }

              if (slide || overlap) {
                middleware.push(
                  shift({
                    boundary,
                    crossAxis: overlap,
                    mainAxis: slide,
                    padding: overflowPadding,
                  }),
                )
              }

              middleware.push(
                size({
                  padding: overflowPadding,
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
                name: 'subfTransformOrigin',
                fn(state) {
                  return {
                    data: {
                      value: getTransformOrigin(state.placement, textDirection, {
                        gutter,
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
                  options.onPlacementChange(position.placement)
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
                const transformOrigin = position.middlewareData.subfTransformOrigin.value
                setStyleProperty(styleElement, '--transform-origin', transformOrigin)
                if (options.onPositionChange) {
                  const refRect = reference.getBoundingClientRect()
                  const availWStr = styleElement.style.getPropertyValue('--available-width')
                  const availHStr = styleElement.style.getPropertyValue('--available-height')
                  const parsedAvailW = availWStr ? Number.parseFloat(availWStr) : Number.NaN
                  const parsedAvailH = availHStr ? Number.parseFloat(availHStr) : Number.NaN
                  options.onPositionChange({
                    x: round(position.x),
                    y: round(position.y),
                    placement: position.placement,
                    strategy: position.strategy,
                    referenceWidth: refRect.width,
                    referenceHeight: refRect.height,
                    availableWidth: Number.isFinite(parsedAvailW) ? parsedAvailW : undefined,
                    availableHeight: Number.isFinite(parsedAvailH) ? parsedAvailH : undefined,
                    transformOrigin,
                    anchorHidden: isAnchorHidden,
                  })
                }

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
                  void floating.offsetWidth
                  floating.style.transition = previousTransition
                  publishPositioned(true)
                }
              }

              const startAutoUpdate = () => {
                if (!active || cleanupAutoUpdate) {
                  return
                }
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
                    { elementResize: typeof ResizeObserver === 'function' },
                  )
                }
              }

              if (disableAnchorTracking) {
                cleanupAutoUpdate?.()
                cleanupAutoUpdate = undefined
                void updatePosition()
              } else if (cleanupAutoUpdate) {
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
