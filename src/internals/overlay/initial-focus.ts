import type { OverlayStackEntry } from './overlay-stack'

type CommitInitialFocus = () => boolean
type ReadInitialFocus = () => CommitInitialFocus | undefined

const nestedFocusBatches = new WeakMap<
  OverlayStackEntry,
  Map<OverlayStackEntry, ReadInitialFocus>
>()

function getFocusRoot(layer: OverlayStackEntry): OverlayStackEntry {
  let root = layer
  while (root.parent) {
    root = root.parent
  }
  return root
}

/** Collect focus requests when more than one level of a dialog tree may open together. */
export function beginNestedInitialFocus(layer: OverlayStackEntry): void {
  const root = getFocusRoot(layer)
  if (nestedFocusBatches.has(root)) {
    return
  }
  const requests = new Map<OverlayStackEntry, ReadInitialFocus>()
  nestedFocusBatches.set(root, requests)
  // Wait for Solid's portal effects, including owner-document adoption,
  // before evaluating targets or moving focus.
  queueMicrotask(() => {
    queueMicrotask(() => {
      nestedFocusBatches.delete(root)
      const resolved = new Set<OverlayStackEntry>()
      const focusTargets: Array<CommitInitialFocus> = []
      const resolve = (entry: OverlayStackEntry): void => {
        if (resolved.has(entry)) {
          return
        }
        resolved.add(entry)
        if (entry.parent) {
          resolve(entry.parent)
        }
        const focus = requests.get(entry)?.()
        if (focus) {
          focusTargets.push(focus)
        }
      }

      for (const entry of requests.keys()) {
        resolve(entry)
      }
      // Resolve every callback outside-in, but do not move focus through
      // intermediate popups. An inner opt-out leaves the outer target eligible.
      for (let index = focusTargets.length - 1; index >= 0; index--) {
        if (focusTargets[index]?.()) {
          break
        }
      }
    })
  })
}

export function queueNestedInitialFocus(layer: OverlayStackEntry, read: ReadInitialFocus): boolean {
  const requests = nestedFocusBatches.get(getFocusRoot(layer))
  if (!requests) {
    return false
  }
  requests.set(layer, read)
  return true
}
