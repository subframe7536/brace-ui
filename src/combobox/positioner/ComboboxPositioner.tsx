import type { ReferenceElement } from '@floating-ui/dom'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { useFloatingPosition } from '../../internals/overlay/floating'
import type { FloatingArrowData } from '../../internals/overlay/floating'
import { InternalBackdrop } from '../../internals/overlay/internal-backdrop'
import { parseFloatingPlacement, resolveFloatingPlacement } from '../../internals/overlay/placement'
import { Render } from '../../internals/render'
import type {
  Align,
  BaseUIComponentProps,
  CollisionAvoidance,
  CollisionBoundary,
  Side,
} from '../../internals/types'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import { useListEmpty } from '../utils/parts'

import { ComboboxPositionerContextProvider } from './ComboboxPositionerContext'

export interface ComboboxPositionerState extends Record<string, unknown> {
  /**
   * Whether the popup is currently open.
   */
  open: boolean
  /**
   * Indicates which side the popup is positioned relative to the trigger.
   */
  side: Side
  /**
   * Indicates how the popup is aligned relative to the specified side.
   */
  align: Align
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether the items list is empty.
   */
  empty: boolean
  /**
   * Whether CSS transitions should be disabled.
   */
  instant: 'click' | 'dismiss' | undefined
}

export interface ComboboxPositionerProps extends BaseUIComponentProps<
  'div',
  ComboboxPositionerState
> {
  /**
   * Which side of the anchor element to align the popup against.
   * @default 'bottom'
   */
  side?: Side | undefined
  /**
   * How to align the popup relative to the specified side.
   * @default 'start'
   */
  align?: Align | undefined
  /**
   * Distance between the anchor and the popup in pixels.
   * @default 0
   */
  sideOffset?: number | undefined
  /**
   * Additional offset along the alignment axis in pixels.
   * @default 0
   */
  alignOffset?: number | undefined
  /**
   * Additional space to maintain from the edge of the collision boundary.
   * @default 5
   */
  collisionPadding?: number | undefined
  /**
   * An element to position the popup against.
   */
  anchor?: ReferenceElement | null | (() => ReferenceElement | null | undefined) | undefined
  /**
   * Determines which CSS `position` property to use.
   * @default 'absolute'
   */
  positionMethod?: 'absolute' | 'fixed' | undefined
  /**
   * Whether the popup remains mounted in the DOM when closed.
   */
  sticky?: boolean | undefined
  /**
   * Minimum padding between the arrow and the edges of the popup.
   * @default 5
   */
  arrowPadding?: number | undefined
  /**
   * An element or a rectangle that delimits the area that the popup is confined to.
   * @default 'clipping-ancestors'
   */
  collisionBoundary?: CollisionBoundary | undefined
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
 * Positions the popup against the input or anchor element.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxPositioner(props: ComboboxPositionerProps): JSX.Element {
  const ctx = useComboboxRootContext()
  const [el, setEl] = createSignal<HTMLElement>()
  const [arrowEl, setArrowEl] = createSignal<HTMLElement>()
  const [arrowData, setArrowData] = createSignal<FloatingArrowData>()

  const positionerRef = createElementSetterRef(ctx.setPositionerElement, ctx.positionerElement)

  const requestedSide = createMemo<Side>(() => props.side ?? 'bottom')
  const requestedAlign = createMemo<Align>(() => props.align ?? 'center')
  const empty = createMemo(() => useListEmpty())

  createEffect(
    () => ({ s: requestedSide(), a: requestedAlign() }),
    ({ s, a }) => {
      ctx.setSide(s)
      ctx.setAlign(a)
    },
  )

  const resolveAnchor = (): ReferenceElement | undefined => {
    const anchorProp = props.anchor
    if (typeof anchorProp === 'function') {
      return anchorProp() ?? undefined
    }
    if (anchorProp) {
      return anchorProp
    }
    return (
      ctx.inputGroupElement() ??
      ctx.chipsElement() ??
      (ctx.inputInsidePopup() ? undefined : ctx.inputElement()) ??
      ctx.triggerElement()
    )
  }

  useFloatingPosition({
    open: ctx.mounted,
    floatingElement: el,
    contentElement: ctx.popupElement,
    getReferenceElement: resolveAnchor,
    placement: () => resolveFloatingPlacement(requestedSide(), requestedAlign()),
    gutter: () => props.sideOffset ?? 0,
    shift: () => props.alignOffset ?? 0,
    overflowPadding: () => props.collisionPadding ?? 5,
    positionMethod: () => props.positionMethod,
    collisionBoundary: () => props.collisionBoundary,
    collisionAvoidance: () => props.collisionAvoidance,
    disableAnchorTracking: () => Boolean(props.disableAnchorTracking),
    sticky: () => Boolean(props.sticky),
    flip: () => true,
    slide: () => true,
    sameWidth: () => false,
    onPlacementChange(actualPlacement) {
      const parsed = parseFloatingPlacement(actualPlacement)
      ctx.setSide(parsed.side)
      ctx.setAlign(parsed.align)
    },
    arrowElement: arrowEl,
    arrowPadding: () => props.arrowPadding ?? 5,
    onArrowPositionChange: setArrowData,
    onAnchorHiddenChange: ctx.setAnchorHidden,
    onPositionedChange() {},
  })

  const state: ComboboxPositionerState = {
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
      return ctx.anchorHidden()
    },
    get empty() {
      return empty()
    },
    get instant() {
      return ctx.instantType()
    },
  }

  const baseStyle = (): JSX.CSSProperties => {
    const pos = props.positionMethod ?? 'absolute'
    return {
      position: pos,
      top: '0',
      left: '0',
    }
  }

  const rest = omit(
    props,
    'side',
    'align',
    'sideOffset',
    'alignOffset',
    'collisionPadding',
    'anchor',
    'positionMethod',
    'sticky',
    'arrowPadding',
    'ref',
    'collisionBoundary',
    'disableAnchorTracking',
    'collisionAvoidance',
  )

  return (
    <ComboboxPositionerContextProvider
      value={{
        side: ctx.side,
        align: ctx.align,
        anchorHidden: ctx.anchorHidden,
        setArrowElement: setArrowEl,
        arrowData,
      }}
    >
      <Show when={ctx.mounted() && ctx.modal()}>
        <InternalBackdrop
          inert={!ctx.open()}
          cutout={ctx.inputGroupElement() ?? ctx.inputElement() ?? ctx.triggerElement()}
        />
      </Show>
      <Render
        defaultTag="div"
        state={state}
        role="presentation"
        hidden={!ctx.mounted()}
        data-open={ctx.open()}
        data-closed={!ctx.open()}
        data-side={ctx.side()}
        data-align={ctx.align()}
        data-anchor-hidden={ctx.anchorHidden()}
        data-empty={empty()}
        data-instant={ctx.instantType()}
        {...rest}
        ref={[props.ref, positionerRef, (node) => setEl(node)]}
        baseStyle={baseStyle()}
      />
    </ComboboxPositionerContextProvider>
  )
}

export namespace ComboboxPositioner {
  export type State = ComboboxPositionerState
  export type Props = ComboboxPositionerProps
}
