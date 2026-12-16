import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

export function observeElementId(
  node: HTMLElement,
  onChange: () => void,
): (() => void) | undefined {
  const MutationObserverCtor =
    node.ownerDocument?.defaultView?.MutationObserver ??
    (typeof MutationObserver !== 'undefined' ? MutationObserver : undefined)
  if (!MutationObserverCtor) {
    return undefined
  }
  const observer = new MutationObserverCtor(() => {
    onChange()
  })
  observer.observe(node, { attributes: true, attributeFilter: ['id'] })
  return () => {
    observer.disconnect()
  }
}

/**
 * Tracks the actual `id` attribute rendered on a forwarded DOM element after
 * mounting and on reactive `id` / `render` / DOM attribute updates, falling back
 * to `fallbackId` before mount (for SSR association).
 */
export function createRenderedId(options: {
  element: Accessor<HTMLElement | null | undefined>
  fallbackId: Accessor<string | false | null | undefined>
  render?: Accessor<unknown>
}): Accessor<string | undefined> {
  const [domId, setDomId] = createSignal<string | undefined>(undefined)
  const [hasMounted, setHasMounted] = createSignal(false)

  createEffect(
    () => ({
      node: options.element(),
      fallback: options.fallbackId(),
      render: options.render?.(),
    }),
    ({ node }) => {
      if (!node) {
        setHasMounted(false)
        setDomId(undefined)
        return
      }
      const sync = () => {
        setDomId(node.getAttribute('id') || undefined)
      }
      setHasMounted(true)
      sync()
      const stopObserving = observeElementId(node, sync)
      return () => {
        stopObserving?.()
      }
    },
  )

  return createMemo(() => {
    if (hasMounted()) {
      return domId()
    }
    const fb = options.fallbackId()
    return typeof fb === 'string' ? fb : undefined
  })
}

/**
 * Registers the actual rendered DOM `id` of a part into a context getter/setter
 * pair with guarded cleanup so unmounting or suppression never clobbers a newer
 * registrant. Preserves `fallbackId` during SSR before mount, reacts to live DOM
 * `id` attribute mutations (e.g. from stable `render` callbacks using their own
 * signals), and clears dangling fallback IDs if a custom `render` suppresses `id`.
 */
export function registerRenderedId(options: {
  element: Accessor<HTMLElement | null | undefined>
  fallbackId: Accessor<string | false | null | undefined>
  render?: Accessor<unknown>
  getCurrentId: Accessor<string | undefined>
  setCurrentId: (id: string | undefined) => void
  active?: Accessor<boolean>
}): void {
  let registeredId: string | undefined

  const clearIfOwned = () => {
    if (registeredId && untrack(options.getCurrentId) === registeredId) {
      options.setCurrentId(undefined)
    }
    registeredId = undefined
  }

  const syncDomId = (node: HTMLElement, fallback: string | false | null | undefined) => {
    const domId = node.getAttribute('id') || undefined
    if (domId) {
      registeredId = domId
      options.setCurrentId(domId)
      return
    }
    if (registeredId && untrack(options.getCurrentId) === registeredId) {
      options.setCurrentId(undefined)
    } else if (
      typeof fallback === 'string' &&
      fallback &&
      untrack(options.getCurrentId) === fallback
    ) {
      options.setCurrentId(undefined)
    }
    registeredId = undefined
  }

  createEffect(
    () => ({
      active: options.active ? options.active() : true,
      node: options.element(),
      fallback: options.fallbackId(),
      render: options.render?.(),
    }),
    ({ active, node, fallback }) => {
      if (!active || !node) {
        clearIfOwned()
        return
      }
      syncDomId(node, fallback)
      const stopObserving = observeElementId(node, () => {
        syncDomId(node, untrack(options.fallbackId))
      })
      return () => {
        stopObserving?.()
        clearIfOwned()
      }
    },
  )
}
