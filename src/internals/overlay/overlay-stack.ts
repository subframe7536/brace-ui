import { untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { containsComposed } from './dom'

export interface OverlayStackEntry {
  contentElement: Accessor<HTMLElement | undefined>
  triggerElement: Accessor<HTMLElement | undefined>
  ownerDocument?: Document | Accessor<Document | undefined>
  parent?: OverlayStackEntry | undefined
}

const overlayStacks = new WeakMap<Document, Array<OverlayStackEntry>>()

function getOverlayDocument(entry: OverlayStackEntry): Document | undefined {
  const explicitDocument =
    typeof entry.ownerDocument === 'function' ? untrack(entry.ownerDocument) : entry.ownerDocument
  return (
    explicitDocument ??
    untrack(entry.contentElement)?.ownerDocument ??
    untrack(entry.triggerElement)?.ownerDocument ??
    (typeof document !== 'undefined' ? document : undefined)
  )
}

function getOverlayStack(entry: OverlayStackEntry): Array<OverlayStackEntry> {
  const ownerDocument = getOverlayDocument(entry)
  if (!ownerDocument) {
    return []
  }

  let stack = overlayStacks.get(ownerDocument)
  if (!stack) {
    stack = []
    overlayStacks.set(ownerDocument, stack)
  }
  return stack
}

function isDescendantEntry(candidate: OverlayStackEntry, ancestor: OverlayStackEntry): boolean {
  const seen = new Set<OverlayStackEntry>()
  let current = candidate.parent
  while (current && !seen.has(current)) {
    if (current === ancestor) {
      return true
    }
    seen.add(current)
    current = current.parent
  }
  return false
}

export interface PushOverlayLayerOptions {
  insertBeforeDescendants?: boolean
}

export function pushOverlayLayer(
  entry: OverlayStackEntry,
  options?: PushOverlayLayerOptions,
): () => void {
  const overlayStack = getOverlayStack(entry)
  const existingIndex = overlayStack.indexOf(entry)
  if (existingIndex !== -1) {
    overlayStack.splice(existingIndex, 1)
  }
  const firstDescendantIndex = options?.insertBeforeDescendants
    ? overlayStack.findIndex((existing) => isDescendantEntry(existing, entry))
    : -1
  if (firstDescendantIndex !== -1) {
    overlayStack.splice(firstDescendantIndex, 0, entry)
  } else {
    overlayStack.push(entry)
  }

  return () => {
    const index = overlayStack.indexOf(entry)
    if (index !== -1) {
      overlayStack.splice(index, 1)
    }
  }
}

export function isTopOverlay(entry: OverlayStackEntry): boolean {
  const overlayStack = getOverlayStack(entry)
  return overlayStack.at(-1) === entry
}

export function isInsideOverlayLayer(entry: OverlayStackEntry, target: Node): boolean {
  const contentElement = untrack(entry.contentElement)
  const triggerElement = untrack(entry.triggerElement)
  if (
    (contentElement && containsComposed(contentElement, target)) ||
    (triggerElement && containsComposed(triggerElement, target))
  ) {
    return true
  }

  return isInsideDescendantOverlay(entry, target)
}

function isInsideDescendantOverlay(entry: OverlayStackEntry, target: Node): boolean {
  const overlayStack = getOverlayStack(entry)
  const index = overlayStack.indexOf(entry)
  if (index === -1) {
    return false
  }

  for (let cursor = index + 1; cursor < overlayStack.length; cursor++) {
    const above = overlayStack[cursor]
    const content = above ? untrack(above.contentElement) : undefined
    const trigger = above ? untrack(above.triggerElement) : undefined

    if (
      (content && containsComposed(content, target)) ||
      (trigger && containsComposed(trigger, target))
    ) {
      return true
    }
  }

  return false
}

export function containsOverlayContentAbove(target: Node, branch: Element): boolean {
  const ownerDocument = target.ownerDocument
  const overlayStack = ownerDocument ? (overlayStacks.get(ownerDocument) ?? []) : []
  const ownerIndex = overlayStack.findIndex((entry) => {
    const content = untrack(entry.contentElement)
    return Boolean(content && containsComposed(content, target))
  })

  if (ownerIndex === -1) {
    return false
  }

  for (let index = ownerIndex + 1; index < overlayStack.length; index++) {
    const content = untrack(() => overlayStack[index]?.contentElement())
    if (content && containsComposed(branch, content)) {
      return true
    }
  }

  return false
}
