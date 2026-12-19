import { containsComposed, getComposedParent, isElement, isNode } from '../../internals/overlay/dom'

function isShadowRootNode(node: Node | null | undefined): node is ShadowRoot {
  return Boolean(node) && node!.nodeType === 11 && 'host' in node!
}

export function getOwnerDocument(node: Node | null | undefined): Document {
  return node?.ownerDocument ?? (typeof document !== 'undefined' ? document : (null as never))
}

export function getActiveElement(node: Node | null | undefined): Element | null {
  if (!node) {
    return typeof document !== 'undefined' ? document.activeElement : null
  }
  const root = node.getRootNode?.()
  if (isShadowRootNode(root)) {
    let active = root.activeElement
    while (active?.shadowRoot?.activeElement) {
      active = active.shadowRoot.activeElement
    }
    if (active) {
      return active
    }
  }
  const doc = getOwnerDocument(node)
  let active = doc?.activeElement ?? null
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement
  }
  return active
}

/**
 * Finds the `<slot>` inside `container` whose flattened assigned nodes contain `target`.
 * Needed for closed ShadowRoots where `target.assignedSlot` is hidden (`null`) per the DOM spec,
 * while `container` (inside the closed ShadowRoot) can inspect its own `<slot>` elements.
 */
function findAssignedSlot(container: Element, target: Node): HTMLSlotElement | null {
  const root = container.getRootNode?.()
  if (!isShadowRootNode(root)) {
    return null
  }
  const slots = container.querySelectorAll('slot')
  for (let i = 0; i < slots.length; i += 1) {
    const slot = slots[i]!
    const assigned = slot.assignedNodes({ flatten: true })
    for (let j = 0; j < assigned.length; j += 1) {
      const node = assigned[j]!
      if (node === target || (isElement(node) && containsComposed(node, target))) {
        return slot
      }
    }
  }
  return null
}

export function domContains(
  parent: Node | null | undefined,
  child: EventTarget | Node | null | undefined,
): boolean {
  if (!parent || !isNode(child)) {
    return false
  }
  if (isElement(parent)) {
    return containsComposed(parent, child) || findAssignedSlot(parent, child) !== null
  }
  return parent.contains(child)
}

/**
 * Returns `true` when `target` is inside `listElement` in the composed tree (including slotted
 * light-DOM nodes projected into a closed ShadowRoot) and does not belong to a nested listbox.
 */
export function isWithinOwnListbox(
  listElement: Element,
  target: EventTarget | Node | null | undefined,
  event?: Event,
): boolean {
  if (!isNode(target)) {
    return false
  }
  if (target === listElement) {
    return true
  }

  if (event && typeof event.composedPath === 'function') {
    const path = event.composedPath()
    if (path.length > 0) {
      const listIndex = path.indexOf(listElement)
      if (listIndex === -1) {
        return false
      }
      for (let i = 0; i < listIndex; i += 1) {
        const entry = path[i]
        if (isElement(entry) && entry.getAttribute('role') === 'listbox') {
          return false
        }
      }
      return true
    }
  }

  const visited = new Set<Node>()
  let current: Node | null = target
  while (current && current !== listElement && !visited.has(current)) {
    visited.add(current)
    if (isElement(current) && current.getAttribute('role') === 'listbox') {
      return false
    }
    current = getComposedParent(current)
  }
  if (current === listElement) {
    return true
  }

  // Fallback for closed ShadowRoots where `assignedSlot` returns `null` from light DOM.
  const slot = findAssignedSlot(listElement, target)
  if (!slot) {
    return false
  }
  let slotAncestor: Node | null = slot
  while (slotAncestor && slotAncestor !== listElement) {
    if (isElement(slotAncestor) && slotAncestor.getAttribute('role') === 'listbox') {
      return false
    }
    slotAncestor = getComposedParent(slotAncestor)
  }
  return slotAncestor === listElement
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
