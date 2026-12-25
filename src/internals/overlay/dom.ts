export function isNode(value: unknown): value is Node {
  return Boolean(value) && typeof (value as Node).nodeType === 'number'
}

export function isElement(value: unknown): value is Element {
  return isNode(value) && value.nodeType === 1
}

export function isHTMLElement(value: unknown): value is HTMLElement {
  return (
    isElement(value) &&
    value.namespaceURI === 'http://www.w3.org/1999/xhtml' &&
    typeof (value as HTMLElement).focus === 'function'
  )
}

export function getEventTarget(event: Event): EventTarget | null {
  if (typeof event.composedPath === 'function') {
    const path = event.composedPath()
    if (path.length > 0) {
      return path[0] ?? event.target
    }
  }
  return event.target
}

export function safelyChangePointerCapture(
  element: Element,
  pointerId: number,
  method: 'setPointerCapture' | 'releasePointerCapture',
): void {
  const pointerCaptureMethod = element[method]
  if (typeof pointerCaptureMethod !== 'function') {
    return
  }

  try {
    pointerCaptureMethod.call(element, pointerId)
  } catch {
    // Capture can throw `NotFoundError` for synthetic PointerEvents or once the pointer is gone.
  }
}

export function compareDomPosition(a: Node | null | undefined, b: Node | null | undefined): number {
  if (!a || !b || a === b) {
    return 0
  }
  const pos = a.compareDocumentPosition(b)
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
    return -1
  }
  if (pos & Node.DOCUMENT_POSITION_PRECEDING) {
    return 1
  }
  return 0
}

export function isIOSPlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false
  }
  const ua = navigator.userAgent ?? ''
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return true
  }
  const navPlatform = navigator.platform ?? ''
  return (
    navPlatform === 'MacIntel' &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1
  )
}

/**
 * Whether VoiceOver may be running. It cannot be detected, so any Apple platform counts (upstream
 * `platform.screenReader.voiceOver`). Read lazily so it stays SSR-safe.
 */
export function isVoiceOverPlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false
  }
  // Upstream `platform.os.apple`: `ios || mac`, where iPadOS 13+ reports `MacIntel` and is told
  // apart by `maxTouchPoints`. Read lazily so it stays SSR-safe.
  const navPlatform = (navigator.platform ?? '').toLowerCase()
  const ios =
    /^i(os$|p)/.test(navPlatform) ||
    (navPlatform === 'macintel' &&
      typeof navigator.maxTouchPoints === 'number' &&
      navigator.maxTouchPoints > 1)
  return ios || navPlatform.startsWith('mac')
}

export function isAndroidPlatform(): boolean {
  return typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent ?? '')
}

export function isWebKitEngine(win?: Window): boolean {
  const targetWin = win ?? (typeof window !== 'undefined' ? window : undefined)
  // Blink only ships the unprefixed `backdrop-filter`, while WebKit (Safari and all iOS browsers)
  // also supports the prefixed name. The UA check covers environments without `CSS.supports`.
  const css =
    // oxlint-disable-next-line typescript/no-unnecessary-type-assertion -- required by tsrs DOM types
    (targetWin as (Window & { CSS?: { supports?: (declaration: string) => boolean } }) | undefined)
      ?.CSS
  if (typeof css?.supports === 'function' && css.supports('-webkit-backdrop-filter:none')) {
    return true
  }
  const nav = targetWin?.navigator ?? (typeof navigator !== 'undefined' ? navigator : undefined)
  if (!nav) {
    return false
  }
  const ua = nav.userAgent ?? ''
  return /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg|OPR|jsdom/i.test(ua)
}

export function isGeckoEngine(): boolean {
  if (typeof navigator === 'undefined') {
    return false
  }
  const ua = navigator.userAgent ?? ''
  return /Gecko\/\d/i.test(ua) && !/like Gecko/i.test(ua)
}

export function getComposedParent(node: Node): Node | null {
  if (isElement(node) && node.assignedSlot) {
    return node.assignedSlot
  }

  if (node.parentNode) {
    return node.parentNode
  }

  const root = node.getRootNode()
  return root.nodeType === 11 && 'host' in root ? (root as ShadowRoot).host : null
}

export function containsComposed(container: Element, target: Node): boolean {
  // Native `contains` first, then walk out of shadow roots (mirrors upstream `contains`).
  if (container.contains(target)) {
    return true
  }
  if (target.getRootNode().nodeType === 11) {
    let next: Node | null = target
    while (next) {
      if (container === next) {
        return true
      }
      next = next.parentNode ?? (next as unknown as ShadowRoot).host ?? null
    }
  }

  return false
}

export function getActiveElement(ownerDocument: Document): Element | null {
  let activeElement = ownerDocument.activeElement
  while (activeElement?.shadowRoot?.activeElement) {
    activeElement = activeElement.shadowRoot.activeElement
  }
  return activeElement
}

export function getComposedElementAncestors(element: Element): Array<Element> {
  const ancestors: Array<Element> = []
  const visited = new Set<Node>()
  let current: Node | null = element
  while (current && !visited.has(current)) {
    visited.add(current)
    if (isElement(current)) {
      ancestors.push(current)
    }
    current = getComposedParent(current)
  }
  return ancestors
}

export function getComposedElementChildren(element: Element): Array<Element> {
  if (element.localName === 'slot') {
    const assigned = (element as HTMLSlotElement).assignedElements({ flatten: true })
    if (assigned.length > 0) {
      return assigned
    }
  }

  return Array.from(element.shadowRoot?.children ?? element.children)
}

export function getComposedElementDescendants(container: Element): Array<Element> {
  const descendants: Array<Element> = []
  const visited = new Set<Element>()

  const walk = (element: Element): void => {
    for (const child of getComposedElementChildren(element)) {
      if (visited.has(child)) {
        continue
      }
      visited.add(child)
      descendants.push(child)
      walk(child)
    }
  }

  walk(container)
  return descendants
}

/**
 * Resolves the target container for Solid's `<Portal mount={...}>`.
 * Returns an explicit `container` when provided, or the owner node's `document.body` when it
 * belongs to a different document (e.g. an iframe). Returning `undefined` for the main document
 * avoids toggling `mount` between `undefined` and `document.body` as refs register, which would
 * otherwise cause `<Portal>` to dispose and remount its subtree.
 */
export function resolvePortalMount(
  container: Element | ShadowRoot | null | undefined,
  ownerNode?: Node | null,
): Element | ShadowRoot | undefined {
  if (container) {
    return container
  }
  const ownerBody = ownerNode?.ownerDocument?.body
  if (!ownerBody || (typeof document !== 'undefined' && ownerBody === document.body)) {
    return undefined
  }
  return ownerBody
}
