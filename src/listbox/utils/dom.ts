export function getOwnerDocument(node: Node | null | undefined): Document {
  return node?.ownerDocument ?? (typeof document !== 'undefined' ? document : (null as never))
}

export function getActiveElement(node: Node | null | undefined): Element | null {
  if (!node) {
    return typeof document !== 'undefined' ? document.activeElement : null
  }
  const root = node.getRootNode?.()
  if (typeof ShadowRoot !== 'undefined' && root instanceof ShadowRoot) {
    let active = root.activeElement
    while (active?.shadowRoot?.activeElement) {
      active = active.shadowRoot.activeElement
    }
    return active
  }
  const doc = getOwnerDocument(node)
  let active = doc?.activeElement ?? null
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement
  }
  return active
}

export function domContains(
  parent: Node | null | undefined,
  child: EventTarget | Node | null | undefined,
): boolean {
  if (!parent || !(child instanceof Node)) {
    return false
  }
  if (parent.contains(child)) {
    return true
  }
  let current: Node | null = child
  while (current) {
    if (current === parent) {
      return true
    }
    const root = current.getRootNode?.()
    if (typeof ShadowRoot !== 'undefined' && root instanceof ShadowRoot) {
      current = root.host
    } else {
      break
    }
  }
  return false
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false
  }
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } }
  const platform = nav.userAgentData?.platform ?? navigator.platform ?? navigator.userAgent ?? ''
  return /mac|iphone|ipad|ipod/i.test(platform)
}

/**
 * The text of an item as assistive technology reads it: without the content hidden from it, such
 * as a `Listbox.ItemIndicator`.
 */
export function getItemText(element: HTMLElement | null | undefined): string | null {
  if (!element) {
    return null
  }
  const text = element.querySelector('[aria-hidden="true"]')
    ? collectVisibleText(element)
    : (element.textContent ?? '')
  return text.trim()
}

function collectVisibleText(node: Node): string {
  let text = ''
  node.childNodes.forEach((child) => {
    if (child.nodeType === 3) {
      text += child.nodeValue ?? ''
    } else if (child.nodeType === 1 && (child as Element).getAttribute('aria-hidden') !== 'true') {
      text += collectVisibleText(child)
    }
  })
  return text
}

export function focusElementWithVisible(element: HTMLElement): void {
  try {
    ;(
      element as HTMLElement & { focus: (opts?: FocusOptions & { focusVisible?: boolean }) => void }
    ).focus({
      focusVisible: true,
    })
  } catch {
    element.focus()
  }
}
