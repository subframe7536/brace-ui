import { createEffect, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

/**
 * Creates a `ref` callback that registers an element via `register` and automatically
 * unregisters it when the element changes or the calling owner is disposed.
 *
 * Registration lives in a `createEffect` whose returned cleanup performs the unregistration,
 * so teardown runs as imperative effect cleanup (where signal writes are allowed) and stays
 * paired with its setup instead of being a bare `onCleanup`.
 *
 * Must be called in a reactive owner (component body), not inside a `ref` callback.
 */
export function createElementRegistrationRef<T extends Element = HTMLElement>(
  register: (element: T) => (() => void) | void,
): readonly [(element: T) => void, Accessor<T | undefined>] {
  const [element, setElement] = createSignal<Element | undefined>(undefined)

  createEffect(element, (node) => {
    if (!node) {
      return
    }
    return register(node as T)
  })

  return [(node: T) => setElement(node as Element), element as Accessor<T | undefined>] as const
}

/**
 * Creates a `ref` callback that binds an element to a context setter (e.g. `ctx.setPopupElement`)
 * and clears it to `undefined` on cleanup. When `getCurrent` is provided, cleanup only clears
 * the context if this element is still the currently registered one.
 */
export function createElementSetterRef<T extends Element = HTMLElement>(
  set: (element: T | undefined) => void,
  getCurrent?: Accessor<T | null | undefined>,
): (element: T) => void {
  return createElementRegistrationRef<T>((element) => {
    set(element)
    return () => {
      if (!getCurrent || untrack(getCurrent) === element) {
        set(undefined)
      }
    }
  })[0]
}

/**
 * Invokes a SolidJS `ref` prop, recursively flattening nested arrays of ref callbacks.
 */
export function invokeRef<T>(ref: unknown, element: T): void {
  if (!ref) {
    return
  }
  if (typeof ref === 'function') {
    ;(ref as (node: T) => void)(element)
    return
  }
  if (Array.isArray(ref)) {
    for (let i = 0; i < ref.length; i += 1) {
      invokeRef(ref[i], element)
    }
  }
}
