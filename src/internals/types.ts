import type { Placement } from '@floating-ui/dom'
import type { JSX } from '@solidjs/web'

export type Orientation = 'horizontal' | 'vertical'

export type PhysicalSide = 'top' | 'bottom' | 'left' | 'right'
export type Side = PhysicalSide | 'inline-start' | 'inline-end'
export type Align = 'start' | 'center' | 'end'
export interface OffsetFunctionData {
  side: Side
  align: Align
  anchor: { width: number; height: number }
  positioner: { width: number; height: number }
}
export type PositionerOffset = number | ((data: OffsetFunctionData) => number)
export type PositionMethod = 'absolute' | 'fixed'
export type CollisionBoundary =
  | 'clipping-ancestors'
  | Element
  | Array<Element>
  | { x: number; y: number; width: number; height: number }
export type CollisionPadding =
  | number
  | { top?: number; right?: number; bottom?: number; left?: number }
export type CollisionAvoidance =
  | {
      side?: 'flip' | 'shift' | 'none' | undefined
      align?: 'flip' | 'shift' | 'none' | undefined
      fallbackAxisSide?: 'start' | 'end' | 'none' | undefined
      /**
       * Ordered list of placements (`side` or `side-align`) to try sequentially when the preferred placement overflows.
       * Pass `[]` to keep the preferred placement without flipping to opposite sides.
       */
      fallbackPlacements?: ReadonlyArray<Placement> | undefined
    }
  | {
      side?: 'none' | undefined
      align?: 'shift' | 'none' | undefined
      fallbackAxisSide?: 'start' | 'end' | 'none' | undefined
      /**
       * Ordered list of placements (`side` or `side-align`) to try sequentially when the preferred placement overflows.
       * Pass `[]` to keep the preferred placement without flipping to opposite sides.
       */
      fallbackPlacements?: ReadonlyArray<Placement> | undefined
    }

export type MaybeAccessor<T> = T | (() => T)

export type BaseUIEvent<E extends Event = Event> = E & {
  preventBaseUIHandler: () => void
  readonly baseUIHandlerPrevented: boolean
}

export type MaybeBaseUIEvent<E extends Event = Event> = E &
  Partial<Pick<BaseUIEvent<E>, 'preventBaseUIHandler' | 'baseUIHandlerPrevented'>>

export type BaseUIEventHandler<TElement, E extends Event> =
  | JSX.EventHandler<TElement, BaseUIEvent<E>>
  | JSX.BoundEventHandler<TElement, BaseUIEvent<E>>

export type NativeClassValue = JSX.IntrinsicElements['div']['class']

export type ClassProp<State> = NativeClassValue | ((state: State) => NativeClassValue)

export type ClassNameProp<State> = ClassProp<State>

export type NativeStyleValue = JSX.IntrinsicElements['div']['style']

export type StyleProp<State> = NativeStyleValue | ((state: State) => NativeStyleValue)

/**
 * Merges `Source` with `Override`, allowing keys in `Override` to replace keys in `Source`.
 */
export type OverrideProps<
  Source extends Record<string, unknown> = Record<string, never>,
  Override extends Record<string, unknown> = Record<string, never>,
> = Omit<Source, keyof Override> & Override

/**
 * Maps an HTML tag name or element type to its concrete DOM element interface.
 */
export type ElementOf<T> = T extends HTMLElement
  ? T
  : T extends keyof HTMLElementTagNameMap
    ? HTMLElementTagNameMap[T]
    : HTMLElement

/**
 * Standard HTML attributes passed to `render={(props, state) => ...}` callbacks.
 */
export type HTMLProps<T = any> = JSX.HTMLAttributes<T> & Record<string, unknown>

export type ComponentRenderFn<Props, State> = (props: Props, state: State) => JSX.Element

export type IntrinsicElementTag = keyof JSX.IntrinsicElements

export type ComponentRenderProp<
  Props = HTMLProps,
  State = Record<string, unknown>,
> = ComponentRenderFn<Props, State>

export type ElementPropsOf<Tag extends IntrinsicElementTag> = JSX.IntrinsicElements[Tag]

export type WithBaseUIEvents<Props> = {
  [K in keyof Props]: K extends `on${string}`
    ? Props[K] extends JSX.EventHandlerUnion<infer TEl, infer TEv> | undefined
      ? TEv extends Event
        ? JSX.EventHandlerUnion<TEl, BaseUIEvent<TEv>> | undefined
        : Props[K]
      : Props[K]
    : Props[K]
}

/**
 * Helper type for wrapper components that want to expose polymorphic HTML tag typing
 * alongside a component's own props.
 */
export type PolymorphicRenderProps<
  Tag extends IntrinsicElementTag,
  Props extends Record<string, unknown> = Record<string, never>,
> = OverrideProps<
  Omit<WithBaseUIEvents<ElementPropsOf<Tag>>, 'class' | 'style' | 'children'>,
  Props
>

export type BaseUIComponentProps<
  Tag extends IntrinsicElementTag,
  State extends Record<string, unknown> = Record<string, never>,
  RenderProps extends Record<string, unknown> = HTMLProps,
> = Omit<WithBaseUIEvents<ElementPropsOf<Tag>>, 'class' | 'style' | 'children'> & {
  /**
   * Allows replacing the default rendered element with a render function
   * receiving merged DOM props and component state.
   */
  render?: ComponentRenderProp<RenderProps, State> | undefined
  /**
   * CSS class applied to the element, or a function deriving a class from state.
   */
  class?: ClassProp<State>
  /**
   * Inline style applied to the element, or a function deriving styles from state.
   */
  style?: StyleProp<State>
  children?: JSX.Element
}

export interface NativeButtonProps {
  /**
   * Whether the component renders a native `<button>` element.
   * Set to `false` when rendering a non-button element via `render`.
   * @default true
   */
  nativeButton?: boolean | undefined
}
