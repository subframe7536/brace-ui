import type { JSX } from '@solidjs/web'
import { $PROXY } from 'solid-js'

import type { BaseUIEvent, MaybeBaseUIEvent } from './types'
import { callHandler } from './utils'

/**
 * Attaches `preventBaseUIHandler()` and `baseUIHandlerPrevented` to a DOM event
 * in-place if not already present.
 */
export function ensureBaseUIEvent<E extends Event>(event: E): BaseUIEvent<E> {
  const candidate = event as MaybeBaseUIEvent<E>
  if (typeof candidate.preventBaseUIHandler !== 'function') {
    let prevented = false
    Object.defineProperties(candidate, {
      preventBaseUIHandler: {
        configurable: true,
        value() {
          prevented = true
        },
      },
      baseUIHandlerPrevented: {
        configurable: true,
        get() {
          return prevented
        },
      },
    })
  }
  return candidate as BaseUIEvent<E>
}

/**
 * Invokes a user-supplied event handler before an internal handler in-place.
 * If the user handler calls `event.preventBaseUIHandler()`, the internal handler is skipped.
 */
export function invokeHandlers<TElement, E extends Event>(
  event: E & { currentTarget: TElement; target: Element },
  userHandler:
    | JSX.EventHandlerUnion<TElement, BaseUIEvent<E>>
    | JSX.EventHandlerUnion<TElement, E>
    | undefined,
  internalHandler?: (event: BaseUIEvent<E> & { currentTarget: TElement; target: Element }) => void,
): void {
  if (!userHandler) {
    const baseEvent = ensureBaseUIEvent(event) as BaseUIEvent<E> & {
      currentTarget: TElement
      target: Element
    }
    if (internalHandler && !baseEvent.baseUIHandlerPrevented) {
      internalHandler(baseEvent)
    }
    return
  }
  const baseEvent = ensureBaseUIEvent(event) as BaseUIEvent<E> & {
    currentTarget: TElement
    target: Element
  }
  callHandler(baseEvent, userHandler)
  if (internalHandler && !baseEvent.baseUIHandlerPrevented) {
    internalHandler(baseEvent)
  }
}

/**
 * Chains a user-supplied event handler before an internal handler.
 * If the user handler invokes `event.preventBaseUIHandler()`, the internal handler is skipped.
 */
export function composeHandlers<TElement, E extends Event>(
  userHandler:
    | JSX.EventHandlerUnion<TElement, BaseUIEvent<E>>
    | JSX.EventHandlerUnion<TElement, E>
    | undefined,
  internalHandler: (event: BaseUIEvent<E> & { currentTarget: TElement; target: Element }) => void,
): JSX.EventHandler<TElement, E> {
  if (!userHandler) {
    return (event) => {
      invokeHandlers(event, undefined, internalHandler)
    }
  }
  return (event) => {
    invokeHandlers(event, userHandler, internalHandler)
  }
}

const wrappedSingleHandlers = new WeakMap<
  (...args: Array<unknown>) => unknown,
  (...args: Array<unknown>) => unknown
>()
const wrappedTupleHandlers = new WeakMap<
  (...args: Array<unknown>) => unknown,
  (...args: Array<unknown>) => unknown
>()
const wrappedTuples = new WeakMap<ReadonlyArray<unknown>, [unknown, unknown]>()

/**
 * Ensures a single pass-through event handler (or Solid `[handler, data]` tuple)
 * receives a `BaseUIEvent` with `preventBaseUIHandler()` attached, preserving
 * referential identity via WeakMap caching.
 */
const eventTypeGetter =
  typeof Event !== 'undefined'
    ? // oxlint-disable-next-line typescript/unbound-method -- invoked via `.call(value)` below
      Object.getOwnPropertyDescriptor(Event.prototype, 'type')?.get
    : undefined

function isDOMEvent(value: unknown): value is Event {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  if (typeof Event !== 'undefined' && value instanceof Event) {
    return true
  }
  if (eventTypeGetter) {
    try {
      return typeof eventTypeGetter.call(value) === 'string'
    } catch {
      // Fall through to realm-local Event constructor check.
    }
  }
  const candidate = value as {
    view?: { Event?: unknown } | null
    target?: { ownerDocument?: { defaultView?: { Event?: unknown } | null } | null } | null
    currentTarget?: { ownerDocument?: { defaultView?: { Event?: unknown } | null } | null } | null
  }
  const ownerWin =
    candidate.view ??
    candidate.target?.ownerDocument?.defaultView ??
    candidate.currentTarget?.ownerDocument?.defaultView
  if (ownerWin && typeof ownerWin.Event === 'function' && value instanceof ownerWin.Event) {
    return true
  }
  return false
}

export function wrapBaseUIHandler(handler: unknown): unknown {
  if (typeof handler === 'function') {
    const fn = handler as (...args: Array<unknown>) => unknown
    const existing = wrappedSingleHandlers.get(fn)
    if (existing) {
      return existing
    }
    const wrapped = function (this: unknown, event: unknown) {
      if (isDOMEvent(event)) {
        ensureBaseUIEvent(event)
      }
      return fn.call(this, event)
    }
    wrappedSingleHandlers.set(fn, wrapped)
    wrappedSingleHandlers.set(wrapped, wrapped)
    return wrapped
  }
  if (Array.isArray(handler) && typeof handler[0] === 'function') {
    const cachedTuple = wrappedTuples.get(handler)
    if (cachedTuple && cachedTuple[1] === handler[1]) {
      return cachedTuple
    }
    const fn = handler[0] as (...args: Array<unknown>) => unknown
    let wrappedFn = wrappedTupleHandlers.get(fn)
    if (!wrappedFn) {
      wrappedFn = function (this: unknown, data: unknown, event: unknown) {
        if (isDOMEvent(event)) {
          ensureBaseUIEvent(event)
        }
        return fn.call(this, data, event)
      }
      wrappedTupleHandlers.set(fn, wrappedFn)
      wrappedTupleHandlers.set(wrappedFn, wrappedFn)
    }
    const tuple: [unknown, unknown] = [wrappedFn, handler[1]]
    wrappedTuples.set(handler, tuple)
    return tuple
  }
  return handler
}

function isEventHandlerProp(prop: string | symbol): boolean {
  if (typeof prop !== 'string' || prop.length <= 2) {
    return false
  }
  if (prop.codePointAt(0) !== 111 || prop.codePointAt(1) !== 110) {
    return false
  }
  const c2 = prop.codePointAt(2)
  return c2 !== undefined && (c2 === 58 || (c2 >= 65 && c2 <= 90) || (c2 >= 97 && c2 <= 122))
}

/**
 * Lazily wraps `on*` event handler props accessed on a reactive props object
 * without eagerly scanning `Object.keys` or patching `Event.prototype`.
 */
export function wrapBaseUIEventProps<T extends Record<string, unknown>>(props: T): T {
  return new Proxy(props, {
    has(target, prop) {
      if (prop === $PROXY) {
        return true
      }
      return Reflect.has(target, prop)
    },
    get(target, prop, receiver) {
      if (prop === $PROXY) {
        return receiver
      }
      if (typeof prop === 'symbol' && !Reflect.has(target, prop)) {
        return undefined
      }
      const value = Reflect.get(target, prop, receiver)
      if (isEventHandlerProp(prop)) {
        return wrapBaseUIHandler(value)
      }
      return value
    },
    getOwnPropertyDescriptor(target, prop) {
      const desc = Reflect.getOwnPropertyDescriptor(target, prop)
      if (!desc || !isEventHandlerProp(prop)) {
        return desc
      }
      if (desc.get) {
        const origGet = desc.get
        return {
          ...desc,
          get() {
            return wrapBaseUIHandler(origGet.call(target))
          },
        }
      }
      return {
        ...desc,
        value: wrapBaseUIHandler(desc.value),
      }
    },
  })
}
