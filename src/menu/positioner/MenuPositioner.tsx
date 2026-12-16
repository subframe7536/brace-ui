import type { ReferenceElement } from '@floating-ui/dom'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { getFloatingArrowStyles, useFloatingPosition } from '../../internals/overlay/floating'
import type { FloatingArrowData } from '../../internals/overlay/floating'
import { InternalBackdrop } from '../../internals/overlay/internal-backdrop'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type {
  Align,
  BaseUIComponentProps,
  CollisionAvoidance,
  CollisionPadding,
  OffsetFunctionData,
  PositionerOffset,
  Side,
} from '../../internals/types'
import { useOptionalMenuPortalContext } from '../portal/MenuPortalContext'
import { useMenuRootContext } from '../root/MenuRootContext'

import { MenuPositionerProvider } from './MenuPositionerContext'

export type MenuCollisionBoundary =
  | 'clipping-ancestors'
  | Element
  | Array<Element>
  | { x: number; y: number; width: number; height: number }

export type MenuPositionerOffsetData = OffsetFunctionData

export type MenuPositionerOffset = PositionerOffset

export interface MenuPositionerState extends Record<string, unknown> {
  /**
   * Whether the menu is currently open.
   */
  open: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether the menu is nested inside another menu.
   */
  nested: boolean
  /**
   * Whether CSS transitions should be disabled.
   */
  instant: string | undefined
}

export interface MenuPositionerProps extends BaseUIComponentProps<'div', MenuPositionerState> {
  /**
   * An element to position the popup against.
   * By default, the popup will be positioned against the trigger.
   */
  anchor?: ReferenceElement | (() => ReferenceElement | undefined) | null | undefined
  /**
   * Determines which CSS `position` property to use.
   * @default 'absolute'
   */
  positionMethod?: 'absolute' | 'fixed' | undefined
  /**
   * Which side of the anchor element to align the popup against.
   * May automatically change to avoid collisions.
   * @default 'bottom'
   */
  side?: Side | undefined
  /**
   * Distance between the anchor and the popup in pixels.
   * @default 0
   */
  sideOffset?: MenuPositionerOffset | undefined
  /**
   * How to align the popup relative to the specified side.
   * @default 'center'
   */
  align?: Align | undefined
  /**
   * Additional offset along the alignment axis in pixels.
   * @default 0
   */
  alignOffset?: MenuPositionerOffset | undefined
  /**
   * An element or a rectangle that delimits the area that the popup is confined to.
   * @default 'clipping-ancestors'
   */
  collisionBoundary?: MenuCollisionBoundary | undefined
  /**
   * Additional space to maintain from the edge of the collision boundary.
   * @default 5
   */
  collisionPadding?: CollisionPadding | undefined
  /**
   * Minimum distance to maintain between the arrow and the edges of the popup.
   * @default 5
   */
  arrowPadding?: number | undefined
  /**
   * Whether to maintain the popup in the viewport after the anchor element was scrolled out of view.
   * @default false
   */
  sticky?: boolean | undefined
  /**
   * Whether to disable the popup tracking any layout shift of its positioning anchor.
   * @default false
   */
  disableAnchorTracking?: boolean | undefined
  /**
   * Determines how to handle collisions when positioning the popup.
   */
  collisionAvoidance?: CollisionAvoidance | undefined
}

/**
 * Positions the menu popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuPositioner(props: MenuPositionerProps): JSX.Element {
  const ctx = useMenuRootContext()
  const portalCtx = useOptionalMenuPortalContext()
  const [el, setEl] = createSignal<HTMLElement>()
  const [arrowEl, setArrowEl] = createSignal<HTMLElement>()
  const [arrowData, setArrowData] = createSignal<FloatingArrowData>()
  const [anchorHidden, setAnchorHidden] = createSignal(false)

  const positionerRef = createElementSetterRef(ctx.setPositionerElement)

  const isContextMenuRoot = createMemo(() => ctx.parent().type === 'context-menu')
  const requestedSide = createMemo<Side>(() => {
    if (props.side !== undefined) {
      return props.side
    }
    const p = ctx.parent()
    if (p.type === 'menu') {
      return 'inline-end'
    }
    if (p.type === 'menubar') {
      return p.context.orientation() === 'vertical' ? 'inline-end' : 'bottom'
    }
    return 'bottom'
  })
  const requestedAlign = createMemo<Align>(
    () => props.align ?? (ctx.parent().type !== undefined ? 'start' : 'center'),
  )

  createEffect(
    () => ({ s: requestedSide(), a: requestedAlign() }),
    ({ s, a }) => {
      ctx.setSide(s)
      ctx.setAlign(a)
    },
  )

  createEffect(
    () => ({ node: el(), mounted: ctx.mounted() }),
    ({ node, mounted }) => {
      if (!node || !mounted) {
        return
      }
      const rect = node.getBoundingClientRect()
      node.style.setProperty('--positioner-width', `${rect.width}px`)
      node.style.setProperty('--positioner-height', `${rect.height}px`)
    },
  )

  function getReferenceElement(): ReferenceElement | undefined {
    if (typeof props.anchor === 'function') {
      return props.anchor() ?? undefined
    }
    if (props.anchor) {
      return props.anchor
    }
    const p = untrack(ctx.parent)
    if (p.type === 'context-menu') {
      return p.context.anchor()
    }
    return ctx.triggerElement()
  }

  useFloatingPosition({
    open: ctx.mounted,
    floatingElement: el,
    contentElement: ctx.popupElement,
    arrowElement: arrowEl,
    arrowPadding: () => props.arrowPadding,
    getReferenceElement,
    side: requestedSide,
    align: requestedAlign,
    gutter: () => {
      const defaultSideOffset =
        isContextMenuRoot() && props.side === undefined && requestedAlign() !== 'center' ? -5 : 0
      return props.sideOffset ?? defaultSideOffset
    },
    shift: () => {
      const defaultAlignOffset =
        isContextMenuRoot() && props.side === undefined && requestedAlign() !== 'center' ? 2 : 0
      return props.alignOffset ?? defaultAlignOffset
    },
    overflowPadding: () => props.collisionPadding,
    positionMethod: () => (isContextMenuRoot() ? 'fixed' : props.positionMethod),
    collisionBoundary: () => props.collisionBoundary,
    collisionAvoidance: () => props.collisionAvoidance,
    disableAnchorTracking: () => Boolean(props.disableAnchorTracking),
    flip: () => true,
    slide: () => true,
    overlap: () => Boolean(props.sticky),
    sameWidth: () => false,
    onArrowPositionChange: setArrowData,
    onAnchorHiddenChange: setAnchorHidden,
    onPlacementChange(nextSide, nextAlign) {
      ctx.setSide(nextSide)
      ctx.setAlign(nextAlign)
    },
    onPositionedChange() {
      const node = untrack(el)
      if (node && (untrack(isContextMenuRoot) || props.positionMethod === 'fixed')) {
        node.style.position = 'fixed'
      }
    },
  })

  createEffect(
    () => ({
      node: el(),
      pos: isContextMenuRoot() ? 'fixed' : (props.positionMethod ?? 'absolute'),
      mounted: ctx.mounted(),
    }),
    ({ node, pos }) => {
      if (node) {
        node.style.position = pos
      }
    },
  )

  const arrowStyles = createMemo<JSX.CSSProperties>(() => getFloatingArrowStyles(arrowData()))
  const arrowUncentered = (): boolean => (arrowData()?.centerOffset ?? 0) !== 0
  const setArrowElement = (node: HTMLElement | undefined): void => {
    setArrowEl(node)
  }

  const state: MenuPositionerState = {
    get open() {
      return ctx.open()
    },
    get side() {
      return ctx.side()
    },
    get align() {
      return ctx.align()
    },
    get anchorHidden() {
      return anchorHidden()
    },
    get nested() {
      return ctx.nested()
    },
    get instant() {
      return ctx.instantType()
    },
  }

  const baseStyle = (): JSX.CSSProperties => {
    const pos = isContextMenuRoot() ? 'fixed' : (props.positionMethod ?? 'absolute')
    return {
      position: pos,
      top: '0',
      left: '0',
    }
  }

  const rest = omit(
    props,
    'anchor',
    'positionMethod',
    'side',
    'sideOffset',
    'align',
    'alignOffset',
    'collisionBoundary',
    'collisionPadding',
    'arrowPadding',
    'sticky',
    'disableAnchorTracking',
    'ref',
    'collisionAvoidance',
  )

  const keepMounted = () => Boolean(portalCtx?.keepMounted())
  const isHidden = () => keepMounted() && !ctx.mounted()

  // A root or context menu is modal unless it opened on hover; a menubar menu follows the menubar.
  // Submenus never block the page themselves.
  const isModal = (): boolean => {
    const p = ctx.parent()
    if (p.type === 'menubar') {
      return p.context.modal()
    }
    if (p.type === 'menu') {
      return false
    }
    return ctx.modal() && ctx.openReason() !== REASONS.triggerHover
  }

  // Keep the menubar or the dropdown trigger interactive through the backdrop.
  const backdropCutout = (): HTMLElement | undefined => {
    const p = ctx.parent()
    if (p.type === 'menubar') {
      return p.context.contentElement()
    }
    return p.type === undefined ? ctx.triggerElement() : undefined
  }

  const registerInternalBackdrop = (node: HTMLDivElement): void => {
    const p = untrack(ctx.parent)
    if (p.type === 'context-menu') {
      p.context.setInternalBackdropElement(node)
    }
  }

  return (
    <MenuPositionerProvider
      value={{
        arrowUncentered,
        arrowStyles,
        setArrowElement,
      }}
    >
      <Show when={ctx.mounted() && isModal()}>
        <InternalBackdrop
          ref={registerInternalBackdrop}
          inert={!ctx.open()}
          cutout={backdropCutout()}
        />
      </Show>
      <Render
        defaultTag="div"
        state={state}
        role="presentation"
        hidden={isHidden() ? true : undefined}
        data-rootownerid={ctx.rootId()}
        data-open={ctx.open()}
        data-closed={!ctx.open()}
        data-nested={ctx.nested()}
        data-side={ctx.side()}
        data-align={ctx.align()}
        data-anchor-hidden={anchorHidden()}
        data-instant={ctx.instantType()}
        {...rest}
        ref={[props.ref, positionerRef, (node) => setEl(node)]}
        baseStyle={baseStyle()}
      />
    </MenuPositionerProvider>
  )
}

export namespace MenuPositioner {
  export type Props = MenuPositionerProps
  export type State = MenuPositionerState
}
