import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

/**
 * Tracks the actual `id` attribute rendered on a forwarded DOM element after
 * mounting and on reactive `id` / `render` updates, falling back to `fallbackId`
 * before mount (for SSR association).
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
        return
      }
      setHasMounted(true)
      setDomId(node.getAttribute('id') || undefined)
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
 * registrant. Preserves `fallbackId` during SSR before mount and clears dangling
 * fallback IDs if a custom `render` suppresses the `id` attribute.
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
      const domId = node.getAttribute('id') || undefined
      if (
        registeredId &&
        registeredId !== domId &&
        untrack(options.getCurrentId) === registeredId
      ) {
        options.setCurrentId(undefined)
      }
      if (
        !domId &&
        typeof fallback === 'string' &&
        fallback &&
        untrack(options.getCurrentId) === fallback
      ) {
        options.setCurrentId(undefined)
      }
      registeredId = domId
      if (domId) {
        options.setCurrentId(domId)
      }
      return () => {
        clearIfOwned()
      }
    },
  )
}
