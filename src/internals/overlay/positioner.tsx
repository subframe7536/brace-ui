import type { Coords, ReferenceElement } from '@floating-ui/dom'
import { Portal } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'
import type { Accessor, FlowComponent } from 'solid-js'

import { createElementSetterRef } from '../element-ref'
import { Render } from '../render'
import type { TransitionStatusController } from '../transition-status'
import type {
  Align,
  BaseUIComponentProps,
  CollisionAvoidance,
  CollisionPadding,
  PositionMethod,
  PositionerOffset,
  Side,
} from '../types'

import { resolvePortalMount } from './dom'
import { getFloatingArrowStyles, useFloatingPosition } from './floating'
import type { FloatingArrowData } from './floating'

/**
 * Floating positioner state (`side`, `align`, arrow registration) each overlay's
 * `<Component>PositionerContext` provides to its parts.
 */
export interface OverlayPositionerContextValue {
  side: Accessor<Side>
  align: Accessor<Align>
  anchorHidden: Accessor<boolean>
  arrowUncentered: Accessor<boolean>
  arrowStyles: Accessor<JSX.CSSProperties>
  setArrowElement: (element: HTMLElement | undefined) => void
}

/**
 * Portal mount state each overlay's `<Component>PortalContext` provides to its parts.
 */
export interface OverlayPortalContextValue {
  keepMounted: Accessor<boolean>
  portalDocument?: Accessor<Document | undefined>
}

/**
 * Computes the spatial activation direction (`left`/`right`/`up`/`down`) between the previous
 * and next trigger bounding rectangles for multi-trigger viewport transitions.
 */
export function computeActivationDirection(
  prevRect: DOMRect | undefined,
  nextRect: DOMRect | undefined,
  mode: 'center' | 'edge' = 'center',
): string | undefined {
  if (!prevRect || !nextRect) {
    return undefined
  }

  const prevX = mode === 'center' ? prevRect.left + prevRect.width / 2 : prevRect.left
  const prevY = mode === 'center' ? prevRect.top + prevRect.height / 2 : prevRect.top
  const nextX = mode === 'center' ? nextRect.left + nextRect.width / 2 : nextRect.left
  const nextY = mode === 'center' ? nextRect.top + nextRect.height / 2 : nextRect.top

  const dx = nextX - prevX
  const dy = nextY - prevY
  const tokens: Array<string> = []

  if (dx > 0) {
    tokens.push('right')
  } else if (dx < 0) {
    tokens.push('left')
  }

  if (dy > 0) {
    tokens.push('down')
  } else if (dy < 0) {
    tokens.push('up')
  }

  return tokens.length > 0 ? tokens.join(' ') : undefined
}

export interface UseOverlayPositionerOptions {
  mounted: Accessor<boolean>
  floatingElement: Accessor<HTMLElement | undefined>
  contentElement?: Accessor<HTMLElement | undefined>
  anchor?: Accessor<ReferenceElement | (() => ReferenceElement | undefined) | null | undefined>
  getReferenceElement?: () => ReferenceElement | undefined
  fallbackReferenceElement?: () => ReferenceElement | undefined
  side: Accessor<Side | undefined>
  defaultSide?: Side
  align: Accessor<Align | undefined>
  sideOffset?: Accessor<PositionerOffset | undefined>
  alignOffset?: Accessor<PositionerOffset | undefined>
  collisionPadding?: Accessor<CollisionPadding | undefined>
  arrowPadding?: Accessor<number | undefined>
  positionMethod?: Accessor<PositionMethod | undefined>
  collisionBoundary?: Accessor<
    | 'clipping-ancestors'
    | Element
    | Array<Element>
    | { x: number; y: number; width: number; height: number }
    | undefined
  >
  collisionAvoidance?: Accessor<CollisionAvoidance | undefined>
  disableAnchorTracking?: Accessor<boolean | undefined>
  sticky?: Accessor<boolean | undefined>
  hideWhenDetached?: Accessor<boolean | undefined>
  inline?: Accessor<Coords | undefined>
  useOffsetPosition?: Accessor<boolean | undefined>
  skipTransform?: Accessor<boolean | undefined>
  sameWidth?: Accessor<boolean | undefined>
  onPlacementChange?: (side: Side, align: Align) => void
  onPositionedChange?: (positioned: boolean) => void
  syncPositionerSizeVars?: boolean
  positionVersion?: Accessor<unknown>
}

export interface OverlayPositionerController {
  side: Accessor<Side>
  align: Accessor<Align>
  anchorHidden: Accessor<boolean>
  arrowUncentered: Accessor<boolean>
  arrowStyles: Accessor<JSX.CSSProperties>
  setArrowElement: (element: HTMLElement | undefined) => void
  positionerContextValue: OverlayPositionerContextValue
}

/**
 * Shared floating positioner controller encapsulating `@floating-ui/dom` setup, side/align sync,
 * arrow positioning state, and `--positioner-width`/`--positioner-height` CSS custom properties.
 */
export function useOverlayPositioner(
  options: UseOverlayPositionerOptions,
): OverlayPositionerController {
  const [arrowEl, setArrowEl] = createSignal<HTMLElement>()
  const [arrowData, setArrowData] = createSignal<FloatingArrowData>()
  const [anchorHidden, setAnchorHidden] = createSignal(false)

  const requestedSide = createMemo<Side>(() => options.side() ?? options.defaultSide ?? 'bottom')
  const requestedAlign = createMemo<Align>(() => options.align() ?? 'center')
  // Collision-resolved placement falls back to the requested one whenever the request changes.
  const [actualSide, setActualSide] = createSignal<Side | undefined>(() => {
    requestedSide()
    requestedAlign()
    return undefined
  })
  const [actualAlign, setActualAlign] = createSignal<Align | undefined>(() => {
    requestedSide()
    requestedAlign()
    return undefined
  })
  const resolvedSide = createMemo<Side>(() => actualSide() ?? requestedSide())
  const resolvedAlign = createMemo<Align>(() => actualAlign() ?? requestedAlign())

  if (options.onPlacementChange) {
    createEffect(
      () => [resolvedSide(), resolvedAlign()] as const,
      ([s, a]) => {
        options.onPlacementChange?.(s, a)
      },
    )
  }

  const syncPositionerSize = (node: HTMLElement | undefined) => {
    if (!node || !options.syncPositionerSizeVars) {
      return
    }
    const rect = node.getBoundingClientRect()
    node.style.setProperty('--positioner-width', `${rect.width}px`)
    node.style.setProperty('--positioner-height', `${rect.height}px`)
  }

  if (options.syncPositionerSizeVars) {
    createEffect(
      () => [options.floatingElement(), options.mounted()] as const,
      ([node, isMounted]) => {
        if (node && isMounted) {
          syncPositionerSize(node)
        }
      },
    )
  }

  useFloatingPosition({
    open: options.mounted,
    floatingElement: options.floatingElement,
    contentElement: options.contentElement ?? options.floatingElement,
    arrowElement: arrowEl,
    arrowPadding: () => options.arrowPadding?.(),
    getReferenceElement: () => {
      if (options.getReferenceElement) {
        return options.getReferenceElement()
      }
      const anchor = options.anchor?.()
      if (typeof anchor === 'function') {
        return anchor() ?? undefined
      }
      if (anchor) {
        return anchor
      }
      return options.fallbackReferenceElement?.()
    },
    side: requestedSide,
    align: requestedAlign,
    gutter: () => options.sideOffset?.() ?? 0,
    shift: () => options.alignOffset?.() ?? 0,
    overflowPadding: () => options.collisionPadding?.(),
    positionMethod: () => options.positionMethod?.(),
    collisionBoundary: () => options.collisionBoundary?.(),
    collisionAvoidance: () => options.collisionAvoidance?.(),
    disableAnchorTracking: () => Boolean(options.disableAnchorTracking?.()),
    flip: () => true,
    slide: () => true,
    overlap: () => Boolean(options.sticky?.()),
    hideWhenDetached: () => Boolean(options.hideWhenDetached?.()),
    inline: options.inline,
    sameWidth: () => Boolean(options.sameWidth?.()),
    useOffsetPosition: () => Boolean(options.useOffsetPosition?.()),
    skipTransform: () => Boolean(options.skipTransform?.()),
    positionVersion: options.positionVersion,
    onAnchorHiddenChange: setAnchorHidden,
    onArrowPositionChange: setArrowData,
    onPlacementChange(nextSide, nextAlign) {
      setActualSide(nextSide)
      setActualAlign(nextAlign)
    },
    onPositionedChange(isPositioned) {
      if (isPositioned && options.syncPositionerSizeVars) {
        syncPositionerSize(untrack(options.floatingElement))
      }
      options.onPositionedChange?.(isPositioned)
    },
  })

  const arrowStyles = createMemo<JSX.CSSProperties>(() => getFloatingArrowStyles(arrowData()))
  const arrowUncentered = (): boolean => (arrowData()?.centerOffset ?? 0) !== 0
  const setArrowElement = (element: HTMLElement | undefined): void => {
    setArrowEl(element)
  }

  return {
    side: resolvedSide,
    align: resolvedAlign,
    anchorHidden,
    arrowUncentered,
    arrowStyles,
    setArrowElement,
    positionerContextValue: {
      side: resolvedSide,
      align: resolvedAlign,
      anchorHidden,
      arrowUncentered,
      arrowStyles,
      setArrowElement,
    },
  }
}

export function FloatingPortal(props: {
  /**
   * The owning overlay's `<Component>PortalProvider`.
   */
  provider: FlowComponent<{ value: OverlayPortalContextValue }>
  mounted: Accessor<boolean>
  ownerNode?: Accessor<Node | null | undefined>
  portalProps: BaseUIComponentProps<'div', Record<string, unknown>> & {
    container?: Element | ShadowRoot | null | undefined
    keepMounted?: boolean | undefined
  }
}): JSX.Element {
  const portalProps = untrack(() => props.portalProps)
  const Provider = untrack(() => props.provider)
  const keepMounted = () => Boolean(portalProps.keepMounted)
  const shouldRender = () => keepMounted() || props.mounted()
  const rest = omit(portalProps, 'container', 'keepMounted', 'ref')
  const mount = createMemo(() => resolvePortalMount(portalProps.container, props.ownerNode?.()))
  const portalDocument = createMemo<Document | undefined>(() => {
    if (portalProps.container) {
      return portalProps.container.ownerDocument ?? undefined
    }
    return (
      mount()?.ownerDocument ??
      props.ownerNode?.()?.ownerDocument ??
      (typeof document !== 'undefined' ? document : undefined)
    )
  })

  return (
    <Show when={shouldRender()}>
      <Provider value={{ keepMounted, portalDocument }}>
        <Portal mount={mount()}>
          <Render defaultTag="div" {...rest} ref={portalProps.ref} />
        </Portal>
      </Provider>
    </Show>
  )
}

export function FloatingArrow<State extends Record<string, unknown>>(props: {
  /**
   * The owning overlay's positioner context value.
   */
  positioner: OverlayPositionerContextValue
  open: Accessor<boolean>
  instant?: Accessor<string | undefined>
  disableStartingTransition?: boolean
  state: State
  arrowProps: BaseUIComponentProps<'div', State>
}): JSX.Element {
  const arrowProps = untrack(() => props.arrowProps)
  const positioner = untrack(() => props.positioner)
  const arrowRef = createElementSetterRef(positioner.setArrowElement)

  const baseStyle = (): JSX.CSSProperties => {
    const arrowStyles = positioner.arrowStyles()
    if (props.disableStartingTransition) {
      return { ...arrowStyles, transition: 'none' }
    }
    return arrowStyles
  }

  const rest = omit(arrowProps, 'ref')

  return (
    <Render
      defaultTag="div"
      state={props.state}
      aria-hidden="true"
      data-open={props.open()}
      data-closed={!props.open()}
      data-side={positioner.side()}
      data-align={positioner.align()}
      data-uncentered={positioner.arrowUncentered()}
      data-instant={props.instant?.()}
      {...(rest as Record<string, unknown>)}
      ref={[arrowProps.ref, arrowRef]}
      baseStyle={baseStyle()}
    />
  )
}

export function FloatingBackdrop<State extends Record<string, unknown>>(props: {
  mounted: Accessor<boolean>
  transition: TransitionStatusController
  pointerEventsNone?: Accessor<boolean>
  state: State
  backdropProps: BaseUIComponentProps<'div', State>
}): JSX.Element {
  const backdropProps = untrack(() => props.backdropProps)
  const transitionRef = untrack(() => props.transition).createElementRef()

  const baseStyle = (): JSX.CSSProperties => ({
    ...(props.pointerEventsNone?.() ? { 'pointer-events': 'none' } : undefined),
    'user-select': 'none',
    '-webkit-user-select': 'none',
  })

  const rest = omit(backdropProps, 'ref')

  return (
    <Render
      defaultTag="div"
      state={props.state}
      role="presentation"
      hidden={!props.mounted() ? true : undefined}
      {...props.transition.dataAttrs}
      {...(rest as Record<string, unknown>)}
      ref={[backdropProps.ref, transitionRef]}
      baseStyle={baseStyle()}
    />
  )
}
