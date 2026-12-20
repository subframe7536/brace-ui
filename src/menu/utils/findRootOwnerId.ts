import { getComposedParent, isElement } from '../../internals/overlay/dom'

export function findRootOwnerId(node: Node | null): string | undefined {
  let current: Node | null = node
  while (current) {
    if (isElement(current) && current.hasAttribute('data-rootownerid')) {
      return current.getAttribute('data-rootownerid') ?? undefined
    }
    current = getComposedParent(current)
  }
  return undefined
}
