import { untrack } from 'solid-js'

import { containsComposed, getComposedElementAncestors, getComposedElementChildren } from './dom'
import {
  findOverlayStackIndex,
  getOverlayStackEntries,
  subscribeOverlayStack,
} from './overlay-stack'

const EXEMPT_SELECTOR =
  '[data-live-announcer="true"], [data-react-aria-top-layer="true"], [aria-live]:not([aria-live="off" i])'
const FALLBACK_EXEMPT_SELECTOR = '[data-live-announcer="true"], [data-react-aria-top-layer="true"]'

interface AriaHideLayer {
  root: HTMLElement
  target: Element
}

interface DocumentAriaHideState {
  layers: Array<AriaHideLayer>
  ownedHidden: Map<Element, string | null>
  observer: MutationObserver | null
  unsubscribeStack: (() => void) | null
  pendingSyncScheduled: boolean
}

const documentStates = new WeakMap<Document, DocumentAriaHideState>()

function isExemptElement(element: Element): boolean {
  try {
    return element.matches(EXEMPT_SELECTOR)
  } catch {
    return element.matches(FALLBACK_EXEMPT_SELECTOR)
  }
}

function collectExemptElements(root: HTMLElement): Array<Element> {
  try {
    return Array.from(root.querySelectorAll(EXEMPT_SELECTOR))
  } catch {
    return Array.from(root.querySelectorAll(FALLBACK_EXEMPT_SELECTOR))
  }
}

function restoreAriaHidden(element: Element, previousValue: string | null): void {
  if (element.getAttribute('aria-hidden') !== 'true') {
    return
  }
  if (previousValue === null) {
    element.removeAttribute('aria-hidden')
  } else {
    element.setAttribute('aria-hidden', previousValue)
  }
}

function selectActiveLayer(
  ownerDocument: Document,
  layers: ReadonlyArray<AriaHideLayer>,
): { layer: AriaHideLayer; stackIndex: number } | null {
  let topStacked: { layer: AriaHideLayer; stackIndex: number; order: number } | null = null
  let topUnstacked: { layer: AriaHideLayer; order: number } | null = null

  for (let order = 0; order < layers.length; order++) {
    const layer = layers[order]!
    if (!containsComposed(layer.root, layer.target)) {
      continue
    }

    const stackIndex = findOverlayStackIndex(ownerDocument, layer.target)
    if (stackIndex >= 0) {
      if (
        !topStacked ||
        stackIndex > topStacked.stackIndex ||
        (stackIndex === topStacked.stackIndex && order > topStacked.order)
      ) {
        topStacked = { layer, stackIndex, order }
      }
    } else {
      topUnstacked = { layer, order }
    }
  }

  if (topStacked) {
    if (topUnstacked && topUnstacked.order > topStacked.order) {
      return { layer: topUnstacked.layer, stackIndex: -1 }
    }
    return { layer: topStacked.layer, stackIndex: topStacked.stackIndex }
  }

  if (topUnstacked) {
    return { layer: topUnstacked.layer, stackIndex: -1 }
  }

  return null
}

function syncDocumentAriaHide(
  ownerDocument: Document,
  state: DocumentAriaHideState,
  deferNewHidesWhenPending = false,
): void {
  const active = selectActiveLayer(ownerDocument, state.layers)

  if (!active) {
    state.observer?.disconnect()
    for (const [element, previousValue] of state.ownedHidden) {
      restoreAriaHidden(element, previousValue)
    }
    state.ownedHidden.clear()

    if (state.layers.length === 0) {
      state.unsubscribeStack?.()
      state.unsubscribeStack = null
      state.observer = null
      state.pendingSyncScheduled = false
      documentStates.delete(ownerDocument)
    }
    return
  }

  const { layer: activeLayer, stackIndex: activeStackIndex } = active
  const { root, target } = activeLayer

  let hasPendingAboveOverlay = false
  const keepTargets: Array<Element> = [target]
  if (activeStackIndex >= 0) {
    const overlayStack = getOverlayStackEntries(ownerDocument)
    for (let index = activeStackIndex + 1; index < overlayStack.length; index++) {
      const content = untrack(() => overlayStack[index]?.contentElement())
      if (content && containsComposed(root, content)) {
        keepTargets.push(content)
      } else {
        hasPendingAboveOverlay = true
      }
    }
  }

  for (const exempt of collectExemptElements(root)) {
    keepTargets.push(exempt)
  }

  const stopSet = new Set<Element>(keepTargets)
  const keepAncestors = new Set<Element>()
  for (const keepTarget of keepTargets) {
    for (const ancestor of getComposedElementAncestors(keepTarget)) {
      if (ancestor === root) {
        break
      }
      keepAncestors.add(ancestor)
    }
  }

  const nextHidden = new Set<Element>()
  const collect = (parent: Element): void => {
    for (const child of getComposedElementChildren(parent)) {
      if (child.localName === 'script' || stopSet.has(child)) {
        continue
      }
      if (keepAncestors.has(child)) {
        collect(child)
        continue
      }
      if (isExemptElement(child)) {
        continue
      }
      nextHidden.add(child)
    }
  }
  collect(root)

  for (const [element, previousValue] of state.ownedHidden) {
    if (!nextHidden.has(element)) {
      state.ownedHidden.delete(element)
      restoreAriaHidden(element, previousValue)
    }
  }

  if (deferNewHidesWhenPending && hasPendingAboveOverlay) {
    if (!state.pendingSyncScheduled) {
      state.pendingSyncScheduled = true
      queueMicrotask(() => {
        state.pendingSyncScheduled = false
        if (documentStates.get(ownerDocument) === state) {
          syncDocumentAriaHide(ownerDocument, state, false)
        }
      })
    }
  } else {
    for (const element of nextHidden) {
      if (state.ownedHidden.has(element)) {
        continue
      }
      const previousValue = element.getAttribute('aria-hidden')
      if (previousValue === 'true') {
        continue
      }
      state.ownedHidden.set(element, previousValue)
      element.setAttribute('aria-hidden', 'true')
    }
  }

  if (!state.observer) {
    const MutationObserverCtor =
      ownerDocument.defaultView?.MutationObserver ??
      (typeof MutationObserver !== 'undefined' ? MutationObserver : undefined)
    if (MutationObserverCtor) {
      state.observer = new MutationObserverCtor((records) => {
        for (const record of records) {
          if (record.type !== 'childList' || record.addedNodes.length === 0) {
            continue
          }
          for (const addedNode of record.addedNodes) {
            if (addedNode.nodeType === 1) {
              syncDocumentAriaHide(ownerDocument, state, false)
              return
            }
          }
        }
      })
    }
  }

  if (state.observer) {
    state.observer.disconnect()
    state.observer.observe(root, { childList: true, subtree: true })
    for (const ancestor of keepAncestors) {
      if (ancestor.shadowRoot && containsComposed(root, ancestor)) {
        state.observer.observe(ancestor.shadowRoot, { childList: true, subtree: true })
      }
    }
  }
}

export function acquireAriaHideOutside(
  target: Element,
  root: HTMLElement = target.ownerDocument.body,
): () => void {
  const ownerDocument = root.ownerDocument
  let state = documentStates.get(ownerDocument)
  if (!state) {
    state = {
      layers: [],
      ownedHidden: new Map(),
      observer: null,
      unsubscribeStack: null,
      pendingSyncScheduled: false,
    }
    documentStates.set(ownerDocument, state)
    const currentState = state
    currentState.unsubscribeStack = subscribeOverlayStack(ownerDocument, () => {
      syncDocumentAriaHide(ownerDocument, currentState, true)
    })
  }

  const layer: AriaHideLayer = { root, target }
  state.layers.push(layer)
  syncDocumentAriaHide(ownerDocument, state, false)

  let released = false

  return () => {
    if (released) {
      return
    }
    released = true

    const currentState = documentStates.get(ownerDocument)
    if (!currentState) {
      return
    }
    const index = currentState.layers.indexOf(layer)
    if (index !== -1) {
      currentState.layers.splice(index, 1)
    }
    syncDocumentAriaHide(ownerDocument, currentState, false)
  }
}
