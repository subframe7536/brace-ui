import { dynamic } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { omit, untrack } from 'solid-js'

import { wrapBaseUIEventProps } from './events'
import type {
  BaseUIComponentProps,
  HTMLProps,
  ComponentRenderProp,
  IntrinsicElementTag,
  NativeClassValue,
  NativeStyleValue,
} from './types'
import { EMPTY_STATE, mergeClass, mergeStyles } from './utils'

export type RenderProps<
  Tag extends IntrinsicElementTag = IntrinsicElementTag,
  State extends Record<string, unknown> = Record<string, never>,
  RenderFnProps extends Record<string, unknown> = HTMLProps,
> = Omit<
  BaseUIComponentProps<Tag, State, RenderFnProps>,
  'defaultTag' | 'state' | 'baseClass' | 'baseStyle'
> & {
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
  const omitted = omit(
    props,
    'defaultTag',
    'render',
    'state',
    'class',
    'style',
    'baseClass',
    'baseStyle',
  )
  const rest = wrapBaseUIEventProps(omitted as Record<string, unknown>)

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

  return <Component {...rest} class={resolvedClass()} style={resolvedStyle()} />
}
