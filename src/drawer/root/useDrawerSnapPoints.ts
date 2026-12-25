import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { clamp, ownerDocument, ownerWindow } from '../utils/swipe-dismiss'

import type { DrawerRootContextValue, DrawerSnapPoint } from './DrawerRootContext'

export interface ResolvedDrawerSnapPoint {
  value: DrawerSnapPoint
  height: number
  offset: number
}

/**
 * Resolves the vertical swipe movement for a snap point, applying square-root damping once the drag
 * overshoots the fully-open edge (`nextOffset < 0`) so the popup resists travelling past it.
 */
export function getSnapPointSwipeMovement(baseOffset: number, movementValue: number): number {
  const nextOffset = baseOffset + movementValue
  if (nextOffset >= 0) {
    return movementValue
  }

  return -Math.sqrt(-nextOffset) - baseOffset
}

export function resolveSnapPointValue(
  snapPoint: DrawerSnapPoint,
  viewportHeight: number,
  rootFontSize: number,
): number | null {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) {
    return null
  }

  if (typeof snapPoint === 'number') {
    if (!Number.isFinite(snapPoint)) {
      return null
    }

    if (snapPoint <= 1) {
      return clamp(snapPoint, 0, 1) * viewportHeight
    }

    return snapPoint
  }

  const trimmed = snapPoint.trim()

  if (trimmed.endsWith('px')) {
    const value = Number.parseFloat(trimmed)
    return Number.isFinite(value) ? value : null
  }

  if (trimmed.endsWith('rem')) {
    const value = Number.parseFloat(trimmed)
    return Number.isFinite(value) ? value * rootFontSize : null
  }

  return null
}

/**
 * Returns the index of the value closest to `target`, or `-1` if `values` is empty.
 */
export function closestSnapPointIndex(values: Array<number>, target: number): number {
  let closestIndex = -1
  let closestDistance = Infinity

  for (let index = 0; index < values.length; index += 1) {
    const val = values[index]
    if (val === undefined) {
      continue
    }
    const distance = Math.abs(val - target)
    if (distance < closestDistance) {
      closestDistance = distance
      closestIndex = index
    }
  }

  return closestIndex
}

export interface DrawerSnapPointsController {
  snapPoints: Accessor<Array<DrawerSnapPoint> | undefined>
  activeSnapPoint: Accessor<DrawerSnapPoint | null>
  setActiveSnapPoint: DrawerRootContextValue['setActiveSnapPoint']
  popupHeight: Accessor<number>
  viewportHeight: Accessor<number>
  resolvedSnapPoints: Accessor<Array<ResolvedDrawerSnapPoint>>
  activeSnapPointOffset: Accessor<number | null>
  measureViewportHeight: (viewportEl?: HTMLElement) => void
}

export interface CreateDrawerSnapPointsOptions {
  snapPoints: Accessor<Array<DrawerSnapPoint> | undefined>
  activeSnapPoint: Accessor<DrawerSnapPoint | null>
  setActiveSnapPoint: DrawerRootContextValue['setActiveSnapPoint']
  popupHeight: Accessor<number>
  viewportElement: Accessor<HTMLElement | undefined>
}

export function createDrawerSnapPoints(
  options: CreateDrawerSnapPointsOptions,
): DrawerSnapPointsController {
  const [viewportHeight, setViewportHeight] = createSignal(0)
  const [rootFontSize, setRootFontSize] = createSignal(16)

  function measureViewportHeight(
    viewportEl: HTMLElement | undefined = untrack(options.viewportElement),
  ) {
    const doc = ownerDocument(viewportEl)
    const html = doc.documentElement
    const win = ownerWindow(viewportEl)

    setViewportHeight(viewportEl ? viewportEl.offsetHeight : html.clientHeight)

    const fontSize = Number.parseFloat(win.getComputedStyle(html).fontSize)
    if (Number.isFinite(fontSize)) {
      setRootFontSize(fontSize)
    }
  }

  createEffect(options.viewportElement, (viewportEl) => {
    measureViewportHeight(viewportEl)

    if (!viewportEl || typeof ResizeObserver !== 'function') {
      return
    }

    const resizeObserver = new ResizeObserver(() => measureViewportHeight(viewportEl))
    resizeObserver.observe(viewportEl)
    return () => {
      resizeObserver.disconnect()
    }
  })

  const resolvedSnapPoints = createMemo<Array<ResolvedDrawerSnapPoint>>(() => {
    const snapPoints = options.snapPoints()
    const vpHeight = viewportHeight()
    const pHeight = options.popupHeight()
    const fontSize = rootFontSize()

    if (!snapPoints || snapPoints.length === 0 || vpHeight <= 0 || pHeight <= 0) {
      return []
    }

    const maxHeight = Math.min(pHeight, vpHeight)

    const resolved = snapPoints
      .map((value): ResolvedDrawerSnapPoint | null => {
        const resolvedHeight = resolveSnapPointValue(value, vpHeight, fontSize)
        if (resolvedHeight === null) {
          return null
        }

        const clampedHeight = clamp(resolvedHeight, 0, maxHeight)
        return {
          value,
          height: clampedHeight,
          offset: Math.max(0, pHeight - clampedHeight),
        }
      })
      .filter((point): point is ResolvedDrawerSnapPoint => Boolean(point))

    if (resolved.length <= 1) {
      return resolved
    }

    const deduped: Array<ResolvedDrawerSnapPoint> = []
    const seenHeights: Array<number> = []

    for (let index = resolved.length - 1; index >= 0; index -= 1) {
      const point = resolved[index]
      if (!point) {
        continue
      }
      const isDuplicate = seenHeights.some((height) => Math.abs(height - point.height) <= 1)
      if (isDuplicate) {
        continue
      }

      seenHeights.push(point.height)
      deduped.push(point)
    }

    deduped.reverse()
    return deduped
  })

  const resolvedActiveSnapPoint = createMemo<ResolvedDrawerSnapPoint | undefined>(() => {
    const active = options.activeSnapPoint()
    if (active === null) {
      return undefined
    }

    const points = resolvedSnapPoints()
    const exactMatch = points.find((point) => Object.is(point.value, active))
    if (exactMatch) {
      return exactMatch
    }

    const vpHeight = viewportHeight()
    const pHeight = options.popupHeight()
    const maxHeight = Math.min(pHeight, vpHeight)
    const resolvedHeight = resolveSnapPointValue(active, vpHeight, rootFontSize())
    if (resolvedHeight === null) {
      return undefined
    }

    const clampedHeight = clamp(resolvedHeight, 0, maxHeight)
    const idx = closestSnapPointIndex(
      points.map((point) => point.height),
      clampedHeight,
    )
    return idx >= 0 ? points[idx] : undefined
  })

  const activeSnapPointOffset = createMemo<number | null>(
    () => resolvedActiveSnapPoint()?.offset ?? null,
  )

  return {
    snapPoints: options.snapPoints,
    activeSnapPoint: options.activeSnapPoint,
    setActiveSnapPoint: options.setActiveSnapPoint,
    popupHeight: options.popupHeight,
    viewportHeight,
    resolvedSnapPoints,
    activeSnapPointOffset,
    measureViewportHeight,
  }
}
