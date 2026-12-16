import { dynamic } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { omit, untrack } from 'solid-js'

import type {
  BaseUIComponentProps,
  HTMLProps,
  ComponentRenderProp,
  IntrinsicElementTag,
  NativeClassValue,
  NativeStyleValue,
} from './types'
import { EMPTY_STATE, mergeClass, mergeStyles } from './utils'

const renderElements = new WeakSet<(...args: Array<any>) => any>()

/**
 * Returns true if `value` is a user-provided render callback function rather than
 * a SolidJS 2.0 reactive element/memo accessor (such as `<Render>`'s `dynamic()` output
 * or a JSX-compiled `memo()` wrapper around child components).
 */
export function isRenderCallback(value: unknown): value is (...args: Array<any>) => any {
  return (
    typeof value === 'function' &&
    !renderElements.has(value as (...args: Array<any>) => any) &&
    Object.getOwnPropertySymbols(value).length === 0
  )
}

export type RenderProps<
  Tag extends IntrinsicElementTag = IntrinsicElementTag,
  State extends Record<string, unknown> = Record<string, never>,
  RenderFnProps extends Record<string, unknown> = HTMLProps,
> = BaseUIComponentProps<Tag, State, RenderFnProps> & {
  defaultTag: Tag
  state?: State | undefined
  baseClass?: string | undefined
  baseStyle?: JSX.CSSProperties | undefined
}

/**
 * Shared internal element renderer for Base UI parts.
 * Delegates to SolidJS 2.0's `dynamic()` to reactively dispatch between a custom
 * `render(props, state)` function and `defaultTag`,
 * while resolving functional `class` / `style` props and merging optional internal
 * `baseClass` / `baseStyle`.
 *
 * Callers should pass a getter-backed `state` object so `render` callbacks stay
 * mounted once while field reads (`state.open`, `state.disabled`, etc.) remain
 * fine-grained reactive.
 */
export function Render<
  Tag extends IntrinsicElementTag,
  State extends Record<string, unknown> = Record<string, never>,
  RenderFnProps extends Record<string, unknown> = HTMLProps,
>(props: RenderProps<Tag, State, RenderFnProps>): JSX.Element {
  const rest = omit(
    props,
    'defaultTag',
    'render',
    'state',
    'class',
    'style',
    'baseClass',
    'baseStyle',
  ) as Record<string, unknown>

  const resolvedState = (): State => (props.state ?? EMPTY_STATE) as State

  const resolvedClass = (): NativeClassValue => {
    const userClass = typeof props.class === 'function' ? props.class(resolvedState()) : props.class
    return mergeClass(props.baseClass, userClass)
  }

  const resolvedStyle = (): NativeStyleValue => {
    const userStyle = typeof props.style === 'function' ? props.style(resolvedState()) : props.style
    return mergeStyles(props.baseStyle, userStyle)
  }

  let cachedRenderProp: ComponentRenderProp<RenderFnProps, State> | undefined
  let cachedRenderComponent: ((p: Record<string, unknown>) => JSX.Element) | undefined

  const Component = dynamic(() => {
    const renderProp = props.render
    if (renderProp) {
      if (renderProp !== cachedRenderProp || !cachedRenderComponent) {
        cachedRenderProp = renderProp
        cachedRenderComponent = (p: Record<string, unknown>) =>
          renderProp(p as RenderFnProps, untrack(resolvedState))
      }
      return cachedRenderComponent
    }
    cachedRenderProp = undefined
    cachedRenderComponent = undefined
    return props.defaultTag
  })

  const element = <Component {...rest} class={resolvedClass()} style={resolvedStyle()} />
  if (typeof element === 'function') {
    renderElements.add(element as (...args: Array<any>) => any)
  }
  return element
}
