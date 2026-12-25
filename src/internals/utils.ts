import type { JSX } from '@solidjs/web'
import { createMemo, createUniqueId } from 'solid-js'
import type { Accessor } from 'solid-js'

import type { NativeClassValue, NativeStyleValue } from './types'

export const EMPTY_STATE: Record<string, never> = Object.freeze({})

export const VISUALLY_HIDDEN_STYLE: JSX.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  width: '1px',
  height: '1px',
  margin: '-1px',
  padding: 0,
  border: 0,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  'clip-path': 'inset(50%)',
  'white-space': 'nowrap',
}

export const VISUALLY_HIDDEN_INPUT_STYLE: JSX.CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: 0,
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  'clip-path': 'inset(50%)',
  'white-space': 'nowrap',
  border: 0,
}

export function clamp(
  val: number,
  min = Number.MIN_SAFE_INTEGER,
  max = Number.MAX_SAFE_INTEGER,
): number {
  return Math.max(min, Math.min(val, max))
}

export function valueToPercent(value: number, min: number, max: number): number {
  if (max === min) {
    return 0
  }
  return ((value - min) * 100) / (max - min)
}

export function createId(
  deterministicId?: () => string | boolean | null | undefined,
  prefix: string | (() => string) = 'brace-ui',
): Accessor<string> {
  const uniqueId = createUniqueId()
  if (!deterministicId && typeof prefix === 'string') {
    const fixedId = `${prefix}-${uniqueId}`
    return () => fixedId
  }

  return createMemo(() => {
    const id = deterministicId?.()
    if (typeof id === 'string' && id) {
      return id
    }
    const resolvedPrefix = typeof prefix === 'function' ? prefix() : prefix
    return `${resolvedPrefix}-${uniqueId}`
  })
}

export interface HandlerCallResult<R = unknown> {
  defaultPrevented: boolean
  result: R | undefined
}

export function callHandler<E extends Event = Event, R = unknown>(
  event: E,
  handler: unknown,
): HandlerCallResult<R> {
  let result: R | undefined

  if (handler) {
    if (typeof handler === 'function') {
      result = (handler as (event: E) => R)(event)
    } else if (Array.isArray(handler) && typeof handler[0] === 'function') {
      result = (handler[0] as (data: unknown, event: E) => R)(handler[1], event)
    }
  }

  return {
    defaultPrevented: event?.defaultPrevented ?? false,
    result,
  }
}

type MergeGetterState<Base extends object, Extra extends object> = {
  [K in keyof Base as K extends keyof Extra ? never : K]: Base[K]
} & Extra

/**
 * Combines a base getter-backed state object with additional getter or value
 * descriptors into a single plain object without invoking getters eagerly
 * and without Proxy overhead.
 */
export function mergeGetterState<Base extends object, Extra extends object>(
  base: Base,
  extra: Extra,
): MergeGetterState<Base, Extra> {
  return Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors(base),
      ...Object.getOwnPropertyDescriptors(extra),
    },
  ) as MergeGetterState<Base, Extra>
}

/**
 * Merges an internal base style object with a user-supplied style object or
 * CSS text string. User styles take precedence over base styles.
 */
export function mergeStyles(
  baseStyle: JSX.CSSProperties | undefined,
  userStyle: NativeStyleValue,
): NativeStyleValue {
  if (!baseStyle) {
    return userStyle
  }
  if (userStyle === false || userStyle === undefined || userStyle === null || userStyle === '') {
    return baseStyle
  }
  if (typeof userStyle === 'string') {
    const baseStr = Object.entries(baseStyle)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([key, value]) => {
        const cssKey = key.startsWith('--')
          ? key
          : key.replaceAll(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)
        return `${cssKey}: ${String(value)}`
      })
      .join('; ')
    return baseStr ? `${baseStr}; ${userStyle}` : userStyle
  }
  return { ...baseStyle, ...userStyle }
}

/**
 * Merges an internal base class name with a user-supplied class value.
 */
export function mergeClass(
  baseClass: string | undefined,
  userClass: NativeClassValue,
): NativeClassValue {
  if (!baseClass) {
    return userClass
  }
  if (!userClass) {
    return baseClass
  }
  if (typeof userClass === 'string') {
    return `${baseClass} ${userClass}`
  }
  return [baseClass, userClass]
}

export function isExemptFromFieldsetDisabled(el: HTMLElement | null): boolean {
  if (!el) {
    return false
  }
  let sawDisabledFieldset = false
  let current: HTMLElement | null = el
  while (current) {
    const fieldset: HTMLFieldSetElement | null = current.closest('fieldset')
    if (!fieldset) {
      break
    }
    if (fieldset.disabled) {
      sawDisabledFieldset = true
      const firstLegend = Array.from(fieldset.children).find(
        (child): child is HTMLLegendElement => child.tagName === 'LEGEND',
      )
      if (!firstLegend || !firstLegend.contains(current)) {
        return false
      }
    }
    current = fieldset.parentElement
  }
  return sawDisabledFieldset
}

/**
 * Forces a synchronous layout reflow so pending style changes (such as temporarily
 * disabled transitions) commit before subsequent style updates.
 */
export function forceReflow(element: HTMLElement): number {
  return element.offsetWidth
}

/**
 * Reads `props.children` through its property descriptor so SolidJS 2.0 getter
 * tracking is preserved without triggering eager-read warnings.
 */
function readChildrenProp(props: { children?: unknown }): unknown {
  const desc = Object.getOwnPropertyDescriptor(props, 'children')
  return desc?.get ? desc.get.call(props) : Reflect.get(props, 'children')
}

/**
 * Detects whether `props.children` was passed directly as a function prop (e.g.
 * `<Root>{(ctx) => ...}</Root>` or `<Root>{(x = fallback) => ...}</Root>`) rather
 * than produced by a SolidJS 2.0 JSX getter (such as `<Show>`, `<For>`, or `<Switch>`).
 */
export function hasDirectFunctionChildren(props: { children?: unknown }): boolean {
  const desc = Object.getOwnPropertyDescriptor(props, 'children')
  return Boolean(desc && !desc.get && typeof desc.value === 'function')
}

/**
 * Distinguishes a render-prop callback passed as `props.children` from a SolidJS 2.0
 * reactive JSX expression (`<Show>`, `<For>`, `<Switch>`, or getter-wrapped children).
 */
export function isRenderPropChildren(props: { children?: unknown }): boolean {
  if (hasDirectFunctionChildren(props)) {
    return true
  }
  const value = readChildrenProp(props)
  return typeof value === 'function' && value.length > 0
}
